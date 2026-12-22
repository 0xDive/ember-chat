export default function mainEmoteDataTwitch(CPX) {
  CPX.twitchEmoteSets = (() => {
    const log = CPX.log("tw-sets");
    const ev = new CPX.Emitter();
    const TTL = 10 * 60000;
    const FAKE_SET = /^(CPX_|BETTERTTV|FrankerFaceZ|SEVENTV)/i;
    const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
    const UID_RE = /^\d{1,20}$/;

    const SMILIES = {
      1: ":)",
      2: ":(",
      3: ":D",
      4: ">(",
      5: ":|",
      6: "O_o",
      7: "B)",
      8: ":O",
      9: "<3",
      10: ":/",
      11: ";)",
      12: ":P",
      13: ";P",
      14: "R)",
    };

    const QUERY =
      "query CPXEmoteMenuSets { currentUser { id emoteSets { id owner { id login displayName profileImageURL(width: 70) } emotes { id token type } } } }";

    const S = { uid: "", gql: null, at: 0, status: "none", promise: null, err: "", ch: "" };
    let provCache = { src: null, out: [] };
    let ctlCache = { src: null, out: [] };
    let mergedCache = {};
    const empty = [];

    function me() {
      const st = CPX.chat.state;
      const m = (st && st.me) || CPX.twitch.me();
      return m && m.id && UID_RE.test(String(m.id)) ? String(m.id) : "";
    }

    function owner(o) {
      if (!o || typeof o !== "object") return null;
      const id = String(o.id || "");
      const login = String(o.login || "")
        .toLowerCase()
        .slice(0, 40);
      if (!UID_RE.test(id) && !login) return null;

      if (login === "twitch" || login === "channel_points") return null;

      const avatar = CPX.safe.imgUrl(
        String(o.profileImageURL || "").replace(/-(\d{2,3})x\1\.(png|jpe?g|webp)$/i, "-70x70.$2"),
      );
      return {
        id: UID_RE.test(id) ? id : "",
        login,
        name: String(o.displayName || o.login || "").slice(0, 40),
        avatar,
      };
    }

    function unregex(t) {
      let s = t.replace(/\\?&lt\\?;/g, "<").replace(/\\?&gt\\?;/g, ">");
      s = s.replace(/-\?/g, "");
      s = s.replace(/\((?:\?:)?([^|()]+)\|[^()]*\)/g, "$1");
      s = s.replace(/\[\\?(.)[^\]]*\]/g, "$1");
      s = s.replace(/\\(.)/g, "$1");
      return /^[\x21-\x7e]{1,12}$/.test(s) ? s : "";
    }

    function token(e) {
      const id = String(e.id || "");
      if (SMILIES[id]) return SMILIES[id];
      const t = typeof e.token === "string" ? e.token : "";
      if (!t || t.length > 100) return "";
      return /[\\[\](){}^$*+?|]/.test(t) ? unregex(t) : t;
    }

    function normalize(raw) {
      const out = [];
      if (!Array.isArray(raw)) return out;
      for (const s of raw) {
        if (!s || typeof s !== "object" || !Array.isArray(s.emotes)) continue;
        const id = String(s.id || "");
        if (!id || FAKE_SET.test(id) || id.length > 80) continue;
        const emotes = [];
        for (const e of s.emotes) {
          if (!e || typeof e !== "object") continue;
          const eid = String(e.id || "");
          if (!ID_RE.test(eid) || eid.startsWith("__")) continue;
          const t = token(e);
          if (!t) continue;
          emotes.push({ id: eid, token: t, type: typeof e.type === "string" ? e.type.slice(0, 30) : "" });
        }
        if (emotes.length) out.push({ id, owner: owner(s.owner), emotes });
      }
      return out;
    }

    function providerSets() {
      const p =
        CPX.input && CPX.input.provider ? CPX.safely("tw-sets:provider", () => CPX.input.provider("emote")) : null;
      const raw = p && p.props && p.props.emotes;
      if (!Array.isArray(raw)) return empty;
      if (provCache.src !== raw) provCache = { src: raw, out: normalize(raw) };
      return provCache.out;
    }

    function controllerSets() {
      const c = CPX.chat.controller ? CPX.safely("tw-sets:ctl", () => CPX.chat.controller()) : null;
      const d = c && c.props ? CPX.safely("tw-sets:ctl", () => c.props.emoteSetsData) : null;
      const raw = d && !d.loading ? d.emoteSets : null;
      if (!Array.isArray(raw)) return empty;
      if (ctlCache.src !== raw) ctlCache = { src: raw, out: normalize(raw) };
      return ctlCache.out;
    }

    function sets() {
      const uid = me();
      const mine = uid && S.uid === uid && S.gql ? S.gql : empty;
      const ctl = controllerSets();
      const prov = providerSets();
      if (mergedCache.uid === uid && mergedCache.mine === mine && mergedCache.ctl === ctl && mergedCache.prov === prov)
        return mergedCache.out;

      // Native picker and chat can each contain only part of the same set.
      const setsById = new Map();
      for (const source of [mine, ctl, prov]) {
        for (const set of source) {
          let group = setsById.get(set.id);
          if (!group) {
            group = { id: set.id, owner: set.owner, items: new Map() };
            setsById.set(set.id, group);
          }
          if (!group.owner || (!group.owner.avatar && set.owner?.avatar)) group.owner = set.owner;
          for (const e of set.emotes) {
            if (!uid && !["GLOBALS", "SMILIES"].includes(e.type)) continue;
            if (!group.items.has(e.id)) group.items.set(e.id, e);
          }
        }
      }
      const out = [];
      for (const { id, owner, items } of setsById.values())
        if (items.size) out.push({ id, owner, emotes: [...items.values()] });
      mergedCache = { uid, mine, ctl, prov, out };
      return out;
    }

    function load(o) {
      const uid = me();
      if (!uid) return Promise.resolve([]);
      const force = !!(o && o.force);
      if (S.promise && S.uid === uid) return S.promise;
      if (!force && S.uid === uid && S.gql && Date.now() - S.at < TTL) return Promise.resolve(S.gql);
      if (S.uid !== uid) {
        S.uid = uid;
        S.gql = null;
        S.at = 0;
      }
      S.status = "loading";
      const p = CPX.gql
        .query(QUERY, {}, { timeout: 20000 })
        .then((d) => {
          if (S.uid !== uid) return [];
          const u = d && d.currentUser;

          if (!u || String(u.id || "") !== uid)
            throw Object.assign(new Error("чужой или пустой ответ"), { code: "graphql" });
          S.gql = normalize(u.emoteSets);
          S.at = Date.now();
          S.status = "ok";
          S.err = "";
          ev.emit("change");
          return S.gql;
        })
        .catch((e) => {
          if (S.uid === uid) {
            S.status = "error";
            S.err = (e && (e.code || e.message)) || "?";

            S.at = Date.now() - TTL + 60000;
          }
          log.warn("наборы Twitch не пришли:", e && (e.code || ""), e && e.message);
          return S.gql || [];
        })
        .finally(() => {
          if (S.promise === p) S.promise = null;
        });
      S.promise = p;
      return p;
    }

    CPX.chat.on("attach", (st) => {
      const ch = (st && st.channelId) || "";
      if (ch && S.ch && ch !== S.ch) S.at = 0;
      S.ch = ch;
    });

    CPX.diag.add("twitchSets", () => ({
      status: S.status,
      at: S.at ? Math.round((Date.now() - S.at) / 1000) + "s" : 0,
      gql: S.gql ? S.gql.length : null,
      controller: ctlCache.out.length,
      provider: provCache.out.length,
      merged: sets().length,
      err: S.err || undefined,
    }));

    return {
      sets,
      load,
      state: () => ({ status: S.status, uid: S.uid, at: S.at, count: S.gql ? S.gql.length : 0 }),
      on: (name, fn) => ev.on(name, fn),
      SMILIES,
    };
  })();
}
