export default function commonSettingsEmotemenu(CPX) {
  CPX.defineSettings("input", [
    {
      key: "input.menu",
      type: "bool",
      def: true,
      label: { ru: "Меню смайликов Ember", en: "Ember emote menu" },
      hint: {
        ru: "Вместо окна Twitch. Окно Twitch — Shift+щелчок",
        en: "Instead of the Twitch one. Twitch's — Shift+click",
      },
    },
    {
      key: "input.menuKeep",
      type: "bool",
      def: true,
      label: { ru: "Не закрывать меню смайликов после выбора", en: "Keep the emote menu open after picking" },
      hint: {
        ru: "Закроется после отправки сообщения. Выключено — закрывается сразу, Shift+щелчок — оставить открытым",
        en: "It closes once the message is sent. Off — closes right away, Shift+click keeps it open",
      },
    },
    {
      key: "input.menuRecent",
      type: "list",
      def: [],
      hidden: true,
      pageWritable: true,
      label: { ru: "Недавние смайлики", en: "Recent emotes" },
    },
    {
      key: "input.menuFav",
      type: "list",
      def: [],
      hidden: true,
      pageWritable: true,
      label: { ru: "Избранные смайлики", en: "Favorite emotes" },
    },
    {
      key: "input.emojiRecent",
      type: "list",
      def: [],
      hidden: true,
      pageWritable: true,
      label: { ru: "Недавние эмодзи", en: "Recent emoji" },
    },
    {
      key: "input.emojiTone",
      type: "int",
      def: 0,
      min: 0,
      max: 5,
      hidden: true,
      pageWritable: true,
      label: { ru: "Оттенок кожи эмодзи", en: "Emoji skin tone" },
    },
  ]);
}
