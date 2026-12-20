export default function commonSettingsChannel(CPX) {
  CPX.defineSettings("channel", [
    {
      key: "channel.chatters",
      type: "bool",
      def: true,
      label: { ru: "Число «в чате» рядом со зрителями", en: "“In chat” count next to viewers" },
      hint: { ru: "Сколько зрителей подключены к чату", en: "How many viewers are connected to the chat" },
    },
    {
      key: "channel.uptimeStart",
      type: "bool",
      def: true,
      label: { ru: "Начало эфира при наведении на таймер", en: "Stream start time when hovering the timer" },
      hint: { ru: "Дата и время по вашим часам", en: "Date and time in your local time" },
    },
    {
      key: "channel.quickLinksOn",
      type: "bool",
      def: true,
      label: { ru: "Быстрые ссылки в «О себе»", en: "Quick links in “About”" },
      hint: {
        ru: "TwitchTracker и свои. Изменить — карандаш у ссылок",
        en: "TwitchTracker and your own. Edit — the pencil next to them",
      },
    },
    {
      key: "channel.quickLinks",
      type: "list",
      def: [{ title: "TwitchTracker", url: "https://twitchtracker.com/{login}" }],
      hidden: true,
      pageWritable: true,
      label: { ru: "Быстрые ссылки", en: "Quick links" },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.channel": "Канал" },
    en: { "pages.group.channel": "Channel" },
  });
}
