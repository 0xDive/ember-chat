export default function mainReact(CPX) {
  CPX.react = (() => {
    const fiberKeyCache = { key: null };

    function fiber(el) {
      if (!el || typeof el !== "object") return null;
      if (fiberKeyCache.key && el[fiberKeyCache.key]) return el[fiberKeyCache.key];
      for (const k in el) {
        if (k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")) {
          fiberKeyCache.key = k;
          return el[k];
        }
      }
      return null;
    }

    function props(el) {
      if (!el) return null;
      for (const k in el) if (k.startsWith("__reactProps$")) return el[k];
      return null;
    }

    function root() {
      const el = document.getElementById("root");
      if (!el) return null;
      for (const k in el) {
        if (k.startsWith("__reactContainer$")) return el[k];
      }
      const legacy = el._reactRootContainer;
      if (legacy) return (legacy._internalRoot && legacy._internalRoot.current) || legacy.current || null;
      return null;
    }

    function toFiber(start) {
      if (!start) return null;
      if (start.nodeType === 1) return fiber(start);
      return start;
    }

    function safePred(pred, x) {
      try {
        return !!pred(x);
      } catch (_) {
        return false;
      }
    }

    function up(start, pred, depth = 30) {
      let f = toFiber(start);
      for (let i = 0; f && i <= depth; i++, f = f.return) if (safePred(pred, f)) return f;
      return null;
    }

    function upProps(start, match, depth) {
      const f = up(start, (n) => match(n.memoizedProps) || (n.alternate && match(n.alternate.memoizedProps)), depth);
      if (!f) return null;
      let active = f;
      if (f.alternate && f.alternate.memoizedProps !== f.memoizedProps) {
        let root = f;
        for (let i = 0; root.return && i < 300; i++) root = root.return;
        if (root.alternate && root.stateNode?.current === root.alternate) active = f.alternate;
      }
      return safePred(match, active.memoizedProps) ? active.memoizedProps : null;
    }

    function down(start, pred, depth = 80, maxNodes = 8000) {
      const s = toFiber(start);
      if (!s) return null;
      let level = [s];
      let seen = 0;
      for (let d = 0; d <= depth && level.length; d++) {
        const next = [];
        for (const f of level) {
          if (safePred(pred, f)) return f;
          if (++seen > maxNodes) return null;
          for (let c = f.child; c; c = c.sibling) next.push(c);
        }
        level = next;
      }
      return null;
    }

    const inst = (pred) => (f) =>
      f.stateNode && typeof f.stateNode === "object" && !(f.stateNode.nodeType > 0) && pred(f.stateNode);

    function instUp(start, pred, depth) {
      const f = up(start, inst(pred), depth);
      return f ? f.stateNode : null;
    }

    function instDown(start, pred, depth, maxNodes) {
      const f = down(start, inst(pred), depth, maxNodes);
      return f ? f.stateNode : null;
    }

    const HOOKS = Symbol("cpx.hooks");

    function hook(obj, method, wrap) {
      if (!obj || typeof obj[method] !== "function") return () => {};
      const hooks = obj[HOOKS] || (obj[HOOKS] = Object.create(null));
      if (hooks[method]) return hooks[method].unhook;
      const original = obj[method];
      const patched = function (...args) {
        return wrap.call(this, original, ...args);
      };
      obj[method] = patched;
      const unhook = () => {
        if (obj[method] === patched) obj[method] = original;
        delete hooks[method];
      };
      hooks[method] = { unhook };
      return unhook;
    }

    return { fiber, props, root, up, upProps, down, instUp, instDown, hook };
  })();
}
