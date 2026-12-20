export default function commonEmitter(CPX) {
  CPX.Emitter = class {
    constructor() {
      this._h = new Map();
    }

    on(name, fn) {
      let set = this._h.get(name);
      if (!set) this._h.set(name, (set = new Set()));
      set.add(fn);
      return () => this.off(name, fn);
    }

    once(name, fn) {
      const off = this.on(name, (...a) => {
        off();
        fn(...a);
      });
      return off;
    }

    off(name, fn) {
      const set = this._h.get(name);
      if (set) {
        set.delete(fn);
        if (!set.size) this._h.delete(name);
      }
    }

    emit(name, ...args) {
      const set = this._h.get(name);
      if (!set) return;
      for (const fn of [...set]) {
        try {
          fn(...args);
        } catch (e) {
          CPX.report("emit:" + name, e);
        }
      }
    }
  };
}
