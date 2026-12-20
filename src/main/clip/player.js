export default function createClipPlayer(CPX) {
  const t = CPX.t;
  const el = CPX.el;
  const SEEK_JL = 10;
  const IDLE_MS = 2000;
  const LEAVE_MS = 600;
  const LOAD_MS = 300;
  const LOOP_S = 10;
  const ICON = 20;
  const sess = { muted: false, loop: null };

  CPX.i18n.add({
    ru: {
      "ebp.play": "Воспроизвести (пробел)",
      "ebp.pause": "Пауза (пробел)",
      "ebp.mute": "Выключить звук (M)",
      "ebp.unmute": "Включить звук (M)",
      "ebp.loop": "Повтор (R)",
      "ebp.full": "На весь экран (F)",
      "ebp.unfull": "Выйти из полноэкранного режима (F)",
      "ebp.sound": "Включить звук",
      "ebp.again": "Сначала",
      "ebp.seek": "{a} из {b}",
      "ebp.volume": "Громкость",
      "ebp.time": "Время",
      "ebp.step": "{s} с",
    },
    en: {
      "ebp.play": "Play (space)",
      "ebp.pause": "Pause (space)",
      "ebp.mute": "Mute (M)",
      "ebp.unmute": "Unmute (M)",
      "ebp.loop": "Loop (R)",
      "ebp.full": "Full screen (F)",
      "ebp.unfull": "Exit full screen (F)",
      "ebp.sound": "Turn sound on",
      "ebp.again": "Play again",
      "ebp.seek": "{a} of {b}",
      "ebp.volume": "Volume",
      "ebp.time": "Time",
      "ebp.step": "{s} s",
    },
  });

  const P = {
    play: "M2 1h2v8H2z M4 2h2v6H4z M6 3h2v4H6z M8 4h1v2H8z",
    pause: "M2 1h2v8H2z M6 1h2v8H6z",
    vol: "M0 4h2v2H0z M2 3h1v4H2z M3 2h1v6H3z M4 1h1v8H4z M6 4h1v2H6z M7 2h1v1H7z M7 7h1v1H7z M8 3h1v4H8z",
    volLow: "M0 4h2v2H0z M2 3h1v4H2z M3 2h1v6H3z M4 1h1v8H4z M6 4h1v2H6z",
    mute: "M0 4h2v2H0z M2 3h1v4H2z M3 2h1v6H3z M4 1h1v8H4z M6 3h1v1H6z M8 3h1v1H8z M7 4h1v2H7z M6 6h1v1H6z M8 6h1v1H8z",
    loop: "M1 2h6v1H1z M7 1h1v3H7z M8 2h1v1H8z M1 3h1v3H1z M3 7h6v1H3z M2 6h1v3H2z M1 7h1v1H1z M8 4h1v3H8z",
    full: "M0 0h3v1H0z M0 1h1v2H0z M7 0h3v1H7z M9 1h1v2H9z M0 7h1v2H0z M0 9h3v1H0z M9 7h1v2H9z M7 9h3v1H7z",
    unfull: "M0 2h3v1H0z M2 0h1v2H2z M7 2h3v1H7z M7 0h1v2H7z M0 7h3v1H0z M2 8h1v2H2z M7 7h3v1H7z M7 8h1v2H7z",
  };
  const NS = "http://www.w3.org/2000/svg";
  function ico(name, size) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("width", size || ICON);
    s.setAttribute("height", size || ICON);
    s.setAttribute("viewBox", "0 0 10 10");
    s.setAttribute("shape-rendering", "crispEdges");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("fill", "currentColor");
    p.setAttribute("d", P[name]);
    s.appendChild(p);
    return s;
  }

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

  function fmt(s) {
    s = Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
  }
  function btn(icon, label, fn, extra) {
    const b = el("button", {
      type: "button",
      class: "ebp__btn" + (extra ? " " + extra : ""),
      "data-cpx-tip-side": "top",
    });
    b.set = (ic, lb) => {
      b.replaceChildren(ico(ic));
      b.setAttribute("aria-label", lb);
      b.dataset.cpxTip = lb;
    };
    b.set(icon, label);

    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!CPX.mz.reduced() && !CPX.mz.off()) {
        b.classList.remove("cpx-mz-tap");
        void b.offsetWidth;
        b.classList.add("cpx-mz-tap");
      }
      fn(e);
    });
    b.addEventListener("animationend", () => b.classList.remove("cpx-mz-tap"));
    return b;
  }

  function create(m, o) {
    o = o || {};
    m.controls = false;
    const VK = "ui.clipVolume";

    m.muted = sess.muted;
    let vol0 = Number(CPX.settings.get(VK));
    if (!(vol0 >= 0) && o.volumeDefault != null) vol0 = Number(o.volumeDefault);
    if (vol0 >= 0 && vol0 <= 100) m.volume = vol0 / 100;

    let destroyed = false;
    let started = false;
    let blocked = false;
    let autoMuted = false;
    let scrub = null;
    let overBar = false;
    let idleT = 0;
    let loadT = 0;
    let raf = 0;
    let shownSec = -1;
    let saveT = 0;
    let loopSet = sess.loop !== null;

    const playB = btn("play", t("ebp.play"), () => toggle());
    const cur = el("span", { class: "ebp__cur", text: "0:00" });
    const durT = el("span", { class: "ebp__dur", text: " / 0:00" });
    const time = el("span", { class: "ebp__time" }, [cur, durT]);
    const buf = el("div", { class: "ebp__buf" });
    const done = el("div", { class: "ebp__done" });
    const knob = el("div", { class: "ebp__knob" });
    const ht = el("div", { class: "ebp__ht", hidden: true });
    const line = el(
      "div",
      { class: "ebp__line", role: "slider", tabindex: "0", "aria-label": t("ebp.time"), "aria-valuemin": "0" },
      [el("div", { class: "ebp__track" }, [buf, done]), knob, ht],
    );
    const volB = btn("vol", t("ebp.mute"), () => setMuted(!m.muted));
    const vfill = el("div", { class: "ebp__vfill" });
    const vknob = el("div", { class: "ebp__vknob" });
    const vline = el(
      "div",
      {
        class: "ebp__vline",
        role: "slider",
        tabindex: "-1",
        "aria-label": t("ebp.volume"),
        "aria-valuemin": "0",
        "aria-valuemax": "100",
      },
      [el("div", { class: "ebp__vtrack" }, [vfill]), vknob],
    );
    const vol = el("div", { class: "ebp__vol" }, [volB, el("div", { class: "ebp__vwrap" }, [vline])]);
    const loopB = btn("loop", t("ebp.loop"), () => setLoop(!m.loop, true), "ebp__btn--toggle");
    const fullB = btn("full", t("ebp.full"), () => toggleFs());
    const row = el("div", { class: "ebp__row" }, [playB, vol, time, el("span", { class: "ebp__sp" }), loopB, fullB]);
    const bar = el("div", { class: "ebp__bar" }, [line, row]);

    const dim = el("div", { class: "ebp__dim" });
    const mid = el("div", { class: "ebp__mid" });
    const big = el("button", { type: "button", class: "ebp__big", "aria-label": t("ebp.play"), hidden: true }, [
      ico("play", 28),
    ]);
    const hint = el("button", { type: "button", class: "ebp__hint", hidden: true }, [
      ico("mute", 16),
      el("span", { text: t("ebp.sound") }),
    ]);
    const chip = el("div", { class: "ebp__chip", hidden: true });
    const hit = el("div", { class: "ebp__hit" });

    const root = el("div", { class: "ebp ebp--video" });
    root.append(m, hit, dim, mid, big, chip, hint, bar);

    const stepS = () => Math.min(5, Math.max(1, Math.round((m.duration || 50) / 10)));

    function paintTime() {
      const d = m.duration;
      const at = scrub && scrub.want != null ? scrub.want : m.currentTime;
      const r = d > 0 ? clamp01(at / d) : 0;
      done.style.transform = "scaleX(" + r + ")";
      knob.style.left = r * 100 + "%";
      const sec = Math.floor(at || 0);
      if (sec !== shownSec) {
        shownSec = sec;
        cur.textContent = fmt(sec);
        line.setAttribute("aria-valuenow", String(sec));
        line.setAttribute("aria-valuetext", t("ebp.seek", { a: fmt(sec), b: fmt(d) }));
      }
    }
    function paintBuf() {
      const d = m.duration;
      let end = 0;
      try {
        const b = m.buffered;
        for (let i = 0; i < b.length; i++) if (b.start(i) <= m.currentTime + 0.5) end = Math.max(end, b.end(i));
      } catch (_) {}
      buf.style.transform = "scaleX(" + (d > 0 ? clamp01(end / d) : 0) + ")";
    }
    function paintDur() {
      durT.textContent = " / " + fmt(m.duration);
      line.setAttribute("aria-valuemax", String(Math.floor(m.duration || 0)));
    }
    function paintState() {
      const p = m.paused;
      playB.set(p ? "play" : "pause", t(p ? "ebp.play" : "ebp.pause"));
      root.classList.toggle("ebp--paused", p);
      const ended = m.ended && !m.loop;
      root.classList.toggle("ebp--ended", ended);
      root.classList.toggle("ebp--blocked", blocked && p && !started);
      const showBig = (blocked && p && !started) || ended;
      big.hidden = !showBig;
      big.replaceChildren(ended ? ico("loop", 28) : ico("play", 28));
      big.setAttribute("aria-label", t(ended ? "ebp.again" : "ebp.play"));
      root.classList.toggle("ebp--dim", showBig || root.classList.contains("ebp--wait"));
    }
    function paintVol() {
      const v = m.muted ? 0 : m.volume;
      volB.set(v === 0 ? "mute" : v < 0.5 ? "volLow" : "vol", t(m.muted || v === 0 ? "ebp.unmute" : "ebp.mute"));
      vfill.style.transform = "scaleX(" + v + ")";
      vknob.style.left = v * 100 + "%";
      vline.setAttribute("aria-valuenow", String(Math.round(v * 100)));
      if (!m.muted && autoMuted) {
        autoMuted = false;
        hideHint();
      }
    }
    function frame() {
      raf = 0;
      if (destroyed || m.paused || root.classList.contains("ebp--idle")) return;
      paintTime();
      raf = requestAnimationFrame(frame);
    }
    const kick = () => !raf && !destroyed && (raf = requestAnimationFrame(frame));

    function keepShown() {
      return (
        m.paused ||
        m.ended ||
        scrub ||
        overBar ||
        root.classList.contains("ebp--wait") ||
        vol.matches(":hover") ||
        vol.classList.contains("ebp__vol--drag") ||
        (() => {
          const a = root.getRootNode().activeElement;
          return !!a && bar.contains(a);
        })()
      );
    }
    function wake(ms) {
      if (destroyed) return;
      root.classList.remove("ebp--idle");
      clearTimeout(idleT);
      idleT = setTimeout(idle, ms || IDLE_MS);
      paintTime();
      kick();
    }
    function idle() {
      if (destroyed) return;
      if (keepShown()) {
        idleT = setTimeout(idle, 500);
        return;
      }
      root.classList.add("ebp--idle");
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }
    {
      root.addEventListener("pointermove", () => {
        wake();
      });
      root.addEventListener("pointerleave", () => {
        clearTimeout(idleT);
        idleT = setTimeout(idle, LEAVE_MS);
      });
      bar.addEventListener("pointerenter", () => (overBar = true));
      bar.addEventListener("pointerleave", () => (overBar = false));
    }

    let flashT = 0;
    function flash(icon) {
      clearTimeout(flashT);
      const f = el("div", { class: "ebp__flash cpx-mz-tap" }, [ico(icon, 24)]);
      mid.replaceChildren(f);
      flashT = setTimeout(() => {
        if (CPX.mz.reduced() || CPX.mz.off()) return f.remove();
        f.classList.remove("cpx-mz-tap");
        f.classList.add("cpx-mz-out");
        flashT = setTimeout(() => f.remove(), 400);
      }, 260);
    }
    let chipT = 0;
    function showChip(d) {
      chip.textContent = (d < 0 ? "−" : "+") + t("ebp.step", { s: stepS() });
      chip.classList.toggle("ebp__chip--l", d < 0);
      chip.hidden = false;
      clearTimeout(chipT);
      chipT = setTimeout(() => (chip.hidden = true), 600);
    }
    function loading(on) {
      clearTimeout(loadT);
      if (!on) {
        root.classList.remove("ebp--wait");
        const s = mid.querySelector(".ebp__spin");
        if (s) s.remove();
        paintState();
        return;
      }
      loadT = setTimeout(() => {
        if (destroyed || m.paused) return;
        root.classList.add("ebp--wait");
        if (!mid.querySelector(".ebp__spin"))
          mid.replaceChildren(el("div", { class: "ebp__spin" }, [CPX.ui.spinner(6)]));
        paintState();
        wake();
      }, LOAD_MS);
    }
    function hideHint() {
      if (hint.hidden) return;
      if (CPX.mz.reduced() || CPX.mz.off()) return (hint.hidden = true);
      hint.classList.add("cpx-mz-out");
      setTimeout(() => {
        hint.hidden = true;
        hint.classList.remove("cpx-mz-out");
      }, 200);
    }

    function play() {
      const pr = m.play();
      if (pr && pr.catch) pr.catch(() => {});
    }
    function toggle() {
      if (autoMuted) {
        setMuted(false);
        if (m.paused) play();
        return;
      }
      if (m.paused || m.ended) {
        if (m.ended) m.currentTime = 0;
        blocked = false;
        play();
        flash("play");
      } else {
        m.pause();
        flash("pause");
      }
      wake();
    }
    function seekTo(sec) {
      if (!(m.duration > 0)) return;
      m.currentTime = Math.max(0, Math.min(m.duration - 0.05, sec));
      paintTime();
      paintBuf();
      wake();
    }
    function seek(d) {
      seekTo(m.currentTime + d * stepS());
      showChip(d);
    }
    function setMuted(v) {
      m.muted = !!v;
      if (!v && m.volume === 0) m.volume = 0.5;
      sess.muted = m.muted;
      wake();
    }
    function setVolume(v) {
      v = clamp01(v);
      m.volume = v;
      m.muted = v === 0;
      sess.muted = m.muted;
      wake();
    }
    function setLoop(v, byHand) {
      m.loop = !!v;
      if (byHand) {
        sess.loop = m.loop;
        loopSet = true;
      }
      loopB.classList.toggle("ebp__btn--on", m.loop);
      loopB.setAttribute("aria-pressed", m.loop ? "true" : "false");
      paintState();
    }
    setLoop(sess.loop === null ? false : sess.loop);
    const fsEl = () => (typeof o.fsTarget === "function" && o.fsTarget()) || root;
    const fsOn = () => {
      try {
        return fsEl().matches(":fullscreen");
      } catch (_) {
        return false;
      }
    };
    function toggleFs() {
      const target = fsEl();
      if (fsOn()) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      } else if (target.requestFullscreen) target.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    }
    function onFs() {
      const on = fsOn();
      root.classList.toggle("ebp--fs", on);
      fullB.set(on ? "unfull" : "full", t(on ? "ebp.unfull" : "ebp.full"));
      wake();
    }
    document.addEventListener("fullscreenchange", onFs);
    if (fsOn()) onFs();

    if (hit) {
      let pre = null;
      hit.addEventListener("click", (e) => {
        if (e.detail > 1) return;
        pre = { playing: !m.paused };
        toggle();
      });
      hit.addEventListener("dblclick", (e) => {
        e.preventDefault();
        if (pre && pre.playing && m.paused) play();
        else if (pre && !pre.playing && !m.paused) m.pause();
        toggleFs();
      });
    }
    big.addEventListener("mousedown", (e) => e.preventDefault());
    hint.addEventListener("mousedown", (e) => e.preventDefault());
    big.addEventListener("click", (e) => {
      e.stopPropagation();
      blocked = false;
      if (m.ended) m.currentTime = 0;
      play();
    });
    hint.addEventListener("click", (e) => {
      e.stopPropagation();
      setMuted(false);
      if (m.paused) play();
    });

    const ratioAt = (ev, node) => {
      const r = node.getBoundingClientRect();
      return r.width > 0 ? clamp01((ev.clientX - r.left) / r.width) : 0;
    };
    function hover(ev) {
      if (!(m.duration > 0)) return (ht.hidden = true);
      const r = ratioAt(ev, line);
      ht.hidden = false;
      ht.textContent = fmt(r * m.duration);

      const lr = line.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      const half = (ht.offsetWidth || 40) / 2;
      const x = Math.max(rr.left + 8 + half - lr.left, Math.min(rr.right - 8 - half - lr.left, r * lr.width));
      ht.style.left = x + "px";
    }
    function scrubTo(sec) {
      if (!scrub) return;
      scrub.want = Math.max(0, Math.min(m.duration - 0.05, sec));
      paintTime();
      if (!m.seeking) m.currentTime = scrub.want;
    }
    line.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !(m.duration > 0)) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        line.setPointerCapture(e.pointerId);
      } catch (_) {}
      scrub = { id: e.pointerId, want: null };
      root.classList.add("ebp--scrub");
      scrubTo(ratioAt(e, line) * m.duration);
      hover(e);
      wake();
    });
    line.addEventListener("pointermove", (e) => {
      hover(e);
      if (scrub && e.pointerId === scrub.id) scrubTo(ratioAt(e, line) * m.duration);
    });
    const endScrub = (e) => {
      if (!scrub || (e && e.pointerId !== scrub.id)) return;
      const want = scrub.want;
      scrub = null;
      if (want != null && Math.abs(m.currentTime - want) > 0.05) m.currentTime = want;
      root.classList.remove("ebp--scrub");
      paintTime();
      wake();
    };
    line.addEventListener("pointerup", endScrub);
    line.addEventListener("pointercancel", endScrub);
    line.addEventListener("pointerleave", () => !scrub && (ht.hidden = true));
    line.addEventListener("click", (e) => e.stopPropagation());
    m.addEventListener("seeked", () => {
      if (scrub && scrub.want != null && Math.abs(m.currentTime - scrub.want) > 0.05) m.currentTime = scrub.want;
    });

    let vdrag = null;
    vline.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        vline.setPointerCapture(e.pointerId);
      } catch (_) {}
      vdrag = e.pointerId;
      vol.classList.add("ebp__vol--drag");
      setVolume(ratioAt(e, vline));
    });
    vline.addEventListener("pointermove", (e) => vdrag === e.pointerId && setVolume(ratioAt(e, vline)));
    const endV = (e) => {
      if (vdrag !== e.pointerId) return;
      vdrag = null;
      vol.classList.remove("ebp__vol--drag");
    };
    vline.addEventListener("pointerup", endV);
    vline.addEventListener("pointercancel", endV);
    vline.addEventListener("click", (e) => e.stopPropagation());
    vol.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        setVolume((m.muted ? 0 : m.volume) + (e.deltaY < 0 ? 0.05 : -0.05));
      },
      { passive: false },
    );
    bar.addEventListener("click", (e) => e.stopPropagation());
    bar.addEventListener("dblclick", (e) => e.stopPropagation());

    const on = (n, f) => m.addEventListener(n, f);
    on("play", () => {
      started = true;
      blocked = false;
      paintState();
      wake();
    });
    on("pause", () => {
      loading(false);
      paintState();
      wake();
    });
    on("ended", () => {
      paintState();
      wake();
    });
    on("waiting", () => loading(true));
    on("playing", () => loading(false));
    on("canplay", () => loading(false));
    on("seeked", () => loading(false));
    on("timeupdate", () => {
      if (raf) return;
      paintTime();
    });
    on("progress", paintBuf);
    on("durationchange", () => {
      paintDur();
      paintTime();
    });
    on("loadedmetadata", () => {
      paintDur();
      paintBuf();

      if (!loopSet) setLoop(m.duration > 0 && m.duration < LOOP_S);
    });
    on("volumechange", () => {
      paintVol();
      if (m.muted) return;
      clearTimeout(saveT);
      saveT = setTimeout(() => CPX.settings.set(VK, Math.round(m.volume * 100)), 600);
    });
    paintState();
    paintVol();
    paintDur();
    paintTime();

    async function autoplay() {
      if (destroyed) return null;
      if (document.hidden) {
        await new Promise((res) =>
          document.addEventListener("visibilitychange", function w() {
            if (document.hidden) return;
            document.removeEventListener("visibilitychange", w);
            res();
          }),
        );
        if (destroyed) return null;
      }
      try {
        await m.play();
        return "sound";
      } catch (e) {
        if (destroyed || !e || e.name === "AbortError") return null;
        if (e.name === "NotAllowedError" && !m.muted) {
          const was = m.muted;
          m.muted = true;
          try {
            await m.play();
            if (!destroyed) {
              autoMuted = true;
              hint.hidden = false;
            }
            return "muted";
          } catch (e2) {
            m.muted = was;
            if (destroyed || (e2 && e2.name === "AbortError")) return null;
          }
        }
        if (e.name === "NotAllowedError") blocked = true;
        paintState();
        return "blocked";
      }
    }
    function key(e) {
      if (destroyed || e.ctrlKey || e.metaKey || e.altKey) return false;
      const c = e.code;
      const d = m.duration;
      if (c === "Space" || c === "KeyK") {
        if (!e.repeat) toggle();
      } else if (c === "ArrowLeft" || c === "ArrowRight") {
        seek(c === "ArrowLeft" ? -1 : 1);
      } else if (c === "KeyJ" || c === "KeyL") {
        seekTo(m.currentTime + (c === "KeyJ" ? -SEEK_JL : SEEK_JL));
        showChip(c === "KeyJ" ? -1 : 1);
        chip.textContent = (c === "KeyJ" ? "−" : "+") + t("ebp.step", { s: SEEK_JL });
      } else if (c === "ArrowUp" || c === "ArrowDown") {
        setVolume((m.muted ? 0 : m.volume) + (c === "ArrowUp" ? 0.1 : -0.1));
      } else if (c === "KeyM") {
        if (!e.repeat) setMuted(!m.muted);
      } else if (c === "KeyF") {
        if (!e.repeat) toggleFs();
      } else if (c === "KeyR") {
        if (!e.repeat) setLoop(!m.loop, true);
      } else if (c === "Home" || c === "End") {
        seekTo(c === "Home" ? 0 : d);
      } else if (/^(Digit|Numpad)[0-9]$/.test(c) && d > 0) {
        seekTo((d * Number(c.slice(-1))) / 10);
      } else return false;
      wake();
      return true;
    }
    function destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const x of [idleT, loadT, flashT, saveT, chipT]) clearTimeout(x);
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("fullscreenchange", onFs);
      if (fsOn() && fsEl() === root && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      try {
        m.pause();
        m.removeAttribute("src");
        m.load();
      } catch (_) {}
    }
    return {
      el: root,
      media: m,
      autoplay,
      key,
      seek,
      pause: () => m.pause(),
      muted: () => m.muted,
      setMuted: (v) => {
        m.muted = !!v;
        if (v) {
          autoMuted = true;
          hint.hidden = false;
        }
      },
      wake,
      destroy,
    };
  }

  function duck() {
    const st = { mp: null, media: [] };
    const p = CPX.player && CPX.player.get();
    const mp = p && p.mp;
    try {
      if (mp && typeof mp.isMuted === "function" && typeof mp.setMuted === "function" && !mp.isMuted()) {
        mp.setMuted(true);
        st.mp = mp;
      }
    } catch (_) {}
    for (const v of document.querySelectorAll("video, audio")) {
      if (p && v === p.video) continue;
      if (v.muted || v.paused) continue;
      v.muted = true;
      st.media.push(v);
    }
    return st;
  }

  function unduck(st) {
    if (!st) return;
    try {
      if (st.mp && st.mp.isMuted()) st.mp.setMuted(false);
    } catch (_) {}
    for (const v of st.media) if (v.isConnected && v.muted) v.muted = false;
  }

  return { create, duck, unduck };
}
