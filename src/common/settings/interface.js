export default function commonSettingsInterface(CPX) {
  CPX.defineSettings("ui", [
    {
      key: "ui.chatBelow",
      type: "bool",
      def: true,
      label: { ru: "Чат под плеером в узком окне", en: "Chat below the player in a narrow window" },
      hint: {
        ru: "Когда окно вытянуто вверх (например, браузер на половине экрана), чат переезжает под плеер — видео во всю ширину. Описание канала — ниже, прокруткой",
        en: "When the window is taller than it is wide (e.g. the browser on half of the screen), the chat moves below the player and the video gets the full width. Channel info is further down",
      },
    },

    {
      key: "ui.hidePrime",
      type: "bool",
      def: false,
      label: { ru: "Скрыть значок Prime", en: "Hide the Prime icon" },
      hint: { ru: "Предложения Prime в верхней панели", en: "Prime offers in the top bar" },
    },
    {
      key: "ui.hideGetBits",
      type: "bool",
      def: false,
      label: { ru: "Скрыть кнопку Bits вверху", en: "Hide the Bits button at the top" },
    },
    {
      key: "ui.hideTurbo",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Месяц без рекламы»", en: "Hide the «ad-free month» offer" },
      hint: { ru: "Реклама Turbo в верхней панели", en: "The Turbo offer in the top bar" },
    },

    {
      key: "ui.sideNoForYou",
      type: "bool",
      def: false,
      label: { ru: "Убрать заголовок «Для вас»", en: "Remove the «For You» heading" },
      hint: {
        ru: "На его место встаёт «Отслеживаемые каналы»; способ сортировки выбирается щелчком по этой надписи",
        en: "«Followed Channels» moves up in its place; click it to choose the sort order",
      },
    },
    {
      key: "ui.sideHideSortLabel",
      type: "bool",
      def: false,
      label: { ru: "Скрыть подпись способа сортировки", en: "Hide the sort order caption" },
      hint: {
        ru: "«Аудитория (по убыв.)» и другие под заголовком «Отслеживаемые каналы». Способ по-прежнему выбирается щелчком по заголовку",
        en: "«Viewers (High to Low)» and others under «Followed Channels». You can still choose the order by clicking the heading",
      },
    },

    { key: "ui.sideSortOnce", type: "bool", def: false, hidden: true, pageWritable: true },
    { key: "ui.sideSortMig", type: "int", def: 0, min: 0, max: 99, hidden: true },
    {
      key: "ui.sideShowAll",
      type: "bool",
      def: false,
      label: { ru: "Показывать всех отслеживаемых", en: "Show all followed channels" },
      hint: { ru: "Без «Показать ещё»", en: "No «Show more»" },
    },
    {
      key: "ui.sideHideOffline",
      type: "bool",
      def: false,
      label: { ru: "Скрывать каналы не в эфире", en: "Hide offline channels" },
      hint: { ru: "В «Отслеживаемых». Закреплённые остаются", en: "In «Followed». Pinned channels stay" },
    },
    {
      key: "ui.sidePin",
      type: "bool",
      def: false,
      label: { ru: "Закреплять каналы наверху", en: "Pin channels to the top" },
      hint: {
        ru: "Сначала эфиры, затем офлайн. Булавка поднимает канал в своей группе и не раскрывает список",
        en: "Live channels first, then offline. Pins move to the top of each group without expanding the list",
      },
    },
    {
      key: "ui.sideNoRecs",
      type: "bool",
      def: false,
      label: { ru: "Убрать рекомендации", en: "Remove recommendations" },
      hint: { ru: "«Активные каналы» и рекомендуемые категории", en: "Recommended channels and categories" },
    },
    {
      key: "ui.sideNoActive",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Активные каналы»", en: "Hide active channels" },
      hint: { ru: "Оставить рекомендуемые категории", en: "Keep recommended categories visible" },
    },
    {
      key: "ui.sideNoSimilar",
      type: "bool",
      def: false,
      label: { ru: "Убрать «Зрители … также смотрят»", en: "Remove «Viewers also watch»" },
    },
    {
      key: "ui.sideNoStories",
      type: "bool",
      def: false,
      label: { ru: "Убрать «Истории»", en: "Remove Stories" },
    },
    {
      key: "ui.sideNoStreak",
      type: "bool",
      def: false,
      label: { ru: "Убрать «Сохраните вашу серию»", en: "Remove «Save your streak»" },
      hint: { ru: "Напоминание о серии просмотров в левой панели", en: "The watch streak reminder in the side bar" },
    },
    {
      key: "ui.sidePins",
      type: "list",
      def: [],
      hidden: true,
      pageWritable: true,
      maxItems: 100,
      label: { ru: "Закреплённые каналы", en: "Pinned channels" },
    },

    {
      key: "ui.hideRecaps",
      type: "bool",
      def: false,
      label: { ru: "Скрывать итоги трансляций", en: "Hide stream recaps" },
      hint: {
        ru: "Полки «Последние итоги трансляций» на страницах каналов и категорий и уведомления о них. Ссылка на итог открывает главную канала",
        en: "“Recent stream recaps” shelves on channel and category pages and notifications about them. A recap link opens the channel home",
      },
    },

    {
      key: "ui.hideDisclosure",
      type: "bool",
      def: true,
      label: { ru: "Скрыть «Предназначено для определённой аудитории»", en: "Hide «Intended for certain audiences»" },
      hint: { ru: "Плашка слева сверху плеера", en: "The label in the top left corner of the player" },
    },

    {
      key: "ui.hideBitsOffer",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Bits: скидка»", en: "Hide «Bits: discount»" },
    },
    {
      key: "ui.hideSubUpgrade",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Повысить уровень подписки»", en: "Hide «Upgrade subscription»" },
    },
    {
      key: "ui.hideFollow",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Отслеживать» / «Перестать отслеживать»", en: "Hide «Follow» / «Unfollow»" },
      hint: { ru: "Кнопка с сердечком — и в кинорежиме", en: "The heart button — in theatre mode too" },
    },
    {
      key: "ui.hideNotify",
      type: "bool",
      def: false,
      label: { ru: "Скрыть настройки уведомлений канала", en: "Hide channel notification settings" },
      hint: { ru: "Кнопка с колокольчиком — и в кинорежиме", en: "The bell button — in theatre mode too" },
    },
    {
      key: "ui.hideGift",
      type: "bool",
      def: false,
      label: { ru: "Скрыть «Подарить подписку»", en: "Hide «Gift a Sub»" },
      hint: { ru: "И в кинорежиме", en: "In theatre mode too" },
    },

    {
      key: "ui.hideCheer",
      type: "bool",
      def: false,
      label: { ru: "Скрыть кнопку Cheer в поле ввода", en: "Hide the Cheer button in chat input" },
    },
    {
      key: "ui.hideBitsBalance",
      type: "bool",
      def: false,
      label: { ru: "Скрыть баланс Bits под полем ввода", en: "Hide the Bits balance under chat input" },
      hint: { ru: "Баллы канала остаются", en: "Channel points stay" },
    },
    {
      key: "ui.hideLeaderboard",
      type: "bool",
      def: false,
      label: { ru: "Скрыть таблицу лидеров над чатом", en: "Hide the leaderboard above chat" },
      hint: { ru: "Кто больше всех подарил подписок и Bits", en: "Top gifters and cheerers" },
    },

    {
      key: "ui.clipGrid",
      type: "bool",
      def: true,
      label: { ru: "Горизонтальные клипы 16:9", en: "Landscape clips (16:9)" },
      hint: {
        ru: "Сетка на вкладке «Клипы» канала. Выключите для обычного вида Twitch",
        en: "Use a landscape grid on the channel’s Clips tab. Turn off to use Twitch’s layout",
      },
    },
    {
      key: "ui.clipView",
      type: "bool",
      def: true,
      label: { ru: "Открывать клипы поверх страницы", en: "Open clips over the page" },
      hint: {
        ru: "Своё окно и своя громкость, звук страницы на это время выключается. Ctrl, Shift или средняя кнопка мыши — новая вкладка",
        en: "Own window and volume; the page sound is muted meanwhile. Ctrl, Shift or the middle mouse button — a new tab",
      },
    },
    {
      key: "ui.clipVolume",
      type: "int",
      min: -1,
      max: 100,
      def: -1,
      hidden: true,
      pageWritable: true,
      label: { ru: "Громкость в окне клипов", en: "Clip window volume" },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.ui": "Интерфейс" },
    en: { "pages.group.ui": "Interface" },
  });
}
