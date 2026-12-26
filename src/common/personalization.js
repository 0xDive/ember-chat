export const profileKeys = [
  "chat.width",
  "chat.fontSize",
  "emotes.size",
  "chat.lineGap",
  "chat.emoteGap",
  "chat.stripes",
  "chat.mentionColor",
  "chat.mentionSound",
  "chat.foldCopies",
  "chat.smooth",
  "chat.left",
];
export const shortcuts = [
  ["focus", "Поле ввода", "Focus chat"],
  ["menu", "Меню смайликов", "Emote menu"],
  ["settings", "Настройки Ember", "Ember settings"],
  ["bottom", "К новым сообщениям", "Jump to latest"],
  ["layout", "Сменить раскладку черновика", "Convert draft layout"],
];
export function chord(e) {
  if (
    !(e.altKey || e.ctrlKey || e.metaKey) ||
    e.getModifierState?.("AltGraph") ||
    !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(e.code)
  )
    return "";
  return [
    e.ctrlKey && "Ctrl",
    e.altKey && "Alt",
    e.shiftKey && "Shift",
    e.metaKey && "Meta",
    e.code.replace(/^(Key|Digit)/, ""),
  ]
    .filter(Boolean)
    .join("+");
}
const toEnglish = new Map();
const toRussian = new Map();
for (const [en, ru] of [
  ["`qwertyuiop[]asdfghjkl;'zxcvbnm,./", "ёйцукенгшщзхъфывапролджэячсмитьбю."],
  ['~QWERTYUIOP{}ASDFGHJKL:"ZXCVBNM<>?', "ЁЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭЯЧСМИТЬБЮ,"],
]) {
  for (let i = 0; i < en.length; i++) {
    toRussian.set(en[i], ru[i]);
    toEnglish.set(ru[i], en[i]);
  }
}
export function swapLayout(text) {
  // A comma and a period are on different physical keys in these layouts.
  const keys = /[а-яё]/i.test(text) ? toEnglish : toRussian;
  return Array.from(text, (c) => keys.get(c) ?? c).join("");
}
export function profileFor(CPX, rows, login) {
  const found = login && Array.isArray(rows) && rows.find((r) => r?.login === login);
  const out = {};
  if (found?.values)
    for (const key of profileKeys) {
      if (Object.hasOwn(found.values, key)) out[key] = CPX.settingsCoerce(key, found.values[key]);
    }
  return out;
}
