export default function bgUpdate(CPX) {
  const log = CPX.log("update");
  let ready = null;
  let later = "";
  const LATER_KEY = "cpx.updateLater";
  const laterLoaded = (chrome.storage.session ? chrome.storage.session.get(LATER_KEY) : Promise.resolve({}))
    .then((r) => (later = String((r && r[LATER_KEY]) || "")))
    .catch(() => {});

  const chromium = chrome.runtime.getURL("").startsWith("chrome-extension://");
  function onAvailable(d) {
    ready = String((d && d.version) || "").slice(0, 32) || "?";
    log.info("вышло обновление", ready);
    laterLoaded.then(() => later !== ready && CPX.router.toTabs("ext.update", { version: ready }));
  }
  try {
    if (chromium) chrome.runtime.onUpdateAvailable.addListener(onAvailable);
  } catch (_) {}

  CPX.router.handle(
    "ext.update",
    async () => (await laterLoaded, ready && later !== ready ? { version: ready } : null),
    { page: true },
  );
  CPX.router.handle(
    "ext.updateLater",
    () => {
      if (!ready) return false;
      later = ready;
      if (chrome.storage.session) chrome.storage.session.set({ [LATER_KEY]: later }).catch(() => {});
      log.info("обновление — не сейчас", later);
      return true;
    },
    { page: true },
  );

  CPX.router.handle(
    "ext.applyUpdate",
    () => {
      if (!ready) return false;
      CPX.router.toTabs("ext.reloadSoon", {});
      setTimeout(() => chrome.runtime.reload(), 400);
      return true;
    },
    { page: true },
  );
}
