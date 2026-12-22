export default function mainUi(CPX) {
  CPX.ui = (() => {
    const log = CPX.log("ui");
    const ui = {};
    const U = {};
    ui._ = U;

    CPX.i18n.add({
      ru: {
        "ui.close": "Закрыть",
        "ui.pin": "Закрепить",
        "ui.unpin": "Открепить",
        "ui.cancel": "Отмена",
        "ui.ok": "ОК",
        "ui.confirm": "Подтвердить",
        "ui.loading": "Загрузка…",
        "ui.empty": "Пока пусто",
        "ui.error": "Не удалось загрузить",
        "ui.retry": "Повторить",
        "ui.clear": "Очистить",
        "ui.search": "Поиск",
        "ui.more": "Ещё",
        "ui.dismiss": "Скрыть",
      },
      en: {
        "ui.close": "Close",
        "ui.pin": "Pin",
        "ui.unpin": "Unpin",
        "ui.cancel": "Cancel",
        "ui.ok": "OK",
        "ui.confirm": "Confirm",
        "ui.loading": "Loading…",
        "ui.empty": "Nothing here yet",
        "ui.error": "Couldn't load",
        "ui.retry": "Retry",
        "ui.clear": "Clear",
        "ui.search": "Search",
        "ui.more": "More",
        "ui.dismiss": "Dismiss",
      },
    });

    const reduceMq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    U.reduced = () => reduceMq.matches;

    U.still = () => U.reduced() || CPX.mz.off();
    U.cls = (...a) => a.filter(Boolean).join(" ");

    const HOST_STYLE =
      "position:fixed;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;overflow:visible;display:block;z-index:2147483000;";
    const LAYERS = ["win", "modal", "over", "pop", "toast", "tip"];
    const FS_ESC_MS = 500;
    const L = {
      host: null,
      shadow: null,
      root: null,
      layers: {},
      sheet: null,
      styled: false,
      loading: false,
      failedAt: 0,
    };
    const shadows = new Set();
    const roots = new Set();
    const readyFns = [];
    let readyResolve;
    ui.ready = new Promise((r) => (readyResolve = r));

    function build() {
      const host = document.createElement("cpx-ui");
      host.className = "cpx-own";
      host.setAttribute("style", HOST_STYLE);
      const shadow = host.attachShadow({ mode: "closed" });
      const root = document.createElement("div");
      root.className = "cpx-ui";
      root.hidden = !L.styled;
      for (const n of LAYERS) {
        const d = document.createElement("div");
        d.className = "cpx-l cpx-l--" + n;
        root.appendChild(d);
        L.layers[n] = d;
      }
      shadow.appendChild(root);
      L.host = host;
      L.shadow = shadow;
      L.root = root;
      track(shadow, root, true);
      adopt(shadow, root);
      document.addEventListener("fullscreenchange", syncFullscreen);
      document.addEventListener("webkitfullscreenchange", syncFullscreen);
    }

    function layer(name) {
      if (!L.root) build();
      if (!L.host.isConnected) (target() || document.documentElement).appendChild(L.host);
      if (!L.sheet) loadStyles();
      return name ? L.layers[name] : L.root;
    }
    U.layer = layer;
    ui.mount = (node, name) => layer(name || "win").appendChild(node);

    const REPLACED = /^(VIDEO|IFRAME|IMG|CANVAS|OBJECT|EMBED)$/;
    function fsElement() {
      return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function target() {
      const fs = fsElement();

      if (fs && fs.nodeType === 1 && !REPLACED.test(fs.tagName)) return fs;
      return document.documentElement;
    }
    const fsFns = [];
    U.onFullscreen = (fn) => fsFns.push(fn);
    function syncFullscreen() {
      if (!L.host) return;

      const own = fsElement() === L.host;
      if (L.fsOwn && !own) L.fsOwnAt = Date.now();
      L.fsOwn = own;
      if (own) return;
      const t = target();
      if (!t || L.host.parentNode === t) return;

      if (typeof t.moveBefore === "function") {
        try {
          t.moveBefore(L.host, null);
        } catch (_) {
          t.appendChild(L.host);
        }
      } else t.appendChild(L.host);
      for (const fn of fsFns) CPX.safely("ui:fullscreen", fn);
    }

    ui._syncFullscreen = syncFullscreen;
    ui._host = () => L.host;

    function adopt(shadow, root) {
      shadows.add(shadow);
      if (root) {
        roots.add(root);
        applyTheme(root);
        root.classList.toggle("cpx-no-appear", CPX.mz.off());
      }
      if (L.sheet) shadow.adoptedStyleSheets = [L.sheet];
      else loadStyles();
    }
    U.adopt = adopt;

    async function loadStyles() {
      if (L.loading || L.sheet || Date.now() - L.failedAt < 10000) return;
      L.loading = true;
      for (let i = 0; i < 5; i++) {
        try {
          const text = await CPX.bg.call("iso.getText", { path: "ui.css" }, { timeout: 15000 });
          if (typeof text !== "string" || text.length < 100) throw new Error("ui.css пуст");
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(text);
          L.sheet = sheet;
          for (const s of shadows) s.adoptedStyleSheets = [sheet];
          L.styled = true;
          warmMasks(text);
          if (L.root) L.root.hidden = false;
          readyResolve();
          for (const fn of readyFns.splice(0)) CPX.safely("ui:ready", fn);
          return;
        } catch (e) {
          if (e && e.code === "dead") break;
          await CPX.sleep(700 * (i + 1));
        }
      }
      L.loading = false;
      L.failedAt = Date.now();
      log.warn("стили окон не загрузились — окна Ember появятся после удачного повтора");
    }

    function warmMasks(text) {
      const urls = [...new Set(String(text).match(/url\("data:image\/svg\+xml,[^"]+"\)/g) || [])];
      if (!urls.length) return;
      const run = () => {
        L.warm = urls.map((u) => {
          const im = new Image();
          im.src = u.slice(5, -2);
          if (typeof im.decode === "function") im.decode().catch(() => {});
          return im;
        });
      };
      if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 3000 });
      else setTimeout(run, 500);
    }

    CPX.boot.add(
      "ui:styles",
      () => {
        if (window.top === window) loadStyles();
      },
      90,
    );

    U.whenStyled = (fn) => (L.styled ? CPX.safely("ui:ready", fn) : readyFns.push(fn));
    U.styled = () => L.styled;

    const siteLight = () => document.documentElement.classList.contains("tw-root--theme-light");
    const isLight = () => {
      const mode = CPX.settings.get("general.theme");
      return mode === "light" || (mode !== "dark" && siteLight());
    };
    function applyTheme(root) {
      root.classList.toggle("cpx-ui--light", isLight());
    }

    function syncAppear() {
      CPX.mz.setOff(!!CPX.settings.get("general.noAppear"));
      for (const r of roots) r.classList.toggle("cpx-no-appear", CPX.mz.off());
    }
    syncAppear();
    CPX.settings.on("general.noAppear", syncAppear);

    let lastSiteLight;
    function syncTheme() {
      document.documentElement.classList.toggle("cpx-light", isLight());
      for (const r of roots) applyTheme(r);
      const light = siteLight();
      if (lastSiteLight !== light) {
        lastSiteLight = light;
        CPX.settingsPanel?.sendLook();
      }
    }
    CPX.settings.on("general.theme", syncTheme);
    CPX.boot.add(
      "ui:theme",
      () => {
        syncTheme();
        new MutationObserver(() => {
          syncTheme();
          document.documentElement.classList.toggle("cpx-no-appear", CPX.mz.off());
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      },
      90,
    );

    U.active = function () {
      let a = document.activeElement;
      for (const s of shadows) {
        if (a && s.host === a) {
          a = s.activeElement || a;
          break;
        }
      }
      return a;
    };
    U.focusIn = (el) => {
      const a = U.active();
      return !!(a && el && el.contains(a));
    };
    U.focus = (el) => {
      if (el && el.isConnected && typeof el.focus === "function") {
        try {
          el.focus({ preventScroll: true });
        } catch (_) {}
      }
    };
    const FOCUSABLE =
      'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    U.focusables = (root) =>
      [...root.querySelectorAll(FOCUSABLE)].filter((e) => e.offsetParent !== null || e.getClientRects().length);

    const innerPaths = new WeakMap();
    function track(shadow, root, isLayer) {
      shadow.addEventListener("pointerdown", (e) => innerPaths.set(e, e.composedPath()), true);
      root.addEventListener("mouseover", onTipOver);
      root.addEventListener("mouseout", onTipOut);
      root.addEventListener("focusin", onTipFocus);
      root.addEventListener("focusout", onTipOut);
      if (isLayer) {
        const stop = (e) => e.stopPropagation();
        root.addEventListener("keydown", stop);
        root.addEventListener("keyup", stop);
        root.addEventListener("keypress", stop);
      }
    }
    U.track = track;

    let epoch = 0;

    U.born = () => ++epoch;
    const outsideFns = [];
    U.onOutside = (fn) => outsideFns.push(fn);
    U.hasOpen = () => false;
    window.addEventListener(
      "pointerdown",
      (e) => {
        hideTip();
        if (!outsideFns.length || !U.hasOpen()) return;
        const outer = e.composedPath();
        const ep = epoch;
        setTimeout(() => {
          const path = innerPaths.get(e) || outer;
          for (const fn of outsideFns) CPX.safely("ui:outside", () => fn(path, ep, e));
        }, 0);
      },
      true,
    );

    const escFns = [];
    U.onEscape = (fn) => escFns.push(fn);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || e.isComposing) return;
        if (e.composedPath().some((node) => node instanceof HTMLDialogElement && node.open)) return;
        hideTip();

        if (fsElement() === L.host || Date.now() - (L.fsOwnAt || 0) < FS_ESC_MS) {
          if (fsElement() === L.host && document.exitFullscreen) document.exitFullscreen().catch(() => {});
          e.preventDefault();
          e.stopPropagation();
          return;
        }

        const a = U.active();
        if (a && a.hasAttribute && a.hasAttribute("data-cpx-esc") && a.value) return;
        for (const fn of escFns) {
          if (CPX.safely("ui:esc", () => fn(e)) === true) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
      },
      true,
    );

    U.viewW = () => document.documentElement.clientWidth || window.innerWidth;
    U.viewH = () => document.documentElement.clientHeight || window.innerHeight;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    U.clamp = clamp;

    function rectOf(a) {
      if (typeof a === "function") a = CPX.safely("ui:anchor", a);
      if (!a || typeof a !== "object") return null;
      if (typeof Element !== "undefined" && a instanceof Element) {
        if (!a.isConnected) return null;
        const r = a.getBoundingClientRect();
        if (!r.width && !r.height && !r.left && !r.top) return null;
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      }
      const x = typeof a.left === "number" ? a.left : a.x;
      const y = typeof a.top === "number" ? a.top : a.y;
      if (typeof x !== "number" || typeof y !== "number") return null;
      const w = Number(a.width) || 0;
      const h = Number(a.height) || 0;
      return { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h };
    }
    U.rectOf = rectOf;

    function alignPos(lo, hi, size, align, max, m) {
      let p = align === "start" ? lo : align === "end" ? hi - size : (lo + hi) / 2 - size / 2;

      if (align === "start" && p + size > max - m && hi - size >= m) p = hi - size;
      else if (align === "end" && p < m && lo + size <= max - m) p = lo;
      return p;
    }

    function place(el, a, o) {
      o = o || {};
      const m = o.margin != null ? o.margin : 8;
      const vw = U.viewW();
      const vh = U.viewH();
      const off = o.offset != null ? o.offset : 6;
      el.style.maxHeight = Math.max(80, vh - 2 * m) + "px";
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const space = {
        top: a.top - off - m,
        bottom: vh - a.bottom - off - m,
        left: a.left - off - m,
        right: vw - a.right - off - m,
      };
      const opp = { top: "bottom", bottom: "top", left: "right", right: "left" };
      let side = space[o.side] != null ? o.side : "bottom";
      const need = side === "top" || side === "bottom" ? h : w;
      if (space[side] < need) {
        if (space[opp[side]] >= need || space[opp[side]] > space[side]) side = opp[side];
      }
      const vert = side === "top" || side === "bottom";
      let x;
      let y;
      if (vert) {
        y = side === "bottom" ? a.bottom + off : a.top - off - h;
        x = alignPos(a.left, a.right, w, o.align || "center", vw, m);
      } else {
        x = side === "right" ? a.right + off : a.left - off - w;
        y = alignPos(a.top, a.bottom, h, o.align || "center", vh, m);
      }
      x = clamp(x, m, Math.max(m, vw - w - m));
      y = clamp(y, m, Math.max(m, vh - h - m));
      el.style.left = Math.round(x) + "px";
      el.style.top = Math.round(y) + "px";
      el.dataset.side = side;
      if (o.arrow) {
        const along = vert ? (a.left + a.right) / 2 - x : (a.top + a.bottom) / 2 - y;
        const size = vert ? w : h;
        const pad = 16;
        const at = Math.round(clamp(along, pad, Math.max(pad, size - pad)) - 6);
        o.arrow.style.left = vert ? at + "px" : "";
        o.arrow.style.top = vert ? "" : at + "px";
      }
      return side;
    }
    U.place = place;

    ui.chatRect = function () {
      const vw = U.viewW();
      const vh = U.viewH();
      const fs = fsElement();
      const cands = [
        CPX.list && typeof CPX.list.root === "function" ? CPX.list.root() : null,
        CPX.chat && typeof CPX.chat.root === "function" ? CPX.chat.root() : null,
        document.querySelector(".chat-list--default, .chat-list--other"),
        document.querySelector(".stream-chat"),
        document.querySelector(".chat-shell"),
      ];
      for (const el of cands) {
        if (!el || !el.isConnected || (fs && !fs.contains(el))) continue;
        const r = el.getBoundingClientRect();
        const left = Math.max(0, r.left);
        const top = Math.max(0, r.top);
        const right = Math.min(vw, r.right);
        const bottom = Math.min(vh, r.bottom);
        if (right - left >= 160 && bottom - top >= 120)
          return { left, top, right, bottom, width: right - left, height: bottom - top };
      }
      return { left: 0, top: 0, right: vw, bottom: vh, width: vw, height: vh };
    };

    const MZ_DUR = { "cpx-mz-in": 170, "cpx-mz-out": 140, "cpx-mz-tap": 120 };
    function onAnimEnd(el, name, fn) {
      let fired = false;
      let t = 0;
      const h = (e) => e.target === el && e.animationName === name && fin();
      function fin() {
        if (fired) return;
        fired = true;
        el.removeEventListener("animationend", h);
        clearTimeout(t);
        CPX.safely("ui:anim", fn);
      }
      el.addEventListener("animationend", h);
      t = setTimeout(fin, (MZ_DUR[name] || 200) + 60);
    }
    function restart(el, name) {
      if (el.classList.contains(name)) {
        el.classList.remove(name);
        void el.offsetWidth;
      }
      el.classList.add(name);
    }

    U.appear = function (el) {
      el._cpxOut = null;
      el.classList.remove("cpx-mz-out");
      if (U.still() || !L.styled) return;
      const tok = (el._cpxIn = {});
      restart(el, "cpx-mz-in");
      onAnimEnd(el, "cpx-mz-in", () => el._cpxIn === tok && el.classList.remove("cpx-mz-in"));
    };

    U.vanish = function (el, done) {
      if (tip.anchor instanceof Node && el.contains(tip.anchor)) hideTip();
      const fin = () => {
        el.remove();
        if (done) CPX.safely("ui:vanish", done);
      };
      el._cpxIn = null;
      el.classList.remove("cpx-mz-in");
      if (U.still() || !L.styled || !el.isConnected) return fin();
      const tok = (el._cpxOut = {});
      restart(el, "cpx-mz-out");
      onAnimEnd(el, "cpx-mz-out", () => el._cpxOut === tok && fin());
    };

    U.tap = function (el) {
      if (!el || U.still()) return;
      restart(el, "cpx-mz-tap");
      onAnimEnd(el, "cpx-mz-tap", () => el.classList.remove("cpx-mz-tap"));
    };

    U.surface = function (el, o) {
      o = o || {};
      el.classList.add("cpx-mz", "cpx-t-" + (o.tone || "panel"));
      if (o.shape === "mzj") el.classList.add("cpx-mzj");
      else el.classList.add("cpx-" + (o.shape || "k2"));
      if (o.cell) el.style.setProperty("--cpx-c", o.cell + "px");
      return el;
    };

    U.hash = CPX.mzj.hash;
    U.mzj = CPX.mzj.attach;
    U.unmzj = CPX.mzj.detach;
    U.reshape = CPX.mzj.reshape;

    const SVG_NS = "http://www.w3.org/2000/svg";
    const RING = "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z";
    const dot = (x, y, r) => ({
      d:
        "M" +
        (x - r) +
        " " +
        y +
        "a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        2 * r +
        " 0a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        -2 * r +
        " 0z",
      fill: true,
    });
    const ICONS = {
      close: "M5.5 5.5l9 9M14.5 5.5l-9 9",
      check: "M4.5 10.5l3.6 3.6L15.5 6.5",
      plus: "M10 4.5v11M4.5 10h11",
      minus: "M4.5 10h11",
      chevronDown: "M5.5 8l4.5 4.5L14.5 8",
      chevronUp: "M5.5 12l4.5-4.5 4.5 4.5",
      chevronLeft: "M12 5.5L7.5 10l4.5 4.5",
      chevronRight: "M8 5.5l4.5 4.5L8 14.5",
      arrowDown: "M10 4v12M5.5 11.5L10 16l4.5-4.5",
      arrowUp: "M10 16V4M5.5 8.5L10 4l4.5 4.5",
      arrowLeft: "M16 10H4M8.5 5.5L4 10l4.5 4.5",
      arrowRight: "M4 10h12M11.5 5.5L16 10l-4.5 4.5",
      kebab: [dot(10, 4.6, 1.55), dot(10, 10, 1.55), dot(10, 15.4, 1.55)],
      dots: [dot(4.6, 10, 1.55), dot(10, 10, 1.55), dot(15.4, 10, 1.55)],
      search: ["M13.8 8.8a5 5 0 1 1-10 0 5 5 0 0 1 10 0z", "M12.4 12.4L16.5 16.5"],
      clock: [RING, "M10 6.2V10l2.8 1.8"],
      ban: [RING, "M5.05 5.05l9.9 9.9"],

      unban: [RING, "M5.05 5.05l9.9 9.9"],
      checkCircle: [RING, "M6.8 10.2l2.2 2.2 4.3-4.6"],
      trash: [
        "M3.8 5.6h12.4",
        "M8 5.6V3.8h4v1.8",
        "M5.4 5.6l.9 10.6h7.4l.9-10.6",
        "M8.3 8.6v4.8M10 8.6v4.8M11.7 8.6v4.8",
      ],
      pin: ["M6.5 3.2h7", "M8 3.2v4.4L5.3 11.2h9.4L12 7.6V3.2", "M10 11.2v5.6"],
      pinFilled: [
        "M6.5 3.2h7",
        { d: "M8 3.2h4v4.4l2.7 3.6H5.3L8 7.6z", fill: true },
        "M8 3.2v4.4L5.3 11.2h9.4L12 7.6V3.2",
        "M10 11.2v5.6",
      ],
      roleGem: ["M2 7.6l3.6-4h8.8l3.6 4-8 9.2z", "M2 7.6h16M6.5 7.6 10 3.6l3.5 4-3.5 9.2z"],
      sword: ["M16.5 3.5l-.7 3.3-6.9 6.9-2.6-2.6 6.9-6.9z", "M4.6 10.6l4.8 4.8", "M6.4 13.6l-2.9 2.9"],
      warning: ["M10 3.3l7.4 13H2.6z", "M10 8.2v3.6", "M10 14.1v.1"],
      info: [RING, "M10 9.2v4.6", "M10 6.4v.1"],
      copy: ["M7.2 7.2h8.3v9.3H7.2z", "M12.8 7.2V3.5H4.5v9.3h2.7"],
      external: [
        "M11.5 3.8h4.7v4.7",
        "M16.2 3.8l-7 7",
        "M14.5 11.8v3.7a.8.8 0 0 1-.8.8H4.5a.8.8 0 0 1-.8-.8V6.3a.8.8 0 0 1 .8-.8h3.7",
      ],
      smile: [RING, "M7 11.6c.8 1.3 1.8 1.9 3 1.9s2.2-.6 3-1.9", "M7.6 7.9v.3M12.4 7.9v.3"],
      poll: ["M3.8 5.5h7.4", "M3.8 10h12.4", "M3.8 14.5h9.4"],
      prediction: ["M6.5 16V4", "M3.8 6.7L6.5 4l2.7 2.7", "M13.5 4v12", "M10.8 13.3l2.7 2.7 2.7-2.7"],
      user: ["M13 6.8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M4.2 16.5c.7-2.8 3-4.3 5.8-4.3s5.1 1.5 5.8 4.3"],
      history: ["M3.6 10a6.4 6.4 0 1 0 1.9-4.5", "M3.4 3.8v3h3", "M10 6.6V10l2.4 1.5"],
      refresh: ["M16 10a6 6 0 1 1-1.8-4.3", "M16.2 3.6v3.5h-3.5"],
      eye: [
        "M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z",
        "M12.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z",
      ],
      link: [
        "M8.6 11.4l2.8-2.8",
        "M9.3 6.3l1.2-1.2a3 3 0 0 1 4.3 4.3l-1.2 1.2",
        "M10.7 13.7l-1.2 1.2a3 3 0 0 1-4.3-4.3l1.2-1.2",
      ],
      message: ["M4.2 4.2h11.6a1 1 0 0 1 1 1v7.6a1 1 0 0 1-1 1H9.2l-4 3v-3h-1a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1z"],
      sliders: [
        "M3.8 6h6.2M14.8 6h1.4M3.8 14h1.4M9.8 14h6.4",
        "M14.6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9.6 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
      ],
      calendar: ["M4 5.5h12v10.7H4z", "M4 8.8h12", "M7.2 3.6v3.4M12.8 3.6v3.4"],
      shield: ["M10 3.2l6 2.3v4.2c0 3.6-2.6 6-6 7.1-3.4-1.1-6-3.5-6-7.1V5.5z"],

      logo7tv: [
        {
          d: "M15.35 6.67l.91-1.59 .49-.84L15.84 2.66V2.62H10.97l.91 1.59 .91 1.59 .51 .88H15.35zM5.29 17.33l.91-1.59 .91-1.59 .91-1.59 .91-1.59 .91-1.59 .91-1.59L11.44 6.63l-.91-1.59-.91-1.59L9.11 2.64H1.41l-.91 1.59L0 5.06l.91 1.59v.04h5.84l-.91 1.59-.91 1.59-.91 1.59-.91 1.59-.91 1.59L1.55 15.76l.91 1.59v.04H5.29zM12.92 17.33H15.71l.91-1.59 .91-1.59 .91-1.59 .91-1.59 .64-1.09-.91-1.59v-.04H16.28l-.91 1.59-.91 1.59-.13 .24-.91-1.59-.91-1.59-.13-.24-.91 1.59-.91 1.59L10.04 12.31l.91 1.59 .91 1.59 .91 1.59 .15 .26z",
          fill: true,
        },
      ],
    };

    ui.icon = function (name, size, set) {
      size = size || 16;
      if (set !== "line") {
        const g = CPX.glyph(name === "unban" ? "ban" : name, size);
        if (g) return g;
      }
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", size);
      svg.setAttribute("height", size);
      svg.setAttribute("viewBox", "0 0 20 20");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.setAttribute("class", "cpx-ico cpx-ico--" + CPX.safe.ident(name));
      let def = ICONS[name];
      if (!def) def = ICONS.dots;
      for (const part of Array.isArray(def) ? def : [def]) {
        const p = document.createElementNS(SVG_NS, "path");
        const fill = typeof part === "object" && part.fill;
        p.setAttribute("d", typeof part === "string" ? part : part.d);
        if (fill) {
          p.setAttribute("fill", "currentColor");
        } else {
          p.setAttribute("fill", "none");
          p.setAttribute("stroke", "currentColor");
          p.setAttribute("stroke-width", "1.6");
          p.setAttribute("stroke-linecap", "round");
          p.setAttribute("stroke-linejoin", "round");
        }
        svg.appendChild(p);
      }
      return svg;
    };
    ui.icons = () => Object.keys(ICONS);

    ui.addIcon = (name, def) => {
      if (name && def) ICONS[name] = def;
    };

    const tip = { el: null, body: null, tail: null, anchor: null, timer: 0, watch: 0, shown: false, key: "" };
    function tipBox() {
      if (!tip.el) {
        tip.el = U.surface(CPX.el("div", { class: "cpx-tip", role: "tooltip" }), { tone: "tip", shape: "k1" });
        tip.body = CPX.el("div", { class: "cpx-tip__text" });
        tip.tail = CPX.el("i", { class: "cpx-mz-tail", "aria-hidden": "true" });
        tip.el.append(tip.body, tip.tail);
        layer("tip").appendChild(tip.el);
      }
      if (!tip.el.isConnected) layer("tip").appendChild(tip.el);
      return tip.el;
    }
    function tipKey(c) {
      return typeof c === "string" ? "s:" + c : "o:" + JSON.stringify(c);
    }
    function fillTip(c) {
      const b = tip.body;
      b.textContent = "";
      const rich = typeof c !== "string";
      tip.el.classList.toggle("cpx-tip--rich", rich);
      b.className = rich ? "cpx-tip__rich" : "cpx-tip__text";
      if (!rich) {
        b.textContent = c;
        return;
      }
      if (c.head || c.value != null) {
        b.appendChild(
          CPX.el("div", { class: "cpx-tip__head" }, [
            CPX.el("span", { text: String(c.head || "") }),
            c.value != null ? CPX.el("b", { class: "cpx-tip__val", text: String(c.value) }) : null,
          ]),
        );
      }
      if (c.text) b.appendChild(CPX.el("div", { class: "cpx-tip__p", text: String(c.text) }));
      if (Array.isArray(c.rows) && c.rows.length) {
        const g = CPX.el("div", { class: "cpx-tip__rows" });
        for (const r of c.rows) {
          if (!r) continue;
          g.append(
            CPX.el("span", { class: "cpx-tip__k", text: String(r[0]) }),
            CPX.el("span", {
              class: "cpx-tip__v" + (r[2] === "lav" ? " cpx-tip__v--lav" : ""),
              text: String(r[1] == null ? "" : r[1]),
            }),
          );
        }
        b.appendChild(g);
      }
      if (c.foot) b.appendChild(CPX.el("div", { class: "cpx-tip__foot", text: String(c.foot) }));
    }
    function showTip(anchor, text, side, delay) {
      clearTimeout(tip.timer);
      tip.anchor = anchor;

      tip.timer = setTimeout(
        () => {
          if (tip.anchor !== anchor || !text) return;
          const r = rectOf(anchor);
          if (!r) return hideTip();
          const b = tipBox();
          const key = tipKey(text);
          if (key !== tip.key) {
            tip.key = key;
            fillTip(text);
          }
          b.style.maxHeight = "";
          U.whenStyled(() => {
            if (tip.anchor !== anchor) return;
            const sd = place(b, r, { side: side || "top", align: "center", offset: 8, margin: 6 });

            if (sd === "top" || sd === "bottom") {
              const x = clamp(
                (r.left + r.right) / 2 - parseFloat(b.style.left) - 6,
                6,
                Math.max(6, b.offsetWidth - 18),
              );
              b.style.setProperty("--cpx-tail-x", Math.round(x) + "px");
            }
            if (!tip.shown) {
              tip.shown = true;
              b.classList.add("cpx-on");
              U.appear(b);
            }

            clearInterval(tip.watch);
            if (anchor instanceof Element)
              tip.watch = setInterval(() => tip.anchor === anchor && !rectOf(anchor) && hideTip(), 400);
          });
        },
        tip.shown ? 0 : delay || 0,
      );
    }
    function hideTip() {
      clearTimeout(tip.timer);
      clearInterval(tip.watch);
      tip.anchor = null;
      if (!tip.el || !tip.shown) return;
      tip.shown = false;
      const b = tip.el;
      b._cpxIn = null;
      b.classList.remove("cpx-mz-in");
      if (U.still() || !b.isConnected) return b.classList.remove("cpx-on");
      const tok = (b._cpxOut = {});
      restart(b, "cpx-mz-out");
      onAnimEnd(b, "cpx-mz-out", () => {
        if (b._cpxOut !== tok) return;
        b.classList.remove("cpx-mz-out", "cpx-on");
      });
    }
    ui.tip = {
      show(anchor, text, opts) {
        const c = text && typeof text === "object" ? text : String(text == null ? "" : text);
        showTip(anchor, c, opts && opts.side, (opts && opts.delay) || 0);
      },

      hide(anchor) {
        if (!(anchor instanceof Element) || tip.anchor === anchor) hideTip();
      },
    };
    function tipTarget(t) {
      return t && t.closest ? t.closest("[data-cpx-tip]") : null;
    }
    function onTipOver(e) {
      const el = tipTarget(e.target);
      if (!el) return;
      if (el === tip.anchor) return;
      showTip(el, el.dataset.cpxTip, el.dataset.cpxTipSide, 120);
    }
    function onTipOut(e) {
      if (!tip.anchor) return;
      const to = e.relatedTarget;
      if (to && tip.anchor.contains && tip.anchor.contains(to)) return;
      hideTip();
    }
    function onTipFocus(e) {
      const el = tipTarget(e.target);

      if (el && el === e.target && el.matches(":focus-visible"))
        showTip(el, el.dataset.cpxTip, el.dataset.cpxTipSide, 0);
    }
    window.addEventListener("wheel", hideTip, { capture: true, passive: true });
    window.addEventListener("blur", hideTip);
    U.hideTip = hideTip;

    CPX.diag.add("ui", () => ({
      layer: !!(L.host && L.host.isConnected),
      styled: L.styled,
      inFullscreen: !!(L.host && fsElement() && L.host.parentNode === fsElement()),
      light: isLight(),
      shadows: shadows.size,
      tip: !!(tip.el && tip.el.classList.contains("cpx-on")),
    }));

    return ui;
  })();
}
