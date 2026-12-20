export default function commonSettingsPolls(CPX) {
  CPX.defineSettings("polls", [
    {
      key: "polls.button",
      type: "bool",
      def: true,
      label: { ru: "Кнопка «Опросы и прогнозы»", en: "“Polls & predictions” button" },
      hint: {
        ru: "Для стримера и модераторов: опрос и прогноз (у компаньонов и партнёров)",
        en: "For the streamer and moderators: polls and predictions (affiliates and partners)",
      },
    },
    {
      key: "polls.history",
      type: "list",
      pageWritable: true,
      def: [],
      label: { ru: "История опросов и прогнозов", en: "Poll and prediction history" },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.polls": "Опросы и прогнозы" },
    en: { "pages.group.polls": "Polls and predictions" },
  });
}
