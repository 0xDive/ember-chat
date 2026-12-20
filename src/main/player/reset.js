export default function mainPlayerReset(CPX) {
  CPX.playerReset = (() => {
    const log = CPX.log("preset");
    const GROUP = ".video-player__default-player .player-controls__right-control-group";
    const POLL = 100;
    const DONE_WAIT = 20000;
    const START_WAIT = 3000;
    const DEBOUNCE = 1500;
    const WATCH = 2000;
    const ERR_WAIT = 3000;
    const STALL_MS = 20000;

    const DEAD_MS = 13000;
    const FROZEN_MS = 12000;
    const RETRY_ERRORS = [1000, 2000, 3000, 4000];
    const WINDOW = 10 * 60000;
    const MAX_AUTO = 5;
    const BACKOFF = [0, 15000, 30000, 60000, 120000];
    const NOTE_MS = 2500;

    CPX.i18n.add({
      ru: {
        "preset.btn": "Перезагрузить проигрыватель",
        "preset.busy": "Перезагружаем…",
        "preset.why.error": "Ошибка плеера #{code} — перезапускаем",
        "preset.why.stall": "Плеер завис на загрузке — перезапускаем",
        "preset.why.frozen": "Картинка застыла — перезапускаем плеер",
        "preset.done": "Плеер перезапущен",
      },
      en: {
        "preset.btn": "Reload player",
        "preset.busy": "Reloading…",
        "preset.why.error": "Player error #{code} — restarting",
        "preset.why.stall": "Player stuck loading — restarting",
        "preset.why.frozen": "Picture froze — restarting the player",
        "preset.done": "Player restarted",
      },
    });

    const ICON =
      '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="cpx-pr__svg">' +
      '<path d="M19.79 7.5A9 9 0 1 1 10.44 3.14" style="fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round"/>' +
      '<path d="M13.79 2.55L10.04 6.06L9.06 0.54z" style="fill:currentColor;stroke:none"/>' +
      '<path d="M10 8.2v7.6l6.2-3.8z" style="fill:currentColor;stroke:none"/></svg>';

    const R = {
      busy: false,
      endAt: 0,
      wrap: null,
      btn: null,
      stats: { manual: 0, auto: 0, ok: 0, fail: 0, viaCtx: 0, viaSrc: 0 },
      last: null,
    };

    const W = {
      errSince: 0,
      progressAt: 0,
      played: false,
      lastCt: -1,
      autos: [],
      timer: 0,
      vod: null,
      bufTop: 0,
      bufAt: 0,
    };

    function bufAhead(v) {
      try {
        const b = v.buffered;
        for (let i = 0; i < b.length; i++)
          if (b.start(i) <= v.currentTime + 0.1 && b.end(i) > v.currentTime) return b.end(i) - v.currentTime;
      } catch (_) {}
      return 0;
    }

    const btnOn = () => CPX.settings.get("player.resetButton") !== false;
    const autoOn = () => CPX.settings.get("player.autoReset") !== false;

    function snapshot(mp, v) {
      const s = { ct: v.currentTime };
      try {
        s.volume = mp.getVolume();
        s.muted = mp.isMuted();
        s.auto = mp.isAutoQualityMode();
        const q = mp.getQuality();
        s.quality = q && q.name;
        const d = mp.getDuration();
        if (Number.isFinite(d) && d > 0) {
          s.pos = mp.getPosition();

          s.paused = typeof mp.isPaused === "function" ? !!mp.isPaused() : v.paused;
        }
      } catch (e) {
        log.debug("снимок плеера неполный:", e && e.message);
      }

      if (!(s.pos > 0) && W.vod && W.vod.path === location.pathname) s.pos = W.vod.pos;
      return s;
    }

    function restore(mp, s) {
      const done = [];
      try {
        if (typeof s.volume === "number" && Math.abs(mp.getVolume() - s.volume) > 0.005) {
          mp.setVolume(s.volume);
          done.push("volume");
        }
        if (typeof s.muted === "boolean" && mp.isMuted() !== s.muted) {
          mp.setMuted(s.muted);
          done.push("muted");
        }
        if (s.auto === false && s.quality) {
          const cur = mp.getQuality();
          const q = (mp.getQualities() || []).find((x) => x && x.name === s.quality);
          if (q && (!cur || cur.name !== q.name || mp.isAutoQualityMode())) {
            mp.setQuality(q);
            done.push("quality");
          }
        } else if (s.auto === true && !mp.isAutoQualityMode()) {
          mp.setAutoQualityMode(true);
          done.push("auto");
        }
      } catch (e) {
        log.debug("не всё вернулось после перезагрузки:", e && e.message);
      }
      return done;
    }

    function source() {
      const host = CPX.player.host();
      const f =
        host &&
        CPX.react.down(
          host,
          (n) =>
            n.stateNode &&
            typeof n.stateNode.setSrc === "function" &&
            typeof n.stateNode.setInitialPlaybackSettings === "function",
          200,
          40000,
        );
      return f ? f.stateNode : null;
    }

    function reset(why) {
      if (R.busy) return Promise.resolve(false);
      const p = CPX.player.get();
      if (!p) return Promise.resolve(false);
      const snap = snapshot(p.mp, p.video);
      const c = CPX.player.ctx();
      try {
        if (c) {
          if (c.state.manualResetRequested)
            c.updateContext({ manualResetRequested: false }, () => c.requestManualReset());
          else c.requestManualReset();
          R.stats.viaCtx++;
        } else {
          const src = source();
          if (!src) return Promise.resolve(false);
          Promise.resolve(src.setSrc({ isNewMediaPlayerInstance: false })).catch((e) =>
            log.debug("setSrc:", e && e.message),
          );
          R.stats.viaSrc++;
        }
      } catch (e) {
        CPX.report("preset:reset", e);
        return Promise.resolve(false);
      }
      R.stats[String(why).startsWith("auto") ? "auto" : "manual"]++;
      R.busy = true;
      setBusy(true);
      log.info("перезагрузка проигрывателя:", why);
      return follow(snap, why);
    }

    function follow(snap, why) {
      const t0 = Date.now();
      let started = false;
      let restored = null;
      let seeked = !(snap.pos > 0);
      let errClear = false;
      const path = location.pathname;
      return new Promise((resolve) => {
        const finish = (ok) => {
          clearInterval(iv);
          R.busy = false;
          R.endAt = Date.now();
          R.stats[ok ? "ok" : "fail"]++;
          R.last = { why, ok, ms: R.endAt - t0, restored };
          setBusy(false);
          resolve(ok);
        };
        const iv = setInterval(
          CPX.guard("preset:follow", () => {
            const now = Date.now();

            if (location.pathname !== path) return finish(false);
            const p = CPX.player.get();
            let st = "";
            try {
              st = p ? p.mp.getState() : "";
            } catch (_) {}

            if (!started)
              started = (p && st !== "Playing") || (p && p.video.currentTime + 0.5 < snap.ct) || now - t0 > START_WAIT;

            const c = CPX.player.ctx();
            if (c && c.state.error == null) errClear = true;
            else if (c && errClear && started) return finish(false);
            if (started && p && (st === "Ready" || st === "Buffering" || st === "Playing")) {
              if (!restored) restored = restore(p.mp, snap);
              if (!seeked && st !== "Buffering") {
                seeked = true;
                try {
                  p.mp.seekTo(snap.pos);
                  if (snap.paused) p.mp.pause();
                } catch (_) {}
                if (snap.paused) return finish(true);
              }
              if (st === "Playing" && seeked) return finish(true);
            }
            if (now - t0 > DONE_WAIT) finish(false);
          }),
          POLL,
        );
      });
    }

    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };

    function makeButton(group) {
      const fs =
        group.querySelector('[data-a-target="player-fullscreen-button"]') ||
        [...group.querySelectorAll("button")].pop();
      const model = childOf(group, fs);
      if (!model) return null;
      const wrap = model.cloneNode(true);
      const btn = wrap.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      if (!btn || !svg) return null;
      for (const a of ["data-a-target", "aria-haspopup", "aria-pressed", "aria-expanded", "title"])
        btn.removeAttribute(a);
      wrap.classList.add("cpx-own", "cpx-pr");
      btn.classList.add("cpx-pr__btn");
      btn.type = "button";
      btn.setAttribute("aria-label", CPX.t("preset.btn"));
      svg.replaceWith(CPX.el.trusted(ICON));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (R.busy || Date.now() - R.endAt < DEBOUNCE) return;
        hideTip();
        if (CPX.route.kind === "moderator" && !CPX.player.host()?.contains(btn)) return;
        reset("кнопка");
      });

      btn.addEventListener("dblclick", (e) => e.stopPropagation());
      btn.addEventListener("mouseenter", () => showTip());
      btn.addEventListener("mouseleave", hideTip);
      btn.addEventListener("focus", () => btn.matches(":focus-visible") && showTip());
      btn.addEventListener("blur", hideTip);
      R.btn = btn;
      return wrap;
    }

    function showTip() {
      if (R.btn && CPX.ui && CPX.ui.tip)
        CPX.ui.tip.show(R.btn, CPX.t(R.busy ? "preset.busy" : "preset.btn"), { side: "top", delay: 150 });
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }

    function setBusy(v) {
      if (!R.wrap) return;
      R.wrap.classList.toggle("cpx-pr--busy", !!v);
      if (R.btn) {
        R.btn.setAttribute("aria-busy", v ? "true" : "false");
        R.btn.setAttribute("aria-label", CPX.t(v ? "preset.busy" : "preset.btn"));
        if (R.btn.matches(":hover")) showTip();
      }
    }

    function place(group) {
      if (CPX.route.kind === "moderator") {
        const host = CPX.player.host();
        if (!host) return unplace();
        group = host.querySelector(GROUP);
        if (!group) return unplace();
      } else group = group || document.querySelector(GROUP);
      if (!group || !btnOn() || window.top !== window) return;

      if (group.querySelector(".ffz--player-reset")) return unplace();
      if (!R.wrap || !R.wrap.isConnected || R.wrap.parentElement !== group) {
        if (!R.wrap) R.wrap = makeButton(group);
        if (!R.wrap) return;
      }

      const before =
        childOf(group, group.querySelector('button[aria-label*="alt+t" i]')) ||
        childOf(group, group.querySelector('[data-a-target="player-fullscreen-button"]'));
      if (before === R.wrap) return;
      if (R.wrap.parentElement === group && R.wrap.nextElementSibling === before) return;
      group.insertBefore(R.wrap, before && before.parentElement === group ? before : null);
      setBusy(R.busy);
    }

    function unplace() {
      if (R.wrap) R.wrap.remove();
    }

    function watch() {
      if (R.busy || window.top !== window) return;

      if (CPX.route.kind === "moderator" && btnOn() && (!R.wrap?.isConnected || !CPX.player.host()?.contains(R.wrap)))
        place();

      if (
        R.wrap &&
        R.wrap.isConnected &&
        R.wrap.parentElement &&
        R.wrap.parentElement.querySelector(".ffz--player-reset")
      )
        unplace();
      const p = CPX.player.get();
      const now = Date.now();
      if (!p) {
        W.errSince = W.progressAt = 0;
        return;
      }

      try {
        const d = p.mp.getDuration();
        if (Number.isFinite(d) && d > 0 && p.mp.getState() === "Playing")
          W.vod = { path: location.pathname, pos: p.mp.getPosition() };
      } catch (_) {}
      if (!autoOn()) return;
      const c = CPX.player.ctx();
      const err = c && c.state && c.state.error != null && !c.state.isOffline ? Number(c.state.error) : null;
      let why = "";
      if (err != null) {
        if (!W.errSince) W.errSince = now;
        if (RETRY_ERRORS.includes(err) && now - W.errSince >= ERR_WAIT) why = "error";
      } else W.errSince = 0;
      const v = p.video;
      let st = "";
      let userPaused = false;
      try {
        st = p.mp.getState();
        userPaused = typeof p.mp.isPaused === "function" ? !!p.mp.isPaused() : st === "Idle";
      } catch (_) {}
      const ct = v.currentTime;
      const ba = bufAhead(v);
      if (st === "Playing" && ct !== W.lastCt) {
        W.progressAt = now;
        W.played = true;
      }

      if (ct !== W.lastCt || ba > W.bufTop + 0.05 || !W.bufAt) {
        W.bufTop = ct !== W.lastCt ? ba : Math.max(W.bufTop, ba);
        W.bufAt = now;
      }
      W.lastCt = ct;

      const heard = !v.muted && v.volume > 0;
      const watching =
        err == null &&
        (!document.hidden || (heard && st !== "Ready")) &&
        st !== "Ended" &&
        !userPaused &&
        (W.played || st === "Buffering") &&
        CPX.player.live() &&
        !CPX.player.adShown();
      if (!watching || !W.progressAt) W.progressAt = W.bufAt = now;
      else {
        const frozen = st === "Playing" && !v.paused;
        const dead = !frozen && now - W.progressAt >= DEAD_MS && now - W.bufAt >= DEAD_MS;
        if (dead || now - W.progressAt >= (frozen ? FROZEN_MS : STALL_MS)) why = frozen ? "frozen" : "stall";
      }
      if (!why || navigator.onLine === false) return;
      W.autos = W.autos.filter((t) => now - t < WINDOW);
      if (W.autos.length >= MAX_AUTO) return;
      const gap = BACKOFF[Math.min(W.autos.length, BACKOFF.length - 1)];
      if (W.autos.length && now - W.autos[W.autos.length - 1] < gap) return;
      W.autos.push(now);
      W.errSince = W.progressAt = 0;
      log.info("самовосстановление:", why, err != null ? "#" + err : "");
      note("run", why, err);
      reset("auto:" + why + (err != null ? ":" + err : "")).then((ok) => note(ok ? "done" : null));
    }

    const N = { el: null, ico: null, text: null, t: 0 };
    function note(phase, why, code) {
      clearTimeout(N.t);
      if (!phase) return noteOut();
      const v = CPX.player.get() && CPX.player.get().video;
      const box = v && (v.closest(".video-player__container") || v.closest(".video-player") || v.parentElement);
      if (!box) return;
      if (!N.el) {
        N.ico = CPX.el("span", { class: "cpx-prn__ico", "aria-hidden": "true" });
        N.text = CPX.el("span", { class: "cpx-prn__t" });
        N.el = CPX.el(
          "div",
          { class: "cpx-own cpx-prn cpx-mz cpx-k2 cpx-t-raised", role: "status", "aria-live": "polite" },
          [N.ico, N.text],
        );
      }
      N.text.textContent =
        phase === "done" ? CPX.t("preset.done") : CPX.t("preset.why." + why, { code: code != null ? code : "" });
      N.ico.replaceChildren(CPX.glyph(phase === "done" ? "check" : "refresh", 14));
      N.el.classList.toggle("cpx-prn--done", phase === "done");
      if (N.el.parentElement !== box) {
        box.appendChild(N.el);
        CPX.mz.in(N.el);
      } else if (N.el._cpxMzOut) CPX.mz.in(N.el);
      if (phase === "done") N.t = setTimeout(noteOut, NOTE_MS);
    }
    function noteOut() {
      const el = N.el;
      if (!el || !el.isConnected) return;
      CPX.mz.out(el, () => el.remove());
    }

    CPX.boot.add(
      "playerReset",
      () => {
        if (window.top !== window) return;
        CPX.dom.on(GROUP, (g) => btnOn() && place(g));
        CPX.settings.on("player.resetButton", (v) => (v ? place() : unplace()));

        CPX.settings.on(
          "general.lang",
          () =>
            R.btn &&
            R.btn.setAttribute(
              "aria-label",
              CPX.t(R.wrap && R.wrap.classList.contains("cpx-pr--busy") ? "preset.busy" : "preset.btn"),
            ),
        );
        W.timer = setInterval(CPX.guard("preset:watch", watch), WATCH);

        window.addEventListener("online", () => setTimeout(CPX.guard("preset:watch", watch), 1000));

        document.addEventListener("visibilitychange", () => !document.hidden && (W.progressAt = 0));

        CPX.route.on((next, prev) => {
          if (next.kind === "moderator" || prev.kind === "moderator") {
            unplace();
            place();
          }
          W.errSince = W.progressAt = 0;
          W.played = false;
          W.lastCt = -1;
        });
      },
      74,
    );

    CPX.diag.add("playerReset", () => ({
      button: !!(R.wrap && R.wrap.isConnected),
      busy: R.busy,
      auto: autoOn(),
      autosLast10min: W.autos.filter((t) => Date.now() - t < WINDOW).length,
      watch: { err: !!W.errSince, played: W.played, stuck: W.progressAt ? Date.now() - W.progressAt : 0 },
      stats: R.stats,
      last: R.last,
    }));

    const api = {
      reset,
      busy: () => R.busy,
      state: () => ({ busy: R.busy, last: R.last, stats: Object.assign({}, R.stats), autos: W.autos.slice() }),
    };

    return api;
  })();
}
