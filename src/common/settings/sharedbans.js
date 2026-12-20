export default function commonSettingsSharedbans(CPX) {
  CPX.defineSettings("sharedbans", [
    {
      key: "sharedbans.mbConfirm",
      type: "bool",
      def: true,
      label: { ru: "Подтверждать массовый бан", en: "Confirm multi-channel bans" },
    },
    {
      key: "sharedbans.mbAskReason",
      type: "bool",
      def: true,
      label: { ru: "Спрашивать причину массового бана", en: "Ask for a multi-channel ban reason" },
      hint: { ru: "Из карточки. Пусто — бан без причины", en: "From the user card. Empty — no reason" },
    },

    {
      key: "sharedbans.mbExcluded",
      type: "list",
      pageWritable: true,
      def: [],
      label: { ru: "Каналы, исключённые из массового бана", en: "Channels excluded from multi-bans" },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.sharedbans": "Массовый бан" },
    en: { "pages.group.sharedbans": "Multi-channel bans" },
  });
}
