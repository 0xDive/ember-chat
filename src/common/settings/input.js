export default function commonSettingsInput(CPX) {
  CPX.defineSettings("input", [
    {
      key: "input.drafts",
      type: "bool",
      def: true,
      label: { ru: "Черновики по каналам", en: "Per-channel drafts" },
      hint: { ru: "До закрытия или обновления вкладки", en: "Until you close or reload this tab" },
    },
    {
      key: "input.layout",
      type: "bool",
      def: true,
      label: { ru: "Искать смайлики в другой раскладке", en: "Search emotes in the other keyboard layout" },
      hint: {
        ru: "Русская и английская раскладки в меню и подсказках",
        en: "Russian and English in the picker and suggestions",
      },
    },
    {
      key: "input.shortcuts",
      type: "list",
      def: [],
      hidden: true,
      reset: true,
      label: { ru: "Горячие клавиши", en: "Shortcuts" },
    },
    {
      key: "input.emotes",
      type: "bool",
      def: true,
      label: { ru: "Смайлики 7TV, BTTV и FFZ в подсказках", en: "7TV, BTTV and FFZ emotes in suggestions" },
      hint: { ru: "Подсказки при наборе «:»", en: "Suggestions after typing “:”" },
    },
    {
      key: "input.tab",
      type: "bool",
      def: true,
      label: { ru: "Tab дополняет смайлики", en: "Tab completes emotes" },
      hint: {
        ru: "Ещё Tab — следующий похожий, Shift+Tab — назад; сначала смайлики, потом ники. Только ники — через @",
        en: "Tab again — the next match, Shift+Tab — back; emotes first, then names. Names only — with @",
      },
    },
    {
      key: "input.history",
      type: "bool",
      def: true,
      label: { ru: "Прошлые сообщения стрелками ↑ ↓", en: "Previous messages with ↑ ↓" },
      hint: {
        ru: "↑ в начале поля — отправленное раньше, ↓ — обратно; набранное не теряется",
        en: "↑ at the start of the input — earlier sent messages, ↓ — back; what you typed is kept",
      },
    },
    {
      key: "input.ctrlKeep",
      type: "bool",
      def: true,
      label: { ru: "Ctrl+Enter — отправить и оставить текст", en: "Ctrl+Enter — send and keep the text" },
      hint: { ru: "Чтобы повторить сообщение ещё раз", en: "To send the same message again" },
    },
    {
      key: "input.allowRepeat",
      type: "bool",
      def: true,
      label: { ru: "Разрешить повтор сообщения", en: "Allow repeating a message" },
      hint: {
        ru: "Twitch не даёт отправить одно и то же дважды подряд — обходим",
        en: "Twitch blocks sending the same message twice in a row — we get around it",
      },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.input": "Поле ввода" },
    en: { "pages.group.input": "Chat input" },
  });
}
