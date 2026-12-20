export default function mainDom(CPX) {
  CPX.dom = (() => {
    const subs = new Set();
    let mo = null;

    function isOurs(n) {
      return n.classList && (n.classList.contains("cpx-own") || (n.closest && n.closest(".cpx-own")));
    }

    function check(node) {
      if (node.nodeType !== 1 || isOurs(node)) return;
      for (const s of subs) {
        try {
          if (node.matches(s.sel)) s.fn(node);
          if (node.firstElementChild) for (const n of node.querySelectorAll(s.sel)) s.fn(n);
        } catch (e) {
          CPX.report("dom:" + s.sel, e);
        }
      }
    }

    const goneWatch = new Map();

    function start() {
      if (mo) return;
      mo = new MutationObserver((recs) => {
        for (const r of recs) {
          for (const n of r.addedNodes) check(n);
          if (goneWatch.size && r.removedNodes.length) {
            for (const [node, fns] of goneWatch) {
              if (!node.isConnected) {
                goneWatch.delete(node);
                for (const fn of fns) CPX.safely("dom:gone", fn);
              }
            }
          }
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    }

    return {
      on(sel, fn) {
        const s = { sel, fn: CPX.guard("dom:" + sel, fn) };
        subs.add(s);
        start();
        if (document.documentElement) for (const n of document.querySelectorAll(sel)) s.fn(n);
        return () => subs.delete(s);
      },
      gone(node, fn) {
        const list = goneWatch.get(node) || [];
        list.push(fn);
        goneWatch.set(node, list);
        start();
      },
    };
  })();
}
