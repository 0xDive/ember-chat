export default function siteChat(CPX) {
  CPX.chat = (() => {
    const ev = new CPX.Emitter();
    let state = null;
    return {
      get state() {
        return state;
      },
      T: { MESSAGE: 0 },
      on: (name, fn) => ev.on(name, fn),
      onMessage: () => () => {},

      root() {
        const A = CPX.siteBox;
        if (!A) return null;
        for (const b of document.querySelectorAll(A.BOX)) {
          const r = b.getBoundingClientRect();
          if (r.width && r.height) return (A.ROOT && b.closest(A.ROOT)) || b;
        }
        return null;
      },

      _set(next) {
        if ((state && state.channelId) === (next && next.channelId)) return;
        const prev = state;
        state = next;
        if (prev) ev.emit("detach", prev);
        if (next) ev.emit("attach", next);
      },
    };
  })();

  CPX.siteChat = (() => {
    const log = CPX.log("site-chat");
    const ev = new CPX.Emitter();
    const boxes = new Map();
    let A = null;
    let ro = null;
    let off = false;

    function current() {
      for (const b of boxes.values()) if (b.visible && b.channelId) return b;
      return null;
    }

    function pick() {
      const b = current();
      CPX.chat._set(
        b
          ? { channelId: b.channelId, login: b.slug || b.key, displayName: b.name, me: null, roles: {}, site: A.name }
          : null,
      );
    }

    function retry(b) {
      clearTimeout(b.retryT);
      if (b.tries >= 8 || !b.el.isConnected) return;
      b.retryT = setTimeout(
        () => CPX.safely("site:resolve", () => resolve(b)),
        Math.min(30000, 1500 * Math.pow(2, b.tries++)),
      );
    }

    async function resolve(b) {
      const key = CPX.safely("site:key", () => A.key(b.el)) || "";
      if (key && key === b.key && (b.channelId || b.pending)) return;
      clearTimeout(b.retryT);
      if (!key) return retry(b);
      b.key = key;
      b.channelId = "";
      b.room = "";
      b.pending = true;
      let o = null;
      try {
        o = await A.resolve(key, b.el);
      } catch (e) {
        log.warn("канал не узнали:", key, e && e.message);
      }
      if (b.key !== key || !b.el.isConnected) return;
      b.pending = false;
      if (!o || !o.id) return retry(b);
      b.tries = 0;
      b.channelId = A.prefix + o.id;
      b.name = String(o.name || "");
      b.slug = String(o.slug || "");
      b.room = String(o.room || "");
      log.info("чат:", key, b.channelId);
      pick();
      if (b.visible) ev.emit("box", b);
    }

    function onSize(entries) {
      for (const en of entries) {
        const b = boxes.get(en.target);
        if (!b) continue;
        const vis = en.contentRect.width > 0 && en.contentRect.height > 0;
        if (vis === b.visible) continue;
        b.visible = vis;
        if (vis) {
          CPX.safely("site:resolve", () => resolve(b));
          if (b.channelId) ev.emit("box", b);
        } else ev.emit("hide", b);
        pick();
      }
    }

    function add(el) {
      if (off || boxes.has(el)) return;
      const b = {
        el,
        key: "",
        slug: "",
        channelId: "",
        name: "",
        room: "",
        visible: false,
        pending: false,
        tries: 0,
        retryT: 0,
      };
      boxes.set(el, b);
      if (!ro) ro = new ResizeObserver(CPX.guard("site:size", onSize));
      ro.observe(el);
      CPX.dom.gone(el, () => {
        clearTimeout(b.retryT);
        boxes.delete(el);
        if (ro) ro.unobserve(el);
        ev.emit("hide", b);
        pick();
      });
      resolve(b);
    }

    CPX.boot.add(
      "site:chat",
      () => {
        A = CPX.siteBox;
        if (!A || (window.top !== window && !A.frames)) return;
        CPX.dom.on(A.BOX, add);
        CPX.bg.on("site.off", () => {
          if (off) return;
          off = true;
          log.info("сайт выключен в настройках — снимаем своё");
          for (const b of boxes.values()) {
            clearTimeout(b.retryT);
            if (ro) ro.unobserve(b.el);
          }
          ev.emit("off");
          boxes.clear();
          pick();
        });
      },
      30,
    );

    CPX.diag.add("siteChat", () => ({
      site: A && A.name,
      boxes: [...boxes.values()].map((b) => ({ key: b.key, channelId: b.channelId, visible: b.visible })),
      current: CPX.chat.state && CPX.chat.state.channelId,
    }));

    return {
      boxes: () => [...boxes.values()],
      on: (name, fn) => ev.on(name, fn),
      resolve: (el) => {
        const b = boxes.get(el);
        if (b) resolve(b);
      },
    };
  })();
}
