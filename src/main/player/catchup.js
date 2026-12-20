export default function mainPlayerCatchup(CPX) {
  CPX.catchup = (() => {
    const log = CPX.log("catchup");
    const TICK = 500;
    const TICK_RUN = 250;
    const LATE_MS = 3000;
    const MAX_CAP = 5;
    const NATIVE_T = 3;
    const EDGE = 1;

    const STABLE_MS = 30000;
    const ON_MIN = 0.5;
    const OFF_OVER = 0.25;
    const AUTO_MIN = 1.5;
    const AUTO_MAX = 2.5;
    const BASE_WIN = 30000;
    const BASE_WARM = 30000;

    const GAP_WIN = 300000;
    const GAP_MIN = 0.75;
    const GAP_OUT = 6;
    const GAP_PAD = 0.9;
    const DL_NORM = 0.4;
    const DL_WIN = 30000;
    const START_WARM = 10000;
    const SEEK_WARM = 4000;
    const PLAY_WARM = 3000;
    const STALL_SEEK_MS = 300;
    const STALL_MIN = 0.15;
    const SEEK_QUIET = 1500;
    const STALL_WIN = 600000;

    const BUF_HARD = 0.8;
    const BUF_RESUME = 0.4;
    const BUF_ON = 1.3;
    const WAIT_SHOW_MS = 800;
    const WAIT_GIVEUP = 15000;

    const GECKO = /\bGecko\/\d/.test(navigator.userAgent) && /\bFirefox\/\d/.test(navigator.userAgent);
    const GECKO_VER = GECKO ? Number((/\bFirefox\/(\d+)/.exec(navigator.userAgent) || [])[1]) || 0 : 0;
    const SYNC_BUG = GECKO_VER > 0 && GECKO_VER < 157;
    const HOLD_RATE = 1.01;
    const REALIGN_DEBT = 2;
    const REALIGN_DELAY_MS = 1500;
    const REALIGN_MIN_BUF = 1.0;

    const REALIGN_CALM_MS = 30000;
    const REALIGN_DEBT_MAX = 4;
    const SAMPLES = 5;
    const JUMP = 2.0;
    const DONE_MS = 1800;
    const SEEK_MARGIN = 0.3;
    const ETA_SLACK = 5;
    const ETA_GROW = 10;

    CPX.i18n.add({
      ru: {
        "catchup.title": "Догоняем эфир",
        "catchup.done": "В эфире",
        "catchup.wait": "Ждём запас видео",
        "catchup.lat": "Задержка",
        "catchup.target": "Цель",
        "catchup.buf": "Запас видео",
        "catchup.sec": "{n} с",
        "catchup.jump": "Щёлкните — сразу к эфиру",
        "catchup.tipWait": "Мало запаса видео ({buf} с) — ускорение на паузе, чтобы не было подвисаний",
      },
      en: {
        "catchup.title": "Catching up to live",
        "catchup.done": "Live",
        "catchup.wait": "Waiting for buffer",
        "catchup.lat": "Delay",
        "catchup.target": "Target",
        "catchup.buf": "Buffer",
        "catchup.sec": "{n} s",
        "catchup.jump": "Click to jump to live",
        "catchup.tipWait": "Low buffer ({buf} s) — speed-up paused to avoid stalls",
      },
    });

    const S = {
      video: null,
      timer: 0,
      samples: [],
      lastL: null,
      active: false,
      mode: "native",
      rate: 1,
      held: null,
      listen: false,
      ivsWant: 1,
      ownEp: false,
      T: null,
      netEnd: null,
      netAt: 0,
      gaps: [],
      baseHist: [],
      dlHist: [],
      dl: null,
      base: null,
      waitSince: 0,
      debt: 0,
      prevReal: 1,
      realignAt: 0,
      stallAt: 0,
      lastStall: 0,
      stallTimes: [],
      seekAt: 0,
      playSince: 0,
      warmMs: START_WARM,
      reason: "",
      eta: 0,
      shownEta: 0,
      anchor: {},
      L: null,
      B: null,
      loopAt: 0,
      gap: 0,
      stats: {
        starts: 0,
        done: 0,
        bufPauses: 0,
        giveups: 0,
        stalls: 0,
        held: 0,
        retaken: 0,
        blocked: 0,
        signals: 0,
        realigns: 0,
        own: 0,
        gaps: 0,
      },
    };

    const protoRate = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate");
    const setReal = (v, r) => protoRate && protoRate.set.call(v, r);
    const getReal = (v) => (protoRate ? protoRate.get.call(v) : v.playbackRate);

    const on = () => !!CPX.settings.get("player.catchup");
    const syncFix = () => CPX.settings.get("player.catchupSyncFix") === true;
    const syncBug = () => SYNC_BUG;

    const pinned = () => syncBug() && syncFix();

    const speed = () =>
      Math.min(MAX_CAP, Math.max(1.05, Number(CPX.settings.get("player.catchupMaxRate")) || CPX.CATCHUP_SAFE || 1.1));

    function nativeCatchup(mp) {
      let m;
      try {
        m = mp && mp.core && mp.core.state ? mp.core.state.catchUpMode : undefined;
      } catch (_) {
        return true;
      }
      return m == null || m === "" || m === "SpeedUp";
    }

    function install(h) {
      const set = function (x) {
        S.stats.blocked++;
        if (this._enhancerAllowRateChange) return;
        const n = Number(x);
        if (n > 1.001 && !(S.ivsWant > 1.001)) S.stats.signals++;
        S.ivsWant = n;
      };
      Object.defineProperty(h.video, "playbackRate", {
        configurable: true,
        get() {
          return getReal(this);
        },
        set,
      });
      h.set = set;
    }

    function hold(v) {
      const cur = S.held;
      if (cur && cur.video === v) {
        const d = Object.getOwnPropertyDescriptor(v, "playbackRate");
        if (d && d.set === cur.set) return false;
        try {
          install(cur);
          S.stats.retaken++;
          return true;
        } catch (e) {
          log.debug("свойство скорости не вернуть:", e && e.message);
          return false;
        }
      }
      release();
      const h = { video: v };
      try {
        install(h);
        S.held = h;
        S.stats.held++;
      } catch (e) {
        log.debug("свойство скорости не поставить:", e && e.message);
      }
      return false;
    }

    function release() {
      const h = S.held;
      if (!h) return;
      S.held = null;
      try {
        delete h.video.playbackRate;
        if (h.video.isConnected) setReal(h.video, 1);
      } catch (_) {}
    }

    function listen(v) {
      if (S.listen && S.held && S.held.video === v) return true;
      if (!S.held || S.held.video !== v) {
        const real = getReal(v);
        S.ivsWant = real > 1.001 ? real : 1;
        hold(v);
      }
      S.listen = !!S.held;
      return S.listen;
    }

    function setRate(r) {
      const v = S.video;
      if (!v) return;
      if (r === 1) {
        if (S.held && (S.listen || pinned())) {
          if (pinned()) S.held.pin = true;
          if (Math.abs(getReal(v) - 1) > 1e-9) setReal(v, 1);
        } else if (S.held) release();
        else if (Math.abs(getReal(v) - 1) > 0.001 && S.rate !== 1) setReal(v, 1);
        S.rate = 1;
        return;
      }
      hold(v);
      if (!S.held) return;
      setReal(v, r);
      S.rate = r;
    }

    function median(a) {
      const s = a.slice().sort((x, y) => x - y);
      return s[s.length >> 1];
    }

    function idle(reason) {
      S.reason = reason;
      S.samples = [];
      S.lastL = null;
      S.anchor = {};
      S.waitSince = 0;
      S.listen = false;
      if (S.active) finish(false);
      else setRate(1);
    }

    function finish(caught) {
      S.active = false;
      S.ownEp = false;
      S.waitSince = 0;
      setRate(1);
      S.eta = 0;
      if (caught) {
        S.stats.done++;
        notice("done");
      } else notice(null);
    }

    function begin(now) {
      S.active = true;
      S.startedAt = now;
      S.stats.starts++;
      S.shownEta = 0;
    }

    function tick() {
      if (!on()) return idle("выключено");
      if (CPX.route.kind === "popout" || CPX.route.kind === "dashboard") return idle("нет плеера");
      if (document.hidden && S.gap > LATE_MS) return idle("вкладка в фоне, таймеры замедлены");
      const now = Date.now();

      const p = CPX.player.get();
      if (!p || p.video !== S.video) {
        if (S.video) {
          idle("плеер сменился");
          release();
          S.rate = 1;
        }
        watchRate(S.video, false);
        S.video = p ? p.video : null;
        watchRate(S.video, true);
        if (!p) return idle("плеера нет");
      }
      const v = S.video;

      if (S.held && S.held.video === v && hold(v) && S.rate !== 1 && Math.abs(getReal(v) - S.rate) > 0.001)
        setReal(v, S.rate);

      if (pinned() && CPX.player.live()) {
        if (!S.held) {
          hold(v);
          if (S.held) {
            S.held.pin = true;
            if (Math.abs(getReal(v) - 1) > 1e-9) setReal(v, 1);
          }
        }
      } else if (S.held && S.held.pin && !S.active && !S.listen) release();
      const m = CPX.player.read();
      if (!m) return idle("плеер недоступен");
      const st = m.state;
      const L = m.latency;
      const B = m.buffer;

      if (st === "Buffering") stallBegin(now);
      if (st !== "Playing" || v.paused) {
        if (st !== "Buffering") S.netEnd = null;
        return idle("не играет");
      }
      if (S.stallAt) stallEnd(now);

      const ad = CPX.player.adShown();
      if (ad) {
        S.playSince = 0;
        S.warmMs = START_WARM;
      } else if (!S.playSince) S.playSince = now;
      if (document.hidden && v.muted) return idle("вкладка скрыта");
      if (ad) {
        S.netEnd = null;
        return idle("реклама");
      }
      if (!(L > 0 && L < 120) || !(B >= 0)) return idle("нет данных");
      if (!CPX.player.live()) return idle("не эфир");

      if (!m.low) return idle("обычный режим задержки");
      const Lc = fresh("L", L, v, now);

      const vb = videoBuf(v);
      const Bc = vb != null ? vb : fresh("B", B, v, now);
      S.L = Lc;
      S.B = Bc;
      if (vb != null) trackNet(now, v.currentTime + vb);
      trackBase(now, Lc);
      trackDl(now, Lc - Bc);

      if (!S.active && realignDue(v, now) && realign(Bc)) return;
      const mode = nativeCatchup(p.mp) ? "native" : "own";
      if (mode !== S.mode) {
        if (S.active) finish(false);
        S.mode = mode;
        S.samples = [];
        S.lastL = null;
        if (mode === "own") log.info("плеер Twitch не догоняет сам — подстраховка");
      }
      if (mode === "native") follow(v, Lc, Bc, now);
      else {
        S.listen = false;
        if (!S.active && S.held && !S.held.pin) release();
        own(v, Lc, Bc, now);
      }
    }

    function follow(v, Lc, Bc, now) {
      if (!listen(v)) return;
      if (S.ivsWant > 1.001) {
        if (!S.active) {
          if (Bc < BUF_HARD + BUF_RESUME) return void (S.reason = "мало запаса");
          begin(now);
        }
        S.ownEp = false;
        if (guarded(v, Lc, Bc, now)) return;
        run(Lc, NATIVE_T);
        return;
      }

      if (S.active && !S.ownEp) {
        if (!ownAllowed(Lc, Bc, now)) return finish(Lc <= targetNow(now) + OFF_OVER + 1);
        S.ownEp = true;
        S.samples = [Lc, Lc, Lc];
      }
      own(v, Lc, Bc, now);
    }

    function targetNow(now) {
      const t = String(CPX.settings.get("player.catchupTarget") || "auto");
      const n = Number(t);
      const x = S.dl != null ? Math.max(0, S.dl - DL_NORM) : 0;
      let T =
        t !== "auto" && n > 0
          ? n + x
          : S.base != null
            ? Math.min(AUTO_MAX + x, Math.max(AUTO_MIN + x, S.base))
            : AUTO_MAX + x;
      S.gaps = S.gaps.filter((g) => now - g[0] < GAP_WIN);
      for (const g of S.gaps) if (g[2] + GAP_PAD + x > T) T = g[2] + GAP_PAD + x;
      S.T = Math.round(T * 100) / 100;
      return S.T;
    }

    function ownAllowed(Lm, Bc, now) {
      const T = targetNow(now);
      let why = "";
      if (S.stallAt || (S.lastStall && now - S.lastStall < STABLE_MS)) why = "после подвисания";
      else if (now - S.playSince < S.warmMs) why = "начало показа";
      else if (Lm < T + ON_MIN) why = "в норме";
      else if (Bc < BUF_ON) why = "мало запаса";
      if (why) S.reason = why;
      return !why;
    }

    function own(v, Lc, Bc, now) {
      if (S.lastL != null && Math.abs(Lc - S.lastL) > JUMP) S.samples = [];
      S.lastL = Lc;
      S.samples.push(Lc);
      if (S.samples.length > SAMPLES) S.samples.shift();
      if (S.samples.length < 3) {
        if (!S.active) S.reason = "замеры";
        return;
      }
      const Lm = S.active ? Lc : median(S.samples);
      if (!S.active) {
        if (!ownAllowed(Lm, Bc, now)) return;
        begin(now);
        S.ownEp = true;
        S.stats.own++;
      }
      const T = targetNow(now);
      if (Lm <= T + OFF_OVER) return finish(true);
      if (guarded(v, Lc, Bc, now)) return;
      run(Lc, T);
    }

    function trackNet(now, end) {
      if (S.netEnd == null || end < S.netEnd - 0.5) {
        S.netEnd = end;
        S.netAt = now;
        return;
      }
      if (end <= S.netEnd + 0.02) return;
      const gap = (now - S.netAt) / 1000;
      S.netEnd = end;
      S.netAt = now;
      if (gap < GAP_MIN || gap > GAP_OUT) return;
      if (!S.playSince || now - S.playSince < PLAY_WARM || now - S.seekAt < SEEK_QUIET || CPX.player.adShown()) return;
      S.gaps = S.gaps.filter((g) => now - g[0] < GAP_WIN);
      S.gaps.push([
        now,
        gap,
        Math.min(
          gap,
          S.gaps.reduce((m, g) => Math.max(m, g[1]), 0),
        ),
      ]);
      S.stats.gaps++;
      if (S.gaps.length > 400) S.gaps.shift();
    }

    function trackBase(now, Lc) {
      const calm =
        !S.active &&
        S.playSince &&
        now - S.playSince >= BASE_WARM &&
        !S.stallAt &&
        (!S.lastStall || now - S.lastStall >= BASE_WARM);
      if (!calm) {
        S.baseHist = [];
        return;
      }
      S.baseHist.push([now, Lc]);
      while (S.baseHist.length && now - S.baseHist[0][0] > BASE_WIN) S.baseHist.shift();
      if (S.baseHist.length >= 20 && now - S.baseHist[0][0] >= BASE_WIN - 2000) {
        const m = median(S.baseHist.map((x) => x[1]));
        if (S.base == null || m < S.base) S.base = m;
      }
    }

    function trackDl(now, d) {
      S.dlHist.push([now, d]);
      while (S.dlHist.length && now - S.dlHist[0][0] > DL_WIN) S.dlHist.shift();
      if (S.dlHist.length >= 20) S.dl = median(S.dlHist.map((x) => x[1]));
    }

    function guarded(v, Lc, Bc, now) {
      const hard = BUF_HARD + Math.max(0, S.rate - 1) * (TICK_RUN / 1000);
      const low = Bc < (S.waitSince ? hard + BUF_RESUME : hard);
      if (!low && Lc >= EDGE) {
        S.waitSince = 0;
        return false;
      }
      if (!S.waitSince) {
        S.waitSince = now;
        if (low) S.stats.bufPauses++;
      } else if (now - S.waitSince >= WAIT_GIVEUP) {
        S.stats.giveups++;
        finish(false);
        return true;
      }
      const hr = GECKO || syncBug() ? HOLD_RATE : 1;
      if (S.rate !== hr) setRate(hr);
      S.reason = low ? "мало запаса" : "у самого края";
      if (low && now - S.waitSince >= WAIT_SHOW_MS) notice("wait");
      return true;
    }

    function run(Lc, T) {
      const r = Math.round(speed() * 100) / 100;
      if (S.rate !== r) setRate(r);
      S.reason = "догоняем";

      const raw = Math.max(1, Math.round(Math.max(0, Lc - T) / Math.max(0.01, r - 1)));
      const prev = S.shownEta;
      const down = Math.max(1, prev - 1);
      if (!prev || raw > prev + ETA_GROW || raw < down - ETA_SLACK) S.eta = raw;
      else S.eta = raw > down + 1 ? prev : down;
      S.shownEta = S.eta;
      notice("run");
    }

    function fresh(k, val, v, now) {
      const a = S.anchor[k];
      const ct = v.currentTime;
      if (!a || a.val !== val) {
        S.anchor[k] = { val, at: now, ct };
        return val;
      }
      const p = ct - a.ct;
      const dt = (now - a.at) / 1000;
      if (!(p >= 0) || dt > 10) return val;
      return Math.max(0, val + dt - p);
    }

    const onRateG = CPX.guard("catchup:ratechange", (e) => {
      const v = e.currentTarget;
      if (v !== S.video) return;
      const r = getReal(v);
      if (r === 1 && S.prevReal !== 1) {
        S.debt++;
        S.realignAt = Date.now() + REALIGN_DELAY_MS;
      }
      S.prevReal = r;
    });

    const onSeekG = CPX.guard("catchup:seeking", (e) => {
      if (e.currentTarget !== S.video) return;
      const now = Date.now();
      S.debt = 0;
      S.seekAt = now;
      S.playSince = 0;
      S.warmMs = SEEK_WARM;
      if (S.stallAt && now - S.stallAt < STALL_SEEK_MS) S.stallAt = 0;
    });

    const onWaitG = CPX.guard("catchup:waiting", (e) => {
      if (e.currentTarget !== S.video) return;
      if (e.type === "pause") {
        const m = CPX.player.read();
        if (!m || m.state !== "Buffering") return;
      }
      stallBegin(Date.now());
    });
    const onPlayingG = CPX.guard("catchup:playing", (e) => {
      if (e.currentTarget !== S.video) return;
      const now = Date.now();
      if (!S.playSince) S.playSince = now;
      stallEnd(now);
    });

    function stallBegin(now) {
      const v = S.video;
      if (S.stallAt || !v || v.seeking || now - S.seekAt < SEEK_QUIET) return;
      if (!S.playSince || now - S.playSince < PLAY_WARM || CPX.player.adShown()) return;
      S.stallAt = now;
      if (S.active && S.ownEp) finish(false);
    }

    function stallEnd(now) {
      if (!S.stallAt) return;
      const dur = (now - S.stallAt) / 1000;
      S.stallAt = 0;
      if (dur < STALL_MIN || CPX.player.adShown()) return;
      S.stats.stalls++;
      S.lastStall = now;
      S.stallTimes = S.stallTimes.filter((t) => now - t < STALL_WIN);
      S.stallTimes.push(now);
    }

    function watchRate(v, on) {
      if (!v) return;
      const evs = [
        ["ratechange", onRateG],
        ["seeking", onSeekG],
        ["waiting", onWaitG],
        ["pause", onWaitG],
        ["playing", onPlayingG],
      ];
      if (on) {
        S.prevReal = getReal(v);
        S.debt = 0;
        S.playSince = 0;
        S.warmMs = START_WARM;
        S.stallAt = 0;
        S.ivsWant = 1;
        forget();
        for (const [t, f] of evs) v.addEventListener(t, f);
      } else for (const [t, f] of evs) v.removeEventListener(t, f);
    }

    function forget() {
      S.base = null;
      S.baseHist = [];
      S.dlHist = [];
      S.dl = null;
      S.gaps = [];
      S.netEnd = null;
      S.ownEp = false;
    }

    function realignDue(v, now) {
      if (!syncBug() || !syncFix() || !S.debt) return false;
      if (v.muted || v.volume === 0) {
        S.debt = 0;
        return false;
      }
      if (S.debt < REALIGN_DEBT || now < S.realignAt || Math.abs(getReal(v) - 1) > 1e-9) return false;
      return now - S.lastStall >= REALIGN_CALM_MS || S.debt >= REALIGN_DEBT_MAX;
    }

    function realign(Bc) {
      if (!(Bc >= REALIGN_MIN_BUF)) return false;
      const p = CPX.player.get();
      const mp = p && p.mp;
      if (!mp || typeof mp.seekTo !== "function" || typeof mp.getPosition !== "function") {
        S.debt = 0;
        return false;
      }
      try {
        S.seekAt = Date.now();
        mp.seekTo(mp.getPosition());
      } catch (_) {
        return false;
      }
      S.debt = 0;
      S.stats.realigns++;
      S.samples = [];
      S.lastL = null;
      S.anchor = {};
      log.info("звук выровнен перемоткой (рассинхрон Firefox после смены скорости)");
      return true;
    }

    function videoBuf(v) {
      try {
        const b = v.buffered;
        const t = v.currentTime;
        for (let i = b.length - 1; i >= 0; i--) if (b.start(i) <= t + 0.25 && b.end(i) >= t) return b.end(i) - t;
      } catch (_) {}
      return null;
    }

    function jumpToLive() {
      const p = CPX.player.get();
      const mp = p && p.mp;
      if (!mp || typeof mp.seekTo !== "function" || typeof mp.getPosition !== "function") return;
      const lag = (S.L || 0) - (S.T || NATIVE_T) - SEEK_MARGIN;
      if (!(lag > 0.5)) return;
      try {
        S.seekAt = Date.now();
        mp.seekTo(mp.getPosition() + Math.min(lag, Math.max(0, (S.B || 0) - 0.5)));
      } catch (_) {}
      S.samples = [];
      S.lastL = null;
      S.shownEta = 0;
    }

    const MORPH = (() => {
      const a = CPX.glyphs.ff;
      const b = CPX.glyphs.done;
      const diff = [];
      for (let y = 0; y < a.length; y++)
        for (let x = 0; x < a[y].length; x++) if (a[y][x] !== b[y][x]) diff.push([x, y]);

      const order = diff.map((_, i) => diff[(i * 7) % diff.length]);
      const frames = [];
      for (let k = 1; k <= 3; k++) {
        const rows = a.map((r) => r.split(""));
        for (const [x, y] of order.slice(0, Math.round((diff.length * k) / 3))) rows[y][x] = b[y][x];
        const name = "cuMorph" + k;
        CPX.glyphs[name] = rows.map((r) => r.join(""));
        frames.push(name);
      }
      return frames;
    })();
    const ICON = (name) => CPX.glyph(name, 14, { cell: 2 });
    const MORPH_MS = 55;
    const N = {
      el: null,
      row: null,
      icon: null,
      text: null,
      title: null,
      rate: null,
      eta: null,
      phase: null,
      doneT: 0,
      morphT: 0,
      tip: false,
    };

    function noticeEl() {
      if (N.row && N.row.isConnected) return N.el;
      const box =
        S.video &&
        (S.video.closest(".video-player__container") || S.video.closest(".video-player") || S.video.parentElement);
      if (!box) return null;
      if (!N.el) {
        N.icon = CPX.el("span", { class: "cpx-cu__icon" });
        N.title = CPX.el("span", { class: "cpx-cu__title" });
        N.rate = CPX.el("span", { class: "cpx-cu__rate" });
        N.eta = CPX.el("span", { class: "cpx-cu__eta" });
        N.text = CPX.el("span", { class: "cpx-cu__text" }, [N.title, N.rate, N.eta]);

        N.say = CPX.el("span", { class: "cpx-own cpx-sr", "aria-live": "polite" });
        N.el = CPX.el("button", { type: "button", class: "cpx-own cpx-cu cpx-mz cpx-k2 cpx-t-raised" }, [
          N.icon,
          N.text,
        ]);

        N.row = CPX.el("div", { class: "cpx-own cpx-cu-row" }, [N.el]);
        N.el.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          CPX.safely("catchup:jump", jumpToLive);
        });

        for (const t of ["mousedown", "mouseup", "pointerdown", "pointerup", "dblclick"])
          N.el.addEventListener(t, (e) => e.stopPropagation());

        const on = () => {
          N.tip = true;
          showTip();
        };
        const off = () => {
          N.tip = false;
          if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
        };
        N.el.addEventListener("mouseenter", on);
        N.el.addEventListener("focus", on);
        N.el.addEventListener("mouseleave", off);
        N.el.addEventListener("blur", off);
      }
      box.appendChild(N.row);
      if (N.say.parentNode !== box) box.appendChild(N.say);
      return N.el;
    }

    const fmtRate = (r) => (CPX.i18n.lang === "ru" ? r.toFixed(2).replace(".", ",") : r.toFixed(2)) + "×";
    const fmtSec = (x) =>
      CPX.i18n.lang === "ru"
        ? (Math.round(x * 10) / 10).toFixed(1).replace(".", ",")
        : (Math.round(x * 10) / 10).toFixed(1);
    function fmtEta(s) {
      s = Math.max(0, Math.round(s));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }

    function tipContent() {
      const sec = (x) => CPX.t("catchup.sec", { n: fmtSec(x || 0) });
      if (N.phase === "run") {
        return {
          head: CPX.t("catchup.title"),
          rows: [
            [CPX.t("catchup.lat"), sec(S.L)],
            ...(S.ownEp && S.T ? [[CPX.t("catchup.target"), sec(S.T), "lav"]] : []),
            [CPX.t("catchup.buf"), sec(S.B)],
          ],
          foot: CPX.t("catchup.jump"),
        };
      }
      if (N.phase === "wait")
        return { head: CPX.t("catchup.wait"), text: CPX.t("catchup.tipWait", { buf: fmtSec(S.B || 0) }) };
      return null;
    }
    function showTip() {
      if (!N.tip || !N.el || !CPX.ui || !CPX.ui.tip) return;
      const c = tipContent();
      if (c) CPX.ui.tip.show(N.el, c, { side: "bottom" });
      else CPX.ui.tip.hide();
    }

    function measure() {
      let w = 0;
      for (const n of N.text.children) w += n.offsetWidth;
      w = w ? 32 + Math.ceil(w) + 10 : 32;
      N.el.style.setProperty("--cu-w", w + (w % 2) + "px");
    }
    function setIcon(name) {
      N.icon.replaceChildren(ICON(name));
      N.icon.dataset.g = name;
    }

    function notice(phase) {
      if (!phase || !CPX.settings.get("player.catchupNotice")) return hideNotice();
      const el = noticeEl();
      if (!el) return;
      clearTimeout(N.doneT);
      const fresh = N.phase !== phase && N.phase !== "run" && N.phase !== "wait";
      const prev = N.phase;
      if (N.phase !== phase) {
        N.say.textContent = CPX.t(
          phase === "done" ? "catchup.done" : phase === "wait" ? "catchup.wait" : "catchup.title",
        );
        clearTimeout(N.morphT);

        if (!(phase === "done" && prev === "run" && !CPX.mz.reduced()))
          setIcon(phase === "done" ? "done" : phase === "wait" ? "wait" : "ff");
        el.classList.toggle("cpx-cu--done", phase === "done");
        el.classList.toggle("cpx-cu--wait", phase === "wait");
        if (!fresh) CPX.mz.in(N.text);
      }
      if (phase === "run") {
        N.title.textContent = CPX.t("catchup.title");
        N.rate.textContent = fmtRate(S.rate);
        N.eta.textContent = fmtEta(S.eta);
      } else if (phase === "wait") {
        N.title.textContent = CPX.t("catchup.wait");
        N.rate.textContent = "";
        N.eta.textContent = "";
      } else {
        N.title.textContent = CPX.t("catchup.done");
        N.rate.textContent = "";
        N.eta.textContent = "";
        N.doneT = setTimeout(hideNotice, DONE_MS);
      }
      N.phase = phase;
      if (phase === "done" && prev === "run" && !CPX.mz.reduced()) {
        let k = 0;
        const step = () => {
          if (N.phase !== "done") return;
          if (k < MORPH.length) {
            setIcon(MORPH[k++]);
            N.morphT = setTimeout(step, MORPH_MS);
          } else setIcon("done");
        };
        step();
      }
      measure();
      showTip();
      if (fresh) {
        el.classList.remove("cpx-cu--out");
        CPX.mz.in(el);
      }
    }

    function hideNotice() {
      clearTimeout(N.doneT);
      clearTimeout(N.morphT);
      N.phase = null;
      if (N.tip && CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
      N.tip = false;
      if (!N.el) return;
      const el = N.el;
      const row = N.row;

      el.classList.add("cpx-cu--out");
      CPX.mz.out(el, () => {
        if (N.phase || el !== N.el) return;
        row.remove();
        el.classList.remove("cpx-cu--out", "cpx-cu--done", "cpx-cu--wait");
      });
    }

    function loop() {
      const now = Date.now();
      S.gap = S.loopAt ? now - S.loopAt : 0;
      S.loopAt = now;
      CPX.safely("catchup:tick", tick);
      if (S.timer) S.timer = setTimeout(loop, S.active ? TICK_RUN : TICK);
    }
    function start() {
      if (S.timer) return;
      S.timer = setTimeout(loop, TICK);
    }
    function stop() {
      const v = S.video;
      clearTimeout(S.timer);
      S.timer = 0;
      idle("выключено");
      release();
      hideNotice();
      S.stallAt = 0;
      S.video = null;

      if (syncBug() && syncFix() && v)
        setTimeout(
          CPX.guard("catchup:realign-off", () => {
            if (S.timer) return;
            const m = CPX.player.read();
            if (
              m &&
              m.state === "Playing" &&
              !v.paused &&
              !CPX.player.adShown() &&
              realignDue(v, Date.now() + REALIGN_DELAY_MS)
            )
              realign(videoBuf(v) || 0);
            watchRate(v, false);
          }),
          REALIGN_DELAY_MS + 50,
        );
      else if (v) watchRate(v, false);
    }

    CPX.boot.add(
      "catchup",
      () => {
        if (on()) start();
        CPX.settings.on("player.catchup", (v) => (v ? start() : stop()));

        CPX.settings.on("player.catchupNotice", (v) => !v && hideNotice());

        CPX.route.on(() => {
          if (S.active) finish(false);
          forget();
          S.samples = [];
          S.lastL = null;
          S.stallAt = 0;
          S.playSince = 0;
          S.warmMs = START_WARM;
        });

        document.addEventListener("visibilitychange", () => {
          if (!document.hidden) {
            S.samples = [];
            S.lastL = null;
          }
        });
      },
      74,
    );

    CPX.diag.add("catchup", () => ({
      on: on(),
      player: !!S.video,
      mode: S.mode,
      reason: S.reason,
      active: S.active,
      rate: S.rate,
      speed: speed(),
      held: !!S.held,
      listen: S.listen,
      ivsWant: S.ivsWant,
      pinned: !!(S.held && S.held.pin),
      latency: S.L != null ? +S.L.toFixed(2) : null,
      buffer: S.B != null ? +S.B.toFixed(2) : null,
      target: S.T,
      base: S.base != null ? +S.base.toFixed(2) : null,
      ownEp: S.ownEp,
      gapMax: S.gaps.length ? Math.max(...S.gaps.map((g) => g[1])) : 0,
      dl: S.dl != null ? +S.dl.toFixed(2) : null,
      eta: S.eta,
      notice: N.phase,
      gecko: GECKO_VER || false,
      syncBug: syncBug(),
      syncFix: syncFix(),
      debt: S.debt,
      stalling: !!S.stallAt,
      stalls10m: S.stallTimes.filter((t) => Date.now() - t < STALL_WIN).length,
      stats: S.stats,
    }));

    const api = {
      state: () => ({
        active: S.active,
        rate: S.rate,
        latency: S.L,
        buffer: S.B,
        eta: S.eta,
        reason: S.reason,
        mode: S.mode,
        target: S.T,
        own: S.ownEp,
        debt: S.debt,
        realigns: S.stats.realigns,
        stalls: S.stats.stalls,
      }),
    };

    return api;
  })();
}
