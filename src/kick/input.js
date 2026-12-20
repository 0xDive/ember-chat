export default function kickInput(CPX) {
  CPX.input = (() => {
    const log = CPX.log("kick-input");
    const ev = new CPX.Emitter();
    const EDITOR = '#chat-input-wrapper [data-lexical-editor="true"][contenteditable="true"]';
    const NICKS_MAX = 300;
    const nicks = new Map();
    let attached = null;

    function editorEl() {
      for (const e of document.querySelectorAll(EDITOR)) if (e.getBoundingClientRect().width > 0) return e;
      return null;
    }
    const box = () => {
      const ed = editorEl();
      return ed ? ed.closest("#chat-input-wrapper") : null;
    };

    function segs(ed) {
      const out = [];
      let pos = 0;
      const push = (node, text) => {
        out.push({ node, text, start: pos, end: pos + text.length });
        pos += text.length;
      };
      let para = 0;
      for (const p of ed.children) {
        if (para++) push(null, "\n");

        const inDec = (n) => !!(n.parentElement && n.parentElement.closest('[contenteditable="false"]'));
        const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
          acceptNode(n) {
            if (n.nodeType === 3) return inDec(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            if (n.getAttribute("contenteditable") === "false")
              return inDec(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            return NodeFilter.FILTER_SKIP;
          },
        });
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (n.nodeType === 3) {
            push(n, n.data);
          } else {
            const img = n.querySelector("img");
            push(
              null,
              (n.dataset && (n.dataset.emoteName || n.dataset.name)) || (img && img.alt) || n.textContent || "",
            );
          }
        }
      }
      return out;
    }

    function getText() {
      const ed = editorEl();
      return ed
        ? segs(ed)
            .map((s) => s.text)
            .join("")
        : "";
    }

    function caretPos(ed, list) {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || !ed.contains(sel.focusNode)) return -1;
      const fn = sel.focusNode;
      const fo = sel.focusOffset;
      for (const s of list) if (s.node === fn) return s.start + Math.min(fo, s.text.length);

      const kid = fn.childNodes[fo] || null;
      let best = list.length ? list[list.length - 1].end : 0;
      if (kid) {
        for (const s of list) {
          const n = s.node || null;
          if (n && (kid === n || kid.contains(n))) {
            best = s.start;
            break;
          }
        }
      }
      return best;
    }

    function point(list, pos, preferNext) {
      for (const s of list) {
        if (!s.node) continue;
        if (pos > s.start && pos < s.end) return { node: s.node, offset: pos - s.start };
        if (pos === s.end && !preferNext) return { node: s.node, offset: s.text.length };
        if (pos === s.start) return { node: s.node, offset: 0 };
        if (pos === s.end) return { node: s.node, offset: s.text.length };
      }
      return null;
    }

    function select(a, b) {
      const sel = window.getSelection();
      const r = document.createRange();
      r.setStart(a.node, a.offset);
      r.setEnd(b.node, b.offset);
      sel.removeAllRanges();
      sel.addRange(r);
    }

    function setCaret(pos) {
      const ed = editorEl();
      if (!ed) return false;
      const list = segs(ed);
      const p = point(list, pos, false);
      if (!p) return false;
      select(p, p);
      return true;
    }

    function setText(value, caret) {
      const ed = editorEl();
      if (!ed) return false;
      value = String(value);
      const list = segs(ed);
      const cur = list.map((s) => s.text).join("");
      let a = 0;
      while (a < cur.length && a < value.length && cur[a] === value[a]) a++;
      let b = 0;
      while (b < cur.length - a && b < value.length - a && cur[cur.length - 1 - b] === value[value.length - 1 - b]) b++;
      const from = a;
      const to = cur.length - b;
      const repl = value.slice(a, value.length - b);
      if (document.activeElement !== ed) ed.focus({ preventScroll: true });
      if (from !== to || repl) {
        let pa = point(list, from, true);
        let pb = point(list, to, false);
        if (!pa || !pb) {
          if (!list.some((s) => s.node)) pa = pb = null;
          else return false;
        }
        if (pa && pb) select(pa, pb);
        const ok = repl ? document.execCommand("insertText", false, repl) : document.execCommand("delete", false);
        if (!ok) return false;
      }
      const at = caret == null ? value.length : Math.max(0, Math.min(value.length, caret));
      requestAnimationFrame(() => CPX.safely("kick:caret", () => setCaret(at)));
      return true;
    }

    function insert(text, opts) {
      const ed = editorEl();
      if (!ed) return false;
      const list = segs(ed);
      const cur = list.map((s) => s.text).join("");
      let pos = caretPos(ed, list);
      if (pos < 0) pos = cur.length;
      let t = String(text);
      if (opts && opts.word) {
        if (pos > 0 && !/\s/.test(cur.charAt(pos - 1))) t = " " + t;
        if (!/^\s/.test(cur.slice(pos))) t += " ";
      }
      return setText(cur.slice(0, pos) + t + cur.slice(pos), pos + t.length);
    }

    function focus() {
      const ed = editorEl();
      if (!ed) return false;
      ed.focus({ preventScroll: true });
      return true;
    }

    function caret() {
      const ed = editorEl();
      if (!ed) return null;
      const list = segs(ed);
      const len = list.map((s) => s.text).join("").length;
      const sel = window.getSelection();
      const p = caretPos(ed, list);
      if (p < 0) return null;
      return { collapsed: !!(sel && sel.isCollapsed), atStart: p === 0, atEnd: p === len };
    }

    function suggesting() {
      const f = document.querySelector("#chatroom-footer");
      return !!(
        f &&
        [...f.querySelectorAll('[role="listbox"], [role="menu"], [data-testid*="suggest" i]')].some(
          (x) => !x.closest(".cpx-own") && x.getBoundingClientRect().height > 0,
        )
      );
    }

    const autocomplete = () => ({
      getCurrentCursorPosition() {
        const ed = editorEl();
        if (!ed) return NaN;
        const list = segs(ed);
        const p = caretPos(ed, list);
        return p < 0 ? NaN : p;
      },
    });

    function noteNick(name) {
      if (!name) return;
      nicks.delete(name);
      nicks.set(name, Date.now());
      if (nicks.size > NICKS_MAX) nicks.delete(nicks.keys().next().value);
    }
    const mention = {
      getMatches(word) {
        const at = word.charAt(0) === "@";
        const q = (at ? word.slice(1) : word).toLowerCase();
        if (!q && !at) return [];
        const out = [];
        for (const n of [...nicks.keys()].reverse())
          if (n.toLowerCase().startsWith(q)) out.push({ replacement: (at ? "@" : "") + n });
        return out.slice(0, 50);
      },
    };

    function tabEmotes(prefix) {
      const lq = String(prefix || "").toLowerCase();
      const st = CPX.chat.state;
      if (!lq || !st) return [];
      const out = [];
      for (const [n, x] of CPX.emotes.list(st.channelId)) {
        if (!n.toLowerCase().startsWith(lq)) continue;
        const u = CPX.emotes.urls(x.rec);
        out.push({
          token: n,
          r: x.scope === "channel" ? 0 : 1,
          src: u[1] || "",
          srcset: u[1] ? u[1] + " 1x, " + (u[2] || u[1]) + " 2x" : "",
        });
      }
      const lc = (t) => t.toLowerCase();
      out.sort((a, b) => a.r - b.r || (lc(a.token) < lc(b.token) ? -1 : lc(a.token) > lc(b.token) ? 1 : 0));
      return out.map((x) => ({ token: x.token, src: x.src, srcset: x.srcset }));
    }

    function check() {
      const ed = editorEl();
      if (ed === attached) return;
      if (attached) ev.emit("detach");
      attached = ed;
      if (ed) ev.emit("attach");
    }

    CPX.boot.add(
      "kick:input",
      () => {
        if (window.top !== window) return;

        CPX.ui.inputAnchor = () => {
          const b = box();
          const r = b && b.getBoundingClientRect();
          return r && r.width && r.height
            ? {
                left: r.left,
                top: r.top,
                right: r.right,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
                x: r.left,
                y: r.top,
              }
            : null;
        };
        CPX.dom.on(EDITOR, () => CPX.safely("kick:input", check));
        CPX.chat.on("attach", () => setTimeout(() => CPX.safely("kick:input", check), 0));

        window.addEventListener(
          "keydown",
          (e) => {
            if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
            const ed = editorEl();
            if (!ed || !(e.target instanceof Node) || !ed.contains(e.target)) return;
            const text = getText();
            setTimeout(
              () => ev.emit("sent", { text, typed: text, channelId: CPX.chat.state && CPX.chat.state.channelId }),
              0,
            );
          },
          true,
        );
        log.debug("поле Kick подключено");
      },
      75,
    );

    CPX.diag.add("kickInput", () => ({ editor: !!editorEl(), nicks: nicks.size }));

    return {
      editorEl,
      box,
      root: box,
      getText,
      setText,
      insert,
      focus,
      caret,
      suggesting,
      autocomplete,
      provider: (type) => (type === "mention" ? mention : null),
      controller: () => null,
      twitchTokens: () => new Set(),
      on: (name, fn) => ev.on(name, fn),
      _emit: (name, d) => ev.emit(name, d),
      _tabEmotes: tabEmotes,
      noteNick,

      EMOTE_BTN: "button.cpx-kemm",
    };
  })();
}
