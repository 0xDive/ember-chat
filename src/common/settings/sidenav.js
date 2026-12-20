export default function commonSettingsSidenav(CPX) {
  CPX.defineSettings("sidenav", [
    {
      key: "sidenav.preview",
      type: "select",
      def: "frame",
      options: [
        { v: "off", ru: "Выключен", en: "Off", off: true },
        { v: "frame", ru: "Только кадр", en: "Thumbnail only" },
        { v: "video", ru: "Кадр, а сразу за ним — видео", en: "Thumbnail, then live video right away" },
      ],
      label: { ru: "Предпросмотр канала", en: "Channel preview" },
      hint: { ru: "При наведении на канал в левой панели", en: "When hovering a channel in the side bar" },
    },
    {
      key: "sidenav.previewSize",
      type: "select",
      def: "320",
      options: [
        { v: "240", ru: "Маленький", en: "Small" },
        { v: "320", ru: "Средний", en: "Medium" },
        { v: "440", ru: "Большой", en: "Large" },
      ],
      label: { ru: "Размер предпросмотра", en: "Preview size" },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.sidenav": "Левая панель" },
    en: { "pages.group.sidenav": "Side bar" },
  });
}
