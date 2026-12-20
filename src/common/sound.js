export default function commonSound(CPX) {
  CPX.sound = (() => {
    const C = typeof AudioContext === "function" ? AudioContext : null;
    const NOTES = [
      [1318.51, 0, 0.4, 0.8],
      [1975.53, 0.085, 0.3, 0.65],
    ];
    let ac = null;
    let main = null;
    let idleT = 0;

    function graph(a) {
      const out = a.createGain();
      out.gain.value = 0.9;
      const clip = a.createWaveShaper();
      const N = 2049;
      const curve = new Float32Array(N);
      for (let i = 0; i < N; i++) curve[i] = Math.tanh((i / (N - 1)) * 2 - 1);
      clip.curve = curve;
      clip.oversample = "2x";
      out.connect(clip);
      clip.connect(a.destination);
      if (a.createConvolver) {
        const sr = a.sampleRate;
        const len = Math.floor(sr * 0.45);
        const ir = a.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
          const d = ir.getChannelData(c);
          let lp = 0;
          for (let i = 0; i < len; i++) {
            const t = i / sr;
            lp += (Math.random() * 2 - 1 - lp) * 0.3;
            d[i] = lp * Math.exp(-t / 0.07) * Math.min(1, t / 0.006);
          }
        }
        const cv = a.createConvolver();
        const wet = a.createGain();
        cv.buffer = ir;
        wet.gain.value = 0.6;
        out.connect(cv);
        cv.connect(wet);
        wet.connect(clip);
      }
      const len = Math.floor(a.sampleRate * 0.012);
      const noise = a.createBuffer(1, len, a.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      return { out, noise };
    }

    function tink(a, g, t, hz, gain, bright, vol) {
      const bus = a.createGain();
      bus.gain.value = gain * vol;
      bus.connect(g.out);
      for (const [ratio, amp, dur] of [
        [1, 1, 0.36],
        [2.76, 0.3 * bright, 0.16],
        [5.4, 0.13 * bright, 0.09],
        [8.93, 0.05 * bright, 0.05],
      ]) {
        if (hz * ratio > a.sampleRate * 0.45) continue;
        const osc = a.createOscillator();
        const env = a.createGain();
        osc.frequency.value = hz * ratio;
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(amp, t + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.003 + dur);
        osc.connect(env);
        env.connect(bus);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      }
      const ns = a.createBufferSource();
      const hp = a.createBiquadFilter();
      const ng = a.createGain();
      ns.buffer = g.noise;
      hp.type = "highpass";
      hp.frequency.value = 5200;
      ng.gain.value = 0.09 * bright;
      ns.connect(hp);
      hp.connect(ng);
      ng.connect(bus);
      ns.start(t);
    }

    function draw(a, t, g, vol) {
      g = g || graph(a);
      const v = vol == null ? 1 : Math.max(0, Math.min(1, vol));
      for (const [hz, dt, gain, bright] of NOTES) tink(a, g, t + dt, hz, gain, bright, v);
    }

    function ctx() {
      if (!C) return null;
      if (!ac) {
        try {
          ac = new C();
          main = graph(ac);
        } catch (_) {
          ac = null;
          return null;
        }
      }
      return ac;
    }
    function sleepAfter(ms) {
      clearTimeout(idleT);
      idleT = setTimeout(() => ac && ac.state === "running" && ac.suspend().catch(() => {}), ms);
    }

    function run(fn, ms) {
      const a = ctx();
      if (!a) return false;
      const go = () => {
        fn(a);
        sleepAfter(ms);
      };
      if (a.state === "running") {
        go();
        return true;
      }
      const at = performance.now();
      a.resume().then(
        () => a.state === "running" && performance.now() - at < 400 && go(),
        () => {},
      );
      return true;
    }

    return {
      glass: (vol) => (vol === 0 ? false : run((a) => draw(a, a.currentTime + 0.01, main, vol), 3000)),
      play: (buf, vol) =>
        !!buf &&
        vol !== 0 &&
        run(
          (a) => {
            const s = a.createBufferSource();
            s.buffer = buf;
            if (vol == null || vol >= 1) s.connect(a.destination);
            else {
              const g = a.createGain();
              g.gain.value = Math.max(0, vol);
              s.connect(g);
              g.connect(a.destination);
            }
            s.start();
          },
          Math.max(3000, buf.duration * 1000 + 500),
        ),
      decode(ab) {
        const a = ctx();
        return a ? a.decodeAudioData(ab.slice(0)) : Promise.reject(new Error("нет звука"));
      },
      toB64(ab) {
        const u = new Uint8Array(ab);
        let s = "";
        for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        return btoa(s);
      },
      fromB64(b64) {
        const s = atob(b64);
        const u = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
        return u.buffer;
      },
      unlock() {
        const a = ctx();
        if (a && a.state !== "running")
          a.resume().then(
            () => sleepAfter(3000),
            () => {},
          );
      },
      _draw: draw,
    };
  })();
}
