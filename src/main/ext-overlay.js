export default function mainExtOverlay(CPX) {
  CPX.extOverlay = (() => {
    const log = CPX.log("extOverlay");
    const SEL = ".video-player, .extensions-video-overlay-size-container";
    const MAX_TRIES = 3;
    const MAX_SHOWN = 300;
    const origs = new WeakMap();
    const local = new Map();
    let pending = 0;
    const st = { found: 0, hidden: 0, restored: 0, shown: 0, unshown: 0, gaveUp: 0 };
    let cur = null;
    let ours = null;
    let tries = { inst: null, key: "", n: 0 };
    let unsub = null;

    const on = () => !!CPX.settings.get("player.extHide");
    const isProvider = (s) =>
      typeof s.setOverlayVisibility === "function" &&
      typeof s.sortExtensions === "function" &&
      !!s.state &&
      "isOverlayVisible" in s.state;

    function overlayOf(inst) {
      try {
        return inst.sortExtensions().overlayExtension || null;
      } catch (_) {
        return null;
      }
    }

    const chOf = (props) => (props && props.extensionsForChannel && props.extensionsForChannel.fetchedChannelID) || "";

    function keyOf(inst, ov) {
      const ch = chOf(inst.props);
      const ext = (ov.extension && ov.extension.id) || ov.id;
      return ch && ext ? ch + ":" + ext : "";
    }

    function shownByViewer(key) {
      if (local.has(key)) return local.get(key);
      const v = CPX.settings.get("player.extShown");
      return Array.isArray(v) && v.includes(key);
    }

    function remember(key, shown) {
      local.set(key, shown);
      const v = CPX.settings.get("player.extShown");

      const next = (Array.isArray(v) ? v : []).filter((k) => !local.has(k));
      for (const [k, s] of local) if (s) next.push(k);
      while (next.length > MAX_SHOWN) next.shift();
      pending++;
      CPX.settings
        .set("player.extShown", next)
        .catch((e) => log.warn("выбор не сохранён:", e && e.message))
        .finally(() => --pending || settle());
    }

    function settle() {
      const v = CPX.settings.get("player.extShown");
      const list = Array.isArray(v) ? v : [];
      for (const [k, s] of local) if (list.includes(k) === s) local.delete(k);
    }

    function check(inst) {
      if (!on() || !inst.state || !inst.state.isOverlayVisible) return;
      const ov = overlayOf(inst);
      const key = ov && keyOf(inst, ov);
      if (!key || shownByViewer(key)) return;
      if (tries.inst !== inst || tries.key !== key) tries = { inst, key, n: 0 };
      if (++tries.n > MAX_TRIES) {
        if (tries.n === MAX_TRIES + 1) {
          st.gaveUp++;
          log.warn("Twitch снова показывает расширение — больше не скрываю:", key);
        }
        return;
      }
      origs.get(inst)(false);
      ours = { inst, key };
      st.hidden++;
    }

    function choice(inst, orig, visible) {
      if (on()) {
        CPX.safely("extOverlay:choice", () => {
          const ov = overlayOf(inst);
          const key = ov && keyOf(inst, ov);
          if (!key) return;
          remember(key, !!visible);
          if (ours && ours.key === key) ours = null;
          tries = { inst: null, key: "", n: 0 };
          st[visible ? "shown" : "unshown"]++;
        });
      }
      return orig(visible);
    }

    function attach(el) {
      const inst = CPX.react.instUp(el, isProvider, 200);
      if (!inst) return;
      cur = inst;

      if (origs.has(inst)) return;
      origs.set(inst, inst.setOverlayVisibility);
      CPX.react.hook(inst, "setOverlayVisibility", (orig, visible) => choice(inst, orig, visible));
      CPX.react.hook(inst, "componentDidUpdate", function (orig, prev, ...a) {
        const r = orig.call(this, prev, ...a);
        CPX.safely("extOverlay:update", () => {
          if (chOf(prev) !== chOf(inst.props)) tries = { inst: null, key: "", n: 0 };
          check(inst);
        });
        return r;
      });
      st.found++;
      check(inst);
    }

    function restore() {
      const o = ours;
      ours = null;
      if (!o || o.inst !== cur || !o.inst.state || o.inst.state.isOverlayVisible) return;
      const ov = overlayOf(o.inst);
      if (!ov || keyOf(o.inst, ov) !== o.key) return;
      origs.get(o.inst)(true);
      st.restored++;
    }

    function apply(v) {
      if (v && !unsub) {
        tries = { inst: null, key: "", n: 0 };
        const found = st.found;
        unsub = CPX.dom.on(SEL, attach);
        if (cur && st.found === found) CPX.safely("extOverlay:check", () => check(cur));
      } else if (!v && unsub) {
        unsub();
        unsub = null;
        CPX.safely("extOverlay:restore", restore);
      }
    }

    CPX.boot.add(
      "extOverlay",
      () => {
        apply(on());
        CPX.settings.on("player.extHide", (v) => apply(!!v));

        CPX.settings.on("player.extShown", () => pending || settle());
      },
      74,
    );

    function state() {
      const ov = cur && overlayOf(cur);
      return {
        on: on(),
        provider: !!cur,
        key: (ov && keyOf(cur, ov)) || null,
        visible: cur && cur.state ? !!cur.state.isOverlayVisible : null,
        ours: ours ? ours.key : null,
        remembered: (CPX.settings.get("player.extShown") || []).length,
        stats: st,
      };
    }

    CPX.diag.add("extOverlay", state);
    return { state };
  })();
}
