export default function mainInputCore(CPX) {
  CPX.input = (() => {
    const log = CPX.log("input");
    const ev = new CPX.Emitter();
    const EDITOR = ".chat-wysiwyg-input__editor, div[data-a-target='chat-input']";
    let ac = null;
    let ctrl = null;
    let attached = null;

    function mounted(inst) {
      try {
        let n = inst && (inst._reactInternals || inst._reactInternalFiber);
        for (let i = 0; n && i < 5000; i++, n = n.return) if (n.tag === 3) return true;
      } catch (_) {}
      return false;
    }

    const editorEl = () => document.querySelector(EDITOR);
    const root = () => document.querySelector(".chat-input");

    function autocomplete() {
      if (ac && mounted(ac)) return ac;
      ac = null;
      const isAc = (n) => Array.isArray(n.providers);
      const ed = editorEl();
      if (ed) ac = CPX.react.instUp(ed, isAc, 60);
      if (!ac) {
        const ta = document.querySelector(".chat-input__textarea");
        if (ta) ac = CPX.react.instDown(ta, isAc, 60, 5000);
      }
      return ac;
    }

    function controller() {
      if (ctrl && mounted(ctrl)) return ctrl;
      const el = editorEl() || root();
      ctrl = el
        ? CPX.react.instUp(
            el,
            (n) =>
              typeof n.onEmotePickerButtonClick === "function" || typeof n.setLocalAutocompleteInputRef === "function",
            80,
          )
        : null;
      return ctrl;
    }

    function provider(type) {
      const a = autocomplete();
      return (a && a.providers.find((p) => p && p.autocompleteType === type)) || null;
    }

    function slate() {
      const a = autocomplete();
      const s = a && a.componentRef && a.componentRef.state && a.componentRef.state.slateEditor;
      if (s && typeof s.apply === "function") return s;
      const ed = editorEl();
      const f =
        ed &&
        CPX.react.up(
          ed,
          (n) =>
            n.memoizedProps &&
            n.memoizedProps.value &&
            n.memoizedProps.value.editor &&
            typeof n.memoizedProps.value.editor.apply === "function",
          40,
        );
      return f ? f.memoizedProps.value.editor : null;
    }

    function getText() {
      const a = autocomplete();
      if (a && a.state && typeof a.state.value === "string") return a.state.value;
      const c = controller();
      if (c && c.state && typeof c.state.value === "string") return c.state.value;
      const ed = editorEl();
      return ed ? ed.textContent.replace(/\uFEFF/g, "") : "";
    }

    function focus() {
      const a = autocomplete();
      try {
        if (a && a.componentRef && typeof a.componentRef.focus === "function") {
          a.componentRef.focus();
          return true;
        }
      } catch (e) {
        CPX.report("input:focus", e);
      }
      const ed = editorEl();
      if (!ed) return false;
      ed.focus();
      return true;
    }

    function endPoint(s) {
      let node = s;
      const path = [];
      while (node && Array.isArray(node.children) && node.children.length) {
        const i = node.children.length - 1;
        path.push(i);
        node = node.children[i];
      }
      return { path, offset: node && typeof node.text === "string" ? node.text.length : 0 };
    }

    function nodeAt(s, path) {
      let node = s;
      for (const i of path || []) node = node && node.children ? node.children[i] : null;
      return node;
    }

    function pad(text, before, after) {
      if (before && !/\s/.test(before)) text = " " + text;
      if (!/^\s/.test(after || "") && !/\s$/.test(text)) text += " ";
      return text;
    }

    let lastIns = null;
    function insert(text, opts) {
      text = text == null ? "" : String(text);
      if (!text) return false;
      const word = !!(opts && opts.word);

      const a = autocomplete();
      if (a && typeof a.getValue === "function" && typeof a.resetDisplayState === "function") {
        try {
          const v = String(a.getValue() || "");
          const s = slate();

          let pos =
            s && !s.selection
              ? v.length
              : Number(typeof a.getCurrentCursorPosition === "function" ? a.getCurrentCursorPosition() : v.length);
          if (!(pos >= 0 && pos <= v.length)) pos = v.length;
          const ed = editorEl();
          if (lastIns && lastIns.value === v && lastIns.at <= v.length && !(ed && ed.contains(document.activeElement)))
            pos = lastIns.at;
          const t = word ? pad(text, v.charAt(pos - 1), v.charAt(pos)) : text;
          const at = pos + t.length;
          const nv = v.slice(0, pos) + t + v.slice(pos);
          lastIns = { value: nv, at };
          a.resetDisplayState({ value: nv }, () => {
            if (typeof a.setCursorSelection === "function") a.setCursorSelection(at);
            else focus();
          });
          ev.emit("edited", nv);
          return true;
        } catch (e) {
          CPX.report("input:insert", e);
        }
      }

      const s = slate();
      if (s) {
        try {
          focus();
          if (!s.selection) {
            const p = endPoint(s);
            s.apply({ type: "set_selection", properties: null, newProperties: { anchor: p, focus: p } });
          }
          const an = s.selection.anchor;
          const leaf = nodeAt(s, an.path);
          const atStart = an.offset === 0 && an.path.every((i) => i === 0);

          const before = atStart
            ? ""
            : leaf && typeof leaf.text === "string" && an.offset > 0
              ? leaf.text.charAt(an.offset - 1)
              : "x";
          s.insertText(word ? pad(text, before, "") : text);
          return true;
        } catch (e) {
          CPX.report("input:insert2", e);
        }
      }

      const ed = editorEl();
      const f =
        ed &&
        CPX.react.up(
          ed,
          (n) =>
            n.memoizedProps &&
            n.memoizedProps.componentType != null &&
            typeof n.memoizedProps.setInputValue === "function",
          40,
        );
      if (f) {
        try {
          const cur = getText();
          const next = cur + (word ? pad(text, cur.slice(-1), "") : text);
          f.memoizedProps.setInputValue(next);
          ev.emit("edited", next);
          if (typeof f.memoizedProps.onValueUpdate === "function") f.memoizedProps.onValueUpdate(next);
          focus();
          return true;
        } catch (e) {
          CPX.report("input:insert3", e);
        }
      }
      if (!ed) return false;
      ed.focus();
      return document.execCommand("insertText", false, word ? pad(text, "x", "") : text);
    }

    function setText(text, at) {
      text = text == null ? "" : String(text);
      const pos = at == null ? text.length : Math.max(0, Math.min(text.length, Number(at) || 0));
      lastIns = null;
      const a = autocomplete();
      if (a && typeof a.resetDisplayState === "function") {
        try {
          a.resetDisplayState({ value: text }, () => {
            if (typeof a.setCursorSelection === "function") a.setCursorSelection(pos);
          });
          ev.emit("edited", text);
          return true;
        } catch (e) {
          CPX.report("input:setText", e);
        }
      }
      if (a && typeof a.setValue === "function") {
        try {
          a.setValue(text);
          ev.emit("edited", text);
          return true;
        } catch (e) {
          CPX.report("input:setText2", e);
        }
      }
      return false;
    }

    function caret() {
      const ed = editorEl();
      const sel = window.getSelection && window.getSelection();
      if (!ed || !sel || !sel.rangeCount) return null;
      const r = sel.getRangeAt(0);
      if (!ed.contains(r.startContainer) || !ed.contains(r.endContainer)) return null;
      const empty = (rg) =>
        !rg.toString().replace(/[\u200B\uFEFF\n]/g, "").length && !rg.cloneContents().querySelector("img");
      const before = document.createRange();
      before.selectNodeContents(ed);
      before.setEnd(r.startContainer, r.startOffset);
      const after = document.createRange();
      after.selectNodeContents(ed);
      after.setStart(r.endContainer, r.endOffset);
      return { collapsed: r.collapsed, atStart: empty(before), atEnd: empty(after) };
    }

    function suggesting() {
      const a = autocomplete();
      const m = a && a.state && a.state.matches;
      return Array.isArray(m) && m.length > 0;
    }

    const PERM = {
      addVip: "moderation.roles.vip:add",
      removeVip: "moderation.roles.vip:remove",
      addMod: "moderation.roles.mod:add",
      removeMod: "moderation.roles.mod:remove",
    };

    function permSet() {
      const p = provider("command");
      const set = p && p.props && p.props.chatCommandPermissions;
      return set && typeof set.has === "function" ? set : null;
    }
    function perms() {
      const set = permSet();
      const known = !!(set && typeof set.has === "function");
      const st = CPX.chat.state;
      const owner = !!(st && st.roles && st.roles.broadcaster);
      const out = { known: known || owner };
      for (const k in PERM) out[k] = owner || (known && set.has(PERM[k]));
      return out;
    }

    const FAKE_SET = /^(CPX_|BETTERTTV|FrankerFaceZ|SEVENTV)/i;
    const tokenCache = new WeakMap();
    function twitchTokens() {
      const p = provider("emote");
      const sets = p && p.props && p.props.emotes;
      if (!Array.isArray(sets)) return new Set();
      let out = tokenCache.get(sets);
      if (out) return out;
      out = new Set();
      for (const s of sets) {
        if (!s || FAKE_SET.test(String(s.id || "")) || !Array.isArray(s.emotes)) continue;
        for (const e of s.emotes) if (e && e.token && !String(e.id || "").startsWith("__")) out.add(e.token);
      }
      tokenCache.set(sets, out);
      return out;
    }

    function tick() {
      const a = autocomplete();
      if (a === attached) return;
      if (attached) ev.emit("detach");
      attached = a;
      if (a) {
        log.debug("поле ввода найдено");
        ev.emit("attach", a);
      }
    }
    const tickSafe = CPX.guard("input:tick", tick);

    CPX.boot.add(
      "input",
      () => {
        CPX.dom.on(".chat-wysiwyg-input__editor", () => setTimeout(tickSafe, 0));
        CPX.chat.on("attach", () => setTimeout(tickSafe, 50));
        CPX.chat.on("detach", () => setTimeout(tickSafe, 50));
        setInterval(tickSafe, 2000);
        tickSafe();
      },
      75,
    );

    CPX.diag.add("input", () => {
      const a = autocomplete();
      return {
        attached: !!a,
        providers: a ? a.providers.map((p) => p && p.autocompleteType + (p.canBeTriggeredByTab ? "+tab" : "")) : [],
        slate: !!slate(),
        controller: !!controller(),
        perms: perms(),
      };
    });

    return {
      insert,
      getText,
      setText,
      caret,
      suggesting,
      focus,
      perms,
      permSet,
      on: (name, fn) => ev.on(name, fn),
      autocomplete,
      provider,
      controller,
      slate,
      editorEl,
      root,
      twitchTokens,
      get attached() {
        return !!attached;
      },
      _emit: (name, ...args) => ev.emit(name, ...args),
    };
  })();

  CPX.boot.add(
    "input:slow",
    () => {
      function mark(row) {
        const grp = [...row.children].find((k) => k.querySelector('[data-a-target="chat-settings"]'));
        const slot =
          grp && [...grp.children].find((k) => k.childElementCount === 1 && k.firstElementChild.tagName === "P");
        const on = !!slot && slot.textContent.trim() !== "";
        for (const e of row.querySelectorAll("[data-cpx-slow]"))
          if (e !== slot || !on) e.removeAttribute("data-cpx-slow");
        if (on && !slot.hasAttribute("data-cpx-slow")) slot.setAttribute("data-cpx-slow", "");
        const box = row.parentElement;
        if (box && box.hasAttribute("data-cpx-slowbox") !== on) box.toggleAttribute("data-cpx-slowbox", on);
      }
      CPX.dom.on(".chat-input__buttons-container", (row) => {
        if (row._cpxSlow) return;
        row._cpxSlow = new MutationObserver(CPX.guard("input:slow", () => mark(row)));
        row._cpxSlow.observe(row, { subtree: true, childList: true, characterData: true });
        mark(row);
      });
    },
    75,
  );
}
