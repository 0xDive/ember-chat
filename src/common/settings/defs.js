export default function commonSettingsDefs(CPX) {
  CPX.settingsDefs = new Map();

  const disabledServiceSettings = new Map([
    ["general.consent", false],
    ["eblo.previews", false],
    ["eblo.upload", false],
  ]);
  CPX.LIST_MAX_BYTES = 64 * 1024;
  CPX.settingsGroups = [];

  CPX.defineSettings = function (group, defs) {
    if (!CPX.settingsGroups.includes(group)) CPX.settingsGroups.push(group);
    for (const d of defs) {
      if (!d.key || !("def" in d)) throw new Error("настройка без key/def: " + JSON.stringify(d));
      if (disabledServiceSettings.has(d.key))
        Object.assign(d, { hidden: true, def: disabledServiceSettings.get(d.key) });
      CPX.settingsDefs.set(d.key, Object.assign({ group }, d));
    }
  };

  CPX.settingsDefaults = function () {
    const out = {};
    for (const [k, d] of CPX.settingsDefs) out[k] = d.def;
    return out;
  };

  CPX.settingsCoerce = function (key, v, stored) {
    if (disabledServiceSettings.has(key)) return disabledServiceSettings.get(key);
    const d = CPX.settingsDefs.get(key);
    if (!d) return undefined;
    switch (d.type) {
      case "bool":
        return !!v;
      case "int":
      case "range": {
        let n = Math.round(Number(v) / (d.step || 1)) * (d.step || 1);
        if (!Number.isFinite(n)) return d.def;

        const dec = (String(d.step || 1).split(".")[1] || "").length;
        if (dec) n = Number(n.toFixed(dec));
        return Math.min(d.max != null ? d.max : Infinity, Math.max(d.min != null ? d.min : -Infinity, n));
      }
      case "select":
        return d.options.some((o) => o.v === v) ? v : d.def;
      case "color":
        return CPX.safe.hex(v) || d.def;
      case "list": {
        if (!Array.isArray(v)) return d.def;
        if (stored) return v;
        if (v.length > (d.maxItems || 2000)) return undefined;
        let size = 0;
        try {
          size = JSON.stringify(v).length;
        } catch (_) {
          return undefined;
        }
        return size > (d.maxBytes || CPX.LIST_MAX_BYTES) ? undefined : v;
      }
      case "text":
        return typeof v === "string" ? v.slice(0, d.max || 500) : d.def;
      default:
        return v;
    }
  };

  CPX.defineSettings("general", [
    {
      key: "general.lang",
      type: "select",
      def: "auto",
      options: [
        { v: "auto", ru: "Как в браузере", en: "Browser language" },
        { v: "ru", ru: "Русский", en: "Русский" },
        { v: "en", ru: "English", en: "English" },
      ],
      label: { ru: "Язык", en: "Language" },
    },
    {
      key: "general.theme",
      type: "select",
      def: "auto",
      options: [
        { v: "auto", ru: "Как на Twitch", en: "Match Twitch" },
        { v: "dark", ru: "Тёмная", en: "Dark" },
        { v: "light", ru: "Светлая", en: "Light" },
      ],
      label: { ru: "Тема Ember", en: "Ember theme" },
      hint: {
        ru: "Окна, меню смайликов, подсказки и настройки расширения",
        en: "Extension windows, emote menus, tooltips and settings",
      },
    },
    {
      key: "general.noAppear",
      type: "bool",
      def: false,
      label: { ru: "Отключить анимации появления", en: "Disable appearance animations" },
      hint: {
        ru: "Окна, подсказки и кнопки Ember появляются и исчезают сразу",
        en: "Ember windows, tooltips and buttons appear and disappear instantly",
      },
    },
    {
      key: "general.consent",
      type: "bool",
      def: false,
      hidden: true,
      label: { ru: "Согласие на отправку данных", en: "Data consent" },
    },
  ]);
}
