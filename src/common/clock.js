export default function commonClock(CPX) {
  CPX.clock = (() => {
    const WINDOW = 10 * 60000;
    const JUMP = 2000;
    const NOTIFY = 250;
    const ev = new CPX.Emitter();
    const perf =
      typeof performance === "object" && performance && typeof performance.now === "function" ? performance : null;
    const base = () => (perf ? Date.now() - perf.now() : 0);
    let samples = [];
    let est = null;
    let hinted = null;
    let anchor = base();
    let told = 0;
    let resets = 0;

    function recompute() {
      est = null;
      for (const s of samples) if (est == null || s[1] > est) est = s[1];
    }

    function checkJump() {
      if (!perf) return;
      const b = base();
      if (Math.abs(b - anchor) <= JUMP) return;
      anchor = b;
      if (!samples.length && hinted == null) return;
      samples = [];
      est = null;
      hinted = null;
      resets++;
      announce(true);
    }

    function offset() {
      checkJump();
      if (samples.length && samples[0][0] < Date.now() - WINDOW) {
        const lim = Date.now() - WINDOW;
        while (samples.length && samples[0][0] < lim) samples.shift();
        recompute();
      }
      if (est != null) return est;
      return hinted != null ? hinted : 0;
    }

    function announce(force) {
      const o = offset();
      if (!force && Math.abs(o - told) < NOTIFY) return;
      told = o;
      ev.emit("change", o);
    }

    function sample(serverMs, recvAt) {
      if (!(serverMs > 1e12) || !(recvAt > 1e12)) return;
      checkJump();
      const v = serverMs - recvAt;
      if (!Number.isFinite(v)) return;
      const last = samples[samples.length - 1];
      if (last && recvAt - last[0] < 1000) {
        if (v > last[1]) last[1] = v;
      } else samples.push([recvAt, v]);
      if (est == null || v > est) est = v;
      if (samples.length > 1200) {
        samples.shift();
        recompute();
      }
      announce(false);
    }

    return {
      now: () => Date.now() + offset(),
      toLocal: (ms) => (ms > 0 ? ms - offset() : ms),
      offset,
      sample,
      hint(o) {
        checkJump();
        hinted = Number.isFinite(o) ? o : null;
        announce(false);
      },
      on: (fn) => ev.on("change", fn),
      state: () => ({
        offset: Math.round(offset()),
        own: est != null,
        samples: samples.length,
        hinted: hinted != null ? Math.round(hinted) : null,
        resets,
      }),
    };
  })();
}
