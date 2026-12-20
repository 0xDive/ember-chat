export default function mainListKit(CPX) {
  CPX.list = (() => {
    const ev = new CPX.Emitter();
    let lineSubs = 0;
    const nameClick = [];
    const ctxMenu = [];
    const add = (arr, fn) => {
      const h = CPX.guard("list:handler", fn);
      arr.unshift(h);
      return () => {
        const i = arr.indexOf(h);
        if (i >= 0) arr.splice(i, 1);
      };
    };
    return {
      ev,
      on(name, fn) {
        const off = ev.on(name, fn);
        if (name !== "line") return off;
        lineSubs++;
        let done = false;
        return () => {
          if (!done) lineSubs--;
          done = true;
          off();
        };
      },
      hasLine: () => lineSubs > 0,
      onUsernameClick: (fn) => add(nameClick, fn),
      onContextMenu: (fn) => add(ctxMenu, fn),

      _nameClick: nameClick,
      _ctxMenu: ctxMenu,
    };
  })();

  CPX.listKit = (() => {
    const log = CPX.log("list");
    const K = { log };

    let wreq = null;
    let wreqAt = 0;
    function wp() {
      if (wreq) return wreq;
      const now = Date.now();
      if (now - wreqAt < 10000) return null;
      wreqAt = now;
      for (const name of ["webpackChunktwitch_twilight", "webpackChunktwitch_sunlight"]) {
        const ch = window[name];
        if (!ch || typeof ch.push !== "function") continue;
        try {
          ch.push([["cpx-" + CPX.uid()], {}, (r) => (wreq = r)]);
        } catch (_) {}
        if (wreq) break;
      }
      return wreq;
    }

    const found = new Map();
    const tries = new Map();
    const MAX_TRIES = 6;
    let sources = null;
    function factories(r) {
      if (sources) return sources;
      sources = [];
      for (const id in r.m) {
        try {
          sources.push([id, Function.prototype.toString.call(r.m[id])]);
        } catch (_) {}
      }

      setTimeout(() => (sources = null), 30000);
      return sources;
    }
    function checkExports(ex, pred) {
      if (!ex || (typeof ex !== "object" && typeof ex !== "function")) return null;
      let keys;
      try {
        keys = Object.keys(ex);
      } catch (_) {
        return null;
      }
      for (const k of keys) {
        let v;
        try {
          v = ex[k];
        } catch (_) {
          continue;
        }
        if (v == null) continue;
        try {
          if (pred(v)) return v;
        } catch (_) {}
      }
      return null;
    }

    function find(name, sig, pred, whole) {
      if (found.has(name)) return found.get(name);
      const now = Date.now();
      const t = tries.get(name) || { at: 0, n: 0 };
      if (t.n >= MAX_TRIES || now - t.at < 10000 * 2 ** Math.max(0, t.n - 1)) return null;
      const r = wp();
      if (!r || !r.m) return null;
      t.at = now;
      t.n++;
      tries.set(name, t);
      const sigs = Array.isArray(sig) ? sig : [sig];
      for (const [id, src] of factories(r)) {
        if (!sigs.every((x) => src.includes(x))) continue;
        let ex = null;
        try {
          ex = r(id);
        } catch (_) {
          continue;
        }
        let v = null;
        if (whole) {
          try {
            if (ex && pred(ex)) v = ex;
          } catch (_) {}
        } else v = checkExports(ex, pred);
        if (v) {
          found.set(name, v);
          return v;
        }
      }
      if (t.n >= MAX_TRIES) log.warn("не найдено в модулях Twitch, больше не ищем:", name);
      else log.debug("не найдено в модулях Twitch:", name);
      return null;
    }
    K.find = find;
    K.findModule = (name, sig, pred) => find(name, sig, pred, true);

    const T_FALLBACK = {
      Message: 0,
      ExtensionMessage: 1,
      Moderation: 2,
      ModerationAction: 3,
      TargetedModerationAction: 4,
      AutoMod: 5,
      SubscriberOnlyMode: 6,
      FollowerOnlyMode: 7,
      SlowMode: 8,
      EmoteOnlyMode: 9,
      R9KMode: 10,
      Connected: 11,
      Disconnected: 12,
      Reconnect: 13,
      Subscription: 14,
      Resubscription: 15,
      GiftPaidUpgrade: 16,
      AnonGiftPaidUpgrade: 17,
      PrimePaidUpgrade: 18,
      PrimeCommunityGiftReceivedEvent: 19,
      ExtendSubscription: 20,
      SubGift: 21,
      AnonSubGift: 22,
      Clear: 23,
      RoomMods: 24,
      RoomState: 25,
      Raid: 26,
      Unraid: 27,
      Notice: 28,
      Info: 29,
      BadgesUpdated: 30,
      Purchase: 31,
      BitsCharity: 32,
      CrateGift: 33,
      RewardGift: 34,
      SubMysteryGift: 35,
      AnonSubMysteryGift: 36,
      StandardPayForward: 37,
      CommunityPayForward: 38,
      FirstCheerMessage: 39,
      FirstMessageHighlight: 40,
      BitsBadgeTierMessage: 41,
      InlinePrivateCallout: 42,
      ChannelPointsReward: 43,
      CommunityChallengeContribution: 44,
      LiveMessageSeparator: 45,
      RestrictedLowTrustUserMessage: 46,
      Shoutout: 47,
      AnnouncementMessage: 48,
      CharityDonation: 49,
      MessageIdUpdate: 50,
      ViewerMilestone: 51,
      GigantifiedEmote: 52,
      SubsidizedSub: 53,
      SubsidizedSubMysteryGift: 54,
      SocialSharingBadge: 55,
      GiftSubBaseMatch: 56,
      GiftSubBonusMatchSummary: 57,
      GiftSubBonusMatchIndividual: 58,
      Modiversary: 59,
      SponsoredShoppingPurchase: 60,
      GiftedDropsSummary: 61,
    };
    const P_FALLBACK = {
      Text: 0,
      ModeratedText: 1,
      FlaggedSegment: 2,
      CurrentUserHighlight: 3,
      Mention: 4,
      Link: 5,
      Emote: 6,
      ClipLink: 7,
      VideoLink: 8,
      Gif: 9,
    };
    const MOD_FALLBACK = { Ban: 0, Timeout: 1, Delete: 2 };

    const numEnum = (v) => {
      const out = {};
      for (const k in v) if (isNaN(+k) && typeof v[k] === "number") out[k] = v[k];
      return out;
    };
    const enumCache = {};
    function liveEnum(name, sig, pred, fallback) {
      if (enumCache[name]) return enumCache[name];
      const v = find("enum:" + name, sig, pred);
      if (v) return (enumCache[name] = numEnum(v));
      return fallback;
    }

    K.T = () =>
      liveEnum(
        "types",
        '="RoomMods"',
        (v) => typeof v === "object" && v.RoomMods === 24 && v.Message === 0 && v.Subscription === 14,
        T_FALLBACK,
      );

    K.P = () =>
      liveEnum(
        "parts",
        '="CurrentUserHighlight"',
        (v) =>
          typeof v === "object" &&
          v.Text === 0 &&
          typeof v.CurrentUserHighlight === "number" &&
          typeof v.VideoLink === "number",
        P_FALLBACK,
      );

    K.MOD = () =>
      liveEnum(
        "mod",
        '="RoomMods"',
        (v) => typeof v === "object" && v.Ban === 0 && v.Timeout === 1 && v.Delete === 2 && Object.keys(v).length === 6,
        MOD_FALLBACK,
      );

    function twIntl() {
      const isI = (x) =>
        x &&
        typeof x === "object" &&
        typeof x.formatMessage === "function" &&
        typeof x.internalFormatMessage === "function";
      const v = find("intl", "TwilightIntl", (x) => isI(x) || (x && typeof x === "object" && isI(x.intl)));
      return v ? (isI(v) ? v : v.intl) : null;
    }
    K.twIntl = twIntl;
    function twHw() {
      const i = twIntl();
      return i ? i.formatMessage : null;
    }

    let slots = null;
    function toNodes(x, frag) {
      if (x == null || x === false || x === true) return frag;
      if (typeof x === "string" || typeof x === "number") {
        frag.appendChild(document.createTextNode(String(x)));
      } else if (typeof Node !== "undefined" && x instanceof Node) {
        frag.appendChild(x.parentNode ? x.cloneNode(true) : x);
      } else if (Array.isArray(x)) {
        for (const y of x) toNodes(y, frag);
      } else if (x.type === "cpx-slot" && x.props && slots && slots[x.props.i]) {
        const n = slots[x.props.i];
        frag.appendChild(n.parentNode ? n.cloneNode(true) : n);
      } else if (x.props && "children" in x.props) {
        toNodes(x.props.children, frag);
      }
      return frag;
    }
    K.toNodes = (x) => toNodes(x, document.createDocumentFragment());

    K.tw = function (message, vars, component) {
      const hw = twHw();
      if (!hw) return null;
      const prev = slots;
      slots = [];
      try {
        let v = vars;
        if (vars) {
          v = {};
          for (const k in vars) {
            const x = vars[k];
            if (typeof Node !== "undefined" && x instanceof Node) {
              slots.push(x);
              v[k] = K.reactEl("cpx-slot", { i: slots.length - 1 }, "s" + (slots.length - 1));
            } else v[k] = x;
          }
        }
        const r = v ? hw(message, v, component) : hw(message, component);
        if (r == null || r === "") return null;
        return toNodes(r, document.createDocumentFragment());
      } catch (e) {
        CPX.report("list:tw", e);
        return null;
      } finally {
        slots = prev;
      }
    };

    K.twStr = function (message, component, fallback, vars) {
      const f = K.tw(message, vars || null, component);
      const s = f && f.textContent;
      return s || fallback;
    };

    K.lang = () => document.documentElement.lang || navigator.language || "en";
    let numFmt = null;
    K.num = (n) => {
      const i = twIntl();
      if (i && typeof i.formatNumber === "function") {
        try {
          return String(i.formatNumber(n));
        } catch (_) {}
      }
      try {
        if (!numFmt || numFmt.lang !== K.lang()) numFmt = { lang: K.lang(), f: new Intl.NumberFormat(K.lang()) };
        return numFmt.f.format(n);
      } catch (_) {
        return String(n);
      }
    };

    let timeFmt = null;
    const TIME_RE = /[0-2]?[0-9][:.][0-5][0-9]/;
    K.time = function (ts) {
      const d = new Date(ts || Date.now());
      if (isNaN(d.valueOf())) return "";
      try {
        if (!timeFmt || timeFmt.lang !== K.lang())
          timeFmt = { lang: K.lang(), f: new Intl.DateTimeFormat(K.lang(), { hour: "numeric", minute: "2-digit" }) };
        const m = TIME_RE.exec(timeFmt.f.format(d));
        return m ? m[0] : "";
      } catch (_) {
        return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
      }
    };

    K.room = () => CPX.chat.roomProps() || {};

    K.theme = function () {
      const t = K.room().theme;
      if (t === 0 || t === 1) return t;
      return document.documentElement.classList.contains("tw-root--theme-light") ? 0 : 1;
    };
    K.isMod = () => !!(CPX.chat.state && CPX.chat.state.roles && CPX.chat.state.roles.mod);
    K.me = () => (CPX.chat.state && CPX.chat.state.me) || CPX.twitch.me();

    const hcCache = [new Map(), new Map()];
    function twContrast() {
      return find("hc", ["7A7A7A", "250,249,250", "15,14,17"], (v) => typeof v === "function" && v.length === 2);
    }
    const BG = ["#faf9fa", "#0f0e11"];
    function ownContrast(hex, theme) {
      const c = CPX.color.parse(hex);
      if (!c) return hex;
      if (theme === 1 && c.r < 36 && c.g < 36 && c.b < 36) return "#7a7a7a";
      return CPX.color.readable(hex, BG[theme], 4.5);
    }

    K.nameColor = function (color) {
      const hex = CPX.safe.hex(color || "");
      if (!hex) return "";
      if (!K.room().useHighContrastColors) return hex;
      const theme = K.theme();
      const cache = hcCache[theme];
      let v = cache.get(hex);
      if (v) return v;
      const fn = twContrast();
      try {
        v = fn ? CPX.safe.hex("#" + String(fn(hex, theme)).replace(/^#/, "")) : "";
      } catch (_) {
        v = "";
      }
      if (!v) v = ownContrast(hex, theme);
      if (cache.size > 2000) cache.clear();
      cache.set(hex, v);
      return v;
    };

    K.feedName = function (ctx) {
      const n = ctx.el?.name;
      const c = CPX.safe.hex(ctx.user?.color || "");
      if (!n || !c) return;
      n.classList.add("cpx-feed-name");
      n.style.setProperty("--cpx-name-dark", CPX.color.readable(c, "#16171a", 4.5));
      n.style.setProperty("--cpx-name-light", CPX.color.readable(c, "#f3f3f7", 4.5));
      if (n.dataset.cpxColor0 !== undefined) n.dataset.cpxColor0 = "var(--cpx-feed-ink)";
      else n.style.color = "var(--cpx-feed-ink)";
    };

    const comp = new Map();
    function chatRoots() {
      return document.querySelectorAll(".stream-chat, .chat-shell, .chat-room__content");
    }

    function mounted(inst) {
      try {
        const f = inst && (inst._reactInternals || inst._reactInternalFiber);
        if (!f) return false;
        let n = f;
        for (let i = 0; n && i < 5000; i++, n = n.return) if (n.tag === 3) return true;
        return false;
      } catch (_) {
        return false;
      }
    }
    K.mounted = mounted;
    function cached(name, test, look, every = 3000) {
      const c = comp.get(name);
      if (c && c.v && test(c.v)) return c.v;
      const now = Date.now();
      if (c && !c.v && now - c.at < every) return null;
      let v = null;
      for (const el of chatRoots()) {
        v = CPX.safely("list:find:" + name, () => look(el));
        if (v) break;
      }
      comp.set(name, { v, at: now });
      return v;
    }
    K.resetComponents = () => comp.clear();

    K.buffer = () =>
      cached(
        "buffer",
        (b) => mounted(b),
        (el) =>
          CPX.react.instDown(
            el,
            (n) => n.delayedMessageBuffer && typeof n.handleMessage === "function" && Array.isArray(n.buffer),
            300,
            30000,
          ),
      );

    K.handlersOwner = () =>
      cached(
        "owner",
        (o) => mounted(o) && Array.isArray(o.messageHandlers),
        (el) =>
          CPX.react.instDown(
            el,
            (n) => Array.isArray(n.messageHandlers) && typeof n.addMessageHandler === "function",
            300,
            30000,
          ),
      );

    K.cardApi = () =>
      cached(
        "card",
        () => true,
        (el) => {
          const f = CPX.react.down(
            el,
            (n) =>
              n.memoizedProps && n.memoizedProps.value && typeof n.memoizedProps.value.onShowViewerCard === "function",
            300,
            40000,
          );
          if (f) return f.memoizedProps.value;
          const i = CPX.react.instDown(
            el,
            (n) => n.props && (typeof n.props.onShowViewerCard === "function" || typeof n.openUserCard === "function"),
            300,
            40000,
          );
          return i ? { onShowViewerCard: i.props.onShowViewerCard || ((login) => i.openUserCard(login)) } : null;
        },
      );

    K.presentation = () =>
      cached(
        "shared",
        (p) => mounted(p),
        (el) => CPX.react.instDown(el, (n) => n.props && n.props.sharedChatDataByChannelID instanceof Map, 300, 30000),
        5000,
      );

    K.inputTray = () => {
      const c = comp.get("tray");
      if (c && c.v && mounted(c.v)) return c.v;
      const now = Date.now();
      if (c && !c.v && now - c.at < 3000) return null;
      const ta = document.querySelector(".chat-input__textarea, .chat-input");
      const v =
        (ta && CPX.react.instDown(ta, (n) => n.props && typeof n.props.setTray === "function", 80, 8000)) || null;
      comp.set("tray", { v, at: now });
      return v;
    };

    K.shared = function (roomId) {
      if (!roomId) return null;
      const p = K.presentation();
      const m = p && p.props && p.props.sharedChatDataByChannelID;
      return (m && m.get(String(roomId))) || null;
    };
    K.sharedActive = function () {
      const p = K.presentation();
      const m = p && p.props && p.props.sharedChatDataByChannelID;
      if (!m || !m.size) return false;
      for (const v of m.values()) if (v && v.status === "ACTIVE") return true;
      return false;
    };

    const passStats = { ok: 0, noOwner: 0 };
    K.passStats = passStats;
    K.passOthers = function (msg) {
      const owner = K.handlersOwner();
      if (!owner) {
        passStats.noOwner++;
        return false;
      }
      const buf = K.buffer();
      const lst = CPX.chat.list();
      const skipBuf = buf && buf.handleMessage;
      const skipList = lst && lst.onMessage;
      for (const h of owner.messageHandlers.slice()) {
        if (h === skipBuf || h === skipList) continue;
        try {
          h(msg);
        } catch (e) {
          CPX.report("list:passOthers", e);
        }
      }
      passStats.ok++;
      return true;
    };

    K.badge = function (set, version, sourceRoomId, own) {
      const sh = !own && sourceRoomId && K.shared(sourceRoomId);
      const sets = own || (sh && sh.badges) || K.room().badgeSets;
      if (!sets) return null;
      try {
        if (typeof sets.getBadge === "function") {
          const b = sets.getBadge(set, version);
          if (b) return b;
        }
        const pick = (m) => m && m.get && m.get(set) && m.get(set).get(String(version));
        return pick(sets.channelsBySet) || pick(sets.globalsBySet) || null;
      } catch (_) {
        return null;
      }
    };

    K.reactEl = function (type, props, key) {
      const lst = CPX.chat.list();
      const kids = lst && lst.props && lst.props.children;
      const sample = Array.isArray(kids) ? kids.find((k) => k && k.$$typeof) : kids && kids.$$typeof ? kids : null;
      const sym = (sample && sample.$$typeof) || Symbol.for("react.element");
      return {
        $$typeof: sym,
        type,
        key: key == null ? null : String(key),
        ref: null,
        props: props || {},
        _owner: null,
      };
    };

    const SVG_NS = "http://www.w3.org/2000/svg";
    const ICONS = {
      star: "M10 2.5l2.3 4.8 5.2.7-3.8 3.7.9 5.2L10 14.4l-4.6 2.5.9-5.2L2.5 8l5.2-.7L10 2.5z",

      crown: "M3 6.5l3.6 3 3.4-5 3.4 5 3.6-3-1.5 8.5H4.5L3 6.5zM4.5 16.5h11V18h-11z",

      gift: "M3 8h14v3H3zM4 11h12v6.5H4zM9.2 8h1.6v9.5H9.2zM10 8c-1-2.5-4.5-3.5-4.5-1.3C5.5 8 8 8 10 8zm0 0c1-2.5 4.5-3.5 4.5-1.3C14.5 8 12 8 10 8z",

      bits: "M10 2l6 8.5-6 7.5-6-7.5L10 2zm0 3.2L6.6 10 10 14.4 13.4 10 10 5.2z",

      flame:
        "M10.6 1.5c.6 3.2 5.4 5 5.4 10a6 6 0 0 1-12 0c0-2.6 1.3-4.4 2.7-5.6.2 1.7.9 2.8 1.9 3.3C8.3 6.4 9 3.6 10.6 1.5zm-.2 4c-.6 2.2-.3 4.6-.3 4.6l-1.4-.2S7.6 9.6 7.2 8.8C6.5 9.6 6 10.6 6 11.5a4 4 0 0 0 8 0c0-3-2.4-4.5-3.6-6z",

      megaphone:
        "M2 7.5h4.2L14.5 3v14l-8.3-4.5H2v-5zm2 2v1h2.7l5.8 3.1V6.4L6.7 9.5H4zM6 13.5h2.1l1 4H7zM16 7.2a3.2 3.2 0 0 1 0 5.6V7.2z",

      points: "M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zm0 2a5.5 5.5 0 0 1 5.5 5.5h-2A3.5 3.5 0 0 0 10 6.5v-2z",

      reply: "M8 6V3L2.5 8.5 8 14v-3.2c3.9 0 6.6 1.2 8.5 4.2-.8-4.2-3.2-8-8.5-9z",

      pin: "M6 2.5H14V4.1H13V8.5C13 9.9 14.1 11.1 15.5 11.3V13H10.8V18L10 18.8L9.2 18V13H4.5V11.3C5.9 11.1 7 9.9 7 8.5V4.1H6Z",

      copy: "M7 2.5H17V13.5H14.5V12H15.5V4H8.5V5H7Z M3 6H13V17.5H3Z M4.5 7.5V16H11.5V7.5Z",
      check: "M3 10.5L4.2 9.3L8 13.1L15.8 5.3L17 6.5L8 15.5Z",

      pause: "M5.5 4h3.2v12H5.5zM11.3 4h3.2v12h-3.2z",
      down: "M9 3.5h2v9.2l3.3-3.3 1.4 1.4L10 16.5l-5.7-5.7 1.4-1.4L9 12.7z",
    };
    K.icon = function (name, size = 20, cls) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", size);
      svg.setAttribute("height", size);
      svg.setAttribute("viewBox", "0 0 20 20");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("class", "cpx-ico" + (cls ? " " + cls : ""));
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", ICONS[name] || "");
      p.setAttribute("fill", "currentColor");
      p.setAttribute("fill-rule", "evenodd");
      svg.appendChild(p);
      return svg;
    };

    K.div = (cls, kids) => {
      const n = document.createElement("div");
      if (cls) n.className = cls;
      if (kids) CPX.el.append(n, kids);
      return n;
    };
    K.span = (cls, text) => {
      const n = document.createElement("span");
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };

    return K;
  })();

  CPX.i18n.add({
    ru: {
      "list.deletedNotice": "сообщение удалено модератором.",
      "list.deletedLink": "сообщение удалено",
      "list.deleted": "(удалено)",
      "list.deletedBy": "(Удалено модератором {mod})",
      "list.bannedBy": "(Бан от {mod})",
      "list.timeoutBy": "(Мут от {mod})",
      "list.timeoutSecBy": "(Мут {n} с от {mod})",
      "list.delBan": "(бан)",
      "list.delTimeout": "(мут)",
      "list.delTimeoutFor": "(мут {d})",
      "list.hiddenBlocked": "сообщение от заблокированного пользователя скрыто",
      "list.refHidden": "рефералка Ember",
      "list.refShow": "Показать сообщение",
      "list.userHidden": "Пользователь скрыт",
      "list.hidden": "скрыто",
      "list.replyingTo": "В ответ {user}: {text}",
      "list.replyingToShort": "В ответ @{user}:",
      "list.replyPrefix": "В ответ ",
      "list.replyDeleted": "сообщение удалено модератором.",
      "list.replyTo": "Ответить @{user}",
      "list.sentFrom": "Отправлено с канала {channel}",
      "list.pausedScroll": "Чат приостановлен из-за прокрутки",
      "list.pausedHover": "Чат приостановлен из-за наведения курсора",
      "list.pausedKey": "Чат приостановлен клавишей {key}",
      "list.seeNew": "Показать новые сообщения",
      "list.newCount": ({ n }) =>
        n + " " + CPX.i18n.plural(n, ["новое сообщение", "новых сообщения", "новых сообщений"]),
      "list.new20": "20+ новых сообщений",
      "list.cleared": "Чат очищен модератором",
    },
    en: {
      "list.deletedNotice": "message deleted by a moderator.",
      "list.deletedLink": "message deleted",
      "list.deleted": "(Deleted)",
      "list.deletedBy": "(Deleted by {mod})",
      "list.bannedBy": "(Banned by {mod})",
      "list.timeoutBy": "(Timeout by {mod})",
      "list.timeoutSecBy": "({n}s Timeout by {mod})",
      "list.delBan": "(Banned)",
      "list.delTimeout": "(Timeout)",
      "list.delTimeoutFor": "({d} Timeout)",
      "list.hiddenBlocked": "message hidden from blocked user",
      "list.refHidden": "Ember referral",
      "list.refShow": "Show message",
      "list.userHidden": "User Hidden",
      "list.hidden": "hidden",
      "list.replyingTo": "Replying to {user}: {text}",
      "list.replyingToShort": "Replying to @{user}:",
      "list.replyPrefix": "Replying to ",
      "list.replyDeleted": "message deleted by a moderator.",
      "list.replyTo": "Reply to @{user}",
      "list.sentFrom": "Sent from {channel}'s channel",
      "list.pausedScroll": "Chat paused due to scroll",
      "list.pausedHover": "Chat paused due to mouseover",
      "list.pausedKey": "Chat paused with the {key} key",
      "list.seeNew": "See new messages",
      "list.newCount": ({ n }) => n + (n === 1 ? " new message" : " new messages"),
      "list.new20": "20+ new messages",
      "list.cleared": "Chat was cleared by a moderator",
    },
  });
}
