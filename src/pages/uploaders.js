import { ruinaTab } from "../viewer/ruina";
import { defaults, validCustom, ruinaEndpoint, ruinaMode } from "../viewer/uploaders";
import { UPLOAD_ENDPOINT } from "../viewer/shared";

export function uploaderSettings(el, ru, twirAccount) {
  const embedded = document.body.classList.contains("embed");
  const box = el("div", { class: "uploaders" });
  const label = ru ? "Сервис загрузки" : "Upload service";
  const select = el("select", { "aria-label": label, id: "upload-service" });
  const details = el("div", { class: "uploaders" });
  const status = el("div", { class: "srow__hint", role: "status" });
  const button = (text, onclick) => el("button", { type: "button", class: "btn", text, onclick });
  const actions = (...children) => el("div", { class: "uploaders__actions" }, children);
  const manage = button(ru ? "Настроить сервисы" : "Manage services", () =>
    chrome.tabs.create({ url: chrome.runtime.getURL("pages/options.html#chat") }),
  );
  const add = button(ru ? "Добавить сервис" : "Add service", () => edit());
  box.append(
    actions(
      el("label", { for: select.id, class: "srow__label", text: label }),
      el("div", { class: "fld" }, [select]),
      embedded ? manage : add,
    ),
    details,
    status,
  );

  // The embedded picker can stay open while profiles change in the options tab.
  box.addEventListener("profileschanged", (event) => show(event.detail));
  let config;
  function show(next) {
    config = next;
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
      details.append(hint(UPLOAD_ENDPOINT), twirAccount());
    } else edit(config.custom.find((item) => item.id === config.active));
  }

  function showRuina() {
    const mode = ruinaMode(config);
    const modes = [
      ["anonymous", ru ? "Анонимно" : "Anonymous"],
      ["twitch", "Twitch"],
      ["token", ru ? "API-токен" : "API token"],
    ];
    const picker = el(
      "select",
      { id: "ruina-mode" },
      modes.map(([value, text]) => el("option", { value, text })),
    );
    picker.value = mode;
    picker.onchange = () => save({ ...config, ruinaMode: picker.value });
    details.append(
      actions(
        el("label", { for: picker.id, class: "srow__label", text: ru ? "Режим Ruina" : "Ruina mode" }),
        el("div", { class: "fld" }, [picker]),
      ),
    );
    if (mode === "token") {
      if (embedded) return;
      const token = field(ru ? "Личный токен Ruina" : "Ruina access token", config.ruinaToken, "password", "pat_…");
      details.append(
        hint(
          ru ? "Создайте личный токен Ruina с правом upload." : "Create a personal Ruina token with the upload scope.",
        ),
        el("a", {
          href: new URL(ruinaEndpoint).origin,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "i.ruina.team ↗",
        }),
      );
      details.append(
        actions(
          button(ru ? "Сохранить токен" : "Save token", () => {
            const value = token.value.trim();
            if (value && !/^pat_\S+$/.test(value))
              return fail(ru ? "Токен должен начинаться с pat_" : "Token must start with pat_");
            save({ ...config, ruinaToken: value });
          }),
        ),
      );
      return;
    }
    const anonymous = mode === "anonymous";
    const login = config.ruinaAccount?.login;
    details.append(
      hint(
        anonymous
          ? ru
            ? "До 10 МиБ. Откроется небольшое окно Ruina для проверки Cloudflare. На сайте нужно выйти из аккаунта."
            : "Up to 10 MiB. A small window will open for Cloudflare verification. Sign out of Ruina first."
          : ru
            ? "До 20 МиБ. Файлы сохраняются в аккаунте Ruina с доступом по ссылке."
            : "Up to 20 MiB. Files are saved to your Ruina account as unlisted.",
      ),
    );
    details.append(
      hint(
        ru
          ? "При входе через Twitch Ember создаёт бессрочный ключ только для загрузки. Его можно отозвать в настройках Ruina."
          : "Signing in via Twitch creates an upload-only key with no expiry. You can revoke it in Ruina settings.",
      ),
    );
    if (login) details.append(hint((ru ? "Аккаунт Ruina · " : "Ruina account · ") + login));
    if (login && config.ruinaAccount.expiresAt !== null)
      details.append(
        hint(
          ru
            ? "Сейчас подключён временный ключ. Войдите через Twitch ещё раз, чтобы заменить его бессрочным."
            : "Your current key is temporary. Sign in via Twitch once more to replace it with a non-expiring key.",
        ),
      );
    const connect = button(
      login
        ? ru
          ? "Повторить вход через Twitch"
          : "Sign in again via Twitch"
        : ru
          ? "Войти через Twitch"
          : "Sign in via Twitch",
      () => authenticate("connect"),
    );
    const logout = button(ru ? "Выйти из Ruina" : "Sign out of Ruina", () => {
      if (
        window.confirm(
          ru
            ? "Выйти из Ruina в этом браузере и включить анонимную загрузку?"
            : "Sign out of Ruina in this browser and switch to anonymous uploads?",
        )
      )
        authenticate("logout");
    });
    details.append(actions(connect, (anonymous || login) && logout));
    async function authenticate(action) {
      connect.disabled = logout.disabled = select.disabled = picker.disabled = add.disabled = true;
      status.textContent = ru ? "Ожидание Ruina…" : "Waiting for Ruina…";
      try {
        const previous = config.ruinaAccount;
        const result = await ruinaTab(action, previous ? { id: previous.id, keyId: previous.keyId } : null);
        if (action === "connect" && !result.account) throw new Error("Ruina login failed");
        const latest = (await chrome.storage.local.get("uploaders")).uploaders ?? defaults;
        await save({
          ...latest,
          ruinaMode: result.account ? "twitch" : "anonymous",
          ruinaAccount: result.account ?? null,
        });
        if (result.revokePending)
          fail(
            ru
              ? "Отзовите предыдущий ключ Ember в настройках Ruina."
              : "Revoke the previous Ember key in Ruina settings.",
          );
      } catch (error) {
        fail(error.message);
      } finally {
        connect.disabled = logout.disabled = select.disabled = picker.disabled = add.disabled = false;
      }
    }
  }

  function hint(text) {
    return el("div", { class: "srow__hint", text });
  }
  function fail(message) {
    status.textContent = message;
  }
  async function save(next) {
    try {
      await chrome.storage.local.set({ uploaders: next });
      show(next);
      status.textContent = ru ? "Сохранено" : "Saved";
    } catch (error) {
      select.value = config.active;
      fail(error.message);
    }
  }
  function field(text, value = "", type = "text", placeholder = "") {
    const input = el("input", { type, placeholder, autocomplete: "off", spellcheck: "false" });
    input.value = value;
    details.append(el("label", { class: "uploaders__field" }, [text, el("span", { class: "fld" }, [input])]));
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
