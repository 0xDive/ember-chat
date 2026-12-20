export default function mainUpdateNotice(CPX) {
  CPX.i18n.add({
    ru: {
      "upd.text": "Вышло обновление Ember ({v})",
      "upd.apply": "Обновить",
      "upd.later": "Не сейчас — обновится при перезапуске браузера",
    },
    en: {
      "upd.text": "A Ember update is ready ({v})",
      "upd.apply": "Update",
      "upd.later": "Not now — it will update when the browser restarts",
    },
  });

  let shown = "";
  const chatOnly = () => CPX.route.kind === "popout" || CPX.route.kind === "embed";

  function show(info) {
    if (!info || !info.version || window.top !== window || shown === info.version || chatOnly()) return;
    shown = info.version;
    CPX.ui.toast({
      text: CPX.t("upd.text", { v: info.version }),
      timeout: 30000,
      where: "page",
      action: { label: CPX.t("upd.apply"), onClick: () => CPX.bg.call("ext.applyUpdate").catch(() => {}) },
      dismiss: { label: CPX.t("upd.later"), onClick: () => CPX.bg.call("ext.updateLater").catch(() => {}) },
    });
  }

  CPX.boot.add(
    "update-notice",
    () => {
      if (window.top !== window) return;
      CPX.bg.on("ext.update", (d) => CPX.safely("upd:show", () => show(d)));

      CPX.bg.on("ext.reloadSoon", () => setTimeout(() => location.reload(), 1500));
      CPX.bg.ready
        .then(() => CPX.bg.call("ext.update"))
        .then(
          (d) => CPX.safely("upd:show", () => show(d)),
          () => {},
        );
    },
    93,
  );
}
