export default function isoTheme(CPX) {
  if (window !== window.top || location.hostname !== "www.twitch.tv") return;
  let last;
  let timer;
  function sync() {
    if (document.hidden || !chrome.runtime?.id) return;
    const cls = document.documentElement.classList;
    const light = cls.contains("tw-root--theme-light");
    if (light === last || (!light && !cls.contains("tw-root--theme-dark"))) return;
    last = light;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.hidden || !chrome.runtime?.id) return;

      chrome.runtime.sendMessage({ cpxSiteLight: light }).catch(() => {});
    }, 120);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) last = undefined;
    else sync();
  });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  sync();
}
