export default function mainPlayerComp(CPX) {
  CPX.playerComp = (() => {
    const log = CPX.log("comp");
    const GROUP = ".video-player__default-player .player-controls__left-control-group";
    const PRESETS = {
      soft: { threshold: -30, knee: 20, ratio: 3, attack: 0.01, release: 0.25 },
      medium: { threshold: -40, knee: 30, ratio: 6, attack: 0.005, release: 0.25 },
      strong: { threshold: -50, knee: 40, ratio: 12, attack: 0, release: 0.25 },
    };
    const WATCH_MS = 2000;
    const MAX_CHANNELS = 500;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const METER_MS = 50;
    const TIP_MS = 300;
    const DETAIL_MS = 2000;
    const OWNER_WAIT = 3000;
    const OWNER_Q = "query CpxVodOwner($id: ID!) { video(id: $id) { id owner { id login } } }";
    const reduceMotion = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

    CPX.i18n.add({
      ru: {
        "comp.head": "Компрессор звука",
        "comp.aOn": "Компрессор звука: включён на этом канале",
        "comp.aOff": "Компрессор звука: выключен",
        "comp.wait": "Компрессор включится после первого щелчка по странице",
        "comp.na": "Компрессор здесь недоступен: это видео не эфир и не запись",
        "comp.busy": "Компрессор недоступен: звук плеера уже обрабатывает другое расширение (например, FFZ)",
        "comp.now": "Сейчас приглушает громкое на {n} дБ",
        "comp.calm": "Сейчас не вмешивается — громкость ровная",
        "comp.offT": "Выключен на этом канале. Тихое станет громче, громкое — тише",
        "comp.db": "дБ",
        "comp.strength": "Сила",
        "comp.s.soft": "мягко",
        "comp.s.medium": "средне",
        "comp.s.strong": "сильно",
        "comp.chan": "Канал",
        "comp.footOn": "Щелчок — выключить на этом канале",
        "comp.footOff": "Щелчок — включить и запомнить для канала",
        "comp.footTemp": "Щелчок — включить (канал не определён — не запомнится)",
        "comp.footTempOn": "Щелчок — выключить",
        "comp.footStart": "Щелчок — запустить",
        "comp.aOnAll": "Компрессор звука: включён на всех каналах",
        "comp.aOffAll": "Компрессор звука: выключен до ухода с канала",
        "comp.offAllT": "Выключен до ухода с канала: на других каналах и при следующем заходе — включён",
        "comp.footOnAll": "Щелчок — выключить до ухода с канала",
        "comp.footOffAll": "Щелчок — включить снова",
      },
      en: {
        "comp.head": "Audio compressor",
        "comp.aOn": "Audio compressor: on for this channel",
        "comp.aOff": "Audio compressor: off",
        "comp.wait": "The compressor turns on after your first click on the page",
        "comp.na": "The compressor isn't available here: this video is not a stream or a VOD",
        "comp.busy": "The compressor isn't available: another extension (e.g. FFZ) already processes the player audio",
        "comp.now": "Now turning loud sounds down by {n} dB",
        "comp.calm": "Not stepping in right now — the volume is even",
        "comp.offT": "Off for this channel. Quiet sounds get louder, loud ones quieter",
        "comp.db": "dB",
        "comp.strength": "Strength",
        "comp.s.soft": "soft",
        "comp.s.medium": "medium",
        "comp.s.strong": "strong",
        "comp.chan": "Channel",
        "comp.footOn": "Click to turn off for this channel",
        "comp.footOff": "Click to turn on and remember for this channel",
        "comp.footTemp": "Click to turn on (unknown channel — won't be remembered)",
        "comp.footTempOn": "Click to turn off",
        "comp.footStart": "Click to start",
        "comp.aOnAll": "Audio compressor: on for all channels",
        "comp.aOffAll": "Audio compressor: off until you leave the channel",
        "comp.offAllT": "Off until you leave this channel: on for other channels and next time you come back",
        "comp.footOnAll": "Click to turn off until you leave the channel",
        "comp.footOffAll": "Click to turn back on",
      },
    });

    const BAR_X = [3, 7, 11, 15, 19];
    const BARS_OFF = [6, 12, 16, 10, 4];
    const BARS_ON = [6, 9, 9, 9, 4];
    const CAP = 9;
    const icon = (bars, lines) =>
      '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      bars
        .map(
          (h, i) =>
            '<rect x="' +
            BAR_X[i] +
            '" y="' +
            (12 - h / 2) +
            '" width="2" height="' +
            h +
            '" rx="1" fill="currentColor"/>',
        )
        .join("") +
      (lines
        ? '<path class="cpx-comp__lim" d="M2 6.5h20M2 17.5h20" style="fill:none;stroke-width:1.6;stroke-linecap:round"/>'
        : "") +
      "</svg>";
    const ICON_OFF = icon(BARS_OFF, false);
    const ICON_ON = icon(BARS_ON, true);

    const BANDS = [
      [1, 3],
      [3, 8],
      [8, 20],
      [20, 48],
      [48, 128],
    ];

    const A = {
      ctx: null,
      cur: null,
      waiting: false,
      busy: null,
      na: false,
      watchT: 0,
      swaps: 0,
      key: undefined,
      temp: false,
      tempVod: "",
      allOff: false,
      allOffVod: "",
    };

    const sources = new WeakMap();
    const vodOwner = new Map();
    const B = { wrap: null, btn: null, rects: null, lim: null, hover: false, hoverAt: 0, tipT: 0, pressAt: 0 };

    const M = { raf: 0, last: 0, gr: 0, bars: [], lim: -1, buf: null, n: 0, ms: 0 };

    const on = () => CPX.settings.get("player.compressor") === true;
    const allOn = () => CPX.settings.get("player.compAll") === true;
    const preset = () => PRESETS[CPX.settings.get("player.compStrength")] || PRESETS.medium;
    const strengthName = () =>
      PRESETS[CPX.settings.get("player.compStrength")] ? CPX.settings.get("player.compStrength") : "medium";
    const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");
    const realVol = (v, x) => (x === undefined ? desc.get.call(v) : desc.set.call(v, x));

    function channels() {
      const v = CPX.settings.get("player.compChannels");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    }
    function wanted() {
      if (!on()) return false;
      if (allOn()) return !A.allOff;
      if (A.key) return channels().includes(A.key);
      return A.key !== undefined && A.temp;
    }

    function keyNow() {
      const c = CPX.player.content();
      if (c && c.type === "live") {
        const l = String(c.channelLogin || "").toLowerCase();
        if (LOGIN_RE.test(l)) return l;
      }
      if (c && c.type === "vod" && /^\d{1,20}$/.test(String(c.vodID || ""))) {
        const id = String(c.vodID);
        const o = vodOwner.get(id);
        if (typeof o === "string") return o || CPX.route.login || "";
        if (!o) askOwner(id);
        return null;
      }
      return CPX.route.login || "";
    }
    function askOwner(id) {
      if (vodOwner.size > 200) vodOwner.clear();
      const p = CPX.gql
        .query(OWNER_Q, { id }, { timeout: 10000 })
        .then((d) => {
          const l = String((d && d.video && d.video.owner && d.video.owner.login) || "").toLowerCase();
          vodOwner.set(id, LOGIN_RE.test(l) ? l : "");

          if (A.tempVod === id && LOGIN_RE.test(l)) {
            const on = A.temp;
            A.tempVod = "";
            remember(l, on);
          }
        })
        .catch((e) => {
          log.info("владелец записи не узнан:", e && e.code);
          vodOwner.set(id, "");
        })
        .finally(() => sync());
      vodOwner.set(id, p);
    }
    function setKey(k) {
      if (k === A.key) return;

      const unknown = (x) => x === "" || x === null;
      if (!(unknown(k) && unknown(A.key))) {
        A.temp = false;
        A.tempVod = "";

        const c = unknown(A.key) && A.allOffVod ? CPX.player.content() : null;
        if (!(c && c.type === "vod" && String(c.vodID) === A.allOffVod)) A.allOff = false;
        A.allOffVod = "";
      }
      A.key = k;
    }

    function remember(key, next) {
      const list = channels().filter((x) => x !== key);
      if (next) list.push(key);
      while (list.length > MAX_CHANNELS) list.shift();
      return CPX.settings.set("player.compChannels", list);
    }

    const mse = (v) => !!v && (String(v.currentSrc || v.src || "").startsWith("blob:") || !!v.srcObject);

    async function ready() {
      const ua = navigator.userActivation;
      if (!A.ctx) {
        if (ua && !ua.hasBeenActive) return false;
        A.ctx = new AudioContext({ latencyHint: "interactive" });
        A.ctx.addEventListener("statechange", () => {
          log.debug("контекст:", A.ctx.state);
          if (A.ctx.state !== "running" && A.cur) A.ctx.resume().catch(() => {});
          refresh();
        });
      }
      if (A.ctx.state === "running") return true;
      try {
        await Promise.race([A.ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
      } catch (_) {}
      return A.ctx.state === "running";
    }

    function setPreset() {
      const c = A.cur && A.cur.comp;
      if (!c) return;
      const p = preset();
      const t = A.ctx.currentTime;
      for (const k of ["threshold", "knee", "ratio", "attack", "release"]) c[k].setValueAtTime(p[k], t);
    }

    function applyVol(now) {
      const c = A.cur;
      if (!c) return;
      const g = c.hooked ? c.virt : 1;
      const p = c.vol.gain;
      const t = A.ctx.currentTime;
      if (!now) return void p.setTargetAtTime(g, t, 0.015);
      p.cancelScheduledValues(t);
      p.setValueAtTime(g, t);
    }

    function hookVolume(c) {
      if (c.hooked) return;
      const v = c.video;
      c.virt = realVol(v);
      Object.defineProperty(v, "volume", {
        configurable: true,
        enumerable: true,
        get: () => c.virt,
        set: (x) => {
          const n = Number(x);
          if (!(n >= 0 && n <= 1)) {
            realVol(v, x);
            return;
          }
          if (n === c.virt) return;
          c.virt = n;
          applyVol();
          v.dispatchEvent(new Event("volumechange"));
        },
      });
      c.hooked = true;
      applyVol(true);
      realVol(v, 1);
    }
    function unhookVolume(c) {
      if (!c.hooked) return;
      delete c.video.volume;
      c.hooked = false;
      applyVol(true);
      realVol(c.video, c.virt);
    }

    function route() {
      const c = A.cur;
      if (!c) return;
      const want = wanted();
      if (c.routed === want) return want ? hookVolume(c) : unhookVolume(c);
      c.routed = want;
      try {
        c.src.disconnect();
        c.comp.disconnect();
      } catch (_) {}
      if (want) {
        setPreset();
        c.src.connect(c.comp);
        c.src.connect(c.meter);
        c.comp.connect(c.vol);
        hookVolume(c);
      } else {
        c.src.connect(c.vol);
        unhookVolume(c);
      }
    }

    function attach(v) {
      if (A.cur && A.cur.video === v) return true;
      release();
      if (!mse(v)) return false;
      let src = sources.get(v);
      if (src) {
        try {
          src.disconnect();
        } catch (_) {}
      } else {
        try {
          src = A.ctx.createMediaElementSource(v);
        } catch (e) {
          A.busy = v;
          log.info("звук плеера уже увело другое расширение:", e && e.name);
          return false;
        }
        sources.set(v, src);
      }
      const comp = A.ctx.createDynamicsCompressor();
      const vol = A.ctx.createGain();
      const meter = A.ctx.createAnalyser();
      meter.fftSize = 512;
      meter.smoothingTimeConstant = 0.55;
      meter.minDecibels = -85;
      meter.maxDecibels = -25;
      vol.connect(A.ctx.destination);
      A.cur = { video: v, src, comp, meter, vol, virt: realVol(v), hooked: false, routed: null };
      v.addEventListener("loadstart", onLoadStart);
      route();
      log.info("компрессор подключён к плееру");
      return true;
    }

    function release(mute) {
      const c = A.cur;
      if (!c) return;
      A.cur = null;
      c.video.removeEventListener("loadstart", onLoadStart);
      unhookVolume(c);
      try {
        c.src.disconnect();
        c.comp.disconnect();
        c.vol.disconnect();
      } catch (_) {}
      if (mute) return;
      try {
        c.src.connect(A.ctx.destination);
      } catch (_) {}
    }

    function hookLoad(mp) {
      if (!mp || mp.__cpxComp || typeof mp.load !== "function" || typeof mp.attachHTMLVideoElement !== "function")
        return;
      const load = mp.load;
      mp.__cpxComp = true;
      mp.load = function () {
        CPX.safely("comp:load", () => {
          const v = mp.getHTMLVideoElement();
          if (v && sources.has(v)) swap(mp, v);
        });
        return load.apply(this, arguments);
      };
    }
    function swap(mp, old) {
      const nv = document.createElement("video");
      for (const a of old.attributes) nv.setAttribute(a.name, a.value);
      const vol = old.volume;
      const muted = old.muted;
      if (A.cur && A.cur.video === old) release(true);
      nv.volume = vol;
      nv.muted = muted;
      old.replaceWith(nv);
      mp.attachHTMLVideoElement(nv);
      try {
        old.pause();
      } catch (_) {}
      nv.addEventListener("playing", () => sync(), { once: true });
      A.swaps++;
      log.info("плеер грузит новое — свежий <video> вместо уведённого в Web Audio");
    }

    function onLoadStart() {
      const c = A.cur;
      if (c && !mse(c.video)) {
        log.warn("в подключённом плеере не MSE — звук может пропасть до перезагрузки страницы");
        A.na = true;
        refresh();
      }
    }

    let syncing = false;
    let again = false;
    async function sync() {
      if (syncing) return void (again = true);
      syncing = true;
      again = false;
      try {
        const p = CPX.player.get();
        const v = p && p.video;
        if (p) hookLoad(p.mp);
        setKey(on() ? keyNow() : undefined);
        A.na = !!v && !mse(v);
        if (A.cur && (!A.cur.video.isConnected || (v && v !== A.cur.video))) release();
        if (!wanted()) {
          A.waiting = false;
          route();
          return;
        }
        if (!v || (A.busy && A.busy === v)) return;
        if (!(await ready())) {
          A.waiting = true;
          return;
        }
        A.waiting = false;
        if (attach(v)) route();
      } catch (e) {
        CPX.report("comp:sync", e);
      } finally {
        syncing = false;
        refresh();
        watch();
        if (again) sync();
      }
    }

    function watch() {
      clearTimeout(A.watchT);
      if (on() || A.cur) A.watchT = setTimeout(() => sync(), WATCH_MS);
    }

    async function toggle(v) {
      let key = keyNow();
      if (key === null) {
        const c = CPX.player.content();
        const o = c && vodOwner.get(String(c.vodID));
        if (o && typeof o.then === "function") await Promise.race([o, new Promise((r) => setTimeout(r, OWNER_WAIT))]);
        key = keyNow();
        if (key === null) key = "";
      }
      setKey(key);
      const next = typeof v === "boolean" ? v : !wanted();
      if (allOn()) {
        A.allOff = !next;
        const c = !key ? CPX.player.content() : null;
        A.allOffVod = c && c.type === "vod" ? String(c.vodID) : "";
        return;
      }
      if (!key) {
        A.temp = next;
        const c = CPX.player.content();
        const o = c && c.type === "vod" ? vodOwner.get(String(c.vodID)) : null;
        A.tempVod = o && typeof o.then === "function" ? String(c.vodID) : "";
        return;
      }
      await remember(key, next);
    }

    function stateKey() {
      const p = CPX.player.get();
      if (A.busy && !A.cur && p && p.video === A.busy) return "comp.busy";
      if (A.na) return "comp.na";
      if (!wanted()) return allOn() ? "comp.aOffAll" : "comp.aOff";
      return A.waiting ? "comp.wait" : allOn() ? "comp.aOnAll" : "comp.aOn";
    }
    const active = () => wanted() && !!A.cur && !A.na && !A.waiting;

    function refresh() {
      const b = B.btn;
      if (!b) return;
      const k = stateKey();
      const act = active();
      b.setAttribute("aria-label", CPX.t(k));
      b.setAttribute("aria-pressed", String(wanted()));
      B.wrap.classList.toggle("cpx-comp--on", act);
      B.wrap.classList.toggle("cpx-comp--wait", wanted() && !act);
      const svg = b.querySelector("svg");
      if (svg && svg.getAttribute("data-cpx-on") !== String(act)) {
        svg.replaceWith(CPX.el.trusted(act ? ICON_ON : ICON_OFF));
        const n = b.querySelector("svg");
        if (n) n.setAttribute("data-cpx-on", String(act));
        B.rects = act && n ? [...n.querySelectorAll("rect")] : null;
        B.lim = act && n ? n.querySelector(".cpx-comp__lim") : null;
        M.bars = [];
        M.lim = -1;
      }
      meter();
      if (B.hover) showTip();
    }

    const meterLive = () => active() && !!B.rects && !!(B.wrap && B.wrap.isConnected) && !document.hidden;
    function meter() {
      if (meterLive()) {
        if (!M.raf) M.raf = requestAnimationFrame(frame);
      } else if (M.raf) {
        cancelAnimationFrame(M.raf);
        M.raf = 0;
      }
    }
    function frame(t) {
      M.raf = 0;
      if (!meterLive()) return;
      M.raf = requestAnimationFrame(frame);
      const still = reduceMotion.matches;
      if (t - M.last < (still ? 250 : METER_MS)) return;
      M.last = t;
      const t0 = performance.now();
      CPX.safely("comp:meter", () => draw(still));
      M.ms += performance.now() - t0;
      M.n++;
    }
    function draw(still) {
      const c = A.cur;

      const gr = Math.max(0, -Number(c.comp.reduction) || 0);
      M.gr = gr > M.gr ? gr : M.gr + (gr - M.gr) * 0.15;
      const lim = Math.round((0.35 + 0.65 * Math.min(1, M.gr / 10)) * 20) / 20;
      if (lim !== M.lim && B.lim) {
        M.lim = lim;
        B.lim.style.opacity = String(lim);
      }
      if (still) return;
      const a = c.meter;
      if (!M.buf || M.buf.length !== a.frequencyBinCount) M.buf = new Uint8Array(a.frequencyBinCount);
      a.getByteFrequencyData(M.buf);
      for (let i = 0; i < BANDS.length; i++) {
        const [from, to] = BANDS[i];
        let s = 0;
        for (let j = from; j < to; j++) s += M.buf[j];
        const lvl = s / (to - from) / 255;
        const h = Math.min(CAP, Math.round((2 + Math.pow(lvl, 0.8) * 14) * 2) / 2);
        if (M.bars[i] === h) continue;
        M.bars[i] = h;
        const r = B.rects[i];
        r.setAttribute("y", String(12 - h / 2));
        r.setAttribute("height", String(h));
      }
    }

    function tipContent(detail) {
      const k = stateKey();
      if (!detail) return CPX.t(k);
      const key = A.key;
      const rows = [];
      if (k === "comp.aOn" || k === "comp.aOnAll") {
        const n = Math.round(M.gr);
        rows.push([CPX.t("comp.strength"), CPX.t("comp.s." + strengthName())]);
        if (key) rows.push([CPX.t("comp.chan"), key]);
        return {
          head: CPX.t("comp.head"),
          value: (n >= 1 ? "−" + n : "0") + " " + CPX.t("comp.db"),
          rows,
          text: n >= 1 ? CPX.t("comp.now", { n }) : CPX.t("comp.calm"),
          foot: allOn() ? CPX.t("comp.footOnAll") : key ? CPX.t("comp.footOn") : CPX.t("comp.footTempOn"),
        };
      }
      if (key) rows.push([CPX.t("comp.chan"), key]);
      if (k === "comp.aOff")
        return {
          head: CPX.t("comp.head"),
          rows,
          text: CPX.t("comp.offT"),
          foot: key ? CPX.t("comp.footOff") : CPX.t("comp.footTemp"),
        };
      if (k === "comp.aOffAll")
        return { head: CPX.t("comp.head"), rows, text: CPX.t("comp.offAllT"), foot: CPX.t("comp.footOffAll") };
      return { head: CPX.t("comp.head"), rows, text: CPX.t(k), foot: k === "comp.wait" ? CPX.t("comp.footStart") : "" };
    }
    function showTip() {
      const detail = B.hover && performance.now() - B.hoverAt >= DETAIL_MS;
      if (B.btn && CPX.ui && CPX.ui.tip)
        CPX.safely("comp:tip", () => CPX.ui.tip.show(B.btn, tipContent(detail), { side: "top", delay: 150 }));
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide(B.btn);
    }
    function hoverOn() {
      if (!B.hover) B.hoverAt = performance.now();
      B.hover = true;
      showTip();
      clearInterval(B.tipT);

      B.tipT = setInterval(() => (B.hover && B.btn && B.btn.isConnected ? showTip() : hoverOff()), TIP_MS);
    }
    function hoverOff() {
      B.hover = false;
      clearInterval(B.tipT);
      hideTip();
    }

    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };

    function makeButton(group) {
      const model = childOf(group, group.querySelector('[data-a-target="player-play-pause-button"]'));
      if (!model || model.classList.contains("cpx-own")) return null;
      const wrap = model.cloneNode(true);
      const btn = wrap.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      if (!btn || !svg) return null;
      for (const a of ["data-a-target", "data-a-player-state", "aria-haspopup", "aria-expanded", "title"])
        btn.removeAttribute(a);
      wrap.classList.add("cpx-own", "cpx-comp");
      btn.type = "button";
      svg.replaceWith(CPX.el.trusted(ICON_OFF));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        if ((A.waiting && wanted()) || performance.now() - B.pressAt < 1500) {
          B.pressAt = 0;
          return void sync();
        }
        toggle()
          .then(() => sync())
          .catch((err) => CPX.report("comp:toggle", err));
      });
      btn.addEventListener("dblclick", (e) => e.stopPropagation());
      btn.addEventListener("mouseenter", hoverOn);
      btn.addEventListener("mouseleave", hoverOff);
      btn.addEventListener("focus", () => btn.matches(":focus-visible") && hoverOn());
      btn.addEventListener("blur", hoverOff);
      B.btn = btn;
      return wrap;
    }

    function place(group) {
      group = group || document.querySelector(GROUP);
      if (!group || !on() || window.top !== window) return;
      if (!B.wrap) B.wrap = makeButton(group);
      if (!B.wrap) return;
      const was = B.wrap.isConnected;

      const volume = childOf(group, group.querySelector('[data-a-target="player-mute-unmute-button"]'));
      if (volume) {
        if (volume.nextElementSibling !== B.wrap) volume.after(B.wrap);
      } else if (B.wrap.parentElement !== group) group.appendChild(B.wrap);
      refresh();
      if (!was)
        CPX.dom.gone(B.wrap, () =>
          setTimeout(
            CPX.guard("comp:place", () => place()),
            50,
          ),
        );
    }

    function unplace() {
      hoverOff();
      if (B.wrap) B.wrap.remove();
      meter();
    }

    function onGesture(e) {
      if (!(A.waiting && wanted())) return;
      if (B.btn && e && e.target instanceof Node && B.btn.contains(e.target)) B.pressAt = performance.now();
      sync();
    }

    CPX.boot.add(
      "playerComp",
      () => {
        if (window.top !== window) return;
        CPX.dom.on(GROUP, (g) => {
          if (!on()) return;
          place(g);
          sync();
        });
        window.addEventListener("pointerdown", onGesture, true);
        window.addEventListener("keydown", onGesture, true);
        document.addEventListener("visibilitychange", meter);
        CPX.settings.on("player.compressor", (v) => {
          if (v) place();
          else unplace();
          sync();
        });
        CPX.settings.on("player.compChannels", () => sync());
        CPX.settings.on("player.compAll", () => {
          A.allOff = false;
          sync();
        });
        CPX.settings.on("player.compStrength", () => {
          if (A.cur) setPreset();
          if (B.hover) showTip();
        });
        CPX.settings.on("general.lang", refresh);
        CPX.route.on(() => sync());
        if (on()) sync();
      },
      74,
    );

    function state() {
      const c = A.cur;
      return {
        on: on(),
        wanted: wanted(),
        key: A.key === undefined ? null : A.key,
        temp: A.temp,
        all: allOn(),
        allOff: !!A.allOff,
        channels: channels().length,
        ctx: A.ctx ? A.ctx.state : null,
        attached: !!c,
        waiting: A.waiting,
        na: A.na,
        busy: stateKey() === "comp.busy",
        button: !!(B.wrap && B.wrap.isConnected),
        volume: c ? +c.virt.toFixed(3) : null,
        hooked: c ? c.hooked : false,
        swaps: A.swaps,
        reduction: c && c.comp ? +Number(c.comp.reduction).toFixed(1) : null,
        meter: {
          live: !!M.raf,
          frames: M.n,
          avgMs: M.n ? +(M.ms / M.n).toFixed(3) : 0,
          gr: +M.gr.toFixed(1),
          bars: M.bars.slice(),
          lim: M.lim,
        },
      };
    }
    CPX.diag.add("playerComp", state);

    const api = { toggle, state };

    return api;
  })();
}
