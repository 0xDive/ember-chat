export default function commonSettingsEmotes(CPX) {
  CPX.defineSettings("emotes", [
    { key: "emotes.stv", type: "bool", def: true, label: { ru: "7TV", en: "7TV" } },
    { key: "emotes.bttv", type: "bool", def: true, label: { ru: "BetterTTV", en: "BetterTTV" } },
    { key: "emotes.ffz", type: "bool", def: true, label: { ru: "FrankerFaceZ", en: "FrankerFaceZ" } },
    {
      key: "emotes.effects",
      type: "bool",
      def: true,
      label: { ru: "Эффекты смайликов", en: "Emote effects" },
      hint: { ru: "Вращение, отражение и другие: w!, ffzSpin, +spin", en: "Spin, flip and more: w!, ffzSpin, +spin" },
    },
    {
      key: "emotes.size",
      type: "select",
      def: "1",
      options: [
        { v: "0.5", ru: "0,5×", en: "0.5x" },
        { v: "0.75", ru: "0,75×", en: "0.75x" },
        { v: "1", ru: "По умолчанию", en: "Default" },
        { v: "1.25", ru: "1,25×", en: "1.25x" },
        { v: "1.5", ru: "1,5×", en: "1.5x" },
        { v: "2", ru: "2×", en: "2x" },
      ],
      label: { ru: "Размер смайликов", en: "Emote size" },
      hint: {
        ru: "Смайлики и эмодзи в сообщениях чата — мельче или крупнее текста",
        en: "Emotes and emoji in chat messages — smaller or larger than the text",
      },
    },
    {
      key: "emotes.paints",
      type: "bool",
      def: true,
      label: { ru: "Пейнты ников", en: "Name paints" },
      hint: { ru: "Цветные ники 7TV", en: "Colourful 7TV names" },
    },
    { key: "emotes.badges.stv", type: "bool", def: true, label: { ru: "7TV", en: "7TV" } },
    { key: "emotes.badges.bttv", type: "bool", def: true, label: { ru: "BetterTTV", en: "BetterTTV" } },
    {
      key: "emotes.badges.ffz",
      type: "bool",
      def: true,
      label: { ru: "FrankerFaceZ", en: "FrankerFaceZ" },
      hint: {
        ru: "И значки модераторов и VIP канала из FFZ",
        en: "Plus the channel's moderator and VIP badges from FFZ",
      },
    },
    { key: "emotes.badges.ffzap", type: "bool", def: false, label: { ru: "FFZ:AP", en: "FFZ:AP" } },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.emotes": "Смайлики и оформление" },
    en: { "pages.group.emotes": "Emotes & cosmetics" },
  });
}
