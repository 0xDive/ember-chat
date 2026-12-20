export default function siteLines(CPX) {
  let A = null;
  const st = new WeakMap();
  const live = new Map();
  const S = { rows: 0, copies: 0, redo: 0, ms: 0, calls: 0 };
  const SNAP_PX = 48;

  const needCopy = (toks) =>
    toks.some(
      (t) => t && !t.hidden && t.kind === "emote" && (!A.native(t) || (t.zw && t.zw.length) || (t.fx && t.fx.length)),
    ) ||
    (!!CPX.emoteRender &&
      CPX.emoteRender.factor() !== 1 &&
      toks.some((t) => t && !t.hidden && t.kind === "text" && CPX.tokens.hasEmoji(t.text)));

  function makeCtx(m, row, box, name) {
    const u = m.user || {};
    return {
      id: String(m.id),
      type: CPX.chat.T.MESSAGE,
      msg: null,
      channelId: box.channelId,
      channelLogin: box.slug || box.key,
      user: {
        id: u.id,
        login: "",
        displayName: String(u.name || ""),
        color: CPX.safe.hex(u.color || "") || "",
      },
      badges: null,
      action: false,
      flags: {},
      el: { line: row, name, badges: null, colon: null, body: null },
      data: {},
    };
  }

  function undo(s) {
    if (s.copy) s.copy.remove();
    if (s.text) s.text.removeAttribute("data-cpx-hide");
    if (s.badges) s.badges.remove();
    if (s.ctx.el.name) CPX.safely("site:strip", () => CPX.paints.dress(s.ctx.el.name, null));
    s.copy = s.badges = null;
  }

  function decorate(s) {
    const name = s.ctx.el.name;
    if (!name || !name.isConnected) return;

    const placed = !!s.badges && s.badges.isConnected && s.badges.nextElementSibling === name;
    if (!placed) {
      if (s.badges) s.badges.remove();
      s.badges = document.createElement("span");
      s.badges.className = "cpx-own cpx-sbadges";
    }
    s.ctx.el.badges = s.badges;
    CPX.line.decorate(s.ctx);
    if (!s.badges.firstChild) {
      if (placed) s.badges.remove();
      s.badges = null;
    } else if (!placed) name.before(s.badges);
  }

  function body(s) {
    const text = s.text;
    if (!text || !text.isConnected) return;
    const toks = CPX.tokens.transform(A.tokens(s.m, s.ctx), s.ctx);
    if (!needCopy(toks)) {
      if (s.copy) {
        s.copy.remove();
        s.copy = null;
        text.removeAttribute("data-cpx-hide");
      }
      return;
    }
    if (!s.copy || !s.copy.isConnected || s.copy.previousElementSibling !== text) {
      if (s.copy) s.copy.remove();
      s.copy = document.createElement("span");
      s.copy.className = "cpx-own cpx-sbody " + A.copyClass(text);
      if (A.dress) CPX.safely("site:dress", () => A.dress(s.copy, text));
      text.after(s.copy);
      S.copies++;
    }
    s.ctx.el.body = s.copy;
    s.copy.replaceChildren(CPX.tokens.render(toks, s.ctx, A.builtin || {}));
    text.setAttribute("data-cpx-hide", "");
  }

  function process(row, box) {
    const m = CPX.safely("site:read", () => A.read(row));
    let s = st.get(row);
    if (!m || !m.id || !m.user || !m.user.id) {
      if (s) {
        undo(s);
        st.delete(row);
      }
      return;
    }
    if (A.check) A.check(m, box);
    if (!box.channelId) return;
    const text = A.textOf(row, m);
    const name = A.nameOf(row, m);
    if (
      s &&
      s.id === String(m.id) &&
      s.key === m.key &&
      s.text === text &&
      s.ctx.el.name === name &&
      s.ctx.channelId === box.channelId
    ) {
      if (name && s.badges && !s.badges.isConnected) decorate(s);
      if (s.copy && !s.copy.isConnected) body(s);
      return;
    }
    if (s) {
      undo(s);
      S.redo++;
    }
    s = { id: String(m.id), key: m.key, m, text, ctx: makeCtx(m, row, box, name), copy: null, badges: null };
    if (CPX.input && CPX.input.noteNick) CPX.input.noteNick(String(m.user.name || ""));
    st.set(row, s);
    S.rows++;
    CPX.safely("site:deco", () => decorate(s));
    CPX.safely("site:body", () => body(s));
  }

  function keepEnd(w, fn) {
    const sc = A.scroller && A.scroller(w.box.el);
    const end = !!sc && sc.scrollHeight - sc.clientHeight - sc.scrollTop <= 1;
    fn();
    if (end && sc.scrollHeight - sc.clientHeight - sc.scrollTop > 0.5) sc.scrollTop = sc.scrollHeight;
  }

  const ours = (n) => n.nodeType === 1 && n.classList.contains("cpx-own");
  function onMut(w, recs) {
    const t0 = performance.now();
    const rows = new Set();
    for (const r of recs) {
      let added = false;
      for (const n of r.addedNodes) {
        if (n.nodeType === 1 && n.matches(A.ROW)) {
          rows.add(n);
          w.list = n.parentElement;
          added = true;
        }
      }
      if (added || r.target === w.list) continue;
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (!t || t.closest(".cpx-own")) continue;
      const nodes = [...r.addedNodes, ...r.removedNodes];
      if (nodes.length && nodes.every(ours)) continue;
      const row = t.closest(A.ROW);
      if (row && row.parentElement && row.parentElement === w.list) rows.add(row);
    }
    if (rows.size) keepEnd(w, () => rows.forEach((row) => process(row, w.box)));
    S.ms += performance.now() - t0;
    S.calls++;
  }

  function rowsOf(w) {
    return w.list ? w.list.querySelectorAll(":scope > " + A.ROW) : [];
  }

  function listOf(box) {
    const first = box.el.querySelector(A.ROW);
    return first ? first.parentElement : A.list(box.el);
  }

  function watch(box) {
    if (!box.visible || !box.channelId) return;
    let w = live.get(box.el);
    const list = listOf(box);
    if (w && w.list === list) {
      keepEnd(w, () => rowsOf(w).forEach((row) => process(row, box)));
      return;
    }
    if (w) drop(w);
    w = { box, list, mo: null, sc: null, onScroll: null };
    w.mo = new MutationObserver(CPX.guard("site:lines", (recs) => onMut(w, recs)));

    w.mo.observe(box.el, { childList: true, subtree: true, characterData: true });

    const sc = A.scroller && A.scroller(box.el);
    if (sc) {
      let prev = sc.scrollTop;
      w.sc = sc;
      w.onScroll = () => {
        const t = sc.scrollTop;
        const gap = sc.scrollHeight - sc.clientHeight - t;
        if (t > prev + 0.5 && gap > 0.5 && gap < SNAP_PX) sc.scrollTop = sc.scrollHeight;
        prev = sc.scrollTop;
      };
      sc.addEventListener("scroll", w.onScroll, { passive: true });
    }
    live.set(box.el, w);
    keepEnd(w, () => rowsOf(w).forEach((row) => process(row, box)));
  }

  function drop(w) {
    w.mo.disconnect();
    if (w.sc) w.sc.removeEventListener("scroll", w.onScroll);
  }

  function unwatch(box) {
    const w = live.get(box.el);
    if (!w) return;
    drop(w);
    live.delete(box.el);
  }

  function relist(w) {
    const first = w.box.el.querySelector(A.ROW);
    if (first && first.parentElement !== w.list) {
      w.list = first.parentElement;
      keepEnd(w, () => rowsOf(w).forEach((row) => process(row, w.box)));
    }
  }

  let pend = [];
  function match(f, c) {
    if (f.channelId && c.channelId !== String(f.channelId)) return false;
    if (f.userId && c.user.id !== String(f.userId)) return false;
    if (f.login && c.user.login !== String(f.login).toLowerCase()) return false;
    return !f.test || !!CPX.safely("site:refresh:test", () => f.test(c));
  }
  function flush() {
    const list = pend;
    pend = [];
    if (!A) return;
    for (const w of live.values()) {
      relist(w);
      const todo = [];
      for (const row of rowsOf(w)) {
        const s = st.get(row);
        if (!s) continue;
        let deco = false;
        let full = false;
        for (const f of list) {
          if (!match(f, s.ctx)) continue;
          deco = true;
          if (f.body) full = true;
        }
        if (deco) todo.push([s, full]);
      }
      if (!todo.length) continue;
      keepEnd(w, () => {
        for (const [s, full] of todo) {
          CPX.safely("site:deco", () => decorate(s));
          if (full) CPX.safely("site:body", () => body(s));
        }
      });
    }
  }
  CPX.line.setRefresher((f) => {
    if (!A || !f) return;
    if (!pend.length) queueMicrotask(() => CPX.safely("site:refresh", flush));
    pend.push(f);
  });

  CPX.boot.add(
    "site:lines",
    () => {
      A = CPX.siteRows;
      if (!A) return;
      CPX.siteChat.on("box", (b) => CPX.safely("site:watch", () => watch(b)));
      CPX.siteChat.on("hide", unwatch);

      CPX.siteChat.on("off", () => {
        for (const b of CPX.siteChat.boxes()) {
          for (const row of b.el.querySelectorAll(A.ROW)) {
            const s = st.get(row);
            if (s) CPX.safely("site:undo", () => undo(s));
            st.delete(row);
          }
          unwatch(b);
        }
        for (const w of [...live.values()]) unwatch(w.box);
        pend = [];
        CPX.line.setRefresher(() => {});
      });
      for (const b of CPX.siteChat.boxes()) watch(b);
    },
    41,
  );

  CPX.diag.add("siteLines", () => ({
    watching: live.size,
    rows: S.rows,
    copies: S.copies,
    redo: S.redo,
    ms: Math.round(S.ms),
    calls: S.calls,
    visible: [...live.values()].map((w) => {
      let n = 0;
      let copies = 0;
      for (const row of rowsOf(w)) {
        const s = st.get(row);
        if (s) n++;
        if (s && s.copy) copies++;
      }
      return { key: w.box.key, rows: rowsOf(w).length, ours: n, copies };
    }),
  }));
}
