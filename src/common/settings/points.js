export default function commonSettingsPoints(CPX) {
  CPX.defineSettings("channel", [
    {
      key: "points.autoClaim",
      type: "bool",
      def: false,
      label: { ru: "Сбор баллов", en: "Points collection" },
      hint: { ru: "Нажимает кнопку бонуса за вас", en: "Presses the bonus button for you" },
    },
  ]);
}
