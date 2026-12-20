export default function commonSettingsPlayer(CPX) {
  CPX.CATCHUP_SAFE = 1.1;

  CPX.defineSettings("player", [
    {
      key: "player.catchup",
      type: "bool",
      def: true,
      label: { ru: "Догонять эфир", en: "Catch up to live" },
      hint: {
        ru: "Отстали — видео со звуком чуть ускоряется, пока не догонит эфир. На плохой сети бережём запас видео, чтобы не было подвисаний",
        en: "Fell behind? Video and sound speed up slightly until caught up. On a bad network we keep a buffer to avoid stalls",
      },
    },
    {
      key: "player.catchupTarget",
      type: "select",
      def: "auto",
      options: [
        { v: "auto", ru: "Авто (1,5–2,5 с)", en: "Auto (1.5–2.5 s)" },
        { v: "1.5", ru: "1,5 с", en: "1.5 s" },
        { v: "2", ru: "2 с", en: "2 s" },
        { v: "2.5", ru: "2,5 с", en: "2.5 s" },
        { v: "3", ru: "3 с", en: "3 s" },
        { v: "4", ru: "4 с", en: "4 s" },
      ],
      label: { ru: "Желаемая задержка", en: "Target delay" },
      hint: {
        ru: "Догоняем до неё, когда сеть спокойна. Сеть неровная — держим запас, чтобы не было подвисаний",
        en: "We catch up to it when the network is calm. On a bumpy network we keep a buffer to avoid stalls",
      },
    },
    {
      key: "player.catchupMaxRate",
      type: "range",
      def: 1.1,
      min: 1.05,
      max: 5,
      step: 0.05,
      unit: "×",
      warnAbove: CPX.CATCHUP_SAFE,
      warn: { ru: "Может быть нестабильно", en: "May be unstable" },
      label: { ru: "Скорость догона", en: "Catch-up speed" },
      hint: {
        ru: "1,1× почти незаметно. Быстрее — догоняет скорее, но звук ускоряется заметнее",
        en: "1.1× is barely noticeable. Faster catches up sooner, but the sound speeds up more noticeably",
      },
    },
    {
      key: "player.catchupNotice",
      type: "bool",
      def: false,
      label: { ru: "Уведомление над видео", en: "Notice over the video" },
      hint: {
        ru: "Значок, пока догоняем; наведите — скорость и сколько осталось. Выключено — догон видно по задержке у таймера",
        en: "An icon while catching up; hover for the speed and time left. Off — the delay next to the stream timer shows it",
      },
    },

    { key: "player.catchupNoticeOff", type: "bool", def: false, hidden: true, reset: true },
    { key: "player.catchupNoticeAuto", type: "bool", def: false, hidden: true, reset: true },

    { key: "player.catchupMig", type: "int", def: 0, min: 0, max: 99, hidden: true },

    { key: "player.audioOnly", type: "bool", def: false, hidden: true, pageWritable: true },
    {
      key: "player.catchupSyncFix",
      type: "bool",
      def: false,
      firefoxOnly: true,
      label: { ru: "Исправить рассинхрон звука после ускорения", en: "Fix audio desync after speed-up" },
      hint: {
        ru: "Для Firefox до 157 версии: звук опережает картинку после догона — изредка мгновенная перемотка на месте",
        en: "For Firefox before version 157: audio runs ahead of video after catching up — an occasional instant in-place seek",
      },
    },
  ]);

  CPX.defineSettings("ambient", [
    {
      key: "player.ambient",
      type: "bool",
      def: true,
      pageWritable: true,
      label: { ru: "Подсветка вокруг плеера", en: "Ambient light around the player" },
      hint: {
        ru: "Мягкий свет цветами видео вокруг плеера — заходит и на панели Twitch, в режиме модератора — на соседние плитки; на Kick — под плеер и на чат. В кинорежиме и на весь экран подсвечиваются чёрные полосы",
        en: "Soft light in the video’s colours around the player — it spills onto Twitch’s side bars too, and onto nearby tiles in Mod View; on Kick — below the player and onto the chat. In theatre mode and fullscreen it fills the black bars",
      },
    },
    {
      key: "player.ambientLevel",
      type: "select",
      def: "normal",
      options: [
        { v: "soft", ru: "Мягкая", en: "Soft" },
        { v: "normal", ru: "Обычная", en: "Normal" },
        { v: "bright", ru: "Яркая", en: "Bright" },
      ],
      label: { ru: "Яркость подсветки", en: "Ambient brightness" },
    },
    {
      key: "player.ambientDim",
      type: "select",
      def: "little",
      options: [
        { v: "off", ru: "Нет", en: "Off" },
        { v: "little", ru: "Немного", en: "A little" },
        { v: "lot", ru: "Сильно", en: "A lot" },
      ],
      label: { ru: "Притушить интерфейс", en: "Dim the page" },
      hint: {
        ru: "Верхняя и левая панели — темнее, пока на них не навели. Чат не приглушается",
        en: "The top and side bars get darker until hovered. The chat is never dimmed",
      },
    },
    {
      key: "player.ambientResponse",
      type: "select",
      def: "fast",

      options: [
        { v: "eco", ru: "Экономный — для слабых компьютеров", en: "Economy — for slower PCs" },
        { v: "smooth", ru: "Плавный — бережёт компьютер", en: "Smooth — easy on your PC" },
        { v: "fast", ru: "Быстрый — 30 раз в секунду", en: "Fast — 30 times a second" },
        { v: "max", ru: "Максимальный — до 60 раз в секунду", en: "Maximum — up to 60 times a second" },
      ],
      label: { ru: "Отклик подсветки", en: "Ambient response" },
      hint: {
        ru: "Как часто свет успевает за картинкой. Экономный обновляется 4 раза в секунду, максимальный — на каждом кадре видео",
        en: "How quickly the light follows the picture. Economy updates 4 times a second, Maximum on every video frame",
      },
    },
    {
      key: "player.ambientChat",
      type: "bool",
      def: true,
      label: { ru: "Свет на чате", en: "Light on the chat" },
      hint: {
        ru: "Свет заходит и на чат — у края рядом с плеером",
        en: "The light also reaches the chat, near the edge by the player",
      },
    },
    {
      key: "player.ambientButton",
      type: "bool",
      def: true,
      label: { ru: "Кнопка в плеере", en: "Button in the player" },
      hint: {
        ru: "Включает и выключает подсветку — рядом с «Режимом кинотеатра»",
        en: "Turns the ambient light on and off — next to Theatre mode",
      },
    },
  ]);

  CPX.i18n.add({
    ru: { "pages.group.player": "Плеер", "pages.group.ambient": "Ambilight" },
    en: { "pages.group.player": "Player", "pages.group.ambient": "Ambilight" },
  });

  CPX.defineSettings("player", [
    {
      key: "player.extHide",
      type: "bool",
      def: false,
      label: { ru: "Скрывать расширения стримера поверх видео", en: "Hide streamer extensions over the video" },
      hint: {
        ru: "Вернуть — тумблер «Видимость» в меню расширения",
        en: "Bring one back with the “Visible” switch in its menu",
      },
    },
    {
      key: "player.extShown",
      type: "list",
      def: [],
      hidden: true,
      pageWritable: true,
      label: { ru: "Расширения, которые зритель включил", en: "Extensions the viewer turned on" },
    },
  ]);

  CPX.defineSettings("player", [
    {
      key: "player.latency",
      type: "bool",
      def: true,
      label: { ru: "Задержка эфира у таймера", en: "Stream delay next to the timer" },
      hint: { ru: "На сколько секунд вы отстаёте от стримера", en: "How many seconds you are behind the streamer" },
    },
    {
      key: "player.resetButton",
      type: "bool",
      def: true,
      label: { ru: "Кнопка перезагрузки плеера", en: "Reload player button" },
      hint: {
        ru: "Если видео зависло. Громкость и качество сохраняются",
        en: "For a frozen video. Volume and quality are kept",
      },
    },
    {
      key: "player.shotButton",
      type: "bool",
      def: true,
      label: { ru: "Кнопка скриншота", en: "Screenshot button" },
      hint: {
        ru: "Кадр эфира в буфер обмена — в углу плеера, после «Клипа»",
        en: "Copies the current frame to the clipboard — next to «Clip» in the player",
      },
    },
    {
      key: "player.pipButton",
      type: "bool",
      def: true,
      pipApi: true,
      label: { ru: "Кнопка «Картинка в картинке»", en: "Picture-in-picture button" },
      hint: {
        ru: "Видео в маленьком окне поверх всех окон — в углу плеера, рядом с «На весь экран»",
        en: "Video in a small window on top of all windows — next to «Fullscreen» in the player",
      },
    },
    {
      key: "player.autoReset",
      type: "bool",
      def: true,
      label: { ru: "Перезапускать плеер после ошибки", en: "Restart the player after an error" },
      hint: { ru: "Сам, не чаще 5 раз за 10 минут", en: "Automatically, at most 5 times in 10 minutes" },
    },
  ]);

  CPX.defineSettings("player", [
    {
      key: "player.compressor",
      type: "bool",
      def: true,
      label: { ru: "Компрессор звука в плеере", en: "Audio compressor in the player" },
      hint: {
        ru: "Кнопка после громкости: тихое громче, громкое тише — голос и громкая игра выравниваются",
        en: "A button next to the volume: quiet sounds louder, loud ones quieter — voice and loud game even out",
      },
    },
    {
      key: "player.compStrength",
      type: "select",
      def: "medium",
      options: [
        { v: "soft", ru: "Мягко", en: "Soft" },
        { v: "medium", ru: "Средне", en: "Medium" },
        { v: "strong", ru: "Сильно", en: "Strong" },
      ],
      label: { ru: "Сила компрессора", en: "Compressor strength" },
      hint: {
        ru: "Сильнее — ровнее громкость, но и тихий фон громче",
        en: "Stronger — more even volume, but quiet background gets louder too",
      },
    },
    {
      key: "player.compAll",
      type: "bool",
      def: false,
      label: { ru: "Включить компрессор на всех каналах", en: "Turn the compressor on for all channels" },
      hint: {
        ru: "Включается сам на каждом канале. Выключили кнопкой в плеере — только до ухода с канала",
        en: "Turns on by itself on every channel. Turned off with the player button — only until you leave the channel",
      },
    },
    {
      key: "player.compChannels",
      type: "list",
      def: [],
      maxItems: 500,
      hidden: true,
      pageWritable: true,
      label: { ru: "Каналы с включённым компрессором", en: "Channels with the compressor on" },
    },
  ]);

  CPX.defineSettings("player", [
    {
      key: "player.skipMature",
      type: "bool",
      def: false,
      label: { ru: "Пропускать предупреждение «для взрослых»", en: "Skip the “mature audiences” warning" },
      hint: {
        ru: "Видео начинается сразу, без «Начать просмотр»",
        en: "The video starts right away, without “Start Watching”",
      },
    },
    {
      key: "player.pauseHome",
      type: "bool",
      def: false,
      label: { ru: "Не запускать видео на главной Twitch", en: "Don't autoplay video on the Twitch home page" },
      hint: {
        ru: "Трансляция наверху главной стоит на паузе, пока не нажмёте",
        en: "The stream at the top of the home page waits until you press play",
      },
    },
    {
      key: "player.pauseOffline",
      type: "bool",
      def: false,
      label: { ru: "Не запускать видео у канала не в эфире", en: "Don't autoplay video on offline channels" },
      hint: {
        ru: "Запись или клип на странице канала стоит на паузе, пока не нажмёте",
        en: "The video or clip on the channel page waits until you press play",
      },
    },
    {
      key: "player.raidPause",
      type: "select",
      def: "twitch",
      options: [
        { v: "twitch", ru: "Как на Twitch", en: "Match Twitch" },
        { v: "pause", ru: "Перейти и сохранить паузу", en: "Follow the raid and stay paused" },
        { v: "stay", ru: "Остаться на канале", en: "Stay on this channel" },
      ],
      label: { ru: "Рейд во время паузы", en: "Raids while paused" },
      hint: {
        ru: "Только если вы сами поставили эфир на паузу. Во время просмотра рейды работают как обычно",
        en: "Only applies when you pause the stream yourself. Raids work as usual while playing",
      },
      caution: {
        ru: "Оставаться на канале не рекомендуется — можно пропустить новый эфир",
        en: "Staying on the channel isn’t recommended. You may miss the next stream",
      },
    },
    {
      key: "player.vodClock",
      type: "bool",
      def: true,
      label: { ru: "Реальное время на записях", en: "Real time on videos" },
      hint: {
        ru: "Когда шёл этот момент эфира — по вашим часам, рядом со временем записи",
        en: "When this moment was live — in your local time, next to the video time",
      },
    },
    {
      key: "player.vodClockDate",
      type: "bool",
      def: true,
      label: { ru: "Вместе с датой", en: "With the date" },
    },
  ]);

  CPX.defineSettings("player", [
    {
      key: "player.noShade",
      type: "bool",
      def: true,
      label: {
        ru: "Убрать затемнение сверху и снизу плеера",
        en: "Remove the dark shading at the top and bottom of the player",
      },
      hint: {
        ru: "Тени, которые Twitch показывает вместе с кнопками плеера. Время у полосы перемотки — на тёмных плашках, круг при наведении на кнопку — тёмный",
        en: "The shadows Twitch shows together with the player buttons. Times by the seek bar sit on dark pills, the hover circle on buttons is dark",
      },
    },
  ]);
}
