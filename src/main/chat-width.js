export default function mainChatWidth(CPX) {
  CPX.chatWidth = (() => {
    const log = CPX.log("chatw");
    const DEF = 380;
    const TWITCH = 340;
    const WMIN = 300;
    const WMAX = 700;
    const MIN_VIDEO = 480;
    const COL = ".channel-root__right-column";
    const HOLD_IDLE_MS = 400;
    const TWEEN_MS = 180;
    const RELAYOUT_MS = 120;

    const LIVE_SEL =
      ":is(.channel-root__right-column, .right-column--theatre, .right-column__toggle-visibility, .chat-shell__expanded, .persistent-player, .channel-root__player, .channel-info-content, .channel-page__video-player--theatre-mode, .whispers-open-threads)";

    CPX.i18n.add({
      ru: { "chatw.grip": "Потяните — ширина чата · двойной щелчок — по умолчанию" },
      en: { "chatw.grip": "Drag to resize the chat · double-click for the default" },
    });

    const S = { w: null, drag: null, grip: null, raf: 0, idleT: 0, relayT: 0, tween: 0, from: 0, live: undefined };
    const ev = new CPX.Emitter();

    const RO = (() => {
      const Native = window.ResizeObserver;

      const frames = () =>
        String(new Error().stack || "")
          .split("\n")
          .filter((l) => /:\d+:\d+\)?\s*$/.test(l));
      const where = (l) => (/(<anonymous code>|[^\s(@]+):\d+:\d+\)?\s*$/.exec(l || "") || [])[1] || "";
      const own = where(frames()[1]);
      if (typeof Native !== "function" || !/^(?:chrome|moz)-extension:\/\/|^<anonymous code>$/.test(own))
        return { on: false, hold() {}, release() {} };
      let holding = false;
      const missed = new Set();
      const targets = new WeakMap();

      const callerOurs = () => where(frames()[3]) === own;
      class ResizeObserver extends Native {
        constructor(cb) {
          const foreign = typeof cb === "function" && !callerOurs();
          super(
            foreign
              ? function (entries, obs) {
                  if (holding) return void missed.add(obs);
                  return cb.call(this, entries, obs);
                }
              : cb,
          );
          if (foreign) targets.set(this, new Map());
        }
        observe(t, o) {
          const m = targets.get(this);
          if (m) m.set(t, o);
          return super.observe(t, o);
        }
        unobserve(t) {
          const m = targets.get(this);
          if (m) m.delete(t);
          return super.unobserve(t);
        }
        disconnect() {
          const m = targets.get(this);
          if (m) m.clear();
          missed.delete(this);
          return super.disconnect();
        }
      }
      window.ResizeObserver = ResizeObserver;
      return {
        on: true,
        hold() {
          holding = true;
        },

        release() {
          holding = false;
          for (const o of missed) {
            for (const [t, opt] of targets.get(o) || []) {
              try {
                Native.prototype.unobserve.call(o, t);
                Native.prototype.observe.call(o, t, opt);
              } catch (_) {}
            }
          }
          missed.clear();
        },
      };
    })();

    const roomNow = () => {
      const main = document.querySelector("main");
      return main && main.clientWidth ? main.clientWidth - MIN_VIDEO : WMAX;
    };
    const clamp = (w, room) => {
      w = Math.round(Math.max(WMIN, Math.min(WMAX, w)));
      if (w <= TWITCH) return w;
      return Math.max(TWITCH, Math.min(w, room === undefined ? roomNow() : room));
    };
    const setting = () => {
      const v = Number(CPX.settings.get("chat.width"));
      return Number.isFinite(v) && v > 0 ? v : DEF;
    };

    function live() {
      if (S.live !== undefined) return S.live;
      S.live = null;
      try {
        const reg = new CSSStyleSheet();
        reg.replaceSync('@property --cpx-cw { syntax: "<length>"; inherits: false; initial-value: 340px; }');
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(LIVE_SEL + " { --cpx-cw: 340px; }");
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, reg, sheet];
        S.live = sheet.cssRules[0].style;
      } catch (e) {
        log.debug("своя таблица ширины не встала — переменная на <html>:", e && e.message);
      }
      return S.live;
    }

    function apply(w) {
      if (w === S.w) return false;
      S.w = w;
      const root = document.documentElement;
      root.classList.toggle("cpx-chatw", w !== TWITCH);
      (live() || root.style).setProperty("--cpx-cw", w + "px");
      return true;
    }

    function relayout() {
      clearTimeout(S.relayT);
      S.relayT = setTimeout(() => window.dispatchEvent(new Event("resize")), RELAYOUT_MS);
    }

    function begin() {
      S.from = S.w;
      document.documentElement.classList.add("cpx-chatw-dragging");
      ev.emit("drag", true);
    }
    function end() {
      cancelAnimationFrame(S.raf);
      S.raf = 0;
      clearTimeout(S.idleT);
      document.documentElement.classList.remove("cpx-chatw-dragging");
      RO.release();
      ev.emit("drag", false);
      if (S.w !== S.from) relayout();
    }

    function frame() {
      RO.hold();
      clearTimeout(S.idleT);
      S.idleT = setTimeout(RO.release, HOLD_IDLE_MS);
      if (!S.raf)
        S.raf = requestAnimationFrame(() => {
          S.raf = 0;
          if (S.drag) apply(S.drag.want);
        });
    }

    function tween(to) {
      stopTween();
      if (to === S.w || CPX.mz.reduced()) {
        if (apply(to)) relayout();
        return;
      }
      const from = S.w;
      const t0 = performance.now();
      begin();
      RO.hold();
      const step = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / TWEEN_MS));
        apply(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
        if (k < 1) S.tween = requestAnimationFrame(step);
        else {
          S.tween = 0;
          end();
        }
      };
      S.tween = requestAnimationFrame(step);
    }
    function stopTween() {
      if (!S.tween) return;
      cancelAnimationFrame(S.tween);
      S.tween = 0;
      end();
    }

    function onDown(e) {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      stopTween();
      const g = e.currentTarget;
      g.setPointerCapture(e.pointerId);

      const gr = g.getBoundingClientRect();
      const cr = g.parentElement.getBoundingClientRect();
      S.drag = {
        x: e.clientX,
        w: S.w,
        want: S.w,
        room: roomNow(),
        id: e.pointerId,
        right: gr.left + gr.width / 2 > cr.left + cr.width / 2,
      };
      g.classList.add("cpx-chatw-grip--drag");
      begin();
    }
    function onMove(e) {
      const d = S.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = d.right ? e.clientX - d.x : d.x - e.clientX;
      d.want = clamp(d.w + dx, d.room);
      frame();
    }

    function onUp(e) {
      const d = S.drag;
      if (!d || e.pointerId !== d.id) return;
      finish(d);
    }
    function finish(d) {
      S.drag = null;
      if (S.grip) S.grip.classList.remove("cpx-chatw-grip--drag");
      apply(d.want);
      end();
      if (S.w !== d.w) save(S.w);
    }
    function save(w) {
      CPX.settings.set("chat.width", w).catch((err) => log.warn("ширина чата не сохранена:", err && err.message));
    }

    function grip() {
      if (S.grip) return S.grip;
      const g = CPX.el("div", {
        class: "cpx-own cpx-chatw-grip",
        role: "separator",
        "aria-orientation": "vertical",
        "aria-label": CPX.t("chatw.grip"),
        "data-cpx-tip": CPX.t("chatw.grip"),
      });
      g.addEventListener("pointerdown", onDown);
      g.addEventListener("pointermove", onMove);
      g.addEventListener("dblclick", (e) => {
        e.preventDefault();
        tween(clamp(DEF));
        save(DEF);
      });
      S.grip = g;

      CPX.dom.gone(g, () => {
        g.remove();
        S.grip = null;
        if (S.drag) finish(S.drag);
        setTimeout(
          CPX.guard("chatw:place", () => place()),
          50,
        );
      });
      return g;
    }

    function holdMarquee(el) {
      if (el._cpxHeld) return;
      el._cpxHeld = true;
      const delay = parseFloat(getComputedStyle(el).animationDelay) || 0;
      if (delay <= 0) return;
      el.style.visibility = "hidden";
      el.addEventListener("animationstart", () => el.style.removeProperty("visibility"), { once: true });
    }

    function place(col) {
      col = col || document.querySelector(COL);
      if (!col || !col.isConnected) return;
      const g = grip();
      if (g.parentNode !== col) col.appendChild(g);
    }

    CPX.boot.add(
      "chatWidth",
      () => {
        if (window.top !== window) return;
        apply(clamp(setting()));
        const busy = () => !!(S.drag || S.tween);
        CPX.settings.on("chat.width", () => !busy() && apply(clamp(setting())) && relayout());
        const side = () =>
          document.documentElement.classList.toggle("cpx-chatleft", CPX.settings.get("chat.left") === true);
        side();
        CPX.settings.on("chat.left", () => {
          side();
          if (CPX.chatBelow) CPX.chatBelow.resync();
          relayout();
        });
        window.addEventListener("pointerup", onUp, true);
        window.addEventListener("pointercancel", onUp, true);
        CPX.dom.on(COL, (col) => CPX.safely("chatw:place", () => place(col)));
        CPX.dom.on('[class*="marqueeAnimation__wrapView"]', (el) => CPX.safely("chatw:marquee", () => holdMarquee(el)));

        window.addEventListener("resize", (e) => e.isTrusted && !busy() && apply(clamp(setting())) && relayout());
      },
      93,
    );

    function state() {
      const rc = document.documentElement.classList;
      return {
        setting: setting(),
        shown: S.w,
        on: rc.contains("cpx-chatw"),
        left: rc.contains("cpx-chatleft"),
        grip: !!(S.grip && S.grip.isConnected),
        dragging: !!S.drag,
        live: !!S.live,
        roHold: RO.on,
      };
    }
    CPX.diag.add("chatWidth", state);

    const api = { state, ev, relayout };

    return api;
  })();
}
