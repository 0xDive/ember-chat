export default function mainListBanners(CPX) {
  CPX.listBanners = (() => {
    const K = CPX.listKit;
    const MAX = 3;
    const AVA = "query CpxBannerAvatar($login: String!) { user(login: $login) { id profileImageURL(width: 70) } }";
    const avaCache = new Map();
    let stack = null;

    CPX.i18n.add({
      ru: {
        "ban.raid": "Рейд",
        "ban.gifts": "Подарки",
        "ban.shoutout": "Отметка",
        "ban.hide": "Нажмите, чтобы скрыть",
        "ban.card": "Открыть карточку",
        "ban.follow": "Отслеживать",
        "ban.following": "Вы отслеживаете этот канал",
        "ban.followFail": "Не получилось — Twitch не ответил",
      },
      en: {
        "ban.raid": "Raid",
        "ban.gifts": "Gift subs",
        "ban.shoutout": "Shoutout",
        "ban.hide": "Click to hide",
        "ban.card": "Open the user card",
        "ban.follow": "Follow",
        "ban.following": "You follow this channel",
        "ban.followFail": "Didn't work — Twitch didn't respond",
      },
    });

    function layer() {
      const root = CPX.list.root();
      if (!root || !root.isConnected) return null;
      if (!stack || stack.parentNode !== root) {
        stack = K.div("cpx-bans");
        root.appendChild(stack);
      }
      place();
      return stack;
    }

    const TW_STACK = '[class*="community-highlight-stack__card"], [class*="community-highlight-stack__scroll-area"]';
    let placeT = 0;
    function place() {
      const root = stack && stack.parentNode;
      if (!root || !root.isConnected || !stack.childElementCount) {
        clearInterval(placeT);
        placeT = 0;
        if (!root || !root.isConnected) return;
      } else if (!placeT) placeT = setInterval(() => CPX.safely("banners:place", place), 300);
      const rr = root.getBoundingClientRect();
      let top = CPX.list.topInset ? CPX.list.topInset() : 0;
      const room = root.closest(".chat-room, .stream-chat, .chat-shell") || document;
      for (const el of room.querySelectorAll(TW_STACK)) {
        if (root.contains(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.bottom > rr.top) top = Math.max(top, r.bottom - rr.top);
      }

      top = Math.max(0, Math.min(Math.round(top) + 8, rr.height - 72));
      const v = top + "px";
      if (stack.style.top !== v) stack.style.top = v;
    }

    function avatar(login) {
      if (!/^[a-z0-9_]{1,25}$/.test(login || "")) return Promise.resolve("");
      if (!avaCache.has(login)) {
        const p = CPX.gql
          .query(AVA, { login }, { allowPartial: true, timeout: 10000 })
          .then((d) => CPX.safe.imgUrl((d && d.user && d.user.profileImageURL) || ""))
          .catch(() => "");
        avaCache.set(login, p);
        while (avaCache.size > 100) avaCache.delete(avaCache.keys().next().value);
      }
      return avaCache.get(login);
    }
    K.chanAvatar = avatar;

    const label = (name, login) => {
      const n = String(name || "");
      return n && /^[\x20-\x7e]+$/.test(n) ? n : login || n;
    };

    const FOLLOW_Q =
      "query CpxBannerFollow($login: String!) { user(login: $login) { id self { follower { followedAt } canFollow } } }";
    const FOLLOW_M =
      "mutation CpxBannerFollowUser($input: FollowUserInput!) { followUser(input: $input) { follow { followedAt } error { code } } }";

    function followButton(login) {
      const me = CPX.twitch.me && CPX.twitch.me();
      if (!me || !me.login || String(me.login).toLowerCase() === login) return null;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cpx-ban__fol";
      b.hidden = true;
      b.appendChild(CPX.glyph("cardHeart", 16, { cell: 2 }) || K.span("", "\u2665"));
      let id = "";
      let on = false;
      let busy = false;
      const paint = () => {
        b.classList.toggle("cpx-ban__fol--on", on);
        const t = CPX.t(on ? "ban.following" : "ban.follow");
        b.setAttribute("aria-label", t);
        b.setAttribute("aria-pressed", String(on));
        b.title = t;
      };
      CPX.gql
        .query(FOLLOW_Q, { login }, { allowPartial: true, timeout: 10000 })
        .then((d) => {
          const u = d && d.user;
          if (!u || !u.id || !u.self || u.self.canFollow === false) return;
          id = String(u.id);
          on = !!u.self.follower;
          paint();
          b.hidden = false;
        })
        .catch(() => {});
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (busy || !id || on) return;
        busy = true;
        b.classList.add("cpx-ban__fol--busy");
        try {
          const d = await CPX.gql.mutate(
            FOLLOW_M,
            { input: { targetID: id, disableNotifications: false } },
            { timeout: 15000 },
          );
          const r = d && d.followUser;
          if (!r || r.error || !r.follow) throw new Error((r && r.error && r.error.code) || "нет ответа");
          on = true;
          paint();
        } catch (err) {
          CPX.log("banners").warn("отслеживание не вышло:", err && err.message);
          if (CPX.ui && CPX.ui.toast) CPX.ui.toast(CPX.t("ban.followFail"));
        } finally {
          busy = false;
          b.classList.remove("cpx-ban__fol--busy");
        }
      });
      return b;
    }

    function show(kind, o) {
      const s = layer();
      if (!s) return;
      const av = K.span("cpx-ban__av", "");
      if (kind === "gifts") av.appendChild(CPX.glyph("evGift", 18) || K.span("", ""));
      else {
        av.textContent = String(o.name || o.login || "?")
          .charAt(0)
          .toUpperCase();
        avatar(o.login).then((src) => {
          if (!src || !el.isConnected) return;
          const img = document.createElement("img");
          img.alt = "";
          img.src = src;
          img.addEventListener("load", () => {
            av.textContent = "";
            av.appendChild(img);
          });
        });
      }
      const over = K.span("cpx-ban__over", CPX.t("ban." + kind));
      const name = K.span("cpx-ban__name", o.name || "");
      const login = /^[a-z0-9_]{1,25}$/.test(o.login || "") ? o.login : "";
      if (login && CPX.card && typeof CPX.card.open === "function") {
        name.classList.add("cpx-ban__name--link");
        name.title = CPX.t("ban.card");
        name.addEventListener("click", (e) => {
          e.stopPropagation();
          const st = CPX.chat.state || {};
          CPX.safely("banners:card", () =>
            CPX.card.open({ login, channelId: st.channelId || "", channelLogin: st.login || "", event: e }),
          );
        });
      }
      const col = K.span("cpx-ban__col", "");
      col.append(over, name);
      const el = K.div("cpx-ban cpx-ban--" + kind + " cpx-mz cpx-k2");
      el.setAttribute("role", "status");
      el.title = CPX.t("ban.hide");
      el.append(av, col);
      if (o.count > 0) el.appendChild(K.span("cpx-ban__num", "+" + K.num(o.count)));
      if (kind === "shoutout" && login) {
        const fol = followButton(login);
        if (fol) el.appendChild(fol);
      }
      s.insertBefore(el, s.firstChild);
      place();

      [...s.children]
        .filter((c) => !c._cpxClosing)
        .slice(MAX)
        .forEach((c) => (c._cpxClose ? c._cpxClose() : c.remove()));
      let left = o.ms;
      let since = Date.now();
      let timer = 0;
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        el._cpxClosing = true;
        clearTimeout(timer);
        CPX.mz.out(el, () => el.remove());
      };
      el._cpxClose = close;
      const arm = () => {
        since = Date.now();
        timer = setTimeout(close, Math.max(500, left));
      };
      el.addEventListener("mouseenter", () => {
        clearTimeout(timer);
        left -= Date.now() - since;
      });
      el.addEventListener("mouseleave", arm);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        close();
      });
      CPX.mz.in(el);
      arm();
    }

    const GIFT_MIN = 5;
    const twStats = { seen: 0, hidden: 0, kept: 0, restored: 0 };
    const twSeen = new Set();

    function giftsOurs(count) {
      const st = CPX.list.state ? CPX.list.state() : null;
      return CPX.settings.get("chat.bannerGifts") !== false && !!st && st.on && st.embedded && count >= GIFT_MIN;
    }

    function onTwitchGift(el) {
      const f = CPX.react.up(
        el,
        (x) =>
          !!(
            x &&
            x.memoizedProps &&
            x.memoizedProps.eventData &&
            typeof x.memoizedProps.removeHighlight === "function"
          ),
        30,
      );
      const p = f && f.memoizedProps;
      const ed = p && p.eventData;
      if (!ed || ed.type !== "community_gift" || !ed.uuid) return;
      const id = String(ed.uuid);
      if (twSeen.has(id)) return;
      twSeen.add(id);
      if (twSeen.size > 100) twSeen.delete(twSeen.values().next().value);
      twStats.seen++;
      if (ed.giftToLiveFollowers || !giftsOurs(Number(ed.mysteryGiftCount) || 0)) {
        twStats.kept++;
        return;
      }

      el.setAttribute("data-cpx-gift-hidden", id);
      twStats.hidden++;
      CPX.safely("banners:twGift", () => p.removeHighlight());

      setTimeout(() => {
        if (!el.isConnected || el.getAttribute("data-cpx-gift-hidden") !== id) return;
        el.removeAttribute("data-cpx-gift-hidden");
        twStats.restored++;
      }, 2000);
    }
    CPX.boot.add(
      "list:twitchGifts",
      () =>
        CPX.dom.on("[class*='mystery-gift-chat-banner']", (el) => CPX.safely("banners:twGift", () => onTwitchGift(el))),
      48,
    );
    CPX.diag.add("twitchGifts", () => Object.assign({}, twStats));

    const SO_WAIT = 3000;
    const soRecent = new Map();
    const soStats = { seen: 0, hidden: 0, kept: 0, restored: 0 };
    function soSeen(login, name) {
      const now = Date.now();
      for (const k of [login, String(name || "").toLowerCase()]) if (k) soRecent.set(k, now);
      for (const [k, t] of soRecent) if (now - t > 120000) soRecent.delete(k);
    }
    const soOurs = (ed) => {
      const t = soRecent.get(String(ed.targetUserDisplayName || ed.targetUserLogin || "").toLowerCase());
      return !!t && Date.now() - t < 120000;
    };
    function onTwitchCard(el) {
      const f = CPX.react.up(
        el,
        (x) =>
          !!(
            x &&
            x.memoizedProps &&
            x.memoizedProps.eventData &&
            typeof x.memoizedProps.removeHighlight === "function"
          ),
        30,
      );
      const p = f && f.memoizedProps;
      const ed = p && p.eventData;
      if (!ed || !ed.shoutoutID) return;
      const id = "so:" + ed.shoutoutID;
      if (twSeen.has(id)) return;
      twSeen.add(id);
      if (twSeen.size > 100) twSeen.delete(twSeen.values().next().value);
      soStats.seen++;
      const st = CPX.list.state ? CPX.list.state() : null;
      if (CPX.settings.get("chat.bannerShoutout") === false || !st || !st.on || !st.embedded) {
        soStats.kept++;
        return;
      }
      el.setAttribute("data-cpx-gift-hidden", id);
      const drop = () => {
        soStats.hidden++;
        CPX.safely("banners:twShoutout", () => p.removeHighlight());
        setTimeout(() => {
          if (!el.isConnected || el.getAttribute("data-cpx-gift-hidden") !== id) return;
          el.removeAttribute("data-cpx-gift-hidden");
          soStats.restored++;
        }, 2000);
      };
      if (soOurs(ed)) return drop();
      const t0 = Date.now();
      const wait = setInterval(() => {
        if (soOurs(ed)) {
          clearInterval(wait);
          drop();
        } else if (Date.now() - t0 > SO_WAIT || !el.isConnected) {
          clearInterval(wait);
          el.removeAttribute("data-cpx-gift-hidden");
          soStats.kept++;
        }
      }, 200);
    }
    CPX.boot.add(
      "list:twitchShoutout",
      () => CPX.dom.on(".community-highlight", (el) => CPX.safely("banners:twShoutout", () => onTwitchCard(el))),
      48,
    );
    CPX.diag.add("twitchShoutout", () => Object.assign({ recent: soRecent.size }, soStats));

    return {
      GIFT_MIN,
      raid(o) {
        if (CPX.settings.get("chat.bannerRaid") === false || !o) return;
        const login = String(o.login || "").toLowerCase();
        const n = Math.max(0, Number(o.count) || 0);
        show("raid", { login, name: label(o.name, login), count: n, ms: n > 0 && n < 3 ? 5000 : 40000 });
      },
      gifts(o) {
        if (CPX.settings.get("chat.bannerGifts") === false || !o) return;
        const u = o.user || null;
        const login = u ? String(u.username || u.login || "").toLowerCase() : "";
        show("gifts", {
          login,
          name: u ? label(u.displayName || u.username, login) : CPX.t("ev.anon"),
          count: Math.max(0, Number(o.count) || 0),
          ms: 40000,
        });
      },
      shoutout(o) {
        if (CPX.settings.get("chat.bannerShoutout") === false || !o) return;
        const login = String(o.login || "").toLowerCase();
        soSeen(login, o.name);
        show("shoutout", { login, name: label(o.name, login), count: 0, ms: 60000 });
      },
    };
  })();
}
