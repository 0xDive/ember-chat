export default function pagesBackup(CPX) {
  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  const t = CPX.t;
  const MAX_BYTES = 1024 * 1024;
  const NO_EXPORT = new Set([
    "chat.people",
    "general.consent",
    "card.otherRoles",
    "chat.mentionSoundFile",
    "polls.history",
    "input.menuRecent",
    "input.emojiRecent",
  ]);

  const ruN = (n) =>
    n +
    " " +
    (n % 10 === 1 && n % 100 !== 11
      ? "настройка"
      : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
        ? "настройки"
        : "настроек");
  const enN = (n) => n + (n === 1 ? " setting" : " settings");
  const NOTE_KEY = "cpx-bk-done";
  CPX.i18n.add({
    ru: {
      "bk.sec": "Перенос настроек",
      "bk.label": "Экспорт и импорт",
      "bk.hint":
        "Сохраните настройки в JSON или загрузите их из файла. Свой звук упоминаний и доступ к другим ролям нужно выбрать заново.",
      "bk.export": "Экспорт",
      "bk.import": "Импорт…",
      "bk.saved": ({ n }) => "Сохранено в файл: " + ruN(n),
      "bk.ask": ({ n }) => "Найдено в файле: " + ruN(n) + ". Заменить текущие?",
      "bk.yes": "Да, применить",
      "bk.no": "Отмена",
      "bk.done": ({ n }) => "Готово: изменено — " + ruN(n),
      "bk.same": "Готово: настройки уже такие же, как в файле",
      "bk.skipped": "пропущено {n}",
      "bk.perm": "связь с программой Ember включите вручную",
      "bk.big": "Файл больше 1 МБ — это не файл настроек Ember",
      "bk.bad": "Это не файл настроек Ember",
      "bk.empty": "В файле нет настроек, которые можно применить",
      "bk.fail": "Не получилось — попробуйте ещё раз",
    },
    en: {
      "bk.sec": "Move settings",
      "bk.label": "Export and import",
      "bk.hint":
        "Save settings to JSON or load a backup. Select your mention sound and enable other roles again after import.",
      "bk.export": "Export",
      "bk.import": "Import…",
      "bk.saved": ({ n }) => "Saved to a file: " + enN(n),
      "bk.ask": ({ n }) => "Found in the file: " + enN(n) + ". Replace the current ones?",
      "bk.yes": "Yes, apply",
      "bk.no": "Cancel",
      "bk.done": ({ n }) => "Done: " + enN(n) + " changed",
      "bk.same": "Done: settings already match the file",
      "bk.skipped": "{n} skipped",
      "bk.perm": "turn on the Ember app link manually",
      "bk.big": "The file is over 1 MB — not a Ember settings file",
      "bk.bad": "Not a Ember settings file",
      "bk.empty": "The file has no settings that can be applied",
      "bk.fail": "Didn't work — try again",
    },
  });

  function sameKind(d, v) {
    switch (d.type) {
      case "bool":
        return typeof v === "boolean";
      case "int":
      case "range":
        return typeof v === "number" && Number.isFinite(v);
      case "select":
        return d.options.some((o) => o.v === v);
      case "color":
        return typeof v === "string" && !!CPX.safe.hex(v);
      case "text":
        return typeof v === "string";
      case "list":
        return Array.isArray(v);
      default:
        return false;
    }
  }

  const doneText = (r) => {
    const tail = [r.skipped ? t("bk.skipped", { n: r.skipped }) : "", r.perm ? t("bk.perm") : ""]
      .filter(Boolean)
      .join(", ");
    return (r.m ? t("bk.done", { n: r.m }) : t("bk.same")) + (tail ? " (" + tail + ")" : "");
  };

  let box = null;
  CPX.pages.backupBlock = () => {
    if (box) {
      box.paint();
      return box;
    }
    let note = "";
    let noteBad = false;
    try {
      const r = JSON.parse(sessionStorage.getItem(NOTE_KEY) || "null");
      sessionStorage.removeItem(NOTE_KEY);
      if (r && typeof r === "object") note = doneText(r);
    } catch (_) {}
    let pending = null;
    const label = el("span", { class: "srow__label", text: t("bk.label") });
    const hint = el("span", { class: "srow__hint" });
    const exp = el("button", { type: "button", class: "btn", text: t("bk.export") });
    const imp = el("button", { type: "button", class: "btn btn-ghost", text: t("bk.import") });
    const ask = el("span", { class: "srow__ask" });
    const yes = el("button", { type: "button", class: "btn btn-accent", text: t("bk.yes") });
    const no = el("button", { type: "button", class: "btn btn-ghost", text: t("bk.no") });
    const file = el("input", { type: "file", accept: "application/json,.json" });
    file.hidden = true;
    box = el("div", { class: "srow srow--static bk" }, [
      el("span", { class: "srow__text" }, [label, hint]),
      el("span", { class: "srow__btns" }, [exp, imp, ask, yes, no]),
      file,
    ]);

    box.paint = () => {
      hint.textContent = note || t("bk.hint");
      box.dataset.state = noteBad ? "error" : "ok";
      const asking = !!pending;
      exp.hidden = imp.hidden = asking;
      ask.hidden = yes.hidden = no.hidden = !asking;
      if (asking) ask.textContent = t("bk.ask", { n: pending.n });
    };
    const say = (text, bad) => {
      note = text;
      noteBad = !!bad;
      box.paint();
    };

    exp.addEventListener("click", async () => {
      exp.disabled = true;
      try {
        const all = Object.assign(CPX.settingsDefaults(), await CPX.ext.call("settings.getAll"));
        const settings = {};
        for (const k of Object.keys(all).sort()) if (CPX.settingsDefs.has(k) && !NO_EXPORT.has(k)) settings[k] = all[k];
        const data = {
          app: "Ember",
          type: "settings",
          version: CPX.version,
          exported: new Date().toISOString(),
          settings,
        };
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        const d = new Date();
        const p2 = (x) => String(x).padStart(2, "0");
        a.download = "ember-settings-" + d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + ".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        say(t("bk.saved", { n: Object.keys(settings).length }));
      } catch (_) {
        say(t("bk.fail"), true);
      }
      exp.disabled = false;
    });

    imp.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      if (f.size > MAX_BYTES) return say(t("bk.big"), true);
      let data = null;
      try {
        data = JSON.parse(await f.text());
      } catch (_) {}
      const src =
        data &&
        data.app === "Ember" &&
        data.settings &&
        typeof data.settings === "object" &&
        !Array.isArray(data.settings)
          ? data.settings
          : null;
      if (!src) return say(t("bk.bad"), true);
      const changes = {};
      let skipped = 0;
      let perm = false;
      for (const k of Object.keys(src)) {
        const d = CPX.settingsDefs.get(k);
        const v = src[k];
        if (!d || NO_EXPORT.has(k) || !sameKind(d, v)) {
          skipped++;
          continue;
        }
        if (d.permission && v) {
          skipped++;
          perm = true;
          continue;
        }
        const c = CPX.settingsCoerce(k, v);
        if (c === undefined) {
          skipped++;
          continue;
        }
        changes[k] = c;
      }
      const n = Object.keys(changes).length;
      if (!n) return say(t("bk.empty"), true);
      note = "";
      noteBad = false;
      pending = { changes, n, skipped, perm };
      box.paint();
    });

    no.addEventListener("click", () => {
      pending = null;
      box.paint();
    });
    yes.addEventListener("click", async () => {
      const p = pending;
      if (!p) return;
      yes.disabled = true;
      const lang0 = CPX.pages.settings && CPX.pages.settings["general.lang"];
      try {
        const applied = (await CPX.ext.call("settings.set", { changes: p.changes })) || {};
        Object.assign(CPX.pages.settings, await CPX.ext.call("settings.getAll"));
        const r = { m: Object.keys(applied).length, skipped: p.skipped, perm: p.perm };
        pending = null;
        say(doneText(r));
        if (CPX.pages.settings["general.lang"] !== lang0) {
          try {
            sessionStorage.setItem(NOTE_KEY, JSON.stringify(r));
          } catch (_) {}
          location.reload();
        }
      } catch (_) {
        pending = null;
        say(t("bk.fail"), true);
      }
      yes.disabled = false;
    });

    box.paint();
    return box;
  };
}
