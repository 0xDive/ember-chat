export default function mainPlayerLatency(CPX) {
  CPX.playerLatency = (() => {
    const SEL = "span.live-time";
    const SEL_EMBED = ".top-bar .tw-channel-status-text-indicator";
    const SEL_MOD = ".modview-player-widget .player-controls";
    const SEL_THEATRE = ".persistent-player--theatre .player-controls";
    const TICK = 1000;
    const SAMPLES = 5;
    const JUMP = 2;
    const HYST = 0.15;
    const HYST_BIG = 1;
    const FOREIGN = ".seventv-video-stats, .ffz-stat[data-key='player-stats']";

    const WARN = 5;
    const BAD = 10;
    const STATS_SEL = '[data-a-target="player-overlay-video-stats"]';

    CPX.i18n.add({
      ru: {
        "lat.titleNa": "Задержка эфира",
        "lat.aria": "Задержка эфира: {v}. Щёлкните — статистика видео",
        "lat.buf": "Запас видео",
        "lat.low": "Режим низкой задержки",
        "lat.on": "включён",
        "lat.off": "выключен",
        "lat.video": "Видео",
        "lat.auto": "авто",
        "lat.dropped": "Потеряно кадров",
        "lat.of": "{a} из {b}",
        "lat.catchup": "Догоняем эфир",
        "lat.catchupV": "{rate} · ещё {eta}",
        "lat.rate": "Скорость",
        "lat.click": "Щёлкните — статистика видео Twitch",
        "lat.why.ad": "Идёт реклама — покажем после неё",
        "lat.why.paused": "Пауза",
        "lat.why.loading": "Плеер загружается",
        "lat.why.notLive": "В плеере не прямой эфир",
        "lat.why.noPlayer": "Плеер не найден",
        "lat.why.noData": "Плеер ещё не сообщил задержку",
        "lat.sec": "{v} с",
        "lat.mbps": "{v} Мбит/с",
        "lat.kbps": "{v} кбит/с",
      },
      en: {
        "lat.titleNa": "Stream delay",
        "lat.aria": "Stream delay: {v}. Click for video stats",
        "lat.buf": "Buffer",
        "lat.low": "Low latency mode",
        "lat.on": "on",
        "lat.off": "off",
        "lat.video": "Video",
        "lat.auto": "auto",
        "lat.dropped": "Dropped frames",
        "lat.of": "{a} of {b}",
        "lat.catchup": "Catching up",
        "lat.catchupV": "{rate} · {eta} left",
        "lat.rate": "Speed",
        "lat.click": "Click for Twitch video stats",
        "lat.why.ad": "Ad is playing — will show after it",
        "lat.why.paused": "Paused",
        "lat.why.loading": "Player is loading",
        "lat.why.notLive": "Not a live stream in the player",
        "lat.why.noPlayer": "Player not found",
        "lat.why.noData": "The player hasn't reported the delay yet",
        "lat.sec": "{v}s",
        "lat.mbps": "{v} Mbps",
        "lat.kbps": "{v} kbps",
      },
    });

    const icon = (ff) => CPX.glyph(ff ? "ff" : "gauge", 14, { cell: 2 });

    const S = {
      el: null,
      icon: null,
      text: null,
      lt: null,
      ovl: false,
      io: null,
      vis: false,
      timer: 0,
      video: null,
      samples: [],
      jumpN: 0,
      shown: null,
      had: false,
      reason: "",
      ff: false,
      hover: false,
      st: null,
    };

    const on = () => CPX.settings.get("player.latency") !== false;
    const ru = () => CPX.i18n.lang === "ru";
    const dec = (x, d) => (ru() ? x.toFixed(d).replace(".", ",") : x.toFixed(d));
    const fmtSec = (x) => CPX.t("lat.sec", { v: x >= 10 ? String(Math.round(x)) : dec(x, 1) });
    const fmtRate = (r) => dec(r, 2) + "×";
    function fmtInt(n) {
      try {
        return new Intl.NumberFormat(ru() ? "ru-RU" : "en-US").format(n);
      } catch (_) {
        return String(n);
      }
    }
    function fmtEta(s) {
      s = Math.max(0, Math.round(s || 0));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }
    function median(a) {
      const s = a.slice().sort((x, y) => x - y);
      return s[s.length >> 1];
    }

    function measure() {
      const p = CPX.player.get();
      if (!p) return "noPlayer";
      if (p.video !== S.video) {
        S.video = p.video;
        resetSamples();
      }
      const st = CPX.player.stats();
      S.st = st;
      if (!st) return "noPlayer";
      if (CPX.player.adShown()) return "ad";
      if (CPX.route.kind === "moderator") {
        const host = CPX.player.host();
        if (!host || !host.contains(p.video) || host.classList.contains("modview-player-widget--offline"))
          return "notLive";
      } else if (!CPX.player.live()) return "notLive";
      if (st.paused) return "paused";
      if (st.state !== "Playing" && st.state !== "Buffering") return "loading";
      const L = st.latency;
      if (!(L > 0 && L < 600)) return "noData";

      if (S.samples.length && Math.abs(L - median(S.samples)) > JUMP) {
        if (++S.jumpN >= 2) {
          S.samples = [];
          S.shown = null;
          S.jumpN = 0;
        }
      } else S.jumpN = 0;
      S.samples.push(L);
      if (S.samples.length > SAMPLES) S.samples.shift();
      const m = median(S.samples);
      if (S.shown == null || Math.abs(m - S.shown) >= (m >= 10 ? HYST_BIG : HYST)) S.shown = m;
      S.had = true;
      return "";
    }

    function resetSamples() {
      S.samples = [];
      S.jumpN = 0;
      S.shown = null;
    }

    const catchup = () => (CPX.catchup && typeof CPX.catchup.state === "function" ? CPX.catchup.state() : null);

    function lavender() {
      const fast = Number(CPX.settings.get("player.catchupMaxRate")) > (CPX.CATCHUP_SAFE || 1.1) + 1e-9;
      return !(fast && CPX.settings.get("player.catchupNotice") === true);
    }

    function level() {
      if (S.shown == null) return "";
      const cu = catchup();
      if (cu && cu.active && lavender()) return "catch";
      if (S.shown > BAD) return "bad";
      if (S.shown > WARN) return "warn";
      return "";
    }

    function render() {
      const el = S.el;
      if (!el) return;
      matchTimer();
      const foreign = !!(
        S.lt &&
        S.lt.parentElement &&
        S.lt.parentElement.parentElement &&
        S.lt.parentElement.parentElement.querySelector(FOREIGN)
      );

      const na = S.shown == null;
      el.hidden = foreign || (na && !S.had) || (CPX.route.kind === "moderator" && S.reason === "notLive");
      if (el.hidden) return;
      const cu = catchup();
      const ff = !na && !!(cu && cu.active);
      if (ff !== S.ff || !S.icon.firstChild) {
        S.ff = ff;
        S.icon.replaceChildren(icon(ff));
      }
      const txt = na ? "—" : fmtSec(S.shown);
      if (S.text.textContent !== txt) S.text.textContent = txt;
      el.classList.toggle("cpx-lat--na", na);
      el.classList.toggle("cpx-lat--buf", !na && !!S.st && S.st.state === "Buffering");
      const lv = na ? "" : level();
      if (el.dataset.lv !== lv) {
        if (lv) el.dataset.lv = lv;
        else delete el.dataset.lv;
      }
      el.setAttribute("aria-label", CPX.t("lat.aria", { v: txt }));
      if (S.hover) showTip(0);
    }

    function tipText() {
      if (S.shown == null) return { head: CPX.t("lat.titleNa"), text: CPX.t("lat.why." + (S.reason || "noData")) };
      const st = S.st || {};
      const rows = [];
      if (st.buffer != null) rows.push([CPX.t("lat.buf"), fmtSec(st.buffer)]);
      if (st.low != null) rows.push([CPX.t("lat.low"), CPX.t(st.low ? "lat.on" : "lat.off")]);
      const vid = [];
      if (st.quality) vid.push(st.quality + (st.auto ? " (" + CPX.t("lat.auto") + ")" : ""));
      else if (st.width && st.height)
        vid.push(st.width + "×" + st.height + (st.fps ? ", " + Math.round(st.fps) + " fps" : ""));
      if (st.bitrate > 0)
        vid.push(
          st.bitrate >= 1e6
            ? CPX.t("lat.mbps", { v: dec(st.bitrate / 1e6, 1) })
            : CPX.t("lat.kbps", { v: String(Math.round(st.bitrate / 1000)) }),
        );
      if (vid.length) rows.push([CPX.t("lat.video"), vid.join(" · ")]);
      if (st.dropped != null)
        rows.push([
          CPX.t("lat.dropped"),
          st.decoded > 0 ? CPX.t("lat.of", { a: fmtInt(st.dropped), b: fmtInt(st.decoded) }) : fmtInt(st.dropped),
        ]);
      const cu = catchup();
      if (cu && cu.active && cu.rate > 1.02)
        rows.push([
          CPX.t("lat.catchup"),
          CPX.t("lat.catchupV", { rate: fmtRate(cu.rate), eta: fmtEta(cu.eta) }),
          "lav",
        ]);
      else if (st.rate && Math.abs(st.rate - 1) > 0.005) rows.push([CPX.t("lat.rate"), fmtRate(st.rate)]);
      return { head: CPX.t("lat.titleNa"), value: fmtSec(S.shown), rows, foot: CPX.t("lat.click") };
    }

    function showTip(delay) {
      const side = S.el && S.el.classList.contains("cpx-lat--embed") ? "bottom" : "top";
      if (S.el && CPX.ui && CPX.ui.tip)
        CPX.safely("latency:tip", () => CPX.ui.tip.show(S.el, tipText(), { side, delay }));
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }

    function toggleStats() {
      const host = CPX.player.host();
      const f =
        host &&
        CPX.react.down(
          host,
          (n) => n.memoizedProps && typeof n.memoizedProps.setStatsOverlay === "function",
          200,
          40000,
        );
      if (!f) return toggleStatsMenu(CPX.route.kind === "moderator" ? host : document);
      f.memoizedProps.setStatsOverlay(host.querySelector(STATS_SEL) ? 0 : 1);
      return true;
    }

    async function toggleStatsMenu(scope) {
      const btn = scope && scope.querySelector('[data-a-target="player-settings-button"]');
      if (!btn) return false;
      const MENU = '[data-a-target="player-settings-menu"]';
      const wait = async (sel) => {
        for (let i = 0; i < 25; i++) {
          const el = scope.querySelector(sel);
          if (el) return el;
          await new Promise((r) => setTimeout(r, 30));
        }
        return null;
      };
      const root = document.documentElement;
      root.classList.add("cpx-lat-menu-hide");
      try {
        if (!scope.querySelector(MENU)) btn.click();
        const adv = await wait('[data-a-target="player-settings-menu-item-advanced"]');
        if (!adv) return false;
        adv.click();

        const box = await wait('[data-a-target="player-settings-submenu-advanced-video-stats"]');
        const tg = box && (box.matches("input") ? box : box.querySelector('input[type="checkbox"]'));
        if (!tg) return false;
        tg.click();
        return true;
      } finally {
        if (scope.querySelector(MENU)) btn.click();
        setTimeout(() => root.classList.remove("cpx-lat-menu-hide"), 60);
      }
    }

    function make() {
      S.icon = CPX.el("span", { class: "cpx-lat__icon" });
      S.text = CPX.el("span", { class: "cpx-lat__v" });
      const el = CPX.el("span", { class: "cpx-own cpx-lat", role: "button", tabindex: "0" }, [S.icon, S.text]);
      el.hidden = true;
      const click = (e) => {
        e.preventDefault();
        e.stopPropagation();
        CPX.safely("latency:stats", () =>
          Promise.resolve(toggleStats()).catch((err) => CPX.report("latency:stats", err)),
        );
      };
      el.addEventListener("click", click);
      el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && click(e));
      el.addEventListener("mouseenter", () => {
        S.hover = true;
        showTip(250);
      });
      el.addEventListener("mouseleave", () => {
        S.hover = false;
        hideTip();
      });
      el.addEventListener("focus", () => el.matches(":focus-visible") && ((S.hover = true), showTip(0)));
      el.addEventListener("blur", () => {
        S.hover = false;
        hideTip();
      });
      return el;
    }

    const LOOK = [
      ["--cpx-lat-color", "color"],
      ["--cpx-lat-family", "fontFamily"],
      ["--cpx-lat-size", "fontSize"],
      ["--cpx-lat-weight", "fontWeight"],
      ["--cpx-lat-lh", "lineHeight"],
      ["--cpx-lat-ls", "letterSpacing"],
      ["--cpx-lat-num", "fontVariantNumeric"],
    ];
    function matchTimer() {
      if (!S.el || !S.lt || !S.lt.isConnected || S.ovl) return;
      const cs = getComputedStyle(S.lt);
      for (const [v, k] of LOOK) if (S.el.style.getPropertyValue(v) !== cs[k]) S.el.style.setProperty(v, cs[k]);
    }

    function markHost(kind) {
      const p = S.el && S.el.parentElement;
      if (p && p.getAttribute("data-cpx-lat-host") !== kind) p.setAttribute("data-cpx-lat-host", kind);
    }
    function unmarkHost() {
      const p = S.el && S.el.parentElement;
      if (p) p.removeAttribute("data-cpx-lat-host");
    }

    function attach(lt) {
      if (!on() || window.top !== window) return;
      if (!S.el) S.el = make();
      if (S.lt !== lt) {
        S.lt = lt;
        if (!S.io)
          S.io = new IntersectionObserver((ents) => {
            for (const en of ents) if (en.target === S.lt) S.vis = en.isIntersecting;
            if (S.vis) tick();
          });
        S.io.disconnect();
        S.vis = false;
        S.io.observe(lt);
      }
      S.el.classList.toggle("cpx-lat--embed", lt.matches(SEL_EMBED));
      S.ovl = lt.matches(SEL_THEATRE) || lt.matches(SEL_MOD);
      S.el.classList.toggle("cpx-lat--ovl", S.ovl);

      if (S.ovl) for (const [v] of LOOK) S.el.style.removeProperty(v);
      const row = S.ovl && ((lt.querySelector(".player-controls__left-control-group") || {}).parentElement || lt);
      if (S.ovl ? S.el.parentElement !== row : S.el.parentElement !== lt.parentElement || S.el.previousSibling !== lt) {
        if (S.hover) hideTip();
        S.hover = false;
        unmarkHost();
        if (S.ovl) row.append(S.el);
        else lt.after(S.el);

        CPX.dom.gone(S.el, () => setTimeout(CPX.guard("latency:sync", sync), 50));
      }
      markHost(S.ovl ? "ovl" : lt.matches(SEL_EMBED) ? "embed" : "live");
      if (!S.timer) S.timer = setInterval(CPX.guard("latency:tick", tick), TICK);
      matchTimer();
      render();
    }

    function anchor() {
      if (CPX.route.kind === "player") return document.querySelector(SEL_EMBED);
      if (CPX.route.kind === "moderator") return CPX.player.host()?.querySelector(".player-controls") || null;
      const lt = document.querySelector(SEL);
      return (lt && document.querySelector(SEL_THEATRE)) || lt;
    }

    function sync() {
      const lt = on() ? anchor() : null;
      if (lt) attach(lt);
      else drop();
    }

    function drop() {
      clearInterval(S.timer);
      S.timer = 0;
      if (S.io) S.io.disconnect();
      S.lt = null;
      S.vis = false;
      if (S.el) {
        if (S.hover) hideTip();
        S.hover = false;
        unmarkHost();
        S.el.remove();
      }
      resetSamples();
    }

    function tick() {
      if (!S.el || !S.el.isConnected || !S.lt || !S.lt.isConnected) return sync();

      if (anchor() !== S.lt) return sync();
      if (document.hidden || !S.vis) return;
      S.reason = measure();

      if (S.reason) resetSamples();
      render();
    }

    CPX.boot.add(
      "latency",
      () => {
        if (window.top !== window) return;
        CPX.dom.on(SEL, () => on() && CPX.route.kind !== "player" && sync());
        CPX.dom.on(SEL_MOD, () => on() && CPX.route.kind === "moderator" && sync());
        CPX.dom.on(SEL_EMBED, (lt) => on() && CPX.route.kind === "player" && attach(lt));
        CPX.settings.on("player.latency", () => sync());

        CPX.route.on(() => {
          resetSamples();
          S.had = false;
          render();
          setTimeout(CPX.guard("latency:sync", sync), 300);
        });

        document.addEventListener("visibilitychange", () => {
          if (document.hidden) return;
          resetSamples();
          tick();
        });
      },
      74,
    );

    CPX.diag.add("latency", () => ({
      on: on(),
      attached: !!(S.el && S.el.isConnected),
      visible: S.vis,
      shown: S.shown != null ? +S.shown.toFixed(2) : null,
      reason: S.reason,
      samples: S.samples.length,
    }));

    const api = {
      state: () => ({
        shown: S.shown,
        value: S.el && !S.el.hidden ? S.text.textContent : null,
        reason: S.reason,
        visible: S.vis,
      }),
    };

    return api;
  })();
}
