export default function mainChannelHero(CPX) {
  const log = CPX.log("channel-hero");
  const HERO = ".home-live-hero__overlay";
  const WATCH = 'a[data-a-target="home-live-overlay-button"]';
  const SETTLE_MS = [700, 2500];
  const S = { path: "", at: 0, fixed: 0, seen: 0, timers: [] };

  function crooked() {
    const pp = document.querySelector(".persistent-player");
    const ph = document.querySelector(".channel-root__player");
    if (!pp || !ph) return false;
    const a = pp.getBoundingClientRect();
    const b = ph.getBoundingClientRect();
    if (!a.width || !b.width) return false;
    return a.left < b.left - 2 || a.right > b.right + 2 || a.bottom > b.bottom + 2;
  }

  function check() {
    if (CPX.route.kind !== "channel" || !/^\/[a-z0-9_]{1,25}\/?$/i.test(location.pathname)) return;
    if (history.state?.usr?.channelView === "Home") return;
    const hero = document.querySelector(HERO);
    if (!hero) return;
    const btn = hero.querySelector(WATCH);
    const path = location.pathname;
    if (!btn || btn.getAttribute("href") !== path || !crooked()) return;
    if (S.path === path && Date.now() - S.at < 10000) return;
    S.path = path;
    S.at = Date.now();
    S.fixed++;
    log.info("большой блок эфира с кривым плеером — включаю обычный просмотр (как после F5):", path);
    btn.click();
  }

  function cancel() {
    for (const t of S.timers) clearTimeout(t);
    S.timers = [];
  }

  function schedule() {
    cancel();
    S.timers = SETTLE_MS.map((ms) => setTimeout(CPX.guard("channel-hero:check", check), ms));
  }

  CPX.boot.add(
    "channel-hero",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(HERO, () => {
        S.seen++;
        schedule();
      });
      CPX.route.on(() => schedule());
      window.addEventListener("popstate", cancel);
      document.addEventListener(
        "click",
        (e) => {
          if (e.isTrusted && e.target instanceof Element && e.target.closest("a, [role=tab]")) cancel();
        },
        true,
      );
    },
    74,
  );

  CPX.diag.add("channelHero", () => ({ seen: S.seen, fixed: S.fixed, hero: !!document.querySelector(HERO) }));
}
