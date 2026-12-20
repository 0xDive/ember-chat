export default function bgStart(CPX) {
  try {
    if (chrome.storage.local.setAccessLevel)
      chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }).catch(() => {});
  } catch (_) {}

  (function start(n) {
    CPX.settings.load().then(
      () => CPX.boot.run(),
      (e) => {
        CPX.log("start").warn("настройки не прочитались (попытка " + (n + 1) + "):", e && e.message);
        if (n < 5) setTimeout(() => start(n + 1), 2000 * (n + 1));
      },
    );
  })(0);
}
