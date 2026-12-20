export default function mainPlayerAudio(CPX) {
  CPX.playerAudio = (() => {
    const log = CPX.log("audio");
    const PARAM = "allow_audio_only";
    const USHER = /^https:\/\/usher\.ttvnw\.net\/(api|vod)\//;
    const KEY = "player.audioOnly";
    const TICK_MS = 1000;
    const RESTORE_TRIES = 30;
    const PICK_MS = 4000;

    const RESTORE_KINDS = new Set(["channel", "player", "moderator"]);
    const QUALITY_INPUT = 'input[name="player-settings-submenu-quality-option"]';
    const SMALL_H = 300;
    const S = {
      hooked: 0,
      shown: 0,
      mp: null,
      path: "",
      prev: null,
      tries: 0,
      box: null,
      btn: null,
      audio: false,
      pickAt: 0,
      back: 0,
    };
    const restorable = () =>
      RESTORE_KINDS.has(CPX.route && CPX.route.kind) && !document.querySelector(".channel-root--home");

    CPX.i18n.add({
      ru: {
        "audio.title": "Только звук",
        "audio.back": "Вернуть видео",
        "audio.backTip": "Вернуть видео в лучшем качестве",
      },
      en: {
        "audio.title": "Audio only",
        "audio.back": "Back to video",
        "audio.backTip": "Back to video at the best quality",
      },
    });

    (function hookWorker() {
      const proto = typeof Worker === "function" && Worker.prototype;
      if (!proto || typeof proto.postMessage !== "function" || proto.postMessage.__cpxAudio) return;
      const orig = proto.postMessage;
      const wrapped = function (msg, ...rest) {
        try {
          const a =
            msg && typeof msg === "object" && msg.funcName === "load" && Array.isArray(msg.args) ? msg.args : null;
          const url = a && a[0];
          if (typeof url === "string" && USHER.test(url) && !/[?&]allow_audio_only=/.test(url)) {
            msg = Object.assign({}, msg, {
              args: [url + (url.indexOf("?") < 0 ? "?" : "&") + PARAM + "=true"].concat(a.slice(1)),
            });
            S.hooked++;
          } else if (
            msg &&
            typeof msg === "object" &&
            msg.funcName === "setVisible" &&
            Array.isArray(msg.args) &&
            msg.args[0] === false
          ) {
            msg = Object.assign({}, msg, { args: [true].concat(msg.args.slice(1)) });
            S.shown++;
          }
        } catch (_) {}
        return orig.call(this, msg, ...rest);
      };
      wrapped.__cpxAudio = true;
      proto.postMessage = wrapped;
    })();

    const isAudio = (q) =>
      !!q &&
      (q.group === "audio_only" || q.variantId === "audio_only" || /^audio[ _]only$/i.test(String(q.name || "")));
    function audioOf(mp) {
      try {
        return (mp.getQualities() || []).find(isAudio) || null;
      } catch (_) {
        return null;
      }
    }

    function bestVideo(mp) {
      let best = null;
      const score = (q) => [+q.height || 0, +q.framerate || 0, +q.bitrate || 0];
      try {
        for (const q of mp.getQualities() || []) {
          if (isAudio(q)) continue;
          if (!best) best = q;
          else {
            const a = score(q);
            const b = score(best);
            if (a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])))) best = q;
          }
        }
      } catch (_) {}
      return best;
    }

    function toVideo() {
      const p = CPX.player.get();
      const q = p && p.mp && bestVideo(p.mp);
      if (!q) return;
      S.pickAt = Date.now();
      CPX.settings.set(KEY, false).catch(() => {});
      try {
        p.mp.setQuality(q, false);
        log.info("вернул видео:", q.name || q.group);
      } catch (e) {
        log.debug("видео не вернулось:", e && e.message);
        return;
      }
      S.back = Date.now();
      overlay(false);
    }

    function overlay(on, video) {
      const host = on && video && video.parentElement;
      document.documentElement.classList.toggle("cpx-audio-only", !!host);
      if (!host) {
        if (S.box) S.box.remove();
        if (S.btn) S.btn.remove();
        return;
      }
      if (!S.box) {
        S.box = CPX.el("div", { class: "cpx-own cpx-audio", "aria-hidden": "true" });
        const stop = (e) => e.stopPropagation();
        S.btn = CPX.el(
          "button",
          {
            type: "button",
            class: "cpx-own cpx-audio-btn",
            title: CPX.t("audio.backTip"),
            "aria-label": CPX.t("audio.backTip"),
          },
          [
            CPX.el("span", { class: "cpx-audio-btn__c" }, [CPX.glyph("sound", 32), CPX.glyph("tv", 32)]),
            CPX.el("span", { class: "cpx-audio-btn__t" }, [
              CPX.el("span", { class: "cpx-audio-btn__now", text: CPX.t("audio.title") }),
              CPX.el("span", { class: "cpx-audio-btn__back", text: CPX.t("audio.back") }),
            ]),
          ],
        );
        S.btn.addEventListener("click", (e) => {
          e.stopPropagation();
          CPX.safely("audio:back", toVideo);
        });

        for (const t of ["dblclick", "mousedown", "pointerdown", "keydown", "keyup"]) S.btn.addEventListener(t, stop);
      }

      if (S.box.previousElementSibling !== video) video.after(S.box);
      if (S.btn.parentElement !== host || S.btn.nextElementSibling) host.appendChild(S.btn);
      S.btn.classList.toggle("cpx-audio-btn--small", host.clientHeight < SMALL_H);
    }

    function tick() {
      const p = CPX.player.get();
      const mp = p && p.mp;
      if (!mp) {
        S.audio = false;
        return overlay(false);
      }
      let path = "";
      try {
        path = String(mp.getPath() || "");
      } catch (_) {}

      if (mp !== S.mp || path !== S.path) {
        S.mp = mp;
        S.path = path;
        S.prev = null;
        S.tries = 0;
      }
      let q = null;
      try {
        q = mp.getQuality();
      } catch (_) {}
      const audio = isAudio(q);
      const want = CPX.settings.get(KEY) === true;
      if (S.prev === null) {
        if (want && !audio && restorable() && S.tries++ < RESTORE_TRIES) {
          const aq = audioOf(mp);
          if (!aq) return overlay(false);
          try {
            mp.setQuality(aq, false);
            log.info("вернул «Только звук»");
          } catch (e) {
            log.debug("«Только звук» не включился:", e && e.message);
          }
          return overlay(false);
        }
        S.prev = audio;
      } else if (audio !== S.prev) {
        S.prev = audio;
        if (audio !== want && Date.now() - S.pickAt < PICK_MS) CPX.settings.set(KEY, audio).catch(() => {});
      }
      S.audio = audio;

      overlay(audio && Date.now() - S.back > PICK_MS, p.video);
    }

    CPX.boot.add(
      "playerAudio",
      () => {
        setInterval(CPX.guard("audio:tick", tick), TICK_MS);

        document.addEventListener(
          "change",
          (e) => e.target instanceof Element && e.target.matches(QUALITY_INPUT) && (S.pickAt = Date.now()),
          true,
        );
      },
      74,
    );

    const state = () => ({
      hooked: S.hooked,
      shown: S.shown,
      audio: S.audio,
      want: CPX.settings.get(KEY) === true,
      available: !!(S.mp && audioOf(S.mp)),
    });
    CPX.diag.add("playerAudio", state);
    return { state };
  })();
}
