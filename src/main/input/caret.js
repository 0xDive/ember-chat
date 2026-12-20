export default function mainInputCaret(CPX) {
  const EMOTE = '[data-a-target="wysiwyg-chat-input-emote"], .wysiwig-chat-input-emote';
  const S = { el: null, placed: 0, down: null };

  const slateKids = (el) => [...el.children].filter((c) => c.hasAttribute("data-slate-node"));
  const isText = (n) => !!n && typeof n.text === "string";

  function pointBeside(ed, node, before) {
    const block = node.parentElement && node.parentElement.closest('[data-slate-node="element"]');
    if (!block || !S.el.contains(block)) return null;
    const b = slateKids(S.el).indexOf(block);
    const i = slateKids(block).indexOf(node);
    const kids = b >= 0 && ed.children[b] && ed.children[b].children;
    if (!kids || i < 0 || !kids[i] || isText(kids[i])) return null;
    const j = before ? i - 1 : i + 1;
    if (!isText(kids[j])) return null;
    return { path: [b, j], offset: before ? kids[j].text.length : 0 };
  }

  function onDown(e) {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    const node = e.target.closest(EMOTE);
    if (!node || !S.el || !S.el.contains(node)) return;
    const ed = CPX.input.slate();
    if (!ed || typeof ed.select !== "function" || !Array.isArray(ed.children)) return;
    const r = node.getBoundingClientRect();
    const p = pointBeside(ed, node.closest('[data-slate-node="element"]') || node, e.clientX < r.left + r.width / 2);
    if (!p) return;
    e.stopPropagation();
    e.preventDefault();
    const anchor = e.shiftKey && ed.selection ? ed.selection.anchor : p;
    const want = { anchor, focus: p };

    S.down = node;
    if (document.activeElement !== S.el) S.el.focus({ preventScroll: true });
    ed.select(want);
    requestAnimationFrame(() => {
      const s = ed.selection;
      if (!s || !same(s.anchor, want.anchor) || !same(s.focus, want.focus))
        CPX.safely("input:caret:again", () => ed.select(want));
    });
    S.placed++;
  }
  const same = (a, b) =>
    !!a && !!b && a.offset === b.offset && a.path.length === b.path.length && a.path.every((x, k) => x === b.path[k]);

  function onRest(e) {
    const node = S.down;
    if (!node || !(e.target instanceof Element) || !node.contains(e.target)) return;
    if (e.type === "click") S.down = null;
    e.stopPropagation();
    e.preventDefault();
  }

  function attach(el) {
    if (el === S.el) return;
    S.el = el;
    el.addEventListener("mousedown", CPX.guard("input:caret", onDown), true);
    el.addEventListener("mouseup", onRest, true);
    el.addEventListener("click", onRest, true);
  }

  CPX.boot.add(
    "input:caret",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(".chat-wysiwyg-input__editor", (el) => CPX.safely("input:caret:attach", () => attach(el)));
    },
    76,
  );

  CPX.diag.add("inputCaret", () => ({ attached: !!(S.el && S.el.isConnected), placed: S.placed }));
}
