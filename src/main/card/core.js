export default function mainCardCore(CPX) {
  CPX.card = (() => {
    const log = CPX.log("card");
    const ev = new CPX.Emitter();

    const ctxSubs = new Set();
    const api = {
      log,
      ev,
      enabled: () => CPX.settings.get("card.enabled") !== false,
      on(name, fn) {
        if (name !== "banContext") return ev.on(name, fn);
        ctxSubs.add(fn);
        return () => ctxSubs.delete(fn);
      },

      _banContext(h, e) {
        for (const fn of [...ctxSubs]) if (CPX.safely("card:banContext", () => fn(h, e)) === true) return true;
        return false;
      },
      open(o) {
        return api._openImpl ? CPX.safely("card:open", () => api._openImpl(o || {})) || null : null;
      },
      windows: () => (api._handles ? [...api._handles] : []),
      _handles: new Set(),
    };
    return api;
  })();

  CPX.card._live = (() => {
    const MAX = 4000;
    const MERGE_MS = 3000;
    const ring = [];
    const byId = new Map();
    const byNonce = new Map();
    const ev = new CPX.Emitter();
    const norm = (s) => String(s || "").toLowerCase();

    function push(e) {
      ring.push(e);
      if (e.id) byId.set(e.id, e);
      if (e.nonce) byNonce.set(e.nonce, e);
      if (ring.length > MAX) {
        const x = ring.shift();
        if (x.id && byId.get(x.id) === x) byId.delete(x.id);
        if (x.nonce && byNonce.get(x.nonce) === x) byNonce.delete(x.nonce);
      }
      ev.emit("add", e);
    }
    const chOf = (m) =>
      String(
        (m && (m.sourceRoomID || (m.sharedChat && m.sharedChat.sourceRoomID))) ||
          (CPX.chat.state && CPX.chat.state.channelId) ||
          "",
      );
    const tsOf = (m) => {
      const t = Number(m && m.timestamp);
      return t > 1e12 ? t : CPX.clock.now();
    };

    function markDeleted(e, info) {
      if (!e || e.kind !== "msg") return;
      e.del = Object.assign({}, e.del || {}, info);
      ev.emit("update", e);
    }

    const recentPuns = [];
    function punish(ch, login, action, duration, mod) {
      if (!login) return;
      const now = Date.now();
      const group = action === "ban" || action === "timeout" ? "pun" : "lift";
      for (const x of recentPuns) {
        if (now - x.t <= MERGE_MS && x.ch === ch && x.login === login && x.group === group) {
          if (mod && !x.mod) {
            x.mod = mod;
            ev.emit("update", x);
          }
          return;
        }
      }
      const e = { kind: "pun", group, t: now, ch, login, action, duration: duration || 0, mod: mod || "" };
      recentPuns.push(e);
      if (recentPuns.length > 50) recentPuns.shift();
      push(e);
      if (group === "pun")
        for (const x of ring)
          if (x.kind === "msg" && x.ch === ch && x.login === login && !x.del) markDeleted(x, { action, duration, mod });
    }

    function onMessage(m) {
      if (!m || typeof m !== "object") return;
      const K = CPX.listKit;
      const T = K.T();
      if (m.type === T.Message) {
        const u = m.user;
        if (!u || !(u.userID || u.userLogin)) return;
        const id = String(m.id || "");

        const room = String(CPX.chat.state?.channelId || "");
        push({
          kind: "msg",
          t: tsOf(m),
          room,
          ch: chOf(m),
          uid: String(u.userID || ""),
          login: norm(u.userLogin),
          id,
          nonce: String(m.nonce || ""),
          m,
          del: null,
        });
        return;
      }

      if (m.type === T.MessageIdUpdate) {
        const e = m.nonce ? byNonce.get(String(m.nonce)) : null;
        const id = String(m.id || "");
        if (!e || !id || e.id === id) return;
        if (e.id && byId.get(e.id) === e) byId.delete(e.id);
        e.id = id;
        byId.set(id, e);
        ev.emit("id", e);
        return;
      }
      if (m.type === T.Moderation) {
        const MOD = K.MOD();
        if (m.moderationType === MOD.Delete)
          return markDeleted(byId.get(String(m.targetMessageID || "")), { action: "delete" });
        const login = norm(m.userLogin);
        if (!login) return;
        punish(chOf(m), login, m.moderationType === MOD.Ban ? "ban" : "timeout", Number(m.duration) || 0, "");
        return;
      }
      if (m.type === T.ModerationAction) {
        if (m.level && m.level !== "User") return;
        const a = norm(m.moderationActionType);
        const mod = String(m.createdByLogin || "");
        if (a === "delete")
          return markDeleted(byId.get(String(m.messageID || m.targetMessageID || "")), { action: "delete", mod });
        if (a !== "ban" && a !== "timeout" && a !== "unban" && a !== "untimeout") return;
        const args = Array.isArray(m.args) ? m.args : [];
        punish(
          chOf(m),
          norm(m.targetUserLogin),
          a,
          a === "timeout" ? Number(m.duration) || Number(args[1]) || 0 : 0,
          mod,
        );
      }
    }

    function list(ch, uid, login) {
      login = norm(login);
      const out = [];
      for (const e of ring) {
        if (ch && e.ch !== ch) continue;
        if ((uid && e.uid && e.uid === uid) || (login && e.login === login)) out.push(e);
      }
      return out;
    }

    CPX.boot.add(
      "card:live",
      () => {
        CPX.chat.onMessage(CPX.guard("card:live", (m) => CPX.card.enabled() && onMessage(m)));
      },
      85,
    );

    CPX.diag.add("cardLive", () => ({ ring: ring.length }));
    return { list, on: (name, fn) => ev.on(name, fn), _push: push, _ring: ring, _onMessage: onMessage };
  })();

  CPX.card._data = (() => {
    const BADGE =
      "fragment cpxCardBadge on Badge { id setID version title description image1x: imageURL(size: NORMAL) image2x: imageURL(size: DOUBLE) image4x: imageURL(size: QUADRUPLE) }";
    const USER =
      "id login displayName bannerImageURL chatColor profileImageURL(width: 150) createdAt " +
      "displayBadges(channelID: $channelID) { ...cpxCardBadge } " +
      "relationship(targetUserID: $channelID) { cumulativeTenure: subscriptionTenure(tenureMethod: CUMULATIVE) { months daysRemaining } followedAt subscriptionBenefit { id tier purchasedWithPrime gift { isGift } } } " +
      "isModerator(channelID: $channelIDStr) stream { id }";
    const BY_LOGIN =
      "query CpxCardUser($login: String!, $channelID: ID!, $channelIDStr: String!, $channelLogin: String!) { " +
      "targetUser: user(login: $login, lookupType: ALL) { " +
      USER +
      " } " +
      "channelViewer(userLogin: $login, channelLogin: $channelLogin) { id earnedBadges { ...cpxCardBadge } } " +
      "channel(id: $channelID) { id moderationSettings { canAccessViewerCardModLogs } } } " +
      BADGE;
    const BY_LOGIN_NOCH =
      "query CpxCardUserNoCh($login: String!, $channelID: ID!, $channelIDStr: String!) { " +
      "targetUser: user(login: $login, lookupType: ALL) { " +
      USER +
      " } " +
      "channel(id: $channelID) { id moderationSettings { canAccessViewerCardModLogs } } } " +
      BADGE;
    const BY_ID =
      "query CpxCardUserById($id: ID!, $channelID: ID!, $channelIDStr: String!) { " +
      "targetUser: user(id: $id, lookupType: ALL) { " +
      USER +
      " } " +
      "channel(id: $channelID) { id moderationSettings { canAccessViewerCardModLogs } } } " +
      BADGE;
    const EARNED =
      "query CpxCardEarned($login: String!, $channelLogin: String!) { channelViewer(userLogin: $login, channelLogin: $channelLogin) { id earnedBadges { ...cpxCardBadge } } } " +
      BADGE;

    const FOLLOWERS = "query CpxCardFollowers($id: ID!) { user(id: $id) { id followers(first: 1) { totalCount } } }";

    const COUNTS =
      "query CpxCardModCounts($channelID: ID!, $targetID: ID!) { viewerCardModLogs(channelID: $channelID, targetID: $targetID) { " +
      "bans: targetedActions(first: 99, type: BAN) { ...cpxCardCount } timeouts: targetedActions(first: 99, type: TIMEOUT) { ...cpxCardCount } } } " +
      "fragment cpxCardCount on ModLogsTargetedActionsResult { __typename ... on ModLogsTargetedActionsConnection { count pageInfo { hasNextPage } } }";

    const MODLOG =
      "query CpxCardModLog($c: ID!, $t: ID!, $n: Int!, $cursor: Cursor) { viewerCardModLogs(channelID: $c, targetID: $t) { " +
      "messages(first: $n, after: $cursor) { __typename ... on ViewerCardModLogsMessagesConnection { edges { cursor node { __typename " +
      "... on ViewerCardModLogsChatMessage { id sentAt isDeleted content { text fragments { text content { __typename ... on Emote { id token } } } } " +
      "sender { id login displayName chatColor displayBadges(channelID: $c) { setID version } } } " +
      "... on ViewerCardModLogsCaughtMessage { id sentAt category status content { text fragments { text content { __typename ... on Emote { id token } } } } " +
      "sender { id login displayName chatColor } resolver { login displayName } } " +
      "... on ViewerCardModLogsModActionsMessage { timestamp content { fallbackString } } } } pageInfo { hasNextPage } } " +
      "... on ViewerCardModLogsMessagesError { code } } } }";
    const BLOCKED = "query CpxCardBlocked { currentUser { id blockedUsers { id } } }";

    const cache = new CPX.LRU(60);
    const FRESH_MS = 5 * 60000;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const ID_RE = /^\d{1,20}$/;

    function badgeList(arr) {
      const out = [];
      for (const b of Array.isArray(arr) ? arr : []) {
        if (!b || !b.setID) continue;
        out.push({
          set: String(b.setID),
          version: String(b.version || ""),
          title: String(b.title || b.setID),
          description: String(b.description || ""),
          u: { 1: b.image1x, 2: b.image2x, 4: b.image4x },
        });
      }
      return out;
    }

    async function ask(doc, vars) {
      try {
        return { d: await CPX.gql.query(doc, vars, { timeout: 15000 }), bad: false };
      } catch (e) {
        if (e && e.code === "graphql" && e.data)
          return { d: e.data, bad: (e.errors || []).some((x) => !x.path || x.path[0] === "targetUser") };
        throw e;
      }
    }

    async function profile(o) {
      const login = String(o.login || "").toLowerCase();
      const channelId = String(o.channelId || "");
      const channelLogin = String(o.channelLogin || "").toLowerCase();
      if (!ID_RE.test(channelId)) return null;
      const key = login + "@" + channelId;
      const c = cache.get(key);
      if (c && Date.now() - c.at < FRESH_MS) return c.data;
      let d = null;

      let asked = 0;
      let unsure = false;
      if (LOGIN_RE.test(login)) {
        const r = LOGIN_RE.test(channelLogin)
          ? await ask(BY_LOGIN, { login, channelID: channelId, channelIDStr: channelId, channelLogin })
          : await ask(BY_LOGIN_NOCH, { login, channelID: channelId, channelIDStr: channelId });
        d = r.d;
        asked++;
        if (r.bad) unsure = true;
      }
      let t = d && d.targetUser;

      if (!t && ID_RE.test(String(o.id || ""))) {
        const r2 = await ask(BY_ID, { id: String(o.id), channelID: channelId, channelIDStr: channelId });
        const d2 = r2.d;
        asked++;
        if (r2.bad) unsure = true;
        t = d2 && d2.targetUser;
        if (t && d2) d = Object.assign({}, d || {}, { targetUser: t, channel: d2.channel });
        if (t && LOGIN_RE.test(channelLogin)) {
          const d3 = await CPX.gql
            .query(
              EARNED,
              { login: String(t.login || "").toLowerCase(), channelLogin },
              { allowPartial: true, timeout: 15000 },
            )
            .catch(() => null);
          if (d3) d.channelViewer = d3.channelViewer;
        }
      }
      if (!t) {
        if (!asked || unsure) return null;
        const data = { missing: true };
        cache.set(key, { at: Date.now(), data });
        return data;
      }
      const rel = t.relationship || null;
      const data = {
        user: {
          id: String(t.id || ""),
          login: String(t.login || "").toLowerCase(),
          displayName: String(t.displayName || t.login || ""),
          color: CPX.safe.hex(t.chatColor || "") || "",
          avatar: CPX.safe.imgUrl(t.profileImageURL || ""),
          banner: CPX.safe.imgUrl(t.bannerImageURL || ""),
          createdAt: Date.parse(t.createdAt || "") || 0,
        },
        display: badgeList(t.displayBadges),
        earned: badgeList(d.channelViewer && d.channelViewer.earnedBadges),
        rel: rel
          ? {
              followedAt: Date.parse(rel.followedAt || "") || 0,
              months: Number(rel.cumulativeTenure && rel.cumulativeTenure.months) || 0,
              tier: (rel.subscriptionBenefit && String(rel.subscriptionBenefit.tier || "")) || "",
              prime: !!(rel.subscriptionBenefit && rel.subscriptionBenefit.purchasedWithPrime),
              gift: !!(rel.subscriptionBenefit && rel.subscriptionBenefit.gift && rel.subscriptionBenefit.gift.isGift),
            }
          : null,
        isModerator: !!t.isModerator,
        live: !!(t.stream && t.stream.id),
        canModLogs: !!(
          d.channel &&
          d.channel.moderationSettings &&
          d.channel.moderationSettings.canAccessViewerCardModLogs
        ),
      };
      cache.set(key, { at: Date.now(), data });
      return data;
    }

    async function followers(id) {
      if (!ID_RE.test(String(id || ""))) return null;
      const d = await CPX.gql.query(FOLLOWERS, { id: String(id) }, { allowPartial: true, timeout: 15000 });
      const n = d && d.user && d.user.followers && d.user.followers.totalCount;
      return typeof n === "number" ? n : null;
    }

    async function modCounts(channelId, id) {
      const d = await CPX.gql.query(
        COUNTS,
        { channelID: String(channelId), targetID: String(id) },
        { allowPartial: true, timeout: 15000 },
      );
      const ml = d && d.viewerCardModLogs;
      if (!ml) return null;
      const one = (x) =>
        x && x.__typename === "ModLogsTargetedActionsConnection"
          ? { n: Number(x.count) || 0, more: !!(x.pageInfo && x.pageInfo.hasNextPage) }
          : null;
      const bans = one(ml.bans);
      const timeouts = one(ml.timeouts);
      return bans || timeouts
        ? { bans: bans || { n: 0, more: false }, timeouts: timeouts || { n: 0, more: false } }
        : null;
    }

    let modlogDoc = MODLOG;
    async function modLog(channelId, id, cursor, n) {
      const vars = { c: String(channelId), t: String(id), n: n || 100, cursor: cursor || null };
      let d;
      try {
        d = await CPX.gql.query(modlogDoc, vars, { timeout: 25000 });
      } catch (e) {
        if (modlogDoc.includes(" isDeleted") && e && e.code === "graphql" && /isDeleted/.test(String(e.message))) {
          modlogDoc = modlogDoc.replace(" isDeleted", "");
          d = await CPX.gql.query(modlogDoc, vars, { timeout: 25000 });
        } else throw e;
      }
      const m = d && d.viewerCardModLogs && d.viewerCardModLogs.messages;
      if (!m || m.__typename !== "ViewerCardModLogsMessagesConnection") {
        const err = new Error("мод-лог: отказ " + ((m && m.code) || "нет данных"));
        err.code = "modlog";
        err.denied = true;
        throw err;
      }
      const edges = Array.isArray(m.edges) ? m.edges : [];
      return {
        edges,
        next: edges.length ? String(edges[edges.length - 1].cursor || "") : "",
        more: !!(m.pageInfo && m.pageInfo.hasNextPage),
      };
    }

    let blockedCache = null;
    async function blocked(id) {
      if (blockedCache && Date.now() - blockedCache.at < 60000) return blockedCache.set.has(String(id));
      const d = await CPX.gql.query(BLOCKED, {}, { allowPartial: true, timeout: 15000 });
      const list = d && d.currentUser && Array.isArray(d.currentUser.blockedUsers) ? d.currentUser.blockedUsers : null;
      if (!list) return null;
      blockedCache = { at: Date.now(), set: new Set(list.map((u) => String(u && u.id))) };
      return blockedCache.set.has(String(id));
    }

    const stvCache = new CPX.LRU(200);
    function stvAvatar(id) {
      if (!ID_RE.test(String(id || ""))) return Promise.resolve("");
      const c = stvCache.get(id);
      if (c) return c;
      const p = CPX.bg
        .call("card.stv", { id: String(id) }, { timeout: 20000 })
        .then((r) => (r && r.avatar) || "")
        .catch(() => "");
      stvCache.set(id, p);
      p.then((v) => !v && setTimeout(() => stvCache.get(id) === p && stvCache.delete(id), 60000));
      return p;
    }

    return {
      profile,
      followers,
      modCounts,
      modLog,
      blocked,
      stvAvatar,
      forget: (login, channelId) => cache.delete(String(login).toLowerCase() + "@" + channelId),
    };
  })();

  CPX.boot.add(
    "card:click",
    () => {
      CPX.list.onUsernameClick((ctx, e) => {
        if (!CPX.card.enabled() || !ctx || !ctx.user) return false;

        if (e && (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) return false;
        const u = ctx.user;
        const login = String(u.login || "").toLowerCase();
        if (!login) return false;
        const st = CPX.chat.state || {};
        const h = CPX.card.open({
          login,

          id: u.id || "",
          displayName: u.displayName || "",
          color: u.color || "",
          badges: ctx.badges || null,
          channelId: ctx.channelId || st.channelId || "",
          channelLogin: ctx.channelLogin || (ctx.channelId && ctx.channelId !== st.channelId ? "" : st.login) || "",
          messageId: ctx.id || "",
          event: e,
        });
        return !!h;
      });

      const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
      window.addEventListener(
        "click",
        (e) => {
          if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !CPX.card.enabled()) return;
          const t = e.target instanceof Element ? e.target : null;
          const hit = t && t.closest(".seventv-chat-user-username, .seventv-chat-user-badge-list");
          const tag = hit && hit.closest(".seventv-chat-user");
          if (!tag) return;
          const name = tag.querySelector(".seventv-chat-user-username");
          const text = String((name && name.textContent) || "")
            .trim()
            .replace(/^@/, "");
          const intl = /\(([A-Za-z0-9_]{1,25})\)\s*$/.exec(text);
          const login = (intl ? intl[1] : text).toLowerCase();
          if (!LOGIN_RE.test(login)) return;
          const msg = tag.closest(".seventv-user-message");
          const mention = !!tag.closest(".seventv-chat-message-body");
          const st = CPX.chat.state || {};
          const h = CPX.card.open({
            login,
            displayName: intl ? text.replace(/\s*\([^)]*\)\s*$/, "") : text,
            channelId: st.channelId || "",
            channelLogin: st.login || "",
            messageId: (!mention && msg && msg.getAttribute("msg-id")) || "",
            event: e,
          });
          if (!h) return;
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );

      window.addEventListener(
        "click",
        (e) => {
          if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !CPX.card.enabled()) return;
          const t = e.target instanceof Element ? e.target : null;
          const vb = t && t.closest("button.chat-viewers-list__button[data-username]");
          const name =
            !vb &&
            t &&
            (t.closest(".chatter-name") ||
              (t.closest("a, button") && t.closest(".chatter-list-item, .chatter-list-item--compact")));
          if (!vb && !name) return;
          const f =
            name &&
            CPX.react.up(
              name,
              (n) =>
                n.memoizedProps &&
                typeof n.memoizedProps.login === "string" &&
                ("openViewerCardCallback" in n.memoizedProps || typeof n.memoizedProps.onUsernameClick === "function"),
              10,
            );
          const login = (vb ? vb.getAttribute("data-username") : f ? f.memoizedProps.login : "").toLowerCase();
          if (!LOGIN_RE.test(login)) return;
          const st = CPX.chat.state || {};
          const h = CPX.card.open({ login, channelId: st.channelId || "", channelLogin: st.login || "", event: e });
          if (!h) return;
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );
    },
    85,
  );
}
