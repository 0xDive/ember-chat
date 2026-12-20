export default function commonCore(CPX) {
  (() => {
    const RING_MAX = 500;
    const ring = [];

    function fmt(a) {
      if (a instanceof Error) return a.name + ": " + a.message;
      if (typeof a === "string") return a;
      try {
        return JSON.stringify(a);
      } catch (_) {
        return String(a);
      }
    }

    function push(level, scope, args) {
      const entry = { t: Date.now(), level, scope, msg: args.map(fmt).join(" ").slice(0, 2000) };
      ring.push(entry);
      if (ring.length > RING_MAX) ring.shift();
      const tag = "[C+ " + scope + "]";
      if (level === "error") console.error(tag, ...args);
      else if (level === "warn") console.warn(tag, ...args);
      else if (level === "info") console.debug(tag, ...args);
    }

    CPX.log = function (scope) {
      return {
        debug: (...a) => push("debug", scope, a),
        info: (...a) => push("info", scope, a),
        warn: (...a) => push("warn", scope, a),
        error: (...a) => push("error", scope, a),
      };
    };
    CPX.log.ring = () => ring.slice();
  })();

  (() => {
    const seen = new Map();
    const log = CPX.log("guard");

    CPX.report = function (scope, err) {
      const key = scope + "|" + (err && err.message);
      const n = (seen.get(key) || 0) + 1;
      seen.set(key, n);
      if (seen.size > 500) seen.clear();
      if (n === 1 || n === 100 || n === 10000) {
        log.error(
          scope + (n > 1 ? " (×" + n + ")" : ""),
          err && err.stack ? err.stack.split("\n").slice(0, 4).join(" | ") : err,
        );
      }
    };

    CPX.guard = function (scope, fn) {
      return function (...args) {
        try {
          const r = fn.apply(this, args);
          if (r && typeof r.then === "function") return r.catch((e) => CPX.report(scope, e));
          return r;
        } catch (e) {
          CPX.report(scope, e);
          return undefined;
        }
      };
    };

    CPX.safely = function (scope, fn) {
      return CPX.guard(scope, fn)();
    };
  })();

  CPX.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  CPX.debounce = function (fn, ms) {
    let t = 0;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  };

  CPX.throttle = function (fn, ms) {
    let last = 0;
    let t = 0;
    let pendingArgs = null;
    return function (...args) {
      const now = Date.now();
      const left = last + ms - now;
      if (left <= 0) {
        last = now;
        fn.apply(this, args);
      } else {
        pendingArgs = args;
        if (!t) {
          t = setTimeout(() => {
            t = 0;
            last = Date.now();
            const a = pendingArgs;
            pendingArgs = null;
            fn.apply(this, a);
          }, left);
        }
      }
    };
  };

  CPX.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  CPX.LRU = class {
    constructor(max) {
      this.max = max;
      this.map = new Map();
    }
    get(k) {
      if (!this.map.has(k)) return undefined;
      const v = this.map.get(k);
      this.map.delete(k);
      this.map.set(k, v);
      return v;
    }
    has(k) {
      return this.map.has(k);
    }
    set(k, v) {
      if (this.map.has(k)) this.map.delete(k);
      this.map.set(k, v);
      if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
      return this;
    }
    delete(k) {
      return this.map.delete(k);
    }
    clear() {
      this.map.clear();
    }
    get size() {
      return this.map.size;
    }
  };
}
