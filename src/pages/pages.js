import { updateButton } from "./updates";
import { personalizationBlocks } from "./personalization.js";
import { uploaderSettings } from "./uploaders";
export default function installPages(CPX) {
  CPX.i18n.add({
    ru: {
      "pages.version": "Версия {v}",
      "pages.less": "Меньше",
      "pages.more": "Больше",
      "pages.openSettings": "Настройки",
      "pages.settingsTitle": "Настройки Ember",

      "pages.sites.title": "Kick",
      "pages.sites.text": "Смайлики 7TV, пейнты и значки — и в чате kick.com. Браузер спросит доступ к сайту kick.com.",
      "pages.site.on": "Включить на {site}",
      "pages.site.off": "Выключить",
      "pages.site.onState": "Включено",
      "pages.site.dev": "Включено в сборке для проверки",
      "pages.site.onHint": "Работает. Открытые вкладки подхватят сами; если нет — обновите страницу.",
      "pages.site.kick.hint":
        "Смайлики 7TV, пейнты и значки в чате kick.com, смайлики 7TV в поле ввода, подсветка плеера. Браузер спросит доступ к kick.com.",
      "pages.saveError": "Не удалось сохранить: расширение не ответило. Попробуйте ещё раз.",
      "pages.errWhy": "Причина: {why}",

      "pages.group.general": "Общие",
    },
    en: {
      "pages.version": "Version {v}",
      "pages.less": "Less",
      "pages.more": "More",
      "pages.openSettings": "Settings",
      "pages.settingsTitle": "Ember settings",

      "pages.sites.title": "Kick",
      "pages.sites.text":
        "7TV emotes, paints, badges — in kick.com chat too. Your browser will ask for access to kick.com.",
      "pages.site.on": "Turn on for {site}",
      "pages.site.off": "Turn off",
      "pages.site.onState": "On",
      "pages.site.dev": "On in the test build",
      "pages.site.onHint": "Working. Open tabs pick it up by themselves; if not, reload the page.",
      "pages.site.kick.hint":
        "7TV emotes, paints, badges in kick.com chat, 7TV emotes in the chat box, ambient light. Your browser will ask for access to kick.com.",
      "pages.saveError": "Couldn't save: the extension didn't respond. Please try again.",
      "pages.errWhy": "Reason: {why}",

      "pages.group.general": "General",
    },
  });

  (() => {
    const PG = {
      renderers: new Set(),
      render() {
        for (const fn of this.renderers) CPX.safely("page:render", fn);
      },
      async refresh() {
        PG.render();
      },
      started: false,
      start() {
        if (this.started) return this.refresh();
        this.started = true;
        CPX.ext.on("settings.changed", (d) => {
          Object.assign(CPX.pages.settings, (d && d.changes) || {});
          PG.render();
        });

        CPX.ext.on("ext:reconnect", () => PG.refresh());
        return this.refresh();
      },
    };

    const el = (...a) => CPX.pages.mz(CPX.el(...a));

    function setKids(parent, nodes) {
      nodes = nodes.filter(Boolean);
      const keep = new Set(nodes);
      for (const c of [...parent.childNodes]) if (!keep.has(c)) c.remove();
      let ref = parent.firstChild;
      for (const n of nodes) {
        if (n === ref) ref = ref.nextSibling;
        else parent.insertBefore(n, ref);
      }
    }

    const whyOf = (e) =>
      String((e && e.message) || e || "")
        .trim()
        .slice(0, 200);

    const DC = { supported: false };
    try {
      Promise.resolve(chrome.permissions.getAll()).then(
        (p) => (DC.supported = !!(p && Array.isArray(p.data_collection))),
        () => {},
      );
    } catch (_) {}

    const SITE_UI = {
      kick: { title: "Kick", origins: ["https://kick.com/*"] },
    };
    const SITES = { on: { kick: null }, redraw: null };
    const siteKnown = () => Object.values(SITES.on).every((v) => v !== null);
    const siteRequired = (s) => (chrome.runtime.getManifest().host_permissions || []).includes(SITE_UI[s].origins[0]);
    function sitesRefresh() {
      CPX.ext
        .call("sites.state")
        .then((st) => {
          let changed = false;
          for (const s of Object.keys(SITE_UI)) {
            const on = !!(st && st[s] && st[s].on);
            if (on !== SITES.on[s]) {
              SITES.on[s] = on;
              changed = true;
            }
          }
          if (!changed) return;
          PG.render();
          if (SITES.redraw) CPX.safely("sites:redraw", SITES.redraw);
        })
        .catch(() => {});
    }
    if (chrome.permissions && chrome.permissions.onAdded) {
      chrome.permissions.onAdded.addListener(sitesRefresh);
      chrome.permissions.onRemoved.addListener(sitesRefresh);
    }
    function siteToggle(site, want) {
      if (document.body.classList.contains("embed")) {
        chrome.runtime.openOptionsPage();
        return;
      }
      let p;
      try {
        const o = { origins: SITE_UI[site].origins };
        p = want ? chrome.permissions.request(o) : chrome.permissions.remove(o);
      } catch (_) {
        p = Promise.resolve(false);
      }
      Promise.resolve(p).then(sitesRefresh, sitesRefresh);
    }

    function siteButtons(site, wide) {
      const on = SITES.on[site];
      if (on === null) return [];
      if (!on) {
        const b = el("button", {
          type: "button",
          class: "btn btn-accent" + (wide ? " btn-wide" : ""),
          text: CPX.t("pages.site.on", { site: SITE_UI[site].title }),
        });
        b.addEventListener("click", () => siteToggle(site, true));
        return [b];
      }
      const chip = el("span", {
        class: "chip chip-ok",
        text: CPX.t(siteRequired(site) ? "pages.site.dev" : "pages.site.onState"),
      });
      if (siteRequired(site)) return [chip];
      const off = el("button", { type: "button", class: "btn btn-ghost", text: CPX.t("pages.site.off") });
      off.addEventListener("click", () => siteToggle(site, false));
      return [chip, off];
    }

    function siteCards() {
      if (!siteKnown()) return { off: null, on: null };
      const all = Object.keys(SITE_UI);
      const offs = all.filter((s) => !SITES.on[s]);
      const ons = all.filter((s) => SITES.on[s]);
      const off = offs.length
        ? el("section", { class: "card card-kick" }, [
            el("h2", { text: offs.length === all.length ? CPX.t("pages.sites.title") : SITE_UI[offs[0]].title }),
            el("p", {
              class: "muted small",
              text: offs.length === all.length ? CPX.t("pages.sites.text") : CPX.t("pages.site." + offs[0] + ".hint"),
            }),
            ...offs.flatMap((s) => siteButtons(s, true)),
          ])
        : null;
      const on = ons.length
        ? el(
            "section",
            { class: "card card-flat" },
            ons.map((s) =>
              el("div", { class: "row-line" }, [el("h2", { text: SITE_UI[s].title }), ...siteButtons(s, false)]),
            ),
          )
        : null;
      return { off, on };
    }

    CPX.pages.add("popup", async () => {
      document.getElementById("ver").textContent = "v" + CPX.version;
      document.getElementById("open-settings").before(updateButton(CPX, true));
      document.getElementById("open-settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
      const main = document.getElementById("main");
      sitesRefresh();
      PG.renderers.add(() => {
        const parts = [];

        const sc = siteCards();
        if (sc.off) parts.push(sc.off);
        if (sc.on) parts.push(sc.on);
        setKids(main, parts);
      });
      await PG.start();
    });

    CPX.i18n.add({
      ru: {
        "set.search": "Поиск настроек",
        "set.nothing": "Ничего не нашлось",
        "set.cat.chat": "Чат",
        "set.cat.mentions": "Упоминания",
        "set.cat.lab": "Эксперименты",
        "set.cat.emotes": "Смайлики",
        "set.cat.input": "Поле ввода",
        "set.cat.mod": "Модерация",
        "set.cat.player": "Плеер",
        "set.cat.ambient": "Ambilight",
        "set.cat.channel": "Канал",
        "set.cat.ui": "Интерфейс",
        "set.cat.general": "Основное",
        "set.desc.chat": "Свой список сообщений: плавнее и со смайликами 7TV, BTTV и FFZ",
        "set.desc.mentions": "Подсветка и звук, когда вас упоминают в чате, и свои слова",
        "set.desc.lab": "Новое и ещё обкатывается — может меняться",
        "set.desc.emotes": "Смайлики, пейнты и бейджи сторонних сервисов",
        "set.desc.input": "Меню смайликов, GIF и подсказки при наборе",
        "set.desc.mod": "Ползунок или кнопки у сообщений, опросы и прогнозы",
        "set.desc.player": "Задержка эфира и управление плеером",
        "set.desc.ambient": "Свет цветами эфира вокруг плеера Twitch и Kick",
        "set.desc.channel": "Страница канала",
        "set.desc.ui": "Убрать лишнее со страницы Twitch. Всё выключено, пока не включите",
        "set.desc.general": "Язык, вид, сброс и сведения о расширении",
        "set.sec.mentions": "Подсветка",
        "set.sec.shortcuts": "Горячие клавиши",
        "set.sec.profiles": "Профили каналов Twitch",
        "set.sec.twir": "Загрузка медиа",
        "set.sec.previews": "Предпросмотр ссылок",
        "set.sec.sizes": "Размеры",
        "set.sec.msgActions": "Ник и кнопки сообщений",
        "set.sec.mentionSound": "Звук",
        "set.sec.mentionMute": "Каналы без звука",
        "set.sec.mentionIgnore": "Не уведомлять",
        "set.sec.words": "Свои слова",
        "set.sec.card": "Карточка пользователя",
        "set.sec.sources": "Смайлики",
        "set.sec.names": "Ники",
        "set.sec.badges": "Бейджи",
        "set.sec.modButtons": "Модерация в чате",
        "set.openBlock": "Открыть раздел",
        "set.sec.polls": "Опросы и прогнозы",
        "set.sec.modLines": "Строки модерации в чате",
        "set.sec.spam": "Антиспам",
        "set.sec.events": "События",
        "set.sec.spamText": "Антиспам: повторы текста",
        "set.sec.spamEmotes": "Антиспам: смайлики",
        "set.sec.spamIgnore": "Антиспам: кого не считать",
        "set.sec.sbBadge": "Значок",
        "set.sec.massban": "Массовый бан",
        "set.sec.catchup": "Догон эфира",
        "set.sec.playerMore": "Плеер",
        "set.sec.comp": "Компрессор звука",
        "set.sec.autoplay": "Запуск видео",
        "set.sec.vod": "Записи",
        "set.sec.playerLook": "Вид плеера",
        "set.sec.page": "Страница канала",
        "set.sec.sidenav": "Левая панель",
        "set.sec.chatLink": "Связь с чатом",
        "set.sec.layout": "Раскладка страницы",
        "set.sec.topnav": "Верхняя панель",
        "set.sec.inPlayer": "В плеере",
        "set.sec.clips": "Клипы",
        "set.sec.twPages": "Страницы Twitch",
        "set.sec.underPlayer": "Под плеером",
        "set.sec.chatUi": "Чат",
        "set.sec.server": "Связь с сервером",
        "set.sec.signin": "Вход",
        "set.sec.lang": "Язык",
        "set.sec.look": "Вид",
        "set.sec.reset": "Сброс",
        "set.sec.about": "О расширении",
        "set.colors": "Цвет значка",
        "set.colors.hint": "1 бан · 2–4 бана · от 5 банов",
        "set.reset": "Вернуть настройки по умолчанию",
        "set.reset.hint":
          "Настройки всех разделов вернутся к исходным значениям. Ваши кнопки модерации и избранное сохранятся.",
        "set.reset.btn": "Сбросить",
        "set.reset.sure": "Точно сбросить?",
        "set.reset.yes": "Да, сбросить",
        "set.reset.no": "Отмена",
        "set.reset.done": "Готово — настройки по умолчанию",
        "set.version": "Версия {v}",
        "set.site": "Сайт Ember",
        "set.what": "Что отправляется на сервер",
      },
      en: {
        "set.search": "Search settings",
        "set.nothing": "Nothing found",
        "set.cat.chat": "Chat",
        "set.cat.mentions": "Mentions",
        "set.cat.lab": "Experiments",
        "set.cat.emotes": "Emotes",
        "set.cat.input": "Chat input",
        "set.cat.mod": "Moderation",
        "set.cat.player": "Player",
        "set.cat.ambient": "Ambilight",
        "set.cat.channel": "Channel",
        "set.cat.ui": "Interface",
        "set.cat.general": "General",
        "set.desc.chat": "Our own message list: smoother, with 7TV, BTTV and FFZ emotes",
        "set.desc.mentions": "Highlight and sound when you're mentioned in chat, and your own words",
        "set.desc.lab": "New and still being tested — may change",
        "set.desc.emotes": "Emotes, paints and badges from other services",
        "set.desc.input": "Emote menu, GIFs and suggestions while typing",
        "set.desc.mod": "Slider or message buttons, polls and predictions",
        "set.desc.player": "Stream delay and player controls",
        "set.desc.ambient": "Light in the stream’s colours around the Twitch and Kick player",
        "set.desc.channel": "Channel page",
        "set.desc.ui": "Remove clutter from the Twitch page. All off until you turn it on",
        "set.desc.general": "Language, appearance, reset and about",
        "set.sec.mentions": "Highlights",
        "set.sec.shortcuts": "Keyboard shortcuts",
        "set.sec.profiles": "Twitch channel profiles",
        "set.sec.twir": "Media uploads",
        "set.sec.previews": "Link previews",
        "set.sec.sizes": "Sizes",
        "set.sec.msgActions": "Names and message buttons",
        "set.sec.mentionSound": "Sound",
        "set.sec.mentionMute": "Channels without sound",
        "set.sec.mentionIgnore": "Don't notify",
        "set.sec.words": "Custom words",
        "set.sec.card": "User card",
        "set.sec.sources": "Emotes",
        "set.sec.names": "Names",
        "set.sec.badges": "Badges",
        "set.sec.modButtons": "Moderation in chat",
        "set.openBlock": "Open section",
        "set.sec.polls": "Polls and predictions",
        "set.sec.modLines": "Moderation lines in chat",
        "set.sec.spam": "Anti-spam",
        "set.sec.events": "Events",
        "set.sec.spamText": "Anti-spam: repeated text",
        "set.sec.spamEmotes": "Anti-spam: emotes",
        "set.sec.spamIgnore": "Anti-spam: who is not counted",
        "set.sec.sbBadge": "Badge",
        "set.sec.massban": "Mass ban",
        "set.sec.catchup": "Catch up to live",
        "set.sec.playerMore": "Player",
        "set.sec.comp": "Audio compressor",
        "set.sec.autoplay": "Video start",
        "set.sec.vod": "Videos",
        "set.sec.playerLook": "Player look",
        "set.sec.page": "Channel page",
        "set.sec.sidenav": "Side bar",
        "set.sec.chatLink": "Chat connection",
        "set.sec.layout": "Page layout",
        "set.sec.topnav": "Top bar",
        "set.sec.inPlayer": "On the player",
        "set.sec.clips": "Clips",
        "set.sec.twPages": "Twitch pages",
        "set.sec.underPlayer": "Below the player",
        "set.sec.chatUi": "Chat",
        "set.sec.server": "Server connection",
        "set.sec.signin": "Sign-in",
        "set.sec.lang": "Language",
        "set.sec.look": "Appearance",
        "set.sec.reset": "Reset",
        "set.sec.about": "About",
        "set.colors": "Badge colour",
        "set.colors.hint": "1 ban · 2–4 bans · 5+ bans",
        "set.reset": "Restore default settings",
        "set.reset.hint": "Reset all sections to their defaults. Your moderation buttons and favourites will be kept.",
        "set.reset.btn": "Reset",
        "set.reset.sure": "Reset everything?",
        "set.reset.yes": "Yes, reset",
        "set.reset.no": "Cancel",
        "set.reset.done": "Done — default settings restored",
        "set.version": "Version {v}",
        "set.site": "Ember website",
        "set.what": "What is sent to the server",
      },
    });

    const CATS = [
      {
        id: "chat",
        icon: "chat",
        groups: ["chat", "card"],
        sections: [
          {
            keys: [
              "chat.ownList",
              "chat.width",
              "chat.left",
              "chat.smooth",
              "chat.smoothAuto",
              "chat.stripes",
              "chat.foldCopies",
              "chat.speed",
              "chat.maxLines",
              "chat.channelDelay",
              "chat.deletedDim",
              "chat.hideBlocked",
              "chat.loginOnly",
              "chat.vodNoTime",
            ],
          },

          {
            title: "set.sec.previews",
            block: "previewAccess",
            keys: [
              "chat.previews",
              "chat.previewClick",
              "chat.previewMetadata",
              "chat.previewBots",
              "chat.previewUsers",
              "chat.previewDomains",
            ],
          },
          { title: "set.sec.twir", keys: ["chat.twir", "chat.confirmUpload", "chat.twirInsert"], block: "twir" },
          { title: "set.sec.profiles", block: "profiles" },
          {
            title: "set.sec.sizes",
            block: "sample",
            keys: ["chat.fontSize", "emotes.size", "chat.lineGap", "chat.emoteGap"],
          },
          { title: "set.sec.msgActions", keys: ["chat.nameRightClick", "chat.replyButton", "chat.copyButton"] },
          { title: "set.sec.mentions", keys: ["chat.firstMsg", "chat.firstMsgColor"] },
          {
            title: "set.sec.events",
            keys: ["chat.eventsCenter", "chat.bannerRaid", "chat.bannerGifts", "chat.bannerShoutout"],
          },
          { title: "set.sec.card", keys: ["card.enabled", "card.banReason"] },
        ],
      },
      {
        id: "mentions",
        icon: "at",
        groups: ["mentions"],
        sections: [
          { keys: ["chat.mentionHighlight", "chat.mentionColor"] },
          { title: "set.sec.mentionSound", block: "mentionSound", keys: ["chat.mentionSound", "chat.mentionVolume"] },
          { title: "set.sec.words", block: "mentionWords", keys: [] },

          { title: "set.sec.mentionMute", block: "mentionMute", keys: [] },
          { title: "set.sec.mentionIgnore", block: "mentionIgnore", keys: [] },
        ],
      },
      {
        id: "lab",
        icon: "lab",
        groups: ["sidenav"],
        sections: [
          { keys: ["points.autoClaim", "card.otherRoles"] },
          { title: "set.sec.sidenav", keys: ["sidenav.preview", "sidenav.previewSize"] },

          { title: "set.sec.chatLink", keys: ["chat.autoReconnect"] },
        ],
      },
      {
        id: "emotes",
        icon: "smile",
        groups: ["emotes"],
        sections: [
          { keys: ["emotes.stv", "emotes.bttv", "emotes.ffz", "emotes.effects"] },
          { title: "set.sec.names", keys: ["emotes.paints"] },
          {
            title: "set.sec.badges",
            keys: ["emotes.badges.stv", "emotes.badges.bttv", "emotes.badges.ffz", "emotes.badges.ffzap"],
          },
        ],
      },
      {
        id: "input",
        icon: "keyboard",
        groups: ["input"],
        sections: [
          {
            keys: [
              "input.menu",
              "input.menuKeep",
              "input.gifs",
              "input.emotes",
              "input.tab",
              "input.layout",
              "input.drafts",
              "input.history",
              "input.ctrlKeep",
              "input.allowRepeat",
            ],
          },
          { title: "set.sec.shortcuts", block: "shortcuts" },
        ],
      },
      {
        id: "mod",
        icon: "sword",
        groups: ["mod", "spam", "polls"],
        sections: [
          { title: "set.sec.modButtons", block: "mod", keys: ["mod.lastTimeout"] },
          { title: "set.sec.modLines", keys: ["mod.lineDelete", "mod.lineTimeout", "mod.lineBan"] },
          {
            title: "set.sec.spam",
            keys: [
              "spam.enabled",
              "spam.modOnly",
              "spam.showCount",
              "spam.countColorSelf",
              "spam.countColorMulti",
              "spam.highlight",
              "spam.selfColor",
              "spam.multiColor",
            ],
          },
          {
            title: "set.sec.spamText",
            keys: [
              "spam.minLength",
              "spam.repeatMin",
              "spam.windowSec",
              "spam.memory",
              "spam.ignoreTrailing",
              "spam.fuzzy",
              "spam.fuzzyThreshold",
              "spam.fuzzyWindow",
            ],
          },
          { title: "set.sec.spamEmotes", keys: ["spam.symbolMin", "spam.burstMin", "spam.burstWindowSec"] },
          {
            title: "set.sec.spamIgnore",
            keys: ["spam.ignoreMods", "spam.ignoreBroadcaster", "spam.ignoreVips", "spam.ignoreUsers"],
          },
          { title: "set.sec.polls", keys: ["polls.button"] },
        ],
      },
      {
        id: "player",
        icon: "play",
        groups: ["player"],
        sections: [
          {
            title: "set.sec.catchup",
            keys: [
              "player.catchup",
              "player.catchupTarget",
              "player.catchupMaxRate",
              "player.catchupNotice",
              "player.catchupSyncFix",
            ],
          },
          {
            title: "set.sec.playerMore",
            keys: ["player.resetButton", "player.shotButton", "player.pipButton", "player.autoReset", "player.extHide"],
          },
          { title: "set.sec.comp", keys: ["player.compressor", "player.compStrength", "player.compAll"] },
          {
            title: "set.sec.autoplay",
            keys: ["player.skipMature", "player.pauseHome", "player.pauseOffline", "player.raidPause"],
          },
          { title: "set.sec.vod", keys: ["player.vodClock", "player.vodClockDate"] },
          { title: "set.sec.playerLook", keys: ["player.noShade"] },
        ],
      },

      {
        id: "ambient",
        icon: "ambi",
        groups: ["ambient"],
        sections: [
          {
            keys: [
              "player.ambient",
              "player.ambientLevel",
              "player.ambientResponse",
              "player.ambientChat",
              "player.ambientDim",
              "player.ambientButton",
            ],
          },
        ],
      },
      {
        id: "channel",
        icon: "tv",
        groups: ["channel"],
        sections: [{ title: "set.sec.page", keys: ["channel.uptimeStart", "channel.quickLinksOn"] }],
      },

      {
        id: "ui",
        icon: "layout",
        groups: ["ui"],
        sections: [
          { title: "set.sec.layout", keys: ["ui.chatBelow"] },
          { title: "set.sec.topnav", keys: ["ui.hidePrime", "ui.hideGetBits", "ui.hideTurbo"] },
          {
            title: "set.sec.sidenav",
            keys: [
              "ui.sideNoForYou",
              "ui.sideHideSortLabel",
              "ui.sideShowAll",
              "ui.sideHideOffline",
              "ui.sidePin",
              "ui.sideNoRecs",
              "ui.sideNoLuna",
              "ui.sideNoSimilar",
              "ui.sideNoStories",
              "ui.sideNoStreak",
            ],
          },
          { title: "set.sec.inPlayer", keys: ["ui.hideDisclosure"] },

          { title: "set.sec.twPages", keys: ["ui.hideRecaps"] },

          {
            title: "set.sec.underPlayer",
            keys: [
              "channel.chatters",
              "player.latency",
              "ui.hideFollow",
              "ui.hideNotify",
              "ui.hideBitsOffer",
              "ui.hideGift",
              "ui.hideSubUpgrade",
            ],
          },
          { title: "set.sec.chatUi", keys: ["ui.hideCheer", "ui.hideBitsBalance", "ui.hideLeaderboard"] },
          { title: "set.sec.clips", keys: ["ui.clipGrid", "ui.clipView"] },
        ],
      },

      {
        id: "general",
        icon: "sliders",
        view: "general",
        search: [
          { title: "set.sec.lang", keys: ["general.lang"] },
          { title: "set.sec.look", keys: ["general.theme", "general.noAppear"] },
          { title: "bk.sec", block: "backup", keys: [] },
        ],
      },
    ];

    const DEPS = {
      "chat.previewClick": "chat.previews",
      "chat.previewMetadata": "chat.previews",
      "chat.previewBots": "chat.previews",
      "chat.previewUsers": "chat.previews",
      "chat.previewDomains": "chat.previews",
      "chat.confirmUpload": "chat.twir",
      "chat.twirInsert": "chat.twir",
      "chat.smooth": "chat.ownList",
      "chat.smoothAuto": "chat.ownList",
      "chat.stripes": "chat.ownList",
      "chat.fontSize": "chat.ownList",
      "chat.lineGap": "chat.ownList",
      "chat.emoteGap": "chat.ownList",
      "player.compStrength": "player.compressor",
      "player.compAll": "player.compressor",
      "player.vodClockDate": "player.vodClock",
      "chat.maxLines": "chat.ownList",
      "chat.channelDelay": "chat.ownList",
      "chat.deletedDim": "chat.ownList",
      "chat.hideBlocked": "chat.ownList",
      "chat.nameRightClick": "chat.ownList",
      "chat.replyButton": "chat.ownList",
      "chat.copyButton": "chat.ownList",
      "chat.loginOnly": "chat.ownList",
      "chat.mentionHighlight": "chat.ownList",
      "chat.mentionColor": (v) => v["chat.ownList"] !== false && v["chat.mentionHighlight"] !== false,
      "chat.mentionSound": "chat.ownList",
      "chat.firstMsg": "chat.ownList",
      "chat.firstMsgColor": (v) => v["chat.ownList"] !== false && v["chat.firstMsg"] !== false,

      "chat.eventsCenter": "chat.ownList",
      "chat.bannerRaid": "chat.ownList",
      "chat.bannerGifts": "chat.ownList",
      "chat.bannerShoutout": "chat.ownList",

      "spam.enabled": "chat.ownList",
      ...Object.fromEntries(
        [
          "modOnly",
          "showCount",
          "highlight",
          "selfColor",
          "multiColor",
          "countColorSelf",
          "countColorMulti",
          "minLength",
          "repeatMin",
          "windowSec",
          "memory",
          "ignoreTrailing",
          "fuzzy",
          "fuzzyWindow",
          "symbolMin",
          "burstMin",
          "burstWindowSec",
          "ignoreMods",
          "ignoreBroadcaster",
          "ignoreVips",
          "ignoreUsers",
        ].map((k) => ["spam." + k, (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false]),
      ),
      "spam.selfColor": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.highlight"] === true,
      "spam.multiColor": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.highlight"] === true,
      "spam.countColorSelf": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.showCount"] !== false,
      "spam.countColorMulti": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.showCount"] !== false,
      "spam.fuzzyThreshold": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.fuzzy"] !== false,
      "spam.fuzzyWindow": (v) =>
        v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.fuzzy"] !== false,
      "card.banReason": "card.enabled",
      "input.gifs": "input.menu",
      "input.menuKeep": "input.menu",
      "player.catchupTarget": "player.catchup",
      "player.catchupMaxRate": "player.catchup",
      "player.catchupNotice": "player.catchup",
      "player.catchupSyncFix": "player.catchup",
      "player.ambientLevel": "player.ambient",
      "player.ambientResponse": "player.ambient",
      "player.ambientDim": "player.ambient",
      "player.ambientChat": "player.ambient",
      "sidenav.previewSize": (v) => v["sidenav.preview"] !== "off",
    };

    const SHOW = {
      "mod.lastTimeout": (v) => !v["mod.classic"] && v["mod.mode"] === "buttons",
    };

    const ICONS = {
      lab: "flask",
      user: "user",
      chat: "message",
      at: "at",
      smile: "smile",
      keyboard: "kbd",
      sword: "sword",
      warn: "warning",
      play: "playBox",
      ambi: "ambi",
      tv: "tv",
      sliders: "sliders",
      layout: "layout",
      search: "search",
    };

    const paths = {
      minus: "M5 12h14",
      plus: "M5 12h14M12 5v14",
      chev: "M5 9l7 6 7-6",
      chat: "M3 6Q3 4 5 4H19Q21 4 21 6V15Q21 17 19 17H10L5 21V17Q3 17 3 15ZM8 9H16M8 13H13",
      at: "M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12ZM16 8V14C16 18 21 16 21 12A9 9 0 1 0 16 20",
      lab: "M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16",
      smile: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM8 14Q12 19 16 14M9 9V10M15 9V10",
      keyboard:
        "M4 5H20Q22 5 22 7V17Q22 19 20 19H4Q2 19 2 17V7Q2 5 4 5ZM6 9H6.3M10 9H10.3M14 9H14.3M18 9H18.3M6 12H6.3M10 12H10.3M14 12H14.3M18 12H18.3M9 15H15",
      sword: "M3 21L9 15M5 11L13 19M7 13L17 3H21V7L11 17",
      play: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM10 8l6 4-6 4Z",
      ambi: "M6 7H18V17H6ZM2 8V3H7M17 3H22V8M2 16V21H7M17 21H22V16",
      tv: "M5 6H19Q21 6 21 8V17Q21 19 19 19H5Q3 19 3 17V8Q3 6 5 6ZM8 2L12 6L16 2M8 22H16",
      layout: "M4 4h16v16H4Zm0 5h16M10 9v11",
      sliders:
        "M3 7H7M12 7H21M3 17H12M17 17H21M12 7A2.5 2.5 0 1 1 7 7A2.5 2.5 0 1 1 12 7ZM17 17A2.5 2.5 0 1 1 12 17A2.5 2.5 0 1 1 17 17Z",
      search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
    };
    function icon(name, size = 18) {
      if (!paths[name]) return CPX.glyph(ICONS[name] || "dots", size);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", paths[name]);
      for (const [k, v] of Object.entries({
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 1.7,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": true,
      }))
        svg.setAttribute(k, v);
      svg.appendChild(path);
      return svg;
    }

    const groupBlocks = new Map();
    CPX.pages.groupBlock = (group, fn) => groupBlocks.set(group, fn);

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.uploaders?.newValue) return;
      document
        .querySelector("#upload-service")
        ?.closest(".uploaders")
        ?.dispatchEvent(new CustomEvent("profileschanged", { detail: changes.uploaders.newValue }));
    });

    CPX.pages.groupBlock("previewAccess", () => {
      const ru = CPX.i18n.lang === "ru";
      const access = { origins: ["https://*/*"] };
      const button = el("button", { type: "button", class: "btn" });
      let granted = false;
      function update(value) {
        granted = value;
        button.textContent = granted
          ? ru
            ? "Отозвать доступ ко всем HTTPS-сайтам"
            : "Revoke access to all HTTPS sites"
          : ru
            ? "Разрешить обложки со всех HTTPS-сайтов"
            : "Allow covers from all HTTPS sites";
      }
      chrome.permissions.contains(access).then(update);
      button.onclick = async () => {
        if (document.body.classList.contains("embed"))
          return chrome.tabs.create({ url: chrome.runtime.getURL("pages/options.html#chat") });
        try {
          if (granted) await chrome.permissions.remove(access);
          else await chrome.permissions.request(access);
          update(await chrome.permissions.contains(access));
        } catch {
          button.textContent = ru ? "Не удалось изменить доступ. Повторить" : "Could not change access. Retry";
        }
      };
      return { tail: button };
    });

    CPX.pages.groupBlock("twir", () => uploaderSettings(el, CPX.i18n.lang === "ru", twirAccount, fld, icon));
    function twirAccount() {
      const ru = CPX.i18n.lang === "ru";
      const button = el("button", { type: "button", class: "btn" });
      const status = el("span", { class: "srow__label", role: "status" });
      const help = el("div", { class: "srow__hint" });
      let connected = false;
      async function account(type) {
        button.disabled = true;
        try {
          const result = await chrome.runtime.sendMessage({ type });
          if (!result?.ok) throw new Error(result?.error || "Twir unavailable");
          connected = result.status !== "disconnected";
          button.hidden = !connected && !result.configured;
          help.textContent = button.hidden
            ? ru
              ? "В этой сборке доступна только анонимная загрузка."
              : "This build supports anonymous uploads only."
            : ru
              ? "Загрузка в аккаунт Twir требует доступа к файлам."
              : "Uploading to your Twir account requires file access.";
          status.textContent = {
            connected: ru ? "Аккаунт Twir подключён" : "Twir connected",
            disconnected: ru ? "Анонимная загрузка" : "Anonymous uploads",
            connecting: ru ? "Ожидание входа" : "Waiting for sign-in",
            "reconnect-required": ru ? "Требуется повторный вход" : "Sign in again",
          }[result.status];
          if (result.revoked === false)
            status.textContent += ru ? " · Отзовите доступ в Twir" : " · Revoke access in Twir";
        } catch (error) {
          status.textContent = error.message;
        } finally {
          help.hidden = connected;
          button.textContent = connected ? (ru ? "Отключить" : "Disconnect") : ru ? "Войти в Twir" : "Connect Twir";
          button.disabled = false;
        }
      }
      button.onclick = () => account(connected ? "twir-disconnect" : "twir-connect");
      account("twir-status");
      return el("div", { class: "twir-account" }, [status, help, button]);
    }

    const lookFns = new Set();
    CPX.pages.look = null;
    CPX.pages.onLook = (fn) => {
      lookFns.add(fn);
      return () => lookFns.delete(fn);
    };

    const typing = (n) => document.activeElement === n;

    const fld = (kids, cls) => el("span", { class: "fld cpx-mz cpx-k1 cpx-t-field" + (cls ? " " + cls : "") }, kids);

    function settingInput(d, values, lang, local) {
      let saved = values[d.key];
      let revision = 0;
      const set = async (v) => {
        const request = ++revision;
        values[d.key] = v;
        if (local) {
          local(v);
          return true;
        }
        applyDeps();
        try {
          await CPX.ext.call("settings.set", { changes: { [d.key]: v } });
          saved = v;
          if (request === revision) input.closest(".srow")?.querySelector(".save-error")?.remove();
          return true;
        } catch {
          if (request !== revision) return false;
          values[d.key] = saved;
          input.cpxSync(saved);
          applyDeps();
          const row = input.closest(".srow")?.querySelector(".srow__text");
          if (row && !row.querySelector(".save-error"))
            row.appendChild(
              el("span", {
                class: "srow__hint srow__caution save-error",
                role: "alert",
                text: lang === "ru" ? "Не удалось сохранить. Попробуйте ещё раз." : "Could not save. Please try again.",
              }),
            );
          return false;
        }
      };
      let input;
      let focusEl = null;

      let sync = (v) => !typing(input) && (input.value = v);
      if (d.type === "bool") {
        input = el("input", { type: "checkbox", class: "switch" });
        input.checked = !!values[d.key];
        input.addEventListener("change", async () => {
          if ((d.key === "card.otherRoles" || (d.key === "chat.twir" && DC.supported)) && input.checked) {
            input.checked = false;

            if (document.body.classList.contains("embed")) return chrome.runtime.openOptionsPage();
            input.disabled = true;
            const access =
              d.key === "chat.twir" ? { data_collection: ["websiteContent"] } : { origins: ["https://roles.tv/*"] };
            if (DC.supported && d.key === "card.otherRoles") access.data_collection = CPX.ROLE_DATA;
            try {
              if (await chrome.permissions.request(access)) {
                input.checked = await set(true);
              }
            } catch (_) {
              input.checked = false;
            } finally {
              input.disabled = false;
            }
            return;
          }
          set(input.checked);
        });
        sync = (v) => (input.checked = !!v);
      } else if (d.type === "select") {
        const s = el(
          "select",
          null,
          d.options.map((o) => el("option", { value: o.v, text: o[lang] || o.en || String(o.v) })),
        );
        s.value = values[d.key];
        s.addEventListener("change", async () => {
          if ((await set(s.value)) && d.key === "general.lang") location.reload();
        });
        input = fld([s, el("span", { class: "fld__chev", "aria-hidden": "true" }, [icon("chev", 15)])], "fld--sel");
        focusEl = s;

        const offV = new Set(d.options.filter((o) => o.off).map((o) => String(o.v)));
        const markOff = () => input.toggleAttribute("data-off", offV.has(String(s.value)));
        s.addEventListener("change", markOff);
        markOff();
        sync = (v) => {
          if (!typing(s)) s.value = v;
          markOff();
        };
      } else if (d.type === "range") {
        const show = (v) =>
          (lang === "ru" ? String(v).replace(".", ",") : String(v)) +
          (d.unit ? (d.unit === "×" ? "×" : " " + d.unit) : "");
        const out = el("output", { class: "range-val", text: show(values[d.key]) });
        const r = el("input", { type: "range", min: d.min, max: d.max, step: d.step || 1 });
        r.value = values[d.key];
        const box = el("span", { class: "range" }, [r, out]);

        const warn =
          d.warnAbove != null ? el("span", { class: "range-warn", text: txt(d.warn, lang), hidden: true }) : null;
        const mark = (v) => {
          box.style.setProperty("--progress", ((Number(r.value) - d.min) / (d.max - d.min || 1)) * 100 + "%");
          r.setAttribute("aria-valuetext", out.textContent);
          if (!warn) return;
          const on = Number(v) > d.warnAbove + 1e-9;
          input.classList.toggle("range--warn", on);
          warn.hidden = !on;
        };
        r.addEventListener("input", () => {
          out.textContent = show(r.value);
          if (local) local(Number(r.value));
          else panels.sync({ [d.key]: Number(r.value) });
          mark(r.value);
        });
        r.addEventListener("change", () => set(Number(r.value)));
        input = warn ? el("span", { class: "range-col" }, [box, warn]) : box;
        focusEl = r;
        mark(values[d.key]);
        sync = (v) => {
          if (typing(r)) return;
          r.value = v;
          out.textContent = show(v);
          mark(v);
        };
      } else if (d.type === "int") {
        const f = el("input", { type: "number", min: d.min, max: d.max, step: "any" });
        f.value = values[d.key];

        f.addEventListener("change", () => {
          const v = CPX.settingsCoerce(d.key, f.value === "" ? d.def : Number(f.value));
          f.value = v;
          set(v);
        });
        const bump = (dir) => {
          if (f.disabled) return;
          const cur = CPX.settingsCoerce(d.key, f.value === "" ? values[d.key] : Number(f.value));
          f.value = CPX.settingsCoerce(d.key, cur + dir * (d.step || 1));
          f.dispatchEvent(new Event("change", { bubbles: true }));
        };

        f.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          bump(e.key === "ArrowUp" ? 1 : -1);
        });

        const step = (dir, label, g) => {
          const b = el("button", { type: "button", class: "fld__step", "aria-label": CPX.t(label) }, [icon(g, 17)]);
          b.addEventListener("click", (e) => {
            e.preventDefault();
            bump(dir);
          });
          return b;
        };
        input = fld([step(-1, "pages.less", "minus"), f, step(1, "pages.more", "plus")], "fld--num");
        focusEl = f;
        sync = (v) => !typing(f) && (f.value = v);
      } else if (d.type === "color") {
        input = el("input", { type: "color", class: "cpx-k1" });
        input.value = CPX.safe.hex(values[d.key]).slice(0, 7) || "#000000";

        input.addEventListener("change", () => set(input.value + CPX.safe.hex(values[d.key]).slice(7)));
        sync = (v) => (input.value = CPX.safe.hex(v).slice(0, 7) || "#000000");
      } else if (d.type === "text") {
        const f = d.rows
          ? el("textarea", { rows: d.rows, maxlength: d.max || 500, spellcheck: "false" })
          : el("input", { type: "text", maxlength: d.max || 500 });
        f.value = values[d.key];
        f.addEventListener("input", () => set(f.value));
        input = fld([f], d.rows ? "fld--area" : "");
        focusEl = f;
        sync = (v) => !typing(f) && (f.value = v);
      } else {
        return null;
      }
      input.cpxSync = (value) => {
        saved = value;
        sync(value);
      };
      input.cpxFocus = focusEl || input;
      return input;
    }

    const txt = (o, lang) => (o && (o[lang] || o.en)) || "";

    const GECKO = /\bFirefox\/\d/.test(navigator.userAgent);
    const shown = (d) =>
      !!d && !d.hidden && !(d.firefoxOnly && !GECKO) && !(d.pipApi && document.pictureInPictureEnabled !== true);
    const norm = (s) =>
      String(s || "")
        .toLowerCase()
        .replace(/ё/g, "е");

    let live = new Map();
    let values = {};

    const panels = personalizationBlocks(CPX, el, () => values, settingInput);
    function applyDeps() {
      panels.sync();
      for (const [key, r] of live) {
        if (SHOW[key] && r.row) r.row.hidden = !SHOW[key](values);
        const dep = DEPS[key];
        if (!dep) continue;
        const on = typeof dep === "function" ? dep(values) : !!values[dep];
        r.row.classList.toggle("is-off", !on);
        r.input.cpxFocus.disabled = !on;
      }
    }

    function settingRow(d) {
      const lang = CPX.i18n.lang;
      const input = settingInput(d, values, lang);
      if (!input) return null;
      const label = txt(d.label, lang) || d.key;
      const hint = txt(d.hint, lang);
      const id = "s-" + CPX.safe.ident(d.key.replace(/\./g, "-"));
      input.cpxFocus.id = id;
      const row = el("label", { class: "srow", for: id }, [
        el("span", { class: "srow__text" }, [
          el("span", { class: "srow__label" }, [label]),
          hint ? el("span", { class: "srow__hint", text: hint }) : null,
          d.caution ? el("span", { class: "srow__hint srow__caution", text: txt(d.caution, lang) }) : null,
        ]),
        input,
      ]);
      live.set(d.key, { row, input });
      return row;
    }

    function colorsRow(keys, lang) {
      const inputs = [];
      for (const k of keys) {
        const d = CPX.settingsDefs.get(k);
        if (!d) continue;
        const input = settingInput(d, values, lang);
        if (!input) continue;
        input.setAttribute("aria-label", txt(d.label, lang));
        input.title = txt(d.label, lang);
        live.set(k, { row: null, input });
        inputs.push(input);
      }
      if (!inputs.length) return null;
      return el("div", { class: "srow srow--static" }, [
        el("span", { class: "srow__text" }, [
          el("span", { class: "srow__label", text: CPX.t("set.colors") }),
          el("span", { class: "srow__hint", text: CPX.t("set.colors.hint") }),
        ]),
        el("span", { class: "srow__colors" }, inputs),
      ]);
    }

    let namedAll = null;
    function catSections(cat) {
      if (!namedAll) {
        namedAll = new Set();
        for (const c of CATS)
          for (const s of c.sections || []) for (const k of [...(s.keys || []), ...(s.colors || [])]) namedAll.add(k);
      }
      const rest = [...CPX.settingsDefs.values()]
        .filter((d) => (cat.groups || []).includes(d.group) && shown(d) && !namedAll.has(d.key) && d.type !== "list")
        .map((d) => d.key);
      const out = (cat.sections || []).map((s) => Object.assign({}, s, { keys: (s.keys || []).slice() }));
      if (rest.length && out.length) out[out.length - 1].keys.push(...rest);
      return out;
    }

    function sectionEl(title, kids, raw) {
      const card = el("div", { class: "set-card" }, kids.filter(Boolean));
      if (!card.childNodes.length) return null;
      return el("section", { class: "set-sec" }, [title ? el("h2", { text: raw ? title : CPX.t(title) }) : null, card]);
    }

    function renderSettingsCat(cat) {
      const lang = CPX.i18n.lang;
      const parts = [];
      for (const s of catSections(cat)) {
        const kids = [];
        let block = null;
        if (s.block && groupBlocks.has(s.block))
          block = CPX.safely("page:block:" + s.block, groupBlocks.get(s.block)) || null;
        if (block && block.head) kids.push(el("div", { class: "set-block" }, [block.head]));
        for (const k of s.keys) {
          const d = CPX.settingsDefs.get(k);
          if (shown(d)) kids.push(settingRow(d));
        }
        if (s.colors) kids.push(colorsRow(s.colors, lang));
        if (block && block.tail) kids.push(el("div", { class: "set-block" }, [block.tail]));
        const sec = sectionEl(s.title, kids);
        if (sec) parts.push(sec);
      }
      return parts;
    }

    let resetAsk = false;
    let resetNote = "";
    function renderGeneral(redraw) {
      const lang = CPX.i18n.lang;
      const langDef = CPX.settingsDefs.get("general.lang");
      const themeDef = CPX.settingsDefs.get("general.theme");
      const appearDef = CPX.settingsDefs.get("general.noAppear");
      const parts = [
        sectionEl("set.sec.lang", [langDef ? settingRow(langDef) : null]),
        sectionEl("set.sec.look", [themeDef ? settingRow(themeDef) : null, appearDef ? settingRow(appearDef) : null]),
      ];
      SITES.redraw = redraw;
      if (!siteKnown()) sitesRefresh();
      parts.push(
        sectionEl(
          CPX.t("pages.sites.title"),
          Object.keys(SITE_UI).map((s) =>
            el("div", { class: "srow srow--static" }, [
              el("span", { class: "srow__text" }, [
                el("span", { class: "srow__label", text: SITE_UI[s].title }),
                el("span", {
                  class: "srow__hint",
                  text: CPX.t(SITES.on[s] ? "pages.site.onHint" : "pages.site." + s + ".hint"),
                }),
              ]),
              el("span", { class: "srow__btns" }, siteButtons(s, false)),
            ]),
          ),
          true,
        ),
      );

      const resetKeys = [...CPX.settingsDefs.values()]
        .filter((d) => (d.reset || (!d.hidden && d.type !== "list")) && !d.extOnly && d.key !== "general.lang")
        .map((d) => d.key);
      const btns = [];
      if (!resetAsk) {
        const b = el("button", { class: "btn", type: "button", text: CPX.t("set.reset.btn") });
        b.addEventListener("click", () => {
          resetAsk = true;
          resetNote = "";
          redraw();
        });
        btns.push(b);
      } else {
        const yes = el("button", { class: "btn btn-danger", type: "button", text: CPX.t("set.reset.yes") });
        const no = el("button", { class: "btn btn-ghost", type: "button", text: CPX.t("set.reset.no") });
        yes.addEventListener("click", async () => {
          yes.disabled = true;
          try {
            const own =
              JSON.stringify(CPX.pages.settings["mod.actions"]) !==
              JSON.stringify(CPX.settingsDefs.get("mod.actions").def);
            const keys = own ? resetKeys.filter((k) => k !== "mod.mode" && k !== "mod.classic") : resetKeys;
            await CPX.ext.call("settings.reset", { keys });
            const all = await CPX.ext.call("settings.getAll");
            Object.assign(CPX.pages.settings, all);
            resetNote = CPX.t("set.reset.done");
          } catch (e) {
            resetNote = CPX.t("pages.saveError") + " " + CPX.t("pages.errWhy", { why: whyOf(e) });
          }
          resetAsk = false;
          redraw();
        });
        no.addEventListener("click", () => {
          resetAsk = false;
          redraw();
        });
        btns.push(el("span", { class: "srow__ask", text: CPX.t("set.reset.sure") }), yes, no);
      }

      if (typeof CPX.pages.backupBlock === "function")
        parts.push(sectionEl(CPX.t("bk.sec"), [CPX.pages.backupBlock()], true));
      parts.push(
        sectionEl("set.sec.reset", [
          el("div", { class: "srow srow--static" }, [
            el("span", { class: "srow__text" }, [
              el("span", { class: "srow__label", text: CPX.t("set.reset") }),
              el("span", { class: "srow__hint", text: resetNote || CPX.t("set.reset.hint") }),
            ]),
            el("span", { class: "srow__btns" }, btns),
          ]),
        ]),
      );
      parts.push(
        sectionEl("set.sec.about", [
          el("div", { class: "srow srow--static" }, [
            el("span", { class: "srow__text" }, [
              el("span", { class: "srow__label", text: "Ember" }),
              el("span", { class: "srow__hint", text: CPX.t("set.version", { v: CPX.version }) }),
            ]),
            updateButton(CPX, false),
          ]),
        ]),
      );
      void lang;
      return parts;
    }

    const BLOCK_WORDS = {
      backup: [
        "экспорт",
        "импорт",
        "перенос настроек",
        "резервная копия",
        "export",
        "import",
        "move settings",
        "transfer settings",
        "backup",
        "restore settings",
      ],
      mod: [
        "ползун",
        "мут",
        "тайм",
        "срок",
        "бан",
        "модер",
        "кнопк",
        "удал",
        "slider",
        "timeout",
        "ban",
        "moder",
        "button",
        "delete",
      ],
      shortcuts: ["горячие клавиши", "shortcut", "hotkey"],
      profiles: ["профиль", "профили", "profile"],
      mentionSound: ["звук", "звон", "стекл", "файл", "sound", "chime", "file"],
      mentionWords: ["слов", "фраз", "упомин", "ник", "word", "phrase", "mention", "nick"],
    };

    function searchResults(q, open) {
      const lang = CPX.i18n.lang;
      const nq = norm(q);
      const parts = [];
      for (const cat of CATS) {
        const secs = cat.groups ? catSections(cat) : cat.search || [];
        if (!secs.length) continue;
        const catTitle = CPX.t("set.cat." + cat.id);
        for (const s of secs) {
          const where = catTitle + (s.title ? " · " + CPX.t(s.title) : "");
          const rows = [];
          const words = (s.block && BLOCK_WORDS[s.block]) || [];
          if (open && nq.length >= 3 && words.some((w) => nq.includes(w) || w.includes(nq))) {
            const b = el("button", { class: "btn", type: "button", text: CPX.t("set.openBlock") });
            b.addEventListener("click", () => open(cat.id, s.block));
            rows.push(b);
          }
          for (const k of s.keys) {
            const d = CPX.settingsDefs.get(k);
            if (!shown(d) || (SHOW[k] && !SHOW[k](values))) continue;
            if (!norm(txt(d.label, lang) + " " + txt(d.hint, lang) + " " + where).includes(nq)) continue;
            rows.push(settingRow(d));
          }
          if (rows.some(Boolean)) parts.push(sectionEl(where, rows, true));
        }
      }
      if (!parts.length)
        parts.push(
          el("div", { class: "set-empty" }, [CPX.glyph("search", 28), el("span", { text: CPX.t("set.nothing") })]),
        );
      return parts;
    }

    CPX.pages.add("options", async () => {
      let framed = true;
      try {
        framed = window.top !== window;
      } catch (_) {}
      const embed = framed || new URLSearchParams(location.search).has("embed");
      document.body.classList.toggle("embed", embed);

      if (!embed)
        CPX.pages.shell(document.querySelector(".set-shell"), "settings", document.querySelector(".set-shell__in"));
      values = CPX.pages.settings;
      const ver = document.getElementById("ver");
      if (ver) ver.textContent = CPX.t("pages.version", { v: CPX.version });

      const fromHash = () => {
        let h = "";
        try {
          h = decodeURIComponent((location.hash || "").slice(1)).replace(/^group-/, "");
        } catch (_) {
          return null;
        }
        return CATS.some((c) => c.id === h) ? h : null;
      };
      let current = fromHash() || "chat";
      let query = "";

      const nav = document.getElementById("set-cats");
      const main = document.getElementById("settings");
      const q = document.getElementById("set-q");
      q.placeholder = CPX.t("set.search");
      q.setAttribute("aria-label", CPX.t("set.search"));
      document.getElementById("set-q-icon").replaceChildren(icon("search", 14));
      const navVer = document.getElementById("set-ver");
      if (navVer) navVer.textContent = "v" + CPX.version;

      const btns = new Map();
      for (const cat of CATS) {
        const label = CPX.t("set.cat." + cat.id);
        const b = el(
          "button",
          {
            class: "set-cat cpx-mz cpx-k1",
            type: "button",
            role: "tab",
            "aria-selected": "false",
            "aria-label": label,
          },
          [icon(cat.icon), el("span", { text: label })],
        );

        b.addEventListener("click", () => {
          query = "";
          q.value = "";
          show(cat.id);
          main.focus({ preventScroll: true });
        });
        btns.set(cat.id, b);
        nav.appendChild(b);
      }
      const narrowMq = window.matchMedia ? matchMedia("(max-width: 640px)") : null;
      function syncNavTips() {
        const narrow = !!(narrowMq && narrowMq.matches);
        for (const cat of CATS) {
          const b = btns.get(cat.id);
          if (narrow) b.dataset.pgTip = CPX.t("set.cat." + cat.id);
          else delete b.dataset.pgTip;
        }
      }
      syncNavTips();
      if (narrowMq && narrowMq.addEventListener) narrowMq.addEventListener("change", syncNavTips);

      function draw() {
        panels.reset();
        live = new Map();
        const cat = CATS.find((c) => c.id === current) || CATS[0];
        for (const [id, b] of btns) b.setAttribute("aria-selected", String(!query && id === cat.id));
        const parts = [];
        if (query) {
          const open = (id, block) => {
            const term = norm(query);
            query = "";
            q.value = "";
            show(id);
            if (block === "backup") {
              const row = main.querySelector(".bk");
              const imp = /импорт|import|restore/.test(term);
              const button =
                row &&
                ((imp && row.querySelector(".btn-ghost:not([hidden])")) || row.querySelector("button:not([hidden])"));
              if (button) {
                row.scrollIntoView({ block: "center" });
                button.focus({ preventScroll: true });
              }
            }
          };
          parts.push(
            el("header", { class: "set-head" }, [el("h1", { text: CPX.t("set.search") })]),
            ...searchResults(query, open),
          );
        } else {
          const h1 = el("h1", { text: CPX.t("set.cat." + cat.id) });
          parts.push(el("header", { class: "set-head" }, [h1, el("p", { text: CPX.t("set.desc." + cat.id) })]));
          if (cat.view === "general") parts.push(...renderGeneral(draw));
          else parts.push(...renderSettingsCat(cat));
        }
        setKids(main, parts);
        applyDeps();
      }

      function show(id) {
        current = id;
        try {
          history.replaceState(null, "", location.pathname + location.search + "#" + id);
        } catch (_) {}
        main.scrollTop = 0;
        draw();

        if (embed) {
          try {
            window.parent.postMessage({ cpxPanel: "section", id }, "*");
          } catch (_) {}
        }
      }

      q.addEventListener("input", () => {
        query = q.value.trim();
        draw();
      });
      window.addEventListener("hashchange", () => {
        const h = fromHash();
        if (h && h !== current) show(h);
      });

      if (embed) {
        window.addEventListener("message", (e) => {
          const d = e.data;
          if (e.source !== window.parent || !d || typeof d !== "object") return;
          if (d.cpxPanel === "look" && d.look && typeof d.look === "object") {
            CPX.pages.look = d.look;
            if (typeof d.look.light === "boolean") CPX.pages.setSiteLight(d.look.light);
            for (const fn of lookFns) CPX.safely("page:look", () => fn(d.look));
            return;
          }
          if (d.cpxPanel !== "show" || typeof d.id !== "string") return;
          if (CATS.some((c) => c.id === d.id) && d.id !== current) {
            query = "";
            q.value = "";
            show(d.id);
          }
        });
        try {
          window.parent.postMessage({ cpxPanel: "hello" }, "*");
        } catch (_) {}
      }

      if (embed) {
        document.addEventListener("keydown", (e) => {
          if (e.key !== "Escape" || e.defaultPrevented) return;
          if (q.value) {
            q.value = "";
            query = "";
            draw();
            return;
          }

          const a = document.activeElement;
          if (a && a !== document.body && typeof a.blur === "function") a.blur();
          try {
            window.parent.postMessage({ cpxPanel: "close" }, "*");
          } catch (_) {}
        });
      }

      CPX.ext.on("settings.changed", (d) => {
        const ch = (d && d.changes) || {};
        Object.assign(values, ch);
        for (const k in ch) {
          const r = live.get(k);
          if (r) CPX.safely("page:sync", () => r.input.cpxSync(ch[k]));
        }
        applyDeps();
      });

      PG.renderers.add(() => {
        if (!query && current === "account") draw();
      });

      show(current);
      await PG.start();
    });
  })();

  document.addEventListener("DOMContentLoaded", () => CPX.pages.start());
}
