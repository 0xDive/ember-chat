export default function mainChat(CPX) {
  CPX.chat = (() => {
    const log = CPX.log("chat");
    const ev = new CPX.Emitter();
    const observers = new Set();
    let renderer = null;
    let ctl = null;
    let lst = null;
    let room = null;
    let hookedHandler = null;
    let unhookHandler = null;
    let state = null;
    let stats = { seen: 0, rendered: 0, passed: 0, errors: 0 };

    const T = {
      MESSAGE: 0,
      EXTENSION_MESSAGE: 1,
      MODERATION: 2,
      MODERATION_ACTION: 3,
      TARGETED_MODERATION_ACTION: 4,
      AUTO_MOD: 5,
      SUBSCRIBER_ONLY_MODE: 6,
      FOLLOWER_ONLY_MODE: 7,
      SLOW_MODE: 8,
      EMOTE_ONLY_MODE: 9,
      R9K_MODE: 10,
      CONNECTED: 11,
      DISCONNECTED: 12,
      RECONNECT: 13,
      SUBSCRIPTION: 14,
      RESUBSCRIPTION: 15,
      GIFT_PAID_UPGRADE: 16,
      ANON_GIFT_PAID_UPGRADE: 17,
      PRIME_PAID_UPGRADE: 18,
      PRIME_COMMUNITY_GIFT_RECEIVED_EVENT: 19,
      EXTEND_SUBSCRIPTION: 20,
      SUB_GIFT: 21,
      ANON_SUB_GIFT: 22,
      CLEAR: 23,
      ROOM_MODS: 24,
      ROOM_STATE: 25,
      RAID: 26,
      UNRAID: 27,
      NOTICE: 28,
      INFO: 29,
      BADGES_UPDATED: 30,
      PURCHASE: 31,
      BITS_CHARITY: 32,
      CRATE_GIFT: 33,
      REWARD_GIFT: 34,
      SUB_MYSTERY_GIFT: 35,
      ANON_SUB_MYSTERY_GIFT: 36,
      STANDARD_PAY_FORWARD: 37,
      COMMUNITY_PAY_FORWARD: 38,
      FIRST_CHEER_MESSAGE: 39,
      FIRST_MESSAGE_HIGHLIGHT: 40,
      BITS_BADGE_TIER_MESSAGE: 41,
      INLINE_PRIVATE_CALLOUT: 42,
      CHANNEL_POINTS_REWARD: 43,
      COMMUNITY_CHALLENGE_CONTRIBUTION: 44,
      LIVE_MESSAGE_SEPARATOR: 45,
      RESTRICTED_LOW_TRUST_USER_MESSAGE: 46,
      SHOUTOUT: 47,
      ANNOUNCEMENT_MESSAGE: 48,
      CHARITY_DONATION: 49,
      MESSAGE_ID_UPDATE: 50,
      VIEWER_MILESTONE: 51,
      GIGANTIFIED_EMOTE: 52,
      ONE_TAP_BREAKPOINT_ACHIEVED: 53,
      ONE_TAP_STREAK_EXPIRED: 54,
      ONE_TAP_STREAK_STARTED: 55,
      SUBSIDIZED_SUB: 56,
      SUBSIDIZED_SUB_MYSTERY_GIFT: 57,
      SOCIAL_SHARING_BADGE: 58,
      GIFT_SUB_BASE_MATCH: 59,
      GIFT_SUB_BONUS_MATCH_SUMMARY: 60,
      GIFT_SUB_BONUS_MATCH_INDIVIDUAL: 61,
    };

    function findController() {
      for (const el of document.querySelectorAll(".stream-chat, .chat-shell")) {
        const c = CPX.react.instDown(
          el,
          (n) => typeof n.pushMessage === "function" && n.props && n.props.messageHandlerAPI,
          250,
          20000,
        );
        if (c) return c;
      }
      return null;
    }

    function findList() {
      const el = document.querySelector(".chat-room__content");
      if (!el) return null;
      return CPX.react.instDown(el, (n) => n.scrollRef && n.props && n.props.messageHandlerAPI, 100, 20000);
    }

    function findRoom() {
      const el = document.querySelector(".chat-room__content");
      if (!el) return null;
      return CPX.react.instDown(el, (n) => n.props && n.props.primaryColorHex !== undefined, 100, 20000);
    }

    function readState(c) {
      const p = (c && c.props) || {};
      if (!p.channelID) return null;
      const me = p.userID
        ? {
            id: String(p.userID),
            login: String(p.userLogin || "").toLowerCase(),
            displayName: String(p.userDisplayName || p.userLogin || ""),
          }
        : null;
      const broadcaster = !!me && me.id === String(p.channelID);
      return {
        channelId: String(p.channelID),
        login: String(p.channelLogin || "").toLowerCase(),
        displayName: String(p.channelDisplayName || p.channelLogin || ""),
        me,
        loggedIn: !!p.isLoggedIn,
        popout: !!p.isPopout,
        embedded: !!p.isEmbedded,
        roles: {
          broadcaster,
          mod: !!p.isCurrentUserModerator || broadcaster,

          vip: !!p.isCurrentUserVIP,
          editor: !!p.isCurrentUserEditor,
          staff: !!p.isStaff,
        },
      };
    }

    function sameState(a, b) {
      return JSON.stringify(a) === JSON.stringify(b);
    }

    const observed = new WeakSet();
    function observe(msg) {
      if (msg && typeof msg === "object") {
        if (observed.has(msg)) return;
        observed.add(msg);
      }
      stats.seen++;
      for (const fn of observers) {
        try {
          fn(msg);
        } catch (e) {
          stats.errors++;
          CPX.report("chat:observer", e);
        }
      }
    }

    const decided = new WeakMap();
    function render(msg) {
      if (!renderer) return false;
      const key = msg && typeof msg === "object" ? msg : null;
      if (key && decided.has(key)) return decided.get(key);
      let handled = false;
      try {
        handled = renderer(msg) === true;
      } catch (e) {
        stats.errors++;
        handled = false;
        CPX.report("chat:renderer", e);
      }
      if (key) decided.set(key, handled);
      return handled;
    }

    function onHandleMessage(original, msg) {
      observe(msg);
      const handled = render(msg);
      if (handled) {
        stats.rendered++;
        return "";
      }
      stats.passed++;
      return original.call(this, msg);
    }

    function hookHandler(handler) {
      if (handler !== hookedHandler) {
        if (unhookHandler) unhookHandler();
        if (unhookOuter) unhookOuter();
        unhookHandler = unhookOuter = null;
        hookedHandler = handler;
        if (handler && typeof handler.handleMessage === "function") {
          unhookHandler = CPX.react.hook(handler, "handleMessage", onHandleMessage);
          log.debug("перехват сообщений установлен");
        }
      }
      if (handler) ensureOuter(handler);
    }

    let unhookOuter = null;
    function ensureOuter(handler) {
      const d = Object.getOwnPropertyDescriptor(handler, "handleMessage");
      if (!d || !d.get || d.get._cpxOuter || !d.configurable) return;
      let inner = null;
      let wrapped = null;
      const get = function () {
        const f = d.get.call(handler);
        if (f !== inner) {
          inner = f;
          wrapped =
            typeof f === "function"
              ? function (msg, ...rest) {
                  observe(msg);
                  if (render(msg)) {
                    stats.rendered++;
                    return "";
                  }
                  stats.passed++;
                  return f.call(this, msg, ...rest);
                }
              : f;
        }
        return wrapped;
      };
      get._cpxOuter = true;
      try {
        Object.defineProperty(handler, "handleMessage", {
          configurable: true,
          enumerable: d.enumerable,
          get,
          set: d.set ? (v) => d.set.call(handler, v) : undefined,
        });
      } catch (e) {
        CPX.report("chat:outer", e);
        return;
      }
      const prev = unhookOuter;
      unhookOuter = () => {
        if (prev) prev();
        const cur = Object.getOwnPropertyDescriptor(handler, "handleMessage");
        if (cur && cur.get === get) Object.defineProperty(handler, "handleMessage", d);
      };
      stats.outer = (stats.outer || 0) + 1;
      log.debug("перехват сообщений — поверх ловушки другого расширения (7TV)");
    }

    function tick() {
      const c = ctl && ctl.props && document.querySelector(".stream-chat, .chat-shell") ? ctl : null;
      const nextCtl = c && isMounted(c) ? c : findController();
      if (nextCtl !== ctl) ctl = nextCtl;
      if (!lst || !isMounted(lst)) lst = findList();
      if (!room || !isMounted(room)) room = findRoom();

      const handler =
        (lst && lst.props && lst.props.messageHandlerAPI) || (ctl && ctl.props && ctl.props.messageHandlerAPI);
      hookHandler(handler || null);

      const next = ctl ? readState(ctl) : null;
      if (!state && next) {
        state = next;
        log.info("чат подключён:", next.login, next.roles.mod ? "(модератор)" : "");
        ev.emit("attach", state);
      } else if (state && !next) {
        const prev = state;
        state = null;
        ev.emit("detach", prev);
      } else if (state && next && !sameState(state, next)) {
        const prev = state;
        state = next;
        if (prev.channelId !== next.channelId) {
          ev.emit("detach", prev);
          ev.emit("attach", state);
        } else {
          ev.emit("change", state, prev);
        }
      }
    }

    function isMounted(inst) {
      try {
        const f = inst._reactInternals || inst._reactInternalFiber;
        if (!f) return false;
        let n = f;
        for (let i = 0; n && i < 5000; i++, n = n.return) if (n.tag === 3) return true;
        return false;
      } catch (_) {
        return false;
      }
    }

    const tickSafe = CPX.guard("chat:tick", tick);

    CPX.boot.add(
      "chat",
      () => {
        CPX.dom.on(".stream-chat, .chat-shell, .chat-room__content", () => queueMicrotask(tickSafe));
        CPX.route.on(() => setTimeout(tickSafe, 50));
        setInterval(tickSafe, 1000);
        tickSafe();
      },
      10,
    );

    CPX.diag.add("chat", () => ({
      attached: !!state,
      channel: state && state.login,
      roles: state && state.roles,
      hooked: !!unhookHandler,
      renderer: !!renderer,
      stats: Object.assign({}, stats),
    }));

    return {
      T,
      get state() {
        return state;
      },
      on: (name, fn) => ev.on(name, fn),
      onMessage(fn) {
        observers.add(fn);
        return () => observers.delete(fn);
      },
      setRenderer(fn) {
        renderer = fn;
      },
      controller: () => ctl,
      list: () => lst,
      room: () => room,
      roomProps: () => (room && room.props) || null,
      listEl() {
        return document.querySelector(".chat-list--default, .chat-list--other, .chat-list");
      },
      rescan: tickSafe,
    };
  })();
}
