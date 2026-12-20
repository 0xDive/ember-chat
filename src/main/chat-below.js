export default function mainChatBelow(CPX) {
  CPX.chatBelow = (() => {
    const log = CPX.log("chat-below");
    const RATIO = 1.25;
    const MIN_CHAT = 300;
    const GAIN = 1.1;
    const MAIN = "main.twilight-main";
    const SCROLLER = ".root-scrollable";
    const COL = ".channel-root__right-column";
    const SDA =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline: scroll()") &&
      CSS.supports("timeline-scope: --a");

    const S = { geo: null, key: "", main: null, ro: null, raf: 0, js: !SDA, scrollOn: false };

    const enabled = () => CPX.settings.get("ui.chatBelow") !== false;
    const pageOk = () => {
      const k = CPX.route && CPX.route.kind;
      return k === "channel" || k === "video";
    };
    const chatW = () => {
      const st = CPX.chatWidth && CPX.chatWidth.state();
      return (st && st.shown) || 340;
    };

    function measure(main) {
      const r = main.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return null;
      const full = (r.width * 9) / 16;

      const p = full - (r.height - MIN_CHAT) <= 8 ? full : Math.min(full, r.height - MIN_CHAT);
      const pw = p < full ? (p * 16) / 9 : r.width;
      if (p <= 0 || pw < (r.width - chatW()) * GAIN) return null;
      return { x: r.left, y: r.top, w: r.width, p, c: r.height - p, pw, px: (r.width - pw) / 2 };
    }

    function resync() {
      requestAnimationFrame(
        CPX.guard("cb:resync", () => {
          const pp = document.querySelector(".channel-root + .persistent-player:not(.persistent-player--theatre)");
          const ph = document.querySelector(".channel-root__player");
          if (!pp || !ph || !pp.parentElement) return;
          const want = Math.round(ph.getBoundingClientRect().left - pp.parentElement.getBoundingClientRect().left);
          for (const prop of ["left", "inset-inline-start"]) {
            const v = pp.style.getPropertyValue(prop);
            if (v && Math.round(parseFloat(v)) !== want) pp.style.setProperty(prop, want + "px");
          }
        }),
      );
    }

    function apply(g) {
      const root = document.documentElement;
      const key = g ? [g.x, g.y, g.w, g.p, g.c, g.pw, g.px].map((v) => Math.round(v * 10) / 10).join(":") : "";
      if (key === S.key) return;
      S.key = key;
      if (!!S.geo !== !!g) {
        resync();

        if (CPX.chatWidth) CPX.chatWidth.relayout();
      }
      S.geo = g;
      root.classList.toggle("cpx-cb", !!g);
      root.classList.toggle("cpx-cb-js", !!g && S.js);
      if (!g) return;
      const st = root.style;
      st.setProperty("--cpx-cb-x", g.x + "px");
      st.setProperty("--cpx-cb-y", g.y + "px");
      st.setProperty("--cpx-cb-w", g.w + "px");
      st.setProperty("--cpx-cb-p", g.p + "px");
      st.setProperty("--cpx-cb-c", g.c + "px");
      st.setProperty("--cpx-cb-pw", g.pw + "px");
      st.setProperty("--cpx-cb-px", g.px + "px");
      if (S.js) follow();
    }

    function update() {
      S.raf = 0;
      const main = document.querySelector(MAIN);
      watchMain(main);
      const want = !!main && enabled() && pageOk() && innerWidth <= innerHeight * RATIO;
      const was = !!S.geo;
      apply(want ? measure(main) : null);
      if (was !== !!S.geo) log.debug(S.geo ? "чат под плеером" : "чат — как у Twitch");
    }
    const schedule = () => {
      if (!S.raf) S.raf = requestAnimationFrame(CPX.guard("cb:update", update));
    };

    function watchMain(main) {
      if (main === S.main) return;
      if (S.ro) S.ro.disconnect();
      S.main = main || null;
      S.ro = main ? new ResizeObserver(schedule) : null;
      if (S.ro) S.ro.observe(main);
    }

    const FOLLOWED = COL + ", .right-column__toggle-visibility";
    function follow() {
      const sc = document.querySelector(SCROLLER);
      const v = -(sc ? sc.scrollTop : 0) + "px";
      for (const el of document.querySelectorAll(FOLLOWED)) el.style.setProperty("--cpx-cb-s", v);
    }
    const onScroll = (e) => S.geo && S.js && e.target instanceof Element && e.target.matches(SCROLLER) && follow();
    function useJs(v) {
      S.js = !!v;
      if (S.js && !S.scrollOn) {
        document.addEventListener("scroll", onScroll, { capture: true, passive: true });
        S.scrollOn = true;
      }
      S.key = "";
      schedule();
    }

    function canScroll(el, dy) {
      if (el.scrollHeight <= el.clientHeight + 1) return false;
      const ov = getComputedStyle(el).overflowY;
      if (ov !== "auto" && ov !== "scroll") return false;
      return dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0;
    }
    function onWheel(e) {
      if (!S.geo || e.ctrlKey || !(e.target instanceof Element)) return;
      const col = e.target.closest(COL);
      if (!col || !col.closest(".right-column--beside")) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
      if (!dy || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      for (let el = e.target; el && el !== col.parentElement; el = el.parentElement) if (canScroll(el, dy)) return;
      const sc = document.querySelector(SCROLLER);
      if (sc) sc.scrollBy({ top: dy, behavior: "instant" });
    }

    CPX.boot.add(
      "chatBelow",
      () => {
        if (window.top !== window) return;
        window.addEventListener("resize", schedule, { passive: true });
        CPX.settings.on("ui.chatBelow", schedule);
        CPX.settings.on("chat.width", schedule);

        CPX.settings.on("chat.left", schedule);
        CPX.route.on(schedule);
        CPX.dom.on(MAIN, schedule);
        document.addEventListener("wheel", CPX.guard("cb:wheel", onWheel), { capture: true, passive: true });
        useJs(S.js);
      },
      93,
    );

    const state = () => ({
      on: !!S.geo,
      enabled: enabled(),
      sda: SDA,
      js: S.js,
      ratio: +(innerWidth / innerHeight).toFixed(2),
      geo: S.geo && Object.fromEntries(Object.entries(S.geo).map(([k, v]) => [k, Math.round(v)])),
    });
    CPX.diag.add("chatBelow", state);
    const api = { state, resync };

    return api;
  })();
}
