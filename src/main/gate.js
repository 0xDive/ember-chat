export default function mainGate(CPX) {
  const off = CPX.offPage(location);
  const KEY = "cpx.offPageReload";
  const LOOP_MS = 30000;
  const LOOP_MAX = 3;
  let state = "";
  const reload = () => {
    state = "";
    if (CPX.offPage(location) === off) return;
    const now = Date.now();
    let s = null;
    try {
      s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    } catch (_) {}
    const n = s && now - s.at < LOOP_MS ? s.n + 1 : 1;
    if (n > LOOP_MAX) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ at: n === 1 ? now : s.at, n }));
    } catch (_) {}
    state = "done";
    location.reload();
  };
  const check = () => {
    try {
      if (state || CPX.offPage(location) === off) return;
      state = "wait";

      setTimeout(() => {
        try {
          reload();
        } catch (_) {
          state = "";
        }
      }, 0);
    } catch (_) {}
  };
  for (const fn of ["pushState", "replaceState"]) {
    const orig = history[fn];
    history[fn] = function (...args) {
      const r = orig.apply(this, args);
      check();
      return r;
    };
  }
  window.addEventListener("popstate", check);
  if (off) CPX.log("off-page").info("особая страница Twitch — Ember здесь не работает:", location.pathname);
  return off;
}
