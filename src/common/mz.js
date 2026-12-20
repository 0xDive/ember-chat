export default function commonMz(CPX) {
  CPX.mz = (() => {
    const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    const reduced = () => !!(mq && mq.matches);
    let off = false;
    const still = () => off || reduced();
    function restart(el, name) {
      el.classList.add(name);
    }
    return {
      reduced,
      off: () => off,
      setOff(v) {
        off = !!v;
        if (typeof document !== "undefined" && document.documentElement)
          document.documentElement.classList.toggle("cpx-no-appear", off);
      },
      in(el) {
        if (!el) return;
        el._cpxMzOut = null;
        el.classList.remove("cpx-mz-out");
        if (still()) return;
        const tok = (el._cpxMzIn = {});
        restart(el, "cpx-mz-in");
        setTimeout(() => el._cpxMzIn === tok && el.classList.remove("cpx-mz-in"), 130);
      },
      out(el, done) {
        if (!el) return done && done();
        el._cpxMzIn = null;
        el.classList.remove("cpx-mz-in");
        if (still() || !el.isConnected) return done && done();
        const tok = (el._cpxMzOut = {});
        restart(el, "cpx-mz-out");
        setTimeout(() => {
          if (el._cpxMzOut !== tok) return;
          el.classList.remove("cpx-mz-out");
          if (done) done();
        }, 95);
      },
      tap() {},
    };
  })();

  CPX.mzj = (() => {
    const hash = (s) => {
      let h = 2166136261;
      for (const ch of String(s || "")) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
      return h >>> 0;
    };
    return {
      hash,
      poly: () => null,
      attach(el) {
        el.classList.add("cpx-mzj");
      },
      detach() {},
      reshape() {},
    };
  })();
}
