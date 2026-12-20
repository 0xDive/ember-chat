export default function bgBadges3p(CPX) {
  const log = CPX.log("badges3p");
  const net = CPX.net;
  const TTL = 6 * 3600000;
  const KEY = "cpx.b3.";

  const SOURCES = {
    bttv: {
      setting: "emotes.badges.bttv",
      store: true,
      async load() {
        const d = await net.fetchJSON("https://api.betterttv.net/3/cached/badges/twitch", { timeout: 15000 });
        if (!Array.isArray(d)) return null;
        const defs = {};
        const lists = {};
        for (const b of d) {
          if (!b || !b.badge || !b.badge.svg || !b.providerId) continue;

          const k = "bttv:" + (b.badge.type != null ? b.badge.type : b.badge.svg);
          if (!defs[k])
            defs[k] = {
              title: String(b.badge.description || "BetterTTV").slice(0, 80),
              u: { 1: b.badge.svg, 2: b.badge.svg, 4: b.badge.svg },
            };
          (lists[k] = lists[k] || []).push(String(b.providerId));
        }
        return { defs, lists };
      },
    },
    ffz: {
      setting: "emotes.badges.ffz",
      store: true,
      async load() {
        const d = await net.fetchJSON("https://api.frankerfacez.com/v1/badges/ids", { timeout: 40000 });
        if (!d || !Array.isArray(d.badges)) return null;
        const defs = {};
        const lists = {};
        for (const b of d.badges) {
          if (!b || !b.urls || b.id == null) continue;
          const k = "ffz:" + b.id;
          defs[k] = {
            title: String(b.title || "FrankerFaceZ").slice(0, 80),
            u: { 1: b.urls["1"], 2: b.urls["2"] || b.urls["1"], 4: b.urls["4"] || b.urls["2"] || b.urls["1"] },

            color: typeof b.color === "string" ? b.color : null,
          };
        }
        for (const bid of Object.keys(d.users || {})) {
          if (defs["ffz:" + bid]) lists["ffz:" + bid] = (d.users[bid] || []).map(String);
        }
        return { defs, lists };
      },
    },
    ffzap: {
      setting: "emotes.badges.ffzap",
      store: true,
      async load() {
        const d = await net.fetchJSON("https://api.ffzap.com/v1/supporters", { timeout: 15000 });
        if (!Array.isArray(d)) return null;
        const defs = {};
        const lists = {};
        for (const s of d) {
          if (!s || !/^\d{1,20}$/.test(String(s.id))) continue;
          const k = "ffzap:" + s.id;
          const u = "https://api.ffzap.com/v1/user/badge/" + s.id + "/";
          defs[k] = {
            title: "FFZ:AP Supporter",
            u: { 1: u + "1", 2: u + "2", 4: u + "3" },
            color: s.badge_is_colored ? null : s.badge_color || null,
          };
          lists[k] = [String(s.id)];
        }
        return { defs, lists };
      },
    },
  };

  const CACHE = "cpx-badges3p";
  const cacheKey = (name) => "https://cpx.invalid/b3/" + name;
  async function readStore(name, how) {
    if (how === "cache") {
      const r = await (await caches.open(CACHE)).match(cacheKey(name));
      return r ? await r.json() : null;
    }
    const r = await chrome.storage.local.get(KEY + name);
    return (r && r[KEY + name]) || null;
  }
  async function writeStore(name, how, d) {
    if (how === "cache") {
      await (
        await caches.open(CACHE)
      ).put(cacheKey(name), new Response(JSON.stringify(d), { headers: { "Content-Type": "application/json" } }));
      return;
    }
    await chrome.storage.local.set({ [KEY + name]: d });
  }

  const state = {};
  for (const name of Object.keys(SOURCES))
    state[name] = { defs: {}, byUser: new Map(), at: 0, sig: "", job: null, tries: 0, restored: false };

  function index(s, data) {
    s.defs = data.defs || {};
    const by = new Map();
    for (const k of Object.keys(data.lists || {})) {
      for (const id of data.lists[k]) {
        const list = by.get(id);
        if (list) list.push(k);
        else by.set(id, [k]);
      }
    }
    s.byUser = by;
  }

  const enabled = (name) => CPX.settings.get(SOURCES[name].setting) === true;

  async function ensure(name, force) {
    const src = SOURCES[name];
    const s = state[name];
    if (!enabled(name)) return;
    if (s.job) return s.job;
    s.job = (async () => {
      if (!s.restored && src.store) {
        s.restored = true;
        try {
          const d = await readStore(name, src.store);
          if (d && d.defs && !s.at) {
            index(s, d);
            s.at = d.at || 1;
            s.sig = d.sig || "";
            CPX.cosm.sourceChanged();
          }
        } catch (_) {}
      }
      if (!force && s.at && Date.now() - s.at < TTL) return;
      const data = await src.load().catch((e) => (CPX.report("badges3p:" + name, e), null));
      if (!data) {
        if (s.tries++ < 5) setTimeout(() => ensure(name), 60000 * (1 + Math.random()));
        return;
      }
      s.tries = 0;
      s.at = Date.now();
      const sig = CPX.emoteParse.sig([data.defs, data.lists]);
      const same = sig === s.sig;
      if (!same) {
        index(s, data);
        s.sig = sig;
        CPX.cosm.sourceChanged();
      }
      if (src.store) {
        try {
          await writeStore(name, src.store, { at: s.at, sig, defs: data.defs, lists: data.lists });
        } catch (e) {
          log.warn("не удалось сохранить бейджи", name, e && e.message);
        }
      }
    })().finally(() => (s.job = null));
    return s.job;
  }

  function ensureAll() {
    if (!CPX.router.tabs.size) return;
    for (const name of Object.keys(SOURCES)) ensure(name);
  }

  CPX.cosm.addSource({
    name: "badges3p",
    keys(id, channelId) {
      let out = null;
      for (const name of Object.keys(SOURCES)) {
        if (!enabled(name)) continue;
        const ks = state[name].byUser.get(id);
        if (ks) out = (out || []).concat(ks);
      }

      if (channelId && enabled("ffz")) {
        const room = CPX.emoteStore.ffzRoom(channelId);
        const ub = room && room.userBadgeIds;
        if (ub) {
          for (const bid of Object.keys(ub)) {
            const k = "ffz:" + bid;
            if (!state.ffz.defs[k] || (out && out.includes(k))) continue;
            if ((ub[bid] || []).some((u) => String(u) === id)) out = (out || []).concat(k);
          }
        }
      }
      return out || [];
    },
    def(k) {
      const name = k.slice(0, k.indexOf(":"));
      const s = state[name];
      return (s && s.defs[k]) || null;
    },
  });

  CPX.router.ev.on("tab:open", () => ensureAll());
  CPX.emoteStore.ev.on("ffzRoom", () => CPX.cosm.sourceChanged());
  CPX.settings.on((applied) => {
    if (!Object.keys(applied).some((k) => k.startsWith("emotes.badges."))) return;
    ensureAll();
    CPX.cosm.sourceChanged();
  });

  CPX.boot.add(
    "badges3p",
    () => {
      ensureAll();
      setInterval(CPX.guard("badges3p:tick", ensureAll), 30 * 60000);
    },
    36,
  );

  CPX.diag.add("badges3p", () => {
    const out = {};
    for (const name of Object.keys(SOURCES)) {
      const s = state[name];
      out[name] = { on: enabled(name), users: s.byUser.size, badges: Object.keys(s.defs).length, loaded: !!s.at };
    }
    return out;
  });
}
