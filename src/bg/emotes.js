export default function bgEmotes(CPX) {
  CPX.emoteStore = (() => {
    const log = CPX.log("emotes");
    const P = CPX.emoteParse;
    const net = CPX.net;
    const ev = new CPX.Emitter();
    const MIN = 60000;
    const TTL = { g: 60 * MIN, stv: 60 * MIN, bttv: 60 * MIN, ffz: 15 * MIN };
    const STORE_MAX = 12;
    const PUSH_MS = 250;
    const KEY_G = "cpx.em.g";
    const KEY_C = "cpx.em.c.";
    const KEY_IDX = "cpx.em.idx";
    const PROV = ["stv", "bttv", "ffz"];

    const ID_RE = /^(kick:)?\d{1,20}$/;
    const provOf = (c) => (c.site ? ["stv"] : PROV);
    const SETTING = { stv: "emotes.stv", bttv: "emotes.bttv", ffz: "emotes.ffz" };

    const on = (p) => CPX.settings.get(SETTING[p]) !== false;

    const G = {
      stv: null,
      bttv: null,
      ffz: null,
      ffzMods: new Map(),
      ffzPaid: new Set(),
      sig: {},
      at: {},
      restored: null,
      loading: null,
      first: null,
      miss: new Set(),
      bo: {},
    };
    const channels = new Map();

    function entry(id, login) {
      let c = channels.get(id);
      if (!c) {
        c = {
          id,
          site: id.startsWith("kick:") ? "kick" : "",
          login: login || "",
          stv: null,
          stvSetId: "",
          stvOwner: "",
          stvOrigins: [],
          bttv: null,
          ffz: null,
          ffzMods: new Map(),
          ffzRoom: null,
          sig: {},
          at: {},
          subs: new Set(),
          restored: null,
          loading: null,
          first: null,
          pushT: 0,
          miss: new Set(),
          bo: {},
          retryT: 0,
          used: Date.now(),
        };
        channels.set(id, c);
      }
      if (login && !c.login) c.login = login;
      return c;
    }

    const roomBadges = (c) => (c.ffzRoom ? { mod: c.ffzRoom.mod || null, vip: c.ffzRoom.vip || null } : null);
    function sigG(p) {
      if (G[p] === null) return "";
      if (p === "ffz") return P.sig([[...G.ffz.values()], [...G.ffzMods.values()], [...G.ffzPaid]]);
      return P.sig(G[p]);
    }
    function sigC(c, p) {
      if (c[p] === null) return "";
      if (p === "stv") return P.sig([[...c.stv.values()], c.stvSetId]);
      if (p === "ffz") return P.sig([[...c.ffz.values()], [...c.ffzMods.values()], roomBadges(c)]);
      return P.sig(c[p]);
    }

    const version = (sig) => P.hash(PROV.map((p) => (on(p) ? sig[p] || "" : "-")).join("|"));

    const arr = (m) => (m ? [...m.values()] : null);

    function packGlobal() {
      return {
        at: G.at,
        stv: arr(G.stv),
        bttv: arr(G.bttv),
        ffz: arr(G.ffz),
        ffzMods: arr(G.ffzMods),
        ffzPaid: [...G.ffzPaid],
      };
    }
    function packChannel(c) {
      return {
        at: c.at,
        login: c.login,
        stv: arr(c.stv),
        stvSetId: c.stvSetId,
        stvOwner: c.stvOwner,
        stvOrigins: c.stvOrigins,
        bttv: arr(c.bttv),
        ffz: arr(c.ffz),
        ffzMods: arr(c.ffzMods),
        ffzRoom: c.ffzRoom,
      };
    }

    const saveQueue = new Set();
    const saveSoon = CPX.debounce(async () => {
      const items = {};
      for (const k of saveQueue) {
        if (k === "g") items[KEY_G] = packGlobal();
        else {
          const c = channels.get(k);
          if (c) items[KEY_C + k] = packChannel(c);
        }
      }
      saveQueue.clear();
      try {
        const got = await chrome.storage.local.get(KEY_IDX);
        let idx = Array.isArray(got[KEY_IDX]) ? got[KEY_IDX] : [];
        for (const k in items) {
          if (!k.startsWith(KEY_C)) continue;
          const id = k.slice(KEY_C.length);
          idx = [id].concat(idx.filter((x) => x !== id));
        }
        const drop = idx.slice(STORE_MAX);
        idx = idx.slice(0, STORE_MAX);
        items[KEY_IDX] = idx;
        await chrome.storage.local.set(items);
        if (drop.length) await chrome.storage.local.remove(drop.map((id) => KEY_C + id));
      } catch (e) {
        log.warn("не удалось сохранить смайлики:", e && e.message);
      }
    }, 3000);
    function save(k) {
      saveQueue.add(k);
      saveSoon();
    }

    function restoreGlobal() {
      if (!G.restored) {
        G.restored = chrome.storage.local
          .get(KEY_G)
          .then((r) => {
            const d = r && r[KEY_G];
            if (!d || PROV.some((p) => G[p] !== null)) return;
            G.at = d.at || {};
            if (d.stv) G.stv = P.toMap(d.stv);
            if (d.bttv) G.bttv = P.toMap(d.bttv);
            if (d.ffz) G.ffz = P.toMap(d.ffz);
            G.ffzMods = P.toMap(d.ffzMods);
            G.ffzPaid = new Set(d.ffzPaid || []);
            for (const p of PROV) G.sig[p] = sigG(p);
          })
          .catch(() => {});
      }
      return G.restored;
    }

    function restoreChannel(c) {
      if (!c.restored) {
        c.restored = chrome.storage.local
          .get(KEY_C + c.id)
          .then((r) => {
            const d = r && r[KEY_C + c.id];
            if (!d || PROV.some((p) => c[p] !== null)) return;
            c.at = d.at || {};
            if (d.login && !c.login) c.login = d.login;
            if (d.stv) c.stv = P.toMap(d.stv);
            c.stvSetId = d.stvSetId || "";
            c.stvOwner = d.stvOwner || "";
            c.stvOrigins = d.stvOrigins || [];
            if (d.bttv) c.bttv = P.toMap(d.bttv);
            if (d.ffz) c.ffz = P.toMap(d.ffz);
            c.ffzMods = P.toMap(d.ffzMods);
            c.ffzRoom = d.ffzRoom || null;
            for (const p of PROV) c.sig[p] = sigC(c, p);
          })
          .catch(() => {});
      }
      return c.restored;
    }

    const API_STV = "https://7tv.io/v3/";
    const API_BTTV = "https://api.betterttv.net/3/cached/";
    const API_FFZ = "https://api.frankerfacez.com/v1/";

    const T = { stv: 20000, bttv: 15000, ffz: 25000 };

    const LOAD_G = {
      async stv() {
        const d = await net.json(API_STV + "emote-sets/global", { timeout: T.stv });
        if (!d || !Array.isArray(d.emotes)) return null;
        return { stv: P.toMap(d.emotes.map(P.stv)) };
      },
      async bttv() {
        const d = await net.json(API_BTTV + "emotes/global", { timeout: T.bttv });
        if (!Array.isArray(d)) return null;
        return { bttv: P.toMap(d.map((e) => P.bttv(e, false))) };
      },
      async ffz() {
        const d = await net.json(API_FFZ + "set/global", { timeout: T.ffz });
        if (!d || !d.sets) return null;
        const { list, mods } = P.ffzSets(d, Array.isArray(d.default_sets) ? d.default_sets : null);

        const paid = new Set();
        for (const sid of Object.keys(d.users || {}))
          for (const l of d.users[sid] || []) paid.add(String(l).toLowerCase());
        return { ffz: P.toMap(list), ffzMods: P.toMap(mods), ffzPaid: paid };
      },
    };

    function roomUrls(o) {
      if (!o || typeof o !== "object") return null;
      const out = {};
      for (const k of ["1", "2", "4"]) if (typeof o[k] === "string") out[k] = o[k].slice(0, 300);
      return out["1"] ? out : null;
    }

    const LOAD_C = {
      async stv(c) {
        const path = c.site === "kick" ? "users/kick/" + c.id.slice(5) : "users/twitch/" + c.id;
        const d = await net.json(API_STV + path, { timeout: T.stv, missingOk: true });
        if (!d) return null;
        const set = d.emote_set || null;
        return {
          stv: P.toMap(((set && set.emotes) || []).map(P.stv)),
          stvSetId: (set && set.id) || "",
          stvSetName: String((set && set.name) || "").slice(0, 100),
          stvOwner: (d.user && d.user.id) || "",
          stvOrigins: ((set && set.origins) || []).map((o) => o && o.id).filter(Boolean),
        };
      },
      async bttv(c) {
        const d = await net.json(API_BTTV + "users/twitch/" + c.id, { timeout: T.bttv, missingOk: true });
        if (!d) return null;
        const list = (d.channelEmotes || [])
          .map((e) => P.bttv(e, false))
          .concat((d.sharedEmotes || []).map((e) => P.bttv(e, true)));
        return { bttv: P.toMap(list) };
      },
      async ffz(c) {
        const d = await net.json(API_FFZ + "room/id/" + c.id, { timeout: T.ffz, missingOk: true });
        if (!d) return null;
        const { list, mods } = P.ffzSets(d);
        const room = d.room || {};
        return {
          ffz: P.toMap(list),
          ffzMods: P.toMap(mods),
          ffzRoom: {
            mod: roomUrls(room.mod_urls),
            vip: roomUrls(room.vip_badge),
            userBadgeIds: room.user_badge_ids && typeof room.user_badge_ids === "object" ? room.user_badge_ids : {},
          },
        };
      },
    };

    function stale(at, p, ttl) {
      return !at[p] || Date.now() - at[p] > ttl;
    }

    const bo = (x, p) => x.bo[p] || (x.bo[p] = new net.Backoff());

    const due = (x, p, ttl) => (x[p] === null || stale(x.at, p, ttl) || x.miss.has(p)) && bo(x, p).ready();

    async function attempt(x, p, run, where) {
      let data = null;
      let why = null;
      try {
        data = await run();
      } catch (e) {
        if (e && e.netFail) why = e;
        else CPX.report(where, e);
      }
      if (data) bo(x, p).ok();
      else bo(x, p).fail(why);
      return data;
    }

    const nextProbe = (x) => Math.min(...[...x.miss].map((p) => bo(x, p).left()));

    const pushGlobalSoon = CPX.debounce(() => CPX.router.broadcast("emotes.global", globalPayload()), PUSH_MS);

    async function loadOneG(p) {
      const data = await attempt(G, p, () => LOAD_G[p](), "emotes:g:" + p);
      if (!data) {
        G.miss.add(p);
        return false;
      }
      G.at[p] = Date.now();
      G.miss.delete(p);
      Object.assign(G, data);
      const s = sigG(p);
      if (s !== G.sig[p]) {
        G.sig[p] = s;
        pushGlobalSoon();
      }
      save("g");
      return true;
    }

    async function loadGlobal(force) {
      await restoreGlobal();
      if (G.loading) return G.first;
      const want = PROV.filter((p) => on(p) && (force || due(G, p, TTL.g)));
      if (!want.length) return;
      let firstDone;
      G.first = new Promise((r) => (firstDone = r));
      G.loading = Promise.all(want.map((p) => loadOneG(p).then((ok) => ok && firstDone())))
        .then(() => {
          firstDone();
          if (G.miss.size) retryGlobal();
        })
        .finally(() => (G.loading = null));
      return G.first;
    }

    let gRetryT = 0;
    function retryGlobal() {
      clearTimeout(gRetryT);
      gRetryT = setTimeout(
        () => {
          gRetryT = 0;
          if (openAll().size || CPX.router.pageTabs()) loadGlobal(false);
        },
        nextProbe(G) + 50,
      );
    }

    function pushChannelSoon(c) {
      clearTimeout(c.pushT);
      c.pushT = setTimeout(() => {
        c.pushT = 0;
        pushChannel(c);
      }, PUSH_MS);
    }

    async function loadOneC(c, p) {
      const data = await attempt(c, p, () => LOAD_C[p](c), "emotes:c:" + p);
      if (!data) {
        c.miss.add(p);
        return false;
      }
      c.at[p] = Date.now();
      c.miss.delete(p);
      const stvKey = c.stvSetId + "|" + c.stvOwner + "|" + c.stvOrigins.join(",");
      const ubIds = c.ffzRoom ? JSON.stringify(c.ffzRoom.userBadgeIds) : "";
      Object.assign(c, data);
      if (p === "stv" && stvKey !== c.stvSetId + "|" + c.stvOwner + "|" + c.stvOrigins.join(",")) ev.emit("stvSets");
      if (p === "stv") switchNotice(c);
      if (p === "ffz" && ubIds !== JSON.stringify(c.ffzRoom.userBadgeIds)) ev.emit("ffzRoom", c.id);
      const s = sigC(c, p);
      if (s !== c.sig[p]) {
        c.sig[p] = s;
        pushChannelSoon(c);
      }
      save(c.id);
      return true;
    }

    async function loadChannel(c, force) {
      await restoreChannel(c);
      if (c.loading) return c.first;
      const want = provOf(c).filter((p) => on(p) && (force || due(c, p, TTL[p])));
      if (!want.length) return;
      let firstDone;
      c.first = new Promise((r) => (firstDone = r));
      c.loading = Promise.all(want.map((p) => loadOneC(c, p).then((ok) => ok && firstDone())))
        .then(() => {
          firstDone();
          if (c.miss.size) retryChannel(c);
        })
        .finally(() => (c.loading = null));
      return c.first;
    }

    function retryChannel(c) {
      clearTimeout(c.retryT);
      c.retryT = setTimeout(
        () => {
          c.retryT = 0;
          if (isWanted(c)) loadChannel(c, false);
        },
        nextProbe(c) + 50,
      );
    }

    function globalPayload() {
      return {
        v: version(G.sig),
        stv: on("stv") ? arr(G.stv) || [] : [],
        bttv: on("bttv") ? arr(G.bttv) || [] : [],
        ffz: on("ffz") ? arr(G.ffz) || [] : [],
        ffzMods: on("ffz") ? arr(G.ffzMods) || [] : [],
        ffzPaid: [...G.ffzPaid],
        ready: PROV.filter((p) => G[p] !== null),
      };
    }

    function channelPayload(c) {
      return {
        id: c.id,
        login: c.login,
        v: version(c.sig),
        stv: on("stv") ? arr(c.stv) || [] : [],
        bttv: on("bttv") ? arr(c.bttv) || [] : [],
        ffz: on("ffz") ? arr(c.ffz) || [] : [],
        ffzMods: on("ffz") ? arr(c.ffzMods) || [] : [],
        ffzBadges: on("ffz") ? roomBadges(c) : null,
        stvSetId: c.stvSetId,
        ready: PROV.filter((p) => c[p] !== null),
      };
    }

    function pushChannel(c) {
      if (!c.subs.size) return;
      const d = channelPayload(c);
      for (const tab of c.subs) CPX.router.toTab(tab, "emotes.channel", d);
    }

    function isWanted(c) {
      return c.subs.size > 0 || (c.site ? CPX.router.siteChannels() : CPX.router.channels()).has(c.id);
    }

    const openAll = () => new Map([...CPX.router.channels(), ...CPX.router.siteChannels()]);

    function wanted() {
      const out = openAll();
      for (const c of channels.values()) if (c.subs.size && !out.has(c.id)) out.set(c.id, c.login);
      return out;
    }

    CPX.router.handle(
      "emotes.global",
      async (p, ctx) => {
        await restoreGlobal();

        const first = loadGlobal(false);
        if (PROV.every((x) => G[x] === null)) await first;

        const g = globalPayload();
        return ctx.tab && ctx.tab.site !== "twitch"
          ? Object.assign(g, { bttv: [], ffz: [], ffzMods: [], ffzPaid: [] })
          : g;
      },
      { page: true },
    );

    CPX.router.handle(
      "emotes.channel",
      async (p, ctx) => {
        const id = String(p.id || "");
        if (!ID_RE.test(id)) throw Object.assign(new Error("неверный id канала"), { quiet: true });
        const c = entry(
          id,
          String(p.login || "")
            .toLowerCase()
            .slice(0, 25),
        );
        c.used = Date.now();
        if (ctx.tab && !c.subs.has(ctx.tab)) {
          c.subs.add(ctx.tab);

          const mine = [...channels.values()].filter((x) => x.subs.has(ctx.tab));
          if (mine.length > 12) {
            const oldest = mine.filter((x) => x !== c).sort((a, b) => a.used - b.used)[0];
            if (oldest) oldest.subs.delete(ctx.tab);
          }
          ev.emit("subs");
        }
        await restoreChannel(c);
        const first = loadChannel(c, false);
        if (PROV.every((x) => c[x] === null)) await first;
        return channelPayload(c);
      },
      { page: true },
    );

    const REFRESH_GAP_MS = 20000;
    const refreshedAt = new Map();
    CPX.router.handle(
      "emotes.refresh",
      async (p) => {
        const id = String((p && p.id) || "");
        if (!/^\d{1,20}$/.test(id)) throw Object.assign(new Error("неверный id канала"), { quiet: true });
        const now = Date.now();
        if (now - (refreshedAt.get(id) || 0) < REFRESH_GAP_MS) return false;
        refreshedAt.set(id, now);
        if (refreshedAt.size > 50) refreshedAt.delete(refreshedAt.keys().next().value);
        const c = entry(
          id,
          String(p.login || "")
            .toLowerCase()
            .slice(0, 25),
        );
        c.used = now;
        await Promise.all([loadGlobal(true), loadChannel(c, true)]);
        return true;
      },
      { page: true },
    );

    CPX.router.handle(
      "emotes.keep",
      (p, ctx) => {
        if (!ctx.tab) return false;
        const keep = new Set((Array.isArray(p.ids) ? p.ids : []).slice(0, 12).map(String));
        let changed = false;
        for (const c of channels.values()) {
          if (c.subs.has(ctx.tab) && !keep.has(c.id)) {
            c.subs.delete(ctx.tab);
            changed = true;
          }
        }
        if (changed) ev.emit("subs");
        return true;
      },
      { page: true },
    );

    const onClose = (tab) => {
      let changed = false;
      for (const c of channels.values()) if (c.subs.delete(tab)) changed = true;
      if (changed) ev.emit("subs");
    };
    CPX.router.ev.on("tab:close", onClose);
    CPX.router.ev.on("site:close", onClose);

    function refresh(p, since) {
      if (!on(p)) return;
      let i = 0;
      for (const c of channels.values()) {
        if (!isWanted(c) || (since && c.at[p] >= since)) continue;
        setTimeout(() => {
          if (!isWanted(c) || (since && c.at[p] >= since)) return;
          c.at[p] = 0;
          loadChannel(c, false);
        }, 700 * i++);
      }
    }

    const reloadStvT = new Map();
    function reloadStv(c) {
      clearTimeout(reloadStvT.get(c.id));

      reloadStvT.set(
        c.id,
        setTimeout(() => {
          reloadStvT.delete(c.id);
          c.at.stv = 0;
          loadChannel(c, false);
        }, 1500),
      );
    }

    function changedLive(c, p) {
      c.sig[p] = sigC(c, p);
      save(c.id);
      pushChannel(c);
    }

    function actorOf(body) {
      const a = (body && body.actor) || {};
      const name = String(a.display_name || a.username || "").slice(0, 40);
      const u = String(a.username || "").toLowerCase();
      return { name, login: /^[a-z0-9_]{1,25}$/.test(u) && name.toLowerCase() === u ? u : "" };
    }
    function notice(c, actor, ev) {
      CPX.router.toChannel(c.id, "emotes.stvNotice", { id: c.id, actor, ev: ev.slice(0, 200) });
    }

    function switchNotice(c) {
      const sw = c.stvSwitch;
      if (!sw) return;
      c.stvSwitch = null;
      if (Date.now() - sw.at > 60000 || c.stvSetId !== sw.id) return;
      notice(c, sw.actor, [{ t: "set", n: c.stvSetName || sw.name }]);
    }

    function onStvDispatch(type, body) {
      if (!body) return false;
      if (type === "emote_set.update") {
        let hit = false;
        for (const c of channels.values()) {
          if (c.stvSetId && body.id === c.stvSetId && c.stv) {
            const res = P.applyStvChanges(c.stv, body);
            if (res.changed) changedLive(c, "stv");
            if (res.reload) reloadStv(c);
            if (res.ev.length) notice(c, actorOf(body), res.ev);
            hit = true;
          } else if (c.stvOrigins.includes(body.id)) {
            reloadStv(c);
            hit = true;
          }
        }
        return hit;
      }
      if (type === "user.update") {
        let hit = false;
        for (const c of channels.values()) {
          if (c.stvOwner && body.id === c.stvOwner) {
            for (const u of Array.isArray(body.updated) ? body.updated : []) {
              if (!u || u.key !== "connections" || !Array.isArray(u.value)) continue;
              for (const v of u.value) {
                const set = v && v.key === "emote_set" && v.value;
                if (set && set.id && set.id !== c.stvSetId)
                  c.stvSwitch = {
                    id: String(set.id),
                    name: String(set.name || "").slice(0, 100),
                    actor: actorOf(body),
                    at: Date.now(),
                  };
              }
            }
            reloadStv(c);
            hit = true;
          }
        }
        return hit;
      }
      return false;
    }

    function bttvLive(channelId, name, d) {
      const c = channels.get(String(channelId));
      if (!c || !c.bttv || !d) return;
      const m = new Map(c.bttv);
      if (name === "emote_create" && d.emote) {
        const r = P.bttv(d.emote, !!d.emote.user);
        if (r) m.set(r.n, r);
      } else if (name === "emote_update" && d.emote) {
        let base = null;
        for (const [n, x] of m) {
          if (x.i === d.emote.id) {
            base = x;
            m.delete(n);
          }
        }
        if (base && d.emote.code)
          m.set(String(d.emote.code), Object.assign({}, base, { n: String(d.emote.code).slice(0, 100) }));
      } else if (name === "emote_delete") {
        for (const [n, x] of m) if (x.i === d.emoteId) m.delete(n);
      } else return;
      c.bttv = m;
      changedLive(c, "bttv");
    }

    function tick() {
      const open = openAll();
      if (open.size || CPX.router.pageTabs()) loadGlobal(false);
      for (const [id, login] of open) loadChannel(entry(id, login), false);
      for (const c of channels.values()) {
        if (!open.has(c.id) && c.subs.size) loadChannel(c, false);

        if (!isWanted(c) && Date.now() - c.used > 30 * MIN) {
          clearTimeout(c.retryT);
          clearTimeout(c.pushT);
          channels.delete(c.id);
        }
      }
    }

    const onOpen = (open) => {
      for (const [id, login] of open) {
        const c = entry(id, login);
        c.used = Date.now();
        loadChannel(c, false);
      }
      loadGlobal(false);
    };
    CPX.router.ev.on("channels", onOpen);
    CPX.router.ev.on("site:channels", onOpen);

    CPX.settings.on((applied) => {
      const turnedOn = PROV.some((p) => applied[SETTING[p]] === true);
      const turnedAny = PROV.some((p) => SETTING[p] in applied);
      if (!turnedAny) return;
      if (turnedOn) {
        loadGlobal(false);
        for (const c of channels.values()) if (isWanted(c)) loadChannel(c, false);
      }
      CPX.router.broadcast("emotes.global", globalPayload());
      for (const c of channels.values()) pushChannel(c);
      ev.emit("stvSets");
    });

    CPX.boot.add(
      "emotes",
      () => {
        setInterval(CPX.guard("emotes:tick", tick), 5 * MIN);
        restoreGlobal();
      },
      30,
    );

    const sizeOf = (m) => (m ? m.size : null);
    CPX.diag.add("emotes", () => ({
      global: {
        v: version(G.sig),
        stv: sizeOf(G.stv),
        bttv: sizeOf(G.bttv),
        ffz: sizeOf(G.ffz),
        ffzMods: G.ffzMods.size,
        ffzPaid: G.ffzPaid.size,
        miss: [...G.miss],
      },
      channels: [...channels.values()].map((c) => ({
        id: c.id,
        login: c.login,
        v: version(c.sig),
        stv: sizeOf(c.stv),
        bttv: sizeOf(c.bttv),
        ffz: sizeOf(c.ffz),
        ffzMods: c.ffzMods.size,
        stvSetId: c.stvSetId,
        subs: c.subs.size,
        miss: [...c.miss],
      })),
    }));

    return {
      ev,
      channel: (id) => channels.get(String(id)) || null,
      channels: () => channels,
      wanted,
      onStvDispatch,
      bttvLive,
      ffzRoom: (id) => {
        const c = channels.get(String(id));
        return (c && c.ffzRoom) || null;
      },
      ffzPaid: (login) => G.ffzPaid.has(String(login || "").toLowerCase()),
      loadGlobal,
      loadChannel: (id, login) => loadChannel(entry(String(id), login), false),

      revive() {
        bo(G, "stv").ok();
        loadGlobal(false);
        for (const [id, login] of wanted()) {
          const c = entry(id, login);
          bo(c, "stv").ok();
          loadChannel(c, false);
        }
      },
      refresh,
    };
  })();
}
