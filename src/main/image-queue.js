export default function installImageQueue(CPX) {
  CPX.imgRoute = (() => {
    const log = CPX.log("image-queue");
    const CDN_RE = /^https:\/\/cdn\.7tv\.app\//;
    const DIRECT_WAIT = 30000;
    const RETRY_MS = 3000;
    const D_START = 16;
    const D_MIN = 6;
    const D_MAX = 48;
    const D_FAST = 1000;
    const D_SLOW = 4000;
    const D_STALL = 8000;
    const SLOW_HITS = 3;
    const SLOW_WIN = 30000;
    const SLOW_MS = 15 * 60000;
    const D_QMAX = 1500;
    const GONE_MS = 2000;
    const PARK_MAX = 400;
    const PARK_MS = 10 * 60000;
    const stats = {
      direct: 0,
      cached: 0,
      retry: 0,
      dead: 0,
      parked: 0,
      unparked: 0,
      dQueued: 0,
      dQueueMax: 0,
      slow: 0,
      paused: 0,
      timeouts: 0,
      linger: 0,
      dropped: 0,
    };
    const okDirect = new CPX.LRU(5000);
    const slowNow = () => Date.now() < D.slowUntil;
    const isCdn = (url) => typeof url === "string" && CDN_RE.test(url);
    const qLen = (qs) => qs[0].length + qs[1].length + qs[2].length;

    function nextOf(qs) {
      for (const q of qs) {
        while (q.length) {
          const job = q.shift();
          if (!job.cancelled) return job;
        }
      }
      return null;
    }
    const D = {
      q: [[], [], []],
      busy: 0,
      linger: 0,
      live: [0, 0, 0],
      max: D_START,
      lastAdj: 0,
      lastDone: 0,
      busyFrom: 0,
      hits: [],
      slowUntil: 0,
      slowWhy: "",
    };
    function dEnqueue(job) {
      D.q[job.prio].push(job);
      stats.dQueued++;

      while (qLen(D.q) > D_QMAX) {
        const old = (D.q[2].length ? D.q[2] : D.q[1].length ? D.q[1] : D.q[0]).shift();
        if (old.cancelled) continue;
        stats.dropped++;
        old.retried = true;
        old.why = "timeout";
        result(old, false);
      }
      if (qLen(D.q) > stats.dQueueMax) stats.dQueueMax = qLen(D.q);
      dPump();
    }
    function dPump() {
      while (D.busy < D.max && D.busy + D.linger < D_MAX) {
        const job = nextOf(D.q);
        if (!job) return;
        if (gone(job)) {
          park(job, () => dEnqueue(job));
          continue;
        }

        if (CPX.imgGate && CPX.imgGate.paused && CPX.imgGate.paused(job.one)) {
          stats.paused++;
          job.why = "paused";
          result(job, false);
          continue;
        }
        if (!D.busy) D.busyFrom = Date.now();
        D.busy++;
        D.live[job.prio]++;
        job.dslot = true;
        job.dAt = Date.now();
        go(job);
        stallWatch();
      }
    }
    function dRelease(job, ok) {
      if (job.linger) {
        job.linger = false;
        D.linger = Math.max(0, D.linger - 1);
      }
      if (!job.dslot) {
        if (ok) D.lastDone = Date.now();
        dPump();
        return;
      }
      job.dslot = false;
      D.busy = Math.max(0, D.busy - 1);
      D.live[job.prio] = Math.max(0, D.live[job.prio] - 1);
      if (ok) adapt(Date.now() - job.dAt);
      dPump();
    }

    function adapt(ms) {
      const now = Date.now();
      D.lastDone = now;
      if (ms < D_FAST) {
        D.max = Math.min(D_MAX, D.max + 1);
        return;
      }
      if (ms <= D_SLOW) return;
      if (D.max <= D_MIN) {
        D.hits = D.hits.filter((t) => now - t < SLOW_WIN);
        D.hits.push(now);
        if (D.hits.length >= SLOW_HITS) markSlow("на дне очереди картинки дольше " + D_SLOW / 1000 + " с");
      } else if (now - D.lastAdj > 1000) {
        D.max = Math.max(D_MIN, Math.floor(D.max / 2));
        D.lastAdj = now;
      }
    }

    function dLinger(job) {
      if (!job.dslot) return;
      job.dslot = false;
      job.linger = true;
      D.busy = Math.max(0, D.busy - 1);
      D.live[job.prio] = Math.max(0, D.live[job.prio] - 1);
      D.linger++;
      stats.linger++;
      dPump();
    }

    let stallT = 0;
    function stallWatch() {
      if (stallT) return;
      stallT = setInterval(
        CPX.guard("image-queue:stall", () => {
          if (!D.busy && !qLen(D.q)) {
            clearInterval(stallT);
            stallT = 0;
            return;
          }
          const now = Date.now();
          if (D.busy >= 3 && now - Math.max(D.lastDone, D.busyFrom) > D_STALL) {
            D.busyFrom = now;

            D.max = D_MIN;
            markSlow(D_STALL / 1000 + " с не пришло ничего");
          }
        }),
        2000,
      );
    }
    function markSlow(why) {
      const was = slowNow();
      D.slowUntil = Date.now() + SLOW_MS;
      D.slowWhy = why;
      D.hits.length = 0;
      if (was) return;
      stats.slow++;
      log.info("Медленная загрузка 7TV", why);
      for (const q of [D.q[1], D.q[2]]) for (const job of q.splice(0)) cancel(job.im);
    }

    const placeOf = (job) => job.opts.anchor || (job.detached ? null : job.im);
    const gone = (job) => {
      const el = placeOf(job);
      return !!el && !el.isConnected && Date.now() - job.born > GONE_MS;
    };

    const parked = new Map();
    let parkT = 0;
    function park(job, resume) {
      parked.delete(job);
      parked.set(job, resume);
      job.parkedAt = Date.now();
      stats.parked++;
      if (parked.size > PARK_MAX) parked.delete(parked.keys().next().value);
      if (!parkT) parkT = setInterval(CPX.guard("image-queue:unpark", unpark), 1000);
    }
    function unpark() {
      const now = Date.now();
      for (const [job, resume] of parked) {
        const el = placeOf(job);
        if (!el || el.isConnected) {
          parked.delete(job);
          job.born = now;
          stats.unparked++;
          resume();
        } else if (now - job.parkedAt > PARK_MS) {
          parked.delete(job);
        }
      }
      if (!parked.size) {
        clearInterval(parkT);
        parkT = 0;
      }
    }

    const jobOf = new WeakMap();
    function start(im, one, srcset, opts) {
      const prio = Math.max(0, Math.min(2, Math.floor(Number(opts && opts.prio)) || 0));
      const job = {
        im,
        one,
        srcset: srcset || "",
        opts: opts || {},
        retried: false,
        t: 0,
        dslot: false,
        token: 0,
        born: Date.now(),
        detached: !!(opts && opts.detached),
        cached: false,
        prio,
        why: "",
      };
      jobOf.set(im, job);
      attempt(job);
    }

    function cancel(im) {
      const job = im && jobOf.get(im);
      if (!job) return false;
      jobOf.delete(im);
      job.cancelled = true;
      job.token++;
      clearTimeout(job.t);
      clearTimeout(job.ts);
      job.detach?.();
      parked.delete(job);
      for (const q of D.q) {
        const qi = q.indexOf(job);
        if (qi >= 0) q.splice(qi, 1);
      }
      dRelease(job, false);
      try {
        im.removeAttribute("srcset");
        im.removeAttribute("src");
      } catch (_) {}
      return true;
    }

    function attempt(job) {
      if (job.cancelled) return;
      job.cached = false;
      job.src = job.retried ? job.one + (job.one.indexOf("?") < 0 ? "?" : "&") + "cpxr=1" : job.one;
      job.set = job.retried ? "" : job.srcset;

      if (!job.retried && okDirect.has(job.one)) {
        job.cached = true;
        return go(job);
      }
      dEnqueue(job);
    }

    function go(job) {
      const im = job.im;
      const my = ++job.token;
      const done = (ok) => {
        if (my !== job.token) return;
        job.token++;
        clearTimeout(job.t);
        clearTimeout(job.ts);
        job.detach();
        job.why = ok ? "" : "error";
        dRelease(job, ok && !job.cached);
        result(job, ok);
      };
      const onLoad = () => done(true);
      const onErr = () => done(false);
      job.detach = () => {
        im.removeEventListener("load", onLoad);
        im.removeEventListener("error", onErr);
        job.detach = null;
      };
      im.addEventListener("load", onLoad);
      im.addEventListener("error", onErr);
      if (job.dslot) job.ts = setTimeout(() => my === job.token && dLinger(job), D_STALL);
      job.t = setTimeout(() => {
        stats.timeouts++;
        dRelease(job, false);
      }, DIRECT_WAIT);
      if (job.set) im.srcset = job.set;
      else im.removeAttribute("srcset");
      im.src = job.src;

      if (im.complete && im.naturalWidth > 0) job.cached = true;
    }

    function result(job, ok) {
      if (ok) {
        stats.direct++;
        if (job.cached) stats.cached++;
        okDirect.set(job.one, 1);
        if (job.opts.onLoad) CPX.safely("image:load", () => job.opts.onLoad(job.src));
        return;
      }
      if (job.why === "error" && CPX.imgGate) CPX.imgGate.fail(job.one);
      if (!job.retried) {
        job.retried = true;
        stats.retry++;
        const again = () => attempt(job);
        setTimeout(() => {
          if (!job.cancelled) gone(job) ? park(job, again) : again();
        }, RETRY_MS);
        return;
      }
      stats.dead++;
      if (job.opts.onDead) CPX.safely("image:dead", () => job.opts.onDead(job.why || "error"));
    }
    function load(im, one, srcset, onDead, opts) {
      if (!im || !isCdn(one)) return false;
      const o = opts || {};
      start(im, one, srcset, { onDead, anchor: o.anchor || null, detached: !!o.detached, prio: o.prio || 0 });
      return true;
    }

    function preload(url, cb) {
      if (!isCdn(url)) return false;
      const im = new Image();
      im.decoding = "async";
      start(im, url, "", { detached: true, prio: 0, onLoad: (src) => cb(src), onDead: (why) => cb(null, why) });
      return true;
    }

    function pending(prio) {
      const top = Math.min(2, prio | 0);
      let n = 0;
      for (let p = 0; p <= top; p++) n += D.q[p].length + D.live[p];
      return n;
    }
    CPX.boot.add(
      "image-queue",
      () => {
        if (CPX.list) CPX.list.on("detach", () => parked.clear());
      },
      64,
    );
    CPX.diag.add("images", () => ({
      busy: D.busy,
      max: D.max,
      queue: qLen(D.q),
      parked: parked.size,
      stats: { ...stats },
    }));
    return { load, preload, cancel, slow: slowNow, handles: isCdn, pending };
  })();
}
