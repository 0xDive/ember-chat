import { profileKeys, profileFor, shortcuts, chord } from "../common/personalization.js";

export function personalizationBlocks(CPX, el, settings, settingInput) {
  const tr = (ru, en) => (CPX.i18n.lang === "ru" ? ru : en);
  const hint = (text) => el("span", { class: "srow__hint", text });
  const button = (text, action) => {
    const b = el("button", { type: "button", class: "btn btn-ghost", text });
    b.onclick = action;
    return b;
  };
  const error = () => CPX.t("pages.saveError");
  const save = async (key, rows) => {
    if (!CPX.settingsCoerce(key, rows)) throw Error("limit");
    await CPX.ext.call("settings.set", { changes: { [key]: rows } });
    settings()[key] = rows;
  };
  function sample() {
    const example = el("div", { class: "chat-sample" });
    const line = (name, color, text) => el("div", null, [el("strong", { text: name, style: { color } }), text]);
    const one = line("Ember", "#8ac7ff", tr("  Как вам стрим? ", "  Enjoying the stream? "));
    const face = el("span", { text: "😎" });
    one.append(face);
    const two = line("Nova", "#ffd280", tr("  @Ember Привет!", "  @Ember Hello!"));
    example.append(one, two);
    function paint(v) {
      const size = Number(v["chat.fontSize"]) || 14;
      example.style.fontSize = size + "px";
      example.style.maxWidth = v["chat.width"] + "px";
      face.style.fontSize = size * 1.6 * Number(v["emotes.size"]) + "px";
      face.style.verticalAlign = "middle";
      face.style.lineHeight = 1;
      face.style.marginBlock = v["chat.emoteGap"] + "px";
      face.style.display = "inline-block";
      one.style.paddingBlock = two.style.paddingBlock = v["chat.lineGap"] + "px";
      one.style.background = v["chat.stripes"] ? "#ffffff0d" : "";
      two.style.background = v["chat.mentionHighlight"] ? v["chat.mentionColor"].slice(0, 7) + "80" : "transparent";
    }
    return { example, paint };
  }
  let refresh = () => {};
  CPX.pages.groupBlock("sample", () => {
    const { example, paint } = sample();
    refresh = (overrides) => paint({ ...settings(), ...overrides });
    refresh();
    return { head: example };
  });
  CPX.pages.groupBlock("profiles", () => {
    const { example, paint } = sample();
    const status = hint("");
    status.setAttribute("role", "status");
    const login = el("input", {
      type: "text",
      "aria-label": tr("Логин канала", "Channel login"),
      maxlength: 25,
      placeholder: tr("Логин канала", "Channel login"),
    });
    const rows = () => settings()["chat.profiles"] || [];
    const list = el("div", { class: "personal-actions" });
    const controls = el("div");
    const form = el("div", { class: "personal-form" });
    const field = el("div", { class: "personal-actions" });
    let current = "",
      draft = {},
      overrides = {};
    function renderList() {
      list.replaceChildren(
        ...rows()
          .filter((r) => /^[a-z0-9_]{1,25}$/.test(r?.login || ""))
          .map((r) => button("#" + r.login, () => open(r.login))),
      );
    }
    function open(name) {
      if (!/^[a-z0-9_]{1,25}$/.test(name)) {
        status.textContent = tr("Проверьте логин канала", "Check the channel login");
        return;
      }
      status.textContent = "";
      current = name;
      login.value = name;
      overrides = profileFor(CPX, rows(), name);
      draft = { ...settings(), ...overrides };
      form.hidden = false;
      render();
    }
    function render() {
      paint(draft);
      controls.replaceChildren(
        ...profileKeys.map((key) => {
          const d = CPX.settingsDefs.get(key);
          const reset = button("↺", () => {
            delete overrides[key];
            draft[key] = settings()[key];
            render();
          });
          reset.disabled = !Object.hasOwn(overrides, key);
          reset.title = tr("Использовать общую настройку", "Use global value");
          const field = settingInput(d, draft, CPX.i18n.lang, (v) => {
            draft[key] = overrides[key] = v;
            reset.disabled = false;
            paint(draft);
          });
          const label = d.label[CPX.i18n.lang] || d.label.en;
          field.cpxFocus.setAttribute("aria-label", label);
          return el("div", { class: "srow" }, [el("span", { class: "srow__text", text: label }), field, reset]);
        }),
      );
    }
    async function commit(remove) {
      const name = current;
      const next = rows().filter((r) => r?.login !== name);
      if (!remove) next.push({ login: name, values: overrides });
      try {
        await save("chat.profiles", next);
        renderList();
        form.hidden = true;
        login.value = "";
        status.textContent = "#" + name + " · " + (remove ? tr("Удалено", "Removed") : tr("Сохранено", "Saved"));
      } catch {
        status.textContent = error();
      }
    }
    const start = () => open(login.value.trim().toLowerCase().replace(/^@|^#/, ""));
    login.onkeydown = (e) => {
      if (e.key === "Enter") start();
    };
    login.oninput = () => {
      form.hidden = true;
    };
    field.append(login, button(tr("Настроить", "Customize"), start));
    form.hidden = true;
    form.append(
      hint(
        tr(
          "Измените нужные параметры. Остальные наследуются из общих настроек.",
          "Change individual options. The rest follow your global settings.",
        ),
      ),
      example,
      controls,
      el("div", { class: "personal-actions" }, [
        button(tr("Сохранить", "Save"), () => commit(false)),
        button(tr("Удалить профиль", "Delete profile"), () => commit(true)),
      ]),
    );
    renderList();
    return { tail: el("div", { class: "personal-form" }, [list, field, form, status]) };
  });
  CPX.pages.groupBlock("shortcuts", () => {
    const status = hint(
      tr(
        "Нажмите кнопку и задайте сочетание с Ctrl, Alt или Meta. Backspace очищает его.",
        "Click a button and press a shortcut with Ctrl, Alt or Meta. Backspace clears it.",
      ),
    );
    const rows = () => settings()["input.shortcuts"] || [];
    const fields = shortcuts.map(([action, ru, en]) => {
      const label = () => rows().find((r) => r?.action === action)?.key || tr("Назначить", "Assign");
      const b = button(label(), () => {
        b.textContent = tr("Нажмите клавиши…", "Press keys…");
      });
      b.onblur = () => {
        b.textContent = label();
      };
      b.onkeydown = async (e) => {
        if (e.key === "Tab") return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") {
          b.blur();
          return;
        }
        const key = chord(e);
        if (!key && e.key !== "Backspace") return;
        const next = rows().filter((r) => r?.action !== action);
        if (key && next.some((r) => r?.key === key)) {
          status.textContent = tr("Уже используется", "Already assigned");
          return;
        }
        if (key) next.push({ action, key });
        b.disabled = true;
        try {
          await save("input.shortcuts", next);
          status.textContent = tr("Сохранено", "Saved");
        } catch {
          status.textContent = error();
        } finally {
          b.textContent = label();
          b.disabled = false;
        }
      };
      return el("div", { class: "srow" }, [el("span", { class: "srow__text", text: tr(ru, en) }), b]);
    });
    return { tail: el("div", null, [status, ...fields]) };
  });
  return {
    sync: (overrides) => refresh(overrides),
    reset: () => {
      refresh = () => {};
    },
  };
}
