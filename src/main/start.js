export default function mainStart(CPX) {
  const root = document.documentElement;
  CPX.i18n.add({
    ru: {
      "start.dead": "Ember обновился — обновите страницу",
      "start.gone": "Ember выключен или обновлён — обновите страницу",
      "start.reload": "Обновить",
      "start.twin": "Включены две копии Ember",
      "start.twinText":
        "Работает {run}, вторая копия{other} ждёт. Оставьте одну: лишнюю выключите на странице расширений браузера и обновите эту страницу — иначе копии мешают друг другу, а вход и настройки у них разные.",
      "start.twinReload": "Обновить страницу",
      "start.twinClose": "Закрыть",
    },
    en: {
      "start.dead": "Ember was updated — reload the page",
      "start.gone": "Ember was turned off or updated — reload the page",
      "start.reload": "Reload",
      "start.twin": "Two copies of Ember are on",
      "start.twinText":
        "{run} is running, the other copy{other} is waiting. Keep one: turn off the extra one on the browser's extensions page and reload this page — the copies get in each other's way, and their sign-in and settings are separate.",
      "start.twinReload": "Reload page",
      "start.twinClose": "Close",
    },
  });

  const twinLater = (run, other) =>
    window.top === window &&
    setTimeout(() => CPX.safely("start:twin", () => !root.dataset.cpxDead && twinNotice(run, other)), 6000);
  if (root && root.dataset.cpx) {
    CPX.log("start").info(
      "на странице уже работает Ember " + root.dataset.cpx + " — эта копия (" + CPX.version + ") не стартует",
    );
    if (document.readyState === "loading") twinLater(root.dataset.cpx, CPX.version);
    return;
  }
  if (root) root.dataset.cpx = CPX.version;
  CPX.bg.on("bridge:twin", (d) => twinLater(CPX.version, d && d.ver));

  CPX.settings.ready.then(() => CPX.boot.run());

  CPX.bg.on("bridge:dead", (d) =>
    CPX.safely("start:dead", () => {
      if (root) root.dataset.cpxDead = "1";
      const text = CPX.t(d && d.reason === "gone" ? "start.gone" : "start.dead");
      if (CPX.ui && CPX.ui.toast)
        CPX.ui.toast({ text, timeout: 0, action: { label: CPX.t("start.reload"), onClick: () => location.reload() } });
    }),
  );

  function twinNotice(run, other) {
    if (!document.body || document.querySelector("[data-cpx-twin]")) return;
    const host = document.createElement("div");
    host.setAttribute("data-cpx-twin", "");
    const sh = host.attachShadow({ mode: "open" });
    const css = document.createElement("style");
    css.textContent =
      ".b{position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:2147483000;width:min(440px,calc(100vw - 32px));" +
      "box-sizing:border-box;padding:12px 14px;background:#18181b;color:#efeff1;border:1px solid #b8a7f0;border-radius:6px;" +
      "box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:13px;line-height:1.45}" +
      ".t{font-weight:700;margin:0 0 4px}.x{margin:0 0 10px;color:#c8c8d0}.r{display:flex;gap:8px;justify-content:flex-end}" +
      "button{font:inherit;font-weight:600;padding:5px 12px;border-radius:4px;cursor:pointer;border:1px solid #3a3a44;background:#26262c;color:#efeff1}" +
      "button.p{background:#b8a7f0;border-color:#b8a7f0;color:#18181b}";
    const box = CPX.el("div", { class: "b", role: "status" }, [
      CPX.el("p", { class: "t", text: CPX.t("start.twin") }),
      CPX.el("p", { class: "x", text: CPX.t("start.twinText", { run, other: other ? " (" + other + ")" : "" }) }),
    ]);
    const reload = CPX.el("button", { type: "button", class: "p", text: CPX.t("start.twinReload") });
    const close = CPX.el("button", { type: "button", text: CPX.t("start.twinClose") });
    reload.addEventListener("click", () => location.reload());
    close.addEventListener("click", () => host.remove());
    box.appendChild(CPX.el("div", { class: "r" }, [close, reload]));
    sh.append(css, box);
    document.body.appendChild(host);
  }
}
