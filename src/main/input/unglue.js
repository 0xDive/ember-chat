export default function mainInputUnglue(CPX) {
  const log = CPX.log("input:unglue");
  const CUT = /[.,!]/;
  const WS = /\s/;
  const CDN = "https://static-cdn.jtvnw.net/emoticons/v2/";
  const FIX_MAX = 20;
  const UNDO_MS = 400;
  const S = {
    el: null,
    mo: null,
    raf: 0,
    composing: false,
    fixed: 0,
    merged: 0,
    burst: [],
    pauseTill: 0,
    warned: false,
    undoAt: 0,
  };

  const nameOf = (n) => String(n.emoteName || (n.emoteData && n.emoteData.content && n.emoteData.content.alt) || "");
  const isText = (n) => !!n && typeof n.text === "string";
  const isEmote = (n) => !!n && n.type === "emote";
  const idOf = (n) => String((n.emoteData && n.emoteData.content && n.emoteData.content.emoteID) || "");
  const foreign = (n) => idOf(n).startsWith("__");

  function wordsOf(kids) {
    const out = [];
    let cur = null;
    const end = (closed) => {
      if (cur) {
        cur.closed = closed;
        out.push(cur);
      }
      cur = null;
    };
    for (let i = 0; i < kids.length; i++) {
      const n = kids[i];
      if (isEmote(n)) {
        if (!cur) cur = { segs: [], text: "" };
        cur.segs.push({ i, node: n });
        cur.text += nameOf(n);
        continue;
      }
      if (!isText(n)) {
        end(true);
        continue;
      }
      const t = n.text;
      let k = 0;
      while (k < t.length) {
        if (WS.test(t.charAt(k))) {
          end(true);
          k++;
          continue;
        }
        let j = k;
        while (j < t.length && !WS.test(t.charAt(j))) j++;
        if (!cur) cur = { segs: [], text: "" };
        cur.segs.push({ i, from: k, to: j });
        cur.text += t.slice(k, j);
        k = j;
      }
    }
    end(false);
    return out;
  }

  const segText = (kids, s) => (s && !s.node ? kids[s.i].text.slice(s.from, s.to) : "");

  function startOf(b, w, kids) {
    const s = w.segs[0];
    if (!s.node) return { path: [b, s.i], offset: s.from };
    const p = kids[s.i - 1];
    return isText(p) ? { path: [b, s.i - 1], offset: p.text.length } : null;
  }
  function endOf(b, w, kids) {
    const s = w.segs[w.segs.length - 1];
    if (!s.node) return { path: [b, s.i], offset: s.to };
    const n = kids[s.i + 1];
    return isText(n) ? { path: [b, s.i + 1], offset: 0 } : null;
  }
  const same = (p, q) =>
    !!p && !!q && p.offset === q.offset && p.path.length === q.path.length && p.path.every((x, k) => x === q.path[k]);

  const cmp = (p, q) => p.path[1] - q.path[1] || p.offset - q.offset;
  function caretIn(ed, b, start, end) {
    const sel = ed.selection;
    if (!sel || !same(sel.anchor, sel.focus) || sel.anchor.path.length !== 2 || sel.anchor.path[0] !== b) return false;
    return cmp(sel.anchor, start) >= 0 && cmp(sel.anchor, end) <= 0;
  }
  function caretAt(ed, p) {
    const sel = ed.selection;
    return !!sel && same(sel.anchor, p) && same(sel.focus, p);
  }

  function makeNode(name, id, type) {
    const set = (th) => ({
      "1x": CDN + id + "/default/" + th + "/1.0",
      "2x": CDN + id + "/default/" + th + "/2.0",
      "4x": CDN + id + "/default/" + th + "/3.0",
    });
    return {
      type: "emote",
      emoteData: {
        type,
        content: { images: { dark: set("dark"), light: set("light"), themed: true }, alt: name, emoteID: id },
      },
      emoteName: name,
      children: [{ type: "text", text: "" }],
    };
  }
  function partType(ed) {
    for (const p of ed.children)
      for (const n of (p && p.children) || [])
        if (isEmote(n) && n.emoteData && typeof n.emoteData.type === "number") return n.emoteData.type;
    const P = CPX.listKit && typeof CPX.listKit.P === "function" ? CPX.listKit.P() : null;
    return P && typeof P.Emote === "number" ? P.Emote : 6;
  }

  function merge(ed, b, w, kids, id) {
    const start = startOf(b, w, kids);
    const end = endOf(b, w, kids);
    if (!start || !end) return false;
    const caret = caretIn(ed, b, start, end);
    const type = partType(ed);
    ed.delete({ at: { anchor: start, focus: end } });
    ed.insertNodes(makeNode(w.text, id, type), { at: start });
    if (caret) {
      const now = ed.children[b].children;
      for (let i = start.path[1]; i < now.length; i++) {
        if (!isEmote(now[i]) || nameOf(now[i]) !== w.text) continue;
        if (isText(now[i + 1])) ed.select({ path: [b, i + 1], offset: 0 });
        break;
      }
    }
    S.merged++;
    return true;
  }

  function unglueNode(ed, b, i) {
    const kids = ed.children[b].children;
    const node = kids[i];
    const name = nameOf(node);
    const prev = kids[i - 1];
    const prevLen = isText(prev) ? prev.text.length : -1;
    ed.apply({ type: "remove_node", path: [b, i], node });
    const cur = ed.children[b].children;
    if (prevLen >= 0 && isText(cur[i - 1]))
      ed.apply({ type: "insert_text", path: [b, i - 1], offset: prevLen, text: name });
    else if (isText(cur[i])) ed.apply({ type: "insert_text", path: [b, i], offset: 0, text: name });
    else ed.apply({ type: "insert_node", path: [b, i], node: { type: "text", text: name } });
  }

  function plan(ed, b, w, kids) {
    const nodes = w.segs.filter((s) => s.node);
    if (!nodes.length && !CUT.test(w.text)) return null;
    if (nodes.length === 1 && w.segs.length === 1) return null;
    const entry = CPX.input._editorEmote ? CPX.input._editorEmote(w.text) : null;
    const id = entry && /^[\w-]+$/.test(String(entry.id)) ? String(entry.id) : "";
    if (!nodes.length) {
      if (!id) return null;
      const end = endOf(b, w, kids);
      if (!w.closed && end && caretAt(ed, end)) return null;
      return { merge: id };
    }
    if (id) return { merge: id };
    const out = [];
    const tailAtCaret = (() => {
      const e = endOf(b, w, kids);
      return !!e && caretAt(ed, e);
    })();
    for (let k = 0; k < w.segs.length; k++) {
      const s = w.segs[k];
      if (!s.node) continue;
      const L = w.segs[k - 1];
      const R = w.segs[k + 1];
      const left = segText(kids, L);
      const right = segText(kids, R);

      const glued =
        (R && R.node && CUT.test(nameOf(R.node).charAt(0))) || (L && L.node && CUT.test(nameOf(s.node).charAt(0)));
      if (left || (right && !CUT.test(right.charAt(0)))) out.push(s.i);
      else if (foreign(s.node) && (right || glued)) {
        if (right.length === 1 && k + 2 === w.segs.length && tailAtCaret) continue;
        out.push(s.i);
      }
    }
    return out.length ? { unglue: out } : null;
  }

  function unglue() {
    S.raf = 0;
    if (S.composing || Date.now() < S.pauseTill || Date.now() - S.undoAt < UNDO_MS) return 0;
    const ed = CPX.input.slate();
    if (!ed || !Array.isArray(ed.children) || typeof ed.apply !== "function") return 0;
    let n = 0;
    for (let b = 0; b < ed.children.length; b++) {
      const kids = ed.children[b] && ed.children[b].children;
      if (!Array.isArray(kids)) continue;
      const words = wordsOf(kids);

      for (let w = words.length - 1; w >= 0; w--) {
        const cur = ed.children[b].children;
        const p = plan(ed, b, words[w], cur);
        if (!p) continue;
        if (p.merge) {
          if (typeof ed.delete !== "function" || typeof ed.insertNodes !== "function") continue;
          if (merge(ed, b, words[w], cur, p.merge)) n++;
        } else {
          for (let k = p.unglue.length - 1; k >= 0; k--) unglueNode(ed, b, p.unglue[k]);
          n += p.unglue.length;
        }
      }
    }
    if (n) {
      S.fixed += n;
      log.debug("слово в поле поправлено:", n);
      const now = Date.now();
      S.burst.push(now);
      while (S.burst.length && S.burst[0] < now - 1000) S.burst.shift();
      if (S.burst.length > FIX_MAX) {
        S.pauseTill = now + 2000;
        if (!S.warned) log.warn("поле правится по кругу — пауза 2 с");
        S.warned = true;
      }
    }
    return n;
  }

  const schedule = () => {
    if (!S.raf) S.raf = requestAnimationFrame(() => CPX.safely("input:unglue", unglue));
  };

  function attach(el) {
    if (el === S.el) return;
    if (S.mo) S.mo.disconnect();
    S.el = el;
    S.mo = new MutationObserver(schedule);
    S.mo.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener("compositionstart", () => (S.composing = true));

    el.addEventListener(
      "keydown",
      (e) => (e.ctrlKey || e.metaKey) && (e.code === "KeyZ" || e.code === "KeyY") && (S.undoAt = Date.now()),
      true,
    );
    el.addEventListener(
      "beforeinput",
      (e) => /^history(Undo|Redo)$/.test(e.inputType) && (S.undoAt = Date.now()),
      true,
    );
    el.addEventListener("compositionend", () => {
      S.composing = false;
      schedule();
    });
  }

  CPX.boot.add(
    "input:unglue",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(".chat-wysiwyg-input__editor", (el) => CPX.safely("input:unglue:attach", () => attach(el)));

      document.addEventListener("selectionchange", () => {
        const sel = S.el && document.getSelection();
        if (sel && sel.anchorNode && S.el.contains(sel.anchorNode)) schedule();
      });
    },
    76,
  );

  CPX.diag.add("inputUnglue", () => ({
    attached: !!(S.el && S.el.isConnected),
    fixed: S.fixed,
    merged: S.merged,
    paused: Date.now() < S.pauseTill,
  }));
}
