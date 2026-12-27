export function newerVersion(tag, current) {
  if (!/^v?\d+\.\d+\.\d+$/.test(tag)) throw new Error("Invalid release tag");
  const installed = current.split(".").map(Number);
  const next = tag.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) if (next[i] !== installed[i]) return next[i] > installed[i];
  return false;
}

export function updateButton(CPX, popup) {
  const ru = CPX.i18n.lang === "ru";
  const button = document.createElement("button");
  button.className = popup ? "btn btn-ghost btn-wide" : "btn";
  button.type = "button";
  const check = ru ? "Проверить обновления" : "Check for updates";
  button.textContent = check;
  let release = "";
  function show(tag, manual) {
    if (newerVersion(tag, CPX.version)) {
      release = tag;
      button.textContent = (ru ? "Скачать Ember " : "Download Ember ") + tag;
    } else button.textContent = manual ? (ru ? "Обновлений нет" : "Up to date") : check;
  }
  async function refresh(manual) {
    button.disabled = true;
    try {
      if (!manual) {
        const { emberRelease } = await chrome.storage.local.get("emberRelease");
        if (emberRelease && Date.now() - emberRelease.time < 86400000) return show(emberRelease.tag, false);
      }
      button.textContent = ru ? "Проверка…" : "Checking…";
      const response = await fetch("https://api.github.com/repos/0xDive/ember-chat/releases/latest", {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("GitHub " + response.status);
      const { tag_name: tag } = await response.json();
      show(tag, manual);
      await chrome.storage.local.set({ emberRelease: { tag, time: Date.now() } });
    } catch {
      if (!release) button.textContent = manual ? (ru ? "Ошибка. Повторить" : "Check failed. Retry") : check;
    } finally {
      button.disabled = false;
    }
  }
  button.onclick = () =>
    release
      ? chrome.tabs.create({ url: "https://github.com/0xDive/ember-chat/releases/tag/" + release })
      : void refresh(true);
  if (popup) void refresh(false);
  return button;
}
