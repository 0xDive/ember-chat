export default function mainListFallback(CPX) {
  const K = CPX.listKit;
  const nRemove = Node.prototype.removeChild;
  const nInsert = Node.prototype.insertBefore;
  const nAppend = Node.prototype.appendChild;
  const EXPIRE_MS = 15000;

  const S = (K.fbStats = { expected: 0, moved: 0, gone: 0, replaced: 0, expired: 0, orphans: 0, empty: 0, boxes: 0 });
  const expect = new Map();
  const byId = new Map();
  let box = null;
  let own = null;
  let mo = null;

  function msgsUnder(node, fn) {
    const f0 = CPX.react.fiber(node);
    if (!f0) return null;
    let level = [f0];
    let seen = 0;
    while (level.length && seen < 24) {
      const next = [];
      for (const f of level) {
        seen++;
        const p = f.memoizedProps;
        const m = p && typeof p === "object" ? p.message : null;
        if (m && typeof m === "object") {
          const r = fn(m);
          if (r) return r;
        }
        for (let c = f.child; c; c = c.sibling) next.push(c);
      }
      level = next;
    }
    return null;
  }

  function entryOf(node) {
    const e = msgsUnder(node, (m) => expect.get(m) || null);
    if (e) return e;
    let f = CPX.react.fiber(node);
    for (let i = 0; f && i < 4; i++, f = f.return) {
      if (f.key != null && byId.has(String(f.key))) return byId.get(String(f.key));
    }
    return null;
  }

  const anyMsgOf = (node) => msgsUnder(node, (m) => (typeof m.type === "number" ? m : null));

  function isEmpty(node) {
    return !(node.textContent || "").trim() && !node.querySelector("img, svg, video, canvas, iframe, button, input");
  }

  function take(e, node) {
    if (e.node && e.node !== node) S.replaced++;
    e.node = node;
    e.empty = null;
    own.add(node);
    S.moved++;
    CPX.safely("list:fallbackNode", () => K.onFallbackNode(e.rec, node));
  }

  function onAdded(node) {
    if (node.nodeType !== 1 || !own || own.has(node)) return;
    const e = entryOf(node);
    if (!e || !e.rec || e.rec.dead || e.node === node) return;
    if (isEmpty(node)) {
      if (e.empty !== node) S.empty++;
      e.empty = node;
      return;
    }
    take(e, node);
  }

  function patch(el, set) {
    el.removeChild = function (child) {
      if (child && child.parentNode !== this) {
        if (set.has(child)) {
          set.delete(child);
          S.gone++;
          const p = child.parentNode;
          if (p) nRemove.call(p, child);

          for (const e of expect.values()) {
            if (e.node === child) {
              e.node = null;
              e.at = Date.now();
              if (e.rec) CPX.safely("list:fallbackGone", () => K.onFallbackGone(e.rec, child));
              break;
            }
          }
          return child;
        }

        S.orphans++;
        return child;
      }
      return nRemove.call(this, child);
    };
    el.insertBefore = function (node, ref) {
      if (node && set.has(node)) return node;
      if (ref && ref.parentNode !== this) ref = null;
      return nInsert.call(this, node, ref);
    };
    el.appendChild = function (node) {
      if (node && set.has(node)) return node;
      return nAppend.call(this, node);
    };
    el.__cpxMoved = set;
  }

  function giveBack(el, set) {
    for (const n of set) {
      try {
        nAppend.call(el, n);
      } catch (_) {}
    }
    set.clear();
    delete el.removeChild;
    delete el.insertBefore;
    delete el.appendChild;
    delete el.__cpxMoved;
  }

  function forget() {
    if (mo) mo.disconnect();
    mo = null;
    box = null;
    own = null;
  }

  K.fbAttach = function (el) {
    if (el === box) return;
    forget();
    if (!el) return;
    box = el;
    if (el.__cpxMoved instanceof Set) own = el.__cpxMoved;
    else patch(el, (own = new Set()));
    S.boxes++;
    mo = new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) onAdded(n);
    });
    mo.observe(el, { childList: true });

    if (expect.size) for (const n of [...el.children]) onAdded(n);
  };

  K.fbDetach = function (back) {
    const el = box;
    const set = own;
    forget();
    expect.clear();
    byId.clear();
    if (el && set && back && el.isConnected) giveBack(el, set);
  };

  K.fbContainer = () => box;

  K.fbExpect = function (msg, rec) {
    if (!msg || typeof msg !== "object") return;
    const e = { rec, at: Date.now(), node: null, empty: null };
    expect.set(msg, e);
    if (rec && rec.id) byId.set(rec.id, e);
    S.expected++;
  };
  function drop(msg, e) {
    expect.delete(msg);
    if (e.rec && e.rec.id && byId.get(e.rec.id) === e) byId.delete(e.rec.id);
  }

  K.fbSweep = function () {
    const edge = Date.now() - EXPIRE_MS;
    for (const [m, e] of expect) {
      if (e.node) continue;
      if (e.empty && own && e.empty.parentNode === box && !isEmpty(e.empty) && e.rec && !e.rec.dead) {
        take(e, e.empty);
        continue;
      }
      if (e.at < edge) {
        drop(m, e);
        S.expired++;
        if (e.rec && !e.rec.dead && !(e.rec.el && e.rec.el.childNodes.length))
          CPX.safely("list:fallbackExpired", () => K.onFallbackExpired(e.rec));
      }
    }
  };
  K.fbPending = () => {
    let n = 0;
    for (const e of expect.values()) if (!e.node) n++;
    return n;
  };

  K.fbNodesByMsg = function () {
    const out = new Map();
    if (!box) return out;
    for (const n of box.children) {
      if (own.has(n) || isEmpty(n)) continue;
      const m = anyMsgOf(n);
      if (m) out.set(m, n);
    }
    return out;
  };

  K.fbAdopt = function (node, rec) {
    if (!node || !own || own.has(node) || !rec || !rec.msg) return false;
    const e = { rec, at: Date.now(), node: null, empty: null };
    expect.set(rec.msg, e);
    if (rec.id) byId.set(rec.id, e);
    take(e, node);
    return true;
  };

  K.fbRelease = function (rec) {
    if (!rec || !rec.msg) return;
    const e = expect.get(rec.msg);
    if (e && e.rec === rec) drop(rec.msg, e);
  };
}
