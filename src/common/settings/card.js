export default function commonSettingsCard(CPX) {
  CPX.ROLE_DATA = ["personallyIdentifyingInfo", "websiteActivity", "websiteContent"];
  CPX.defineSettings("card", [
    {
      key: "card.otherRoles",
      type: "bool",
      def: false,
      extOnly: true,
      label: { ru: "Другие роли в карточке", en: "Other roles on user cards" },
      hint: {
        ru: "Показывать, где человек модератор или VIP. При открытии карточки внешний сервис получит Twitch ID профиля и ваш IP-адрес. Списки каналов загружаются по нажатию",
        en: "See where someone is a moderator or VIP. Opening a card sends the profile’s Twitch ID and your IP address to an external service. Channel lists load on click",
      },
    },
    {
      key: "card.enabled",
      type: "bool",
      def: true,
      label: { ru: "Своя карточка пользователя", en: "Own user card" },
      hint: {
        ru: "По щелчку на ник. Карточка Twitch — Shift+щелчок",
        en: "On username click. Twitch's card — Shift+click",
      },
    },
    {
      key: "card.banReason",
      type: "bool",
      def: true,
      label: { ru: "Спрашивать причину бана", en: "Ask for a ban reason" },
      hint: {
        ru: "«Бан» в карточке (и «Забанить у канала» по правому щелчку) спрашивает причину. Можно не писать",
        en: "“Ban” in the card (and “Ban in channel” on right-click) asks for a reason. It's optional",
      },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.card": "Карточка" },
    en: { "pages.group.card": "User card" },
  });
}
