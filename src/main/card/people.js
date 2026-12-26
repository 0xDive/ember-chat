export default function installPeople(CPX) {
  const key = "chat.people";
  let index;
  function rows() {
    return CPX.settings.get(key) || [];
  }
  function find(user) {
    if (!index) {
      index = new Map();
      for (const row of rows()) {
        if (!row?.id) continue;
        index.set(String(row.id), {
          alias: typeof row.alias === "string" ? row.alias.slice(0, 40) : "",
          note: typeof row.note === "string" ? row.note.slice(0, 1000) : "",
          color: CPX.safe.hex(row.color) || "",
        });
      }
    }
    return index.get(String(user.id));
  }
  CPX.settings.on(key, () => {
    const old = index;
    index = null;
    CPX.line.refresh({ test: (ctx) => ctx.user && (old?.has(ctx.user.id) || !!find(ctx.user)) });
  });
  const title = () => (CPX.i18n.lang === "ru" ? "Заметка, псевдоним и цвет" : "Note, alias and color");
  function edit({ id, login }) {
    id = String(id);
    const prev = find({ id }) || {};
    const ru = CPX.i18n.lang === "ru";
    const { ui, el } = CPX;
    const alias = ui.input({ label: ru ? "Псевдоним" : "Alias", maxLength: 40, value: prev.alias, clearable: true });
    const note = ui.input({
      label: ru ? "Заметка в этом браузере" : "Note in this browser",
      multiline: true,
      maxLength: 1000,
      value: prev.note,
      rows: 4,
    });
    const enabled = ui.toggle({ label: ru ? "Свой цвет ника" : "Custom name color", checked: !!prev.color });
    const color = el("input", {
      type: "color",
      "aria-label": ru ? "Цвет ника" : "Name color",
      value: prev.color?.slice(0, 7) || "#82baff",
    });
    color.oninput = () => {
      enabled.checked = true;
    };
    const status = el("span", { role: "status" });
    async function save(remove) {
      const next = rows().filter((r) => String(r?.id) !== id);
      const item = {
        id,
        alias: alias.querySelector("input").value.trim(),
        note: note.querySelector("textarea").value.trim(),
        color: enabled.checked ? color.value : "",
      };
      if (!remove && (item.alias || item.note || item.color)) next.push(item);
      try {
        if (!CPX.settingsCoerce(key, next)) throw Error("limit");
        await CPX.settings.set(key, next);
        return true;
      } catch {
        status.textContent = ru ? "Не удалось сохранить изменения" : "Could not save changes";
        return false;
      }
    }
    ui.modal({
      title: "@" + login,
      width: 390,
      className: "cpx-card-warn",
      body: [
        alias,
        note,
        el("div", { style: { display: "flex", alignItems: "center", gap: "16px" } }, [enabled, color]),
        status,
      ],
      buttons: [
        { label: CPX.t("ui.cancel"), kind: "ghost" },
        ...(prev.alias || prev.note || prev.color
          ? [{ label: ru ? "Сбросить" : "Reset", kind: "ghost", onClick: () => save(true) }]
          : []),
        { label: ru ? "Сохранить" : "Save", kind: "primary", onClick: () => save(false) },
      ],
    });
  }
  CPX.people = { find, edit, title };
}
