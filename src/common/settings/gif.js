export default function commonSettingsGif(CPX) {
  CPX.defineSettings("input", [
    {
      key: "input.gifs",
      type: "bool",
      def: true,
      label: { ru: "Вкладка GIF", en: "GIF tab" },
      hint: { ru: "Поиск и отправка GIF из меню смайликов", en: "Search and send GIFs from the emote menu" },
    },
    {
      key: "input.gifFavorites",
      type: "list",
      pageWritable: true,

      maxItems: 400,
      maxBytes: 320 * 1024,
      def: [],
      label: { ru: "Избранные GIF", en: "Favorite GIFs" },
    },
  ]);
}
