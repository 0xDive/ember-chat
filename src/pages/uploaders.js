import { defaults, validCustom, ruinaAccess, normalizeRuinaKey } from "../viewer/uploaders";

export function uploaderSettings(el, ru, twirAccount, fld, icon) {
  const embedded = document.body.classList.contains("embed");
  const box = el("div", { class: "uploaders" });
  const label = ru ? "Сервис загрузки" : "Upload service";
  const select = el("select", { "aria-label": label, id: "upload-service" });
  const details = el("div", { class: "uploaders__details" });
  const status = el("div", { class: "srow__hint", role: "status" });
  const button = (text, onclick) => el("button", { type: "button", class: "btn", text, onclick });
  const actions = (...children) => el("div", { class: "uploaders__actions" }, children);
  const manage = button(ru ? "Настроить сервисы" : "Manage services", () =>
    chrome.tabs.create({ url: chrome.runtime.getURL("pages/options.html#chat") }),
  );
  const add = button(ru ? "Добавить сервис" : "Add service", () => edit());
  box.append(
    el("div", { class: "srow srow--static" }, [
      el("label", { for: select.id, class: "srow__label", text: label }),
      actions(
        fld([select, el("span", { class: "fld__chev", "aria-hidden": "true" }, [icon("chev", 15)])], "fld--sel"),
        embedded ? manage : add,
      ),
    ]),
    details,
    status,
  );

  // The embedded picker can stay open while profiles change in the options tab.
  box.addEventListener("profileschanged", (event) => show(event.detail));
  let config;
  function show(next) {
    config = { active: next.active, custom: next.custom, ruinaToken: next.ruinaToken || "" };
    select.replaceChildren(
      ...[{ id: "ruina", name: "Ruina" }, { id: "twir", name: "Twir Uploader" }, ...config.custom].map(({ id, name }) =>
        el("option", { value: id, text: name }),
      ),
    );
    select.value = config.active;
    details.replaceChildren();
    if (config.active === "ruina") return showRuina();
    if (embedded) return;
    if (config.active === "twir") {
      details.append(twirAccount());
    } else edit(config.custom.find((item) => item.id === config.active));
  }

  function showRuina() {
    const help = ru
      ? "Для картинок подойдёт ключ Chatterino. Для подборок, видео и аудио создайте ключ с правами upload, posts:read, posts:write, assets:read. До 10 файлов, из них одно видео. Картинка или GIF до 20 МиБ, аудио до 50 МиБ, видео до 250 МиБ."
      : "Use a Chatterino key for images. For galleries, video and audio grant upload, posts:read, posts:write, assets:read. Up to 10 files including one video. Images and GIFs 20 MiB, audio 50 MiB, video 250 MiB.";
    if (embedded) {
      details.append(hint(config.ruinaToken ? (ru ? "Ключ Ruina сохранён" : "Ruina key saved") : help));
      return;
    }
    const token = field(ru ? "Ключ Ruina" : "Ruina key", config.ruinaToken, "password", "pat_…", "");
    const submit = button(ru ? "Сохранить ключ" : "Save key", async () => {
      const value = normalizeRuinaKey(token.value);
      if (!/^pat_\S+$/.test(value))
        return fail(ru ? "Укажите ключ Ruina с префиксом pat_" : "Enter a Ruina key starting with pat_");
      try {
        if (!(await chrome.permissions.request(ruinaAccess)))
          return fail(ru ? "Разрешите доступ к i.ruina.team" : "Allow access to i.ruina.team");
        await save({ ...config, ruinaToken: value });
      } catch (error) {
        fail(error.message);
      }
    });
    const clear =
      config.ruinaToken && button(ru ? "Удалить ключ" : "Remove key", () => save({ ...config, ruinaToken: "" }));
    details.append(hint(help), actions(clear || null, submit));
  }

  function hint(text) {
    return el("div", { class: "srow__hint", text });
  }
  function fail(message) {
    status.classList.add("srow__caution");
    status.textContent = message;
  }
  async function save(next) {
    try {
      await chrome.storage.local.set({ uploaders: next });
      show(next);
      status.classList.remove("srow__caution");
      status.textContent = ru ? "Сохранено" : "Saved";
    } catch (error) {
      select.value = config.active;
      fail(error.message);
    }
  }
  function field(text, value = "", type = "text", placeholder = "", help = "") {
    const input = el("input", { type, placeholder, autocomplete: "off", spellcheck: "false" });
    input.value = value;
    details.append(
      el("label", { class: "srow" }, [
        el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text }), help ? hint(help) : null]),
        fld([input]),
      ]),
    );
    return input;
  }
  function edit(item) {
    details.replaceChildren(hint("POST · multipart/form-data"));
    status.textContent = "";
    const name = field(ru ? "Название" : "Name", item?.name);
    const endpoint = field("URL", item?.endpoint, "url", "https://example.com/upload");
    const file = field(ru ? "Поле файла" : "File field", item?.field ?? "file");
    const path = field(ru ? "Путь к ссылке в JSON" : "URL field in JSON", item?.path ?? "url", "text", "data.link");
    details.append(
      hint(ru ? "Для ответа в виде текста оставьте путь пустым." : "Leave empty for plain text responses."),
    );
    const header = field(ru ? "HTTP-заголовок" : "HTTP header", item?.header ?? "Authorization");
    const value = field(ru ? "Значение (необязательно)" : "Value (optional)", item?.value, "password", "Bearer …");
    endpoint.addEventListener("input", () => {
      if (item && value.value === item.value && endpoint.value.trim() !== item.endpoint) value.value = "";
    });
    const submit = button(ru ? "Сохранить и выбрать" : "Save and select", async () => {
      const profile = {
        id: item?.id ?? crypto.randomUUID(),
        name: name.value.trim(),
        endpoint: endpoint.value.trim(),
        field: file.value.trim(),
        path: path.value.trim(),
        header: header.value.trim(),
        value: value.value.trim(),
      };
      if (!validCustom(profile))
        return fail(
          ru
            ? "Проверьте название, публичный HTTPS-адрес и поля запроса."
            : "Check the name, public HTTPS URL and request fields.",
        );
      try {
        const origins = [new URL(profile.endpoint).origin + "/*"];
        if (!(await chrome.permissions.request({ origins })))
          return fail(ru ? "Нет доступа к сайту" : "Site access denied");
        const custom = item ? config.custom.map((p) => (p.id === item.id ? profile : p)) : [...config.custom, profile];
        await save({ ...config, active: profile.id, custom });
      } catch (error) {
        fail(error.message);
      }
    });
    const cancel = button(ru ? "Отмена" : "Cancel", () => {
      status.textContent = "";
      show(config);
    });
    const remove =
      item &&
      button(ru ? "Удалить" : "Delete", () => {
        if (window.confirm((ru ? "Удалить сервис «" : "Delete service «") + item.name + "»?"))
          save({ ...config, active: "ruina", custom: config.custom.filter((p) => p.id !== item.id) });
      });
    details.append(actions(submit, cancel, remove));
  }

  select.onchange = () => save({ ...config, active: select.value });
  chrome.storage.local.get("uploaders").then(
    ({ uploaders }) => show(uploaders ?? defaults),
    (error) => fail(error.message),
  );
  return { tail: box };
}
