import { swapLayout } from "../../common/personalization.js";
export default function mainEmoteMenuData(CPX) {
  CPX.emoteMenu = (() => {
    const log = CPX.log("emote-menu");
    const RECENT_KEY = "input.menuRecent";
    const FAV_KEY = "input.menuFav";
    const RECENT_MAX = 32;
    const FAV_MAX = 300;
    const PROVS = CPX.world === "kick" ? ["7tv"] : ["7tv", "bttv", "ffz"];
    const MAPKEY = { "7tv": "stv", bttv: "bttv", ffz: "ffz" };
    const SETTING = { "7tv": "emotes.stv", bttv: "emotes.bttv", ffz: "emotes.ffz" };
    const PNAME = { "7tv": "7TV", bttv: "BetterTTV", ffz: "FFZ", twitch: "Twitch" };
    const provOn = (p) => CPX.settings.get(SETTING[p]) !== false;

    const TW = CPX.twitchEmoteSets || {
      sets: () => [],
      state: () => ({ status: "none" }),
      load: () => Promise.resolve(),
      on: () => () => {},
    };
    const MAX_H = 56;

    CPX.i18n.add({
      ru: {
        "emm.g.fav": "Избранное",
        "emm.g.recent": "Недавние",
        "emm.g.personal": "Личные 7TV",
        "emm.g.channel": "Канал",
        "emm.g.twitch": "Twitch",
        "emm.g.global": "Глобальные",
        "emm.s.channel": "{p} · канал {ch}",
        "emm.s.channelAnon": "{p} · канал",
        "emm.s.global": "{p} · глобальные",
        "emm.s.results": "Найдено",
        "emm.s.personal": "7TV · {name}",
        "emm.tw.current": "{name} · этот канал",
        "emm.tw.unlocked": "Разблокированные смайлики",
        "emm.tw.turbo": "Twitch Turbo",
        "emm.tw.prime": "Prime Gaming",
        "emm.tw.2fa": "Двухфакторная аутентификация",
        "emm.tw.global": "Twitch · глобальные",
        "emm.tw.loading": "Загружаем смайлики Twitch…",
        "emm.tw.error": "Смайлики Twitch не загрузились — откройте меню ещё раз чуть позже",
        "emm.empty.search": "Ничего не нашлось по «{q}»",
        "emm.empty.channel": "У канала нет смайликов 7TV, BetterTTV и FFZ",
        "emm.empty.nochat": "Чат канала ещё не открыт",
        "emm.empty.off": "Смайлики 7TV, BetterTTV и FFZ выключены в настройках",
        "emm.loading.channel": "Загружаем смайлики канала…",
        "emm.loading.global": "Загружаем глобальные смайлики…",
      },
      en: {
        "emm.g.fav": "Favorites",
        "emm.g.recent": "Recent",
        "emm.g.personal": "Personal 7TV",
        "emm.g.channel": "Channel",
        "emm.g.twitch": "Twitch",
        "emm.g.global": "Global",
        "emm.s.channel": "{p} · {ch}",
        "emm.s.channelAnon": "{p} · channel",
        "emm.s.global": "Global {p}",
        "emm.s.results": "Results",
        "emm.s.personal": "7TV · {name}",
        "emm.tw.current": "{name} · this channel",
        "emm.tw.unlocked": "Unlocked emotes",
        "emm.tw.turbo": "Twitch Turbo",
        "emm.tw.prime": "Prime Gaming",
        "emm.tw.2fa": "Two-factor authentication",
        "emm.tw.global": "Global Twitch",
        "emm.tw.loading": "Loading Twitch emotes…",
        "emm.tw.error": "Twitch emotes didn't load — reopen the menu a bit later",
        "emm.empty.search": "No emotes match “{q}”",
        "emm.empty.channel": "This channel has no 7TV, BetterTTV or FFZ emotes",
        "emm.empty.nochat": "The channel chat isn't open yet",
        "emm.empty.off": "7TV, BetterTTV and FFZ emotes are turned off in settings",
        "emm.loading.channel": "Loading channel emotes…",
        "emm.loading.global": "Loading global emotes…",
      },
    });

    const chat = () => CPX.chat.state || null;
    const chId = () => (chat() && chat().channelId) || "";
    const chLogin = () => (chat() && chat().login) || (CPX.route && CPX.route.login) || "";
    function me() {
      const st = chat();
      return (st && st.me) || (CPX.twitch && CPX.twitch.me()) || null;
    }

    function fromRec(rec, scope) {
      return {
        k: rec.p + ":" + rec.i,
        n: rec.n,
        p: rec.p,
        s: scope,
        rec,
        w: rec.w || 0,
        h: rec.h || 0,
        zw: !!rec.z,
        own: rec.o || "",
        base: rec.b || "",
      };
    }
    function fromTwitch(e, setTitle) {
      return {
        k: "twitch:" + e.id,
        n: e.token,
        p: "twitch",
        s: "twitch",
        tid: String(e.id),
        w: 0,
        h: 0,
        zw: false,
        own: "",
        set: setTitle || "",
        type: e.type || "",
      };
    }

    const learned = new CPX.LRU(4000);

    function size(it) {
      if (it.p === "twitch") return { w: 28, h: 28 };
      let w = it.w;
      let h = it.h;
      if (!(w > 0 && h > 0)) {
        const r = learned.get(it.k);
        h = 28;
        w = r ? Math.max(8, Math.round(28 * r)) : 28;
      }
      if (h > MAX_H) {
        w = Math.max(1, Math.round((w * MAX_H) / h));
        h = MAX_H;
      }
      return { w, h };
    }

    function learn(it, nw, nh) {
      if (!it || it.w > 0 || it.p === "twitch" || !(nw > 0 && nh > 0)) return false;
      const r = Math.round((nw / nh) * 100) / 100;
      const was = learned.get(it.k);
      if (was && Math.abs(was - r) < 0.02) return false;
      learned.set(it.k, r);
      return !was ? Math.abs(r - 1) >= 0.05 : true;
    }

    function urls(it) {
      if (it.rec) return CPX.emotes.urls(it.rec);
      if (it.tid) {
        const u = CPX.emoteRender.twitchUrls(it.tid);
        return { 1: CPX.safe.imgUrl(u[1]), 2: CPX.safe.imgUrl(u[2]), 4: CPX.safe.imgUrl(u[4]) };
      }
      return {};
    }

    function stillUrls(it) {
      const r = it.rec;
      if (!r || !r.a) return null;
      let u;
      if (r.p === "7tv") {
        const base = r.hu || "https://cdn.7tv.app/emote/" + r.i;
        const x = r.x || 4;
        const f = (s) => base + "/" + Math.min(s, x) + "x_static.webp";
        u = { 1: f(1), 2: f(2), 4: f(4) };
      } else if (r.p === "bttv") {
        const base = "https://cdn.betterttv.net/emote/" + r.i + "/static/";
        u = { 1: base + "1x.webp", 2: base + "2x.webp", 4: base + "3x.webp" };
      } else {
        return null;
      }
      const safe = { 1: CPX.safe.imgUrl(u[1]), 2: CPX.safe.imgUrl(u[2]), 4: CPX.safe.imgUrl(u[4]) };
      return safe[1] ? safe : null;
    }

    const density = (url) => (/(?:\/3\.0|\/3x(?:_static)?\.webp)$/.test(url) ? " 3x" : " 4x");
    function srcset(u) {
      if (!u[1]) return "";
      return (
        u[1] +
        " 1x" +
        (u[2] && u[2] !== u[1] ? ", " + u[2] + " 2x" : "") +
        (u[4] && u[4] !== u[2] ? ", " + u[4] + density(u[4]) : "")
      );
    }

    function fit(it, box) {
      const s = size(it);
      const k = Math.min(box.w / s.w, box.h / s.h, 1.5);
      return { w: Math.max(1, Math.round(s.w * k)), h: Math.max(1, Math.round(s.h * k)) };
    }

    function img(it, o) {
      o = o || {};
      const u = o.still ? stillUrls(it) || {} : urls(it);
      if (!u[1]) return null;
      const im = document.createElement("img");
      im.className = o.className || "cpx-emm-img";
      im.alt = "";
      im.decoding = "async";
      im.draggable = false;
      const s = o.size || (o.box ? fit(it, o.box) : null);
      if (s) {
        const known = it.w > 0 && it.h > 0;

        if (known || learned.get(it.k)) im.width = s.w;
        if (it.p !== "twitch") im.height = s.h;
      }
      const set = srcset(u);
      const dead = (why) =>
        o.onDead && CPX.safely("emote-menu:dead", () => o.onDead(im, typeof why === "string" ? why : "error"));
      const routed =
        CPX.imgRoute &&
        CPX.imgRoute.load(im, u[1], set, dead, { anchor: o.anchor || null, detached: !!o.detached, prio: o.prio || 0 });
      if (!routed) {
        if (set) im.srcset = set;
        im.src = u[1];
        im.addEventListener("error", dead, { once: true });
      }
      return im;
    }

    const GLOBAL_T = new Set(["GLOBALS", "SMILIES"]);
    const SUB_T = new Set(["SUBSCRIPTIONS", "BITS_BADGE_TIERS"]);

    function mainType(s) {
      const c = new Map();
      for (const e of s.emotes) c.set(e.type, (c.get(e.type) || 0) + 1);
      let best = "";
      let n = -1;
      for (const [t, k] of c) if (k > n) ((best = t), (n = k));
      return best;
    }
    const has = (s, set) => s.emotes.some((e) => set.has(e.type));

    const KIND_ORDER = {
      current: 0,
      sub: 1,
      follow: 2,
      hype: 3,
      event: 4,
      unlocked: 5,
      turbo: 6,
      prime: 7,
      "2fa": 8,
      twglobal: 9,
    };
    const KIND_TITLE = {
      unlocked: "emm.tw.unlocked",
      turbo: "emm.tw.turbo",
      prime: "emm.tw.prime",
      "2fa": "emm.tw.2fa",
      twglobal: "emm.tw.global",
    };
    const KIND_ICON = {
      unlocked: "emmUnlock",
      turbo: "emmBolt",
      prime: "emmCrown",
      "2fa": "shield",
      twglobal: "emmTwitch",
    };

    const twCache = { src: null, ch: "", lang: "", out: null };
    const TW_NONE = { sections: [], names: new Set() };

    function twitchData() {
      const src = TW.sets();
      if (!Array.isArray(src) || !src.length) return TW_NONE;
      const ch = chId();
      const lang = CPX.i18n.lang;
      if (twCache.src === src && twCache.ch === ch && twCache.lang === lang) return twCache.out;
      const sets = src;
      const groups = new Map();
      const group = (key, init) => {
        let g = groups.get(key);
        if (!g) groups.set(key, (g = Object.assign({ key, items: [], sub: false, follow: false, hype: false }, init)));
        return g;
      };
      for (const s of sets) {
        if (!s || !Array.isArray(s.emotes) || !s.emotes.length) continue;
        const o = s.owner;
        let g;
        if (o && (o.id || o.login)) {
          g = group("o:" + (o.id || o.login), {
            title: o.name || o.login || o.id,
            avatar: o.avatar || "",
            cur: o.id ? String(o.id) === String(ch) : o.login === chLogin().toLowerCase(),
          });
          if (has(s, SUB_T)) g.sub = true;
          else if (s.emotes.some((e) => e.type === "FOLLOWER")) g.follow = true;
          else if (s.emotes.some((e) => e.type === "HYPE_TRAIN")) g.hype = true;
        } else {
          const t = mainType(s);
          const kind = GLOBAL_T.has(t)
            ? "twglobal"
            : t === "TURBO"
              ? "turbo"
              : t === "PRIME"
                ? "prime"
                : t === "TWO_FACTOR"
                  ? "2fa"
                  : "unlocked";
          g = group("k:" + kind, { kind, title: CPX.t(KIND_TITLE[kind]), icon: KIND_ICON[kind] });
        }
        g.items.push(...s.emotes.map((e) => fromTwitch(e, g.title)));
      }
      const names = new Set();
      const list = [];
      for (const g of groups.values()) {
        if (!g.kind) g.kind = g.cur ? "current" : g.sub ? "sub" : g.follow ? "follow" : g.hype ? "hype" : "event";
        list.push(g);
      }
      const cmp = (a, b) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      list.sort(cmp);
      const sections = [];
      for (const g of list) {
        const items = [];
        const seen = new Set();
        for (const it of g.items) {
          if (seen.has(it.tid)) continue;
          seen.add(it.tid);
          names.add(it.n);
          it.set = g.title;
          items.push(it);
        }
        if (!items.length) continue;
        const title = g.kind === "current" ? CPX.t("emm.tw.current", { name: g.title }) : g.title;
        sections.push({
          id: "tw:" + g.key.slice(0, 60),
          title,
          items: sortItems(items),
          kind: g.kind,
          nav: { id: "tw:" + g.key.slice(0, 60), tip: title, avatar: g.avatar || "", icon: g.icon || "emmTwitch" },
        });
      }
      const out = { sections, names };
      Object.assign(twCache, { src, ch, lang, out });
      return out;
    }

    let askedSelf = "";
    function askSelf() {
      const m = me();
      const id = chId();
      if (!m || !m.id || !id || !provOn("7tv")) return;
      const key = m.id + "@" + id;
      if (key === askedSelf) return;
      askedSelf = key;
      CPX.safely("emote-menu:self", () => CPX.cosm.user(m.id, id));
    }
    const selfId = () => {
      const m = me();
      return m && m.id ? String(m.id) : "";
    };

    function personalSets() {
      const m = me();
      if (!m || !m.id || !provOn("7tv")) return [];
      if (typeof CPX.cosm.personalSets === "function") return CPX.cosm.personalSets(m.id);
      const one = CPX.cosm.personal(m.id);
      return one && one.size ? [{ id: "personal", n: "", f: 4, m: one }] : [];
    }

    function readList(raw, max) {
      if (!Array.isArray(raw)) return [];
      const out = [];
      const seen = new Set();
      for (const r of raw) {
        if (!r || typeof r !== "object") continue;
        const p = String(r.p || "");
        const i = String(r.i || "");
        const n = String(r.n || "");
        if (!/^(7tv|bttv|ffz|twitch)$/.test(p) || !i || i.length > 80 || !n || n.length > 100) continue;
        const k = p + ":" + i;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ p, i, n, k, folder: typeof r.folder === "string" ? r.folder.trim().slice(0, 32) : "" });
        if (out.length >= max) break;
      }
      return out;
    }
    const entryOf = (it) =>
      it && it.p && (it.rec ? it.rec.i : it.tid) ? { p: it.p, i: String(it.rec ? it.rec.i : it.tid), n: it.n } : null;

    function stored(key, max) {
      let local = null;
      let pending = 0;
      CPX.settings.on(key, () => {
        if (!pending) local = null;
      });
      return {
        list: () => readList(local || CPX.settings.get(key), max),
        put(list) {
          local = list
            .slice(0, max)
            .map((r) => ({ p: r.p, i: r.i, n: r.n, ...(r.folder ? { folder: r.folder } : {}) }));
          pending++;
          CPX.settings
            .set(key, local)
            .catch((e) => log.warn(key + " не сохранилось:", e && e.message))
            .finally(() => {
              if (!--pending) local = null;
            });
        },
      };
    }
    const recentStore = stored(RECENT_KEY, RECENT_MAX);
    const favStore = stored(FAV_KEY, FAV_MAX);

    const recent = () => recentStore.list();
    function pushRecent(it) {
      const e = entryOf(it);
      if (!e) return;
      const k = e.p + ":" + e.i;
      recentStore.put([e].concat(recent().filter((r) => r.k !== k)));
    }

    let favKeys = null;
    const favList = () => favStore.list();
    function isFav(it) {
      if (!it) return false;
      if (!favKeys) favKeys = new Set(favList().map((r) => r.k));
      return favKeys.has(it.k);
    }

    function toggleFav(it) {
      const e = entryOf(it);
      if (!e) return false;
      const k = e.p + ":" + e.i;
      const cur = favList();
      const on = !cur.some((r) => r.k === k);
      if (on && cur.length >= FAV_MAX) return null;
      favStore.put(on ? cur.concat(e) : cur.filter((r) => r.k !== k));
      favKeys = null;
      return on;
    }
    CPX.settings.on(FAV_KEY, () => {
      favKeys = null;
    });

    function moveFavorite(from, to) {
      const rows = favList();
      const a = rows.findIndex((r) => r.k === from),
        b = rows.findIndex((r) => r.k === to);
      if (a < 0 || b < 0 || a === b) return;
      rows.splice(b, 0, rows.splice(a, 1)[0]);
      favStore.put(rows);
    }
    function setFolder(key, name) {
      const rows = favList();
      const row = rows.find((r) => r.k === key);
      if (!row) return;
      row.folder = name.trim().slice(0, 32);
      favStore.put(rows);
    }
    function search(all, query) {
      const q = String(query || "")
        .trim()
        .slice(0, 100)
        .toLowerCase();
      if (!q) return null;
      const alt = CPX.settings.get("input.layout") ? swapLayout(q) : "";
      const buckets = Array.from({ length: 8 }, () => []);
      const rank = (name, base, term) => {
        const at = name.indexOf(term);
        return name === term ? 0 : at === 0 ? 1 : at > 0 ? 2 : base?.includes(term) ? 3 : -1;
      };
      for (const it of all) {
        const name = it.n.toLowerCase(),
          base = it.base?.toLowerCase();
        const r = rank(name, base, q);
        if (r >= 0) buckets[r].push(it);
        else if (alt && alt !== q) {
          const other = rank(name, base, alt);
          if (other >= 0) buckets[4 + other].push(it);
        }
      }
      return buckets.flat();
    }

    function sortItems(items) {
      const w = items.map((it, i) => ({ it, i, z: it.zw ? 0 : 1, w: size(it).w }));
      w.sort((a, b) => a.z - b.z || a.w - b.w || a.i - b.i);
      return w.map((x) => x.it);
    }

    function model(opts) {
      const q = String((opts && opts.q) || "")
        .trim()
        .slice(0, 100);
      const twd = twitchData();
      const tw = twd.names;
      const m = me();
      const id = chId();
      const anyOn = PROVS.some(provOn);
      const c = id && anyOn ? CPX.emotes.channel(id) : null;
      const G = CPX.emotes.global();
      const gLoaded = G && G.v !== -1;
      const psets = personalSets();
      const pers = new Map();
      for (const s of psets) for (const [n, r] of s.m) if (!pers.has(n)) pers.set(n, r);
      // Keep every provider's catalog, even when chat resolves the same code elsewhere.
      function thirdParty(r, scope) {
        const it = fromRec(r, scope);
        const winner = pers.get(r.n) || c?.merged.get(r.n) || G?.merged.get(r.n);
        if (tw.has(r.n)) it.conflict = "Twitch";
        else if (CPX.fx.bttv(r.n)) it.conflict = "BetterTTV";
        else if (winner && (winner.p !== r.p || winner.i !== r.i)) it.conflict = PNAME[winner.p];
        return it;
      }
      const sections = [];
      const nav = [];

      const ps = psets
        .slice()
        .sort(
          (a, b) =>
            ((b.f & 4) !== 0) - ((a.f & 4) !== 0) ||
            String(a.n).localeCompare(String(b.n), undefined, { sensitivity: "base" }),
        );
      ps.forEach((s, i) => {
        const items = [];
        for (const r of s.m.values()) items.push(thirdParty(r, "personal"));
        if (!items.length) return;
        const title = s.n ? CPX.t("emm.s.personal", { name: s.n }) : CPX.t("emm.g.personal");
        const sid = "ps:" + (s.id || i);
        const sorted = sortItems(items);
        sections.push({ id: sid, title, items: sorted, kind: "personal", nav: sid });

        nav.push({ id: sid, tip: title, icon: "logo7tv", item: sorted.find((x) => !x.zw) || sorted[0] });
      });

      function addProvider(s, kind) {
        const title = s.title || CPX.t("emm.g." + kind);
        sections.push({ ...s, title, kind, nav: s.id });
        nav.push({ id: s.id, tip: title, provider: s.provider, icon: kind === "global" ? "emmGlobe" : "emmChannel" });
      }
      const chSecs = [];
      if (!anyOn) chSecs.push({ id: "ch:off", state: "note", text: CPX.t("emm.empty.off") });
      else if (!id) chSecs.push({ id: "ch:none", state: "note", text: CPX.t("emm.empty.nochat") });
      else if (!c) chSecs.push({ id: "ch:loading", state: "loading", text: CPX.t("emm.loading.channel") });
      else {
        const login = chLogin();
        for (const p of PROVS) {
          if (!provOn(p)) continue;
          const items = Array.from(c[MAPKEY[p]].values(), (r) => thirdParty(r, "channel"));
          if (items.length) {
            const title = login
              ? CPX.t("emm.s.channel", { p: PNAME[p], ch: login })
              : CPX.t("emm.s.channelAnon", { p: PNAME[p] });
            chSecs.push({ id: "ch:" + p, provider: p, title, items: sortItems(items) });
          }
        }
        if (!chSecs.length) chSecs.push({ id: "ch:empty", state: "note", text: CPX.t("emm.empty.channel") });
      }
      for (const s of chSecs) addProvider(s, "channel");

      if (anyOn) {
        const gl = [];
        if (!gLoaded) gl.push({ id: "gl:loading", state: "loading", text: CPX.t("emm.loading.global") });
        else {
          for (const p of PROVS) {
            if (!provOn(p)) continue;
            const items = Array.from(G[MAPKEY[p]].values(), (r) => thirdParty(r, "global"));
            if (items.length)
              gl.push({
                id: "gl:" + p,
                provider: p,
                title: CPX.t("emm.s.global", { p: PNAME[p] }),
                items: sortItems(items),
              });
          }
        }
        for (const s of gl) addProvider(s, "global");
      }

      const twSt = TW.state();
      if (twd.sections.length) {
        for (const s of twd.sections) {
          const n = s.nav;
          if (s.kind === "current") {
            const index = sections.findIndex((x) => x.kind === "global");
            const at = index < 0 ? sections.length : index;
            sections.splice(at, 0, { ...s, nav: n.id });
            nav.splice(at, 0, n);
          } else {
            sections.push({ ...s, nav: n.id });
            nav.push(n);
          }
        }
      } else if (m && m.id && (twSt.status === "loading" || twSt.status === "none" || twSt.status === "error")) {
        const err = twSt.status === "error";
        sections.push({
          id: "tw:state",
          kind: "twitch",
          nav: "tw:state",
          title: CPX.t("emm.g.twitch"),
          state: err ? "note" : "loading",
          text: CPX.t(err ? "emm.tw.error" : "emm.tw.loading"),
        });
        nav.push({ id: "tw:state", tip: CPX.t("emm.g.twitch"), icon: "emmTwitch" });
      }

      const all = [];
      const byKey = new Map();
      const aliases = new Map();
      for (const s of sections) {
        if (!s.items) continue;
        for (const it of s.items) {
          const alias = it.k + "\n" + it.n;
          if (aliases.has(alias)) continue;
          aliases.set(alias, it);
          if (!byKey.has(it.k)) byKey.set(it.k, it);
          all.push(it);
        }
      }

      const pick = (list) => {
        const out = [];
        for (const r of list) {
          const it = aliases.get(r.k + "\n" + r.n) || byKey.get(r.k);
          if (it) out.push(it);
        }
        return out;
      };

      const rec = pick(opts && Array.isArray(opts.recent) ? opts.recent : recent());
      if (rec.length) {
        sections.unshift({ id: "recent", kind: "recent", nav: "recent", title: CPX.t("emm.g.recent"), items: rec });
        nav.unshift({ id: "recent", tip: CPX.t("emm.g.recent"), icon: "clock" });
      }
      const favorites = favList();
      const fav = pick(favorites);
      const folders = new Map();
      for (const row of favorites) {
        if (!row.folder) continue;
        if (!folders.has(row.folder)) folders.set(row.folder, []);
        folders.get(row.folder).push(row);
      }
      for (const [name, rows] of Array.from(folders).reverse()) {
        const items = pick(rows);
        if (!items.length) continue;
        const id = "fav:" + name;
        sections.unshift({ id, kind: "fav", nav: id, title: name, items });
        nav.unshift({ id, tip: name, icon: "emmStar", folder: true });
      }
      if (fav.length) {
        sections.unshift({ id: "fav", kind: "fav", nav: "fav", title: CPX.t("emm.g.fav"), items: fav });
        nav.unshift({ id: "fav", tip: CPX.t("emm.g.fav"), icon: "emmStar" });
      }

      const results = search(all, q);
      return { sections, nav, all, byKey, q, results, channelLoaded: !!c, globalLoaded: gLoaded, twitch: twSt.status };
    }

    const loadTwitch = (o) => TW.load(o);

    const CODE = { bttv: Object.create(null), ffz: Object.create(null) };
    for (const c of CPX.fx.CATALOG) if (!CODE[c.provider][c.effect]) CODE[c.provider][c.effect] = c.code;

    const BTTV_ORDER = CPX.fx.CATALOG.filter((c) => c.provider === "bttv").map((c) => c.effect);
    const FFZ_FREE = CPX.fx.CATALOG.filter((c) => c.provider === "ffz" && !c.requires).map((c) => c.effect);
    const PAID = CPX.fx.CATALOG.filter((c) => c.provider === "ffz" && c.requires).map((c) => c.effect);

    function fxState() {
      const m = me();
      const ffzSub = !!(m && m.login && CPX.emotes.ffzPaid(m.login));
      return {
        on: CPX.settings.get("emotes.effects") !== false,
        ffzSub,
        unlocked: ffzSub,
        bttv: provOn("bttv"),
        ffzOn: provOn("ffz"),
        ffzReady: !!CPX.emotes.ffzMod("ffzX", chId()),
      };
    }

    const fxSig = () => {
      const s = fxState();
      return [s.on, s.ffzSub, s.bttv, s.ffzOn, s.ffzReady].map(Number).join("");
    };

    const ffzHas = (code) => !!code && !!CPX.emotes.ffzMod(code, chId());

    function paidRow(e, st) {
      const f = CODE.ffz[e];
      if (!f) return null;
      if (st.unlocked && !ffzHas(f)) return null;
      return { effect: e, code: f, src: "ffz", group: "paid", locked: !st.unlocked };
    }

    function fxRows(it) {
      const st = fxState();
      const twitch = !!(it && it.p === "twitch");
      const rows = [];
      const seen = new Set();
      const put = (r) => r && !seen.has(r.effect) && (seen.add(r.effect), rows.push(r));

      for (const c of CPX.fx.CATALOG) {
        if (seen.has(c.effect)) continue;
        if (c.provider === "bttv") {
          if (!twitch && st.bttv) put({ effect: c.effect, code: c.code, src: "bttv", group: "bttv" });
        } else if (c.requires) put(paidRow(c.effect, st));
        else if (ffzHas(c.code)) put({ effect: c.effect, code: c.code, src: "ffz", group: "ffz" });
      }
      return rows;
    }

    function fxCatalog() {
      const st = fxState();
      const out = [];
      if (st.bttv)
        out.push({
          id: "bttv",
          rows: BTTV_ORDER.map((e) => ({ effect: e, code: CODE.bttv[e], src: "bttv", group: "bttv" })),
        });
      const free = FFZ_FREE.filter((e) => ffzHas(CODE.ffz[e])).map((e) => ({
        effect: e,
        code: CODE.ffz[e],
        src: "ffz",
        group: "ffz",
      }));
      if (free.length) out.push({ id: "ffz", rows: free });
      const paid = PAID.map((e) => paidRow(e, st)).filter(Boolean);
      if (paid.length) out.push({ id: "paid", rows: paid });
      return out;
    }

    function recipe(name, rows) {
      const bt = [];
      const post = [];
      for (const r of rows || []) {
        if (!r || !r.code || r.locked) continue;
        const to = r.src === "bttv" ? bt : post;
        if (!to.includes(r.code)) to.push(r.code);
      }
      return bt.concat([name], post).join(" ");
    }

    function fxPool() {
      const mdl = model({});
      const pick = (scope) => mdl.all.filter((it) => it.s === scope && !it.zw && !it.conflict && !(it.rec && it.rec.m));

      const plain = (a) => {
        const b = a.filter((it) => it.w > 0 && it.h > 0 && it.w / it.h >= 0.6 && it.w / it.h <= 1.8);
        return b.length >= 5 ? b : a;
      };
      const chan = plain(pick("channel"));
      const glob = plain(pick("global").concat(pick("personal")));
      return { third: chan.length ? chan : glob, twitch: pick("twitch") };
    }

    function fxPick(prev) {
      const p = fxPool();
      const rnd = (a) => {
        if (!a.length) return null;
        if (a.length === 1) return a[0];
        const alternatives = prev ? a.filter((it) => it.k !== prev.k) : a;
        const pool = alternatives.length ? alternatives : a;
        return pool[Math.floor(Math.random() * pool.length)];
      };
      const third = rnd(p.third);
      return { third, any: third || rnd(p.twitch) };
    }

    const maskOf = (effects) => (effects || []).reduce((m, e) => m | (CPX.fx.BITS[e] || 0), 0);

    function fxSize(aspect, effects, o) {
      let h = o.h;
      const m = maskOf(effects);
      let t = CPX.fx.targetSize(aspect * h, h, m);
      if (o.maxW && t.w > o.maxW) {
        h = (h * o.maxW) / t.w;
        t = CPX.fx.targetSize(aspect * h, h, m);
      }
      return { w: t.w, h: t.h, base: { w: aspect * h, h } };
    }

    function fxWrap(it, effects, o) {
      const wrap = document.createElement("span");
      wrap.className = "cpx-emm-em";
      const im = img(it, { className: "cpx-emm-em__img" });
      if (!im) {
        wrap.classList.add("cpx-emm-em--text");
        wrap.textContent = it.n;
        return wrap;
      }
      wrap.appendChild(im);
      const known = it.w > 0 && it.h > 0;
      const fx = Array.isArray(effects) ? effects : [];
      const go = (aspect) => {
        const s = fxSize(aspect, fx, o);

        wrap.style.width = Math.round(s.w) + "px";
        wrap.style.height = Math.round(s.h) + "px";
        im.style.width = Math.round(s.base.w) + "px";
        im.style.height = Math.round(s.base.h) + "px";
        if (!fx.length) return;
        CPX.safely("emote-menu:fx", () => {
          CPX.fx.apply(wrap, fx, { w: s.base.w, h: s.base.h });
          if (o.style) fxSync(wrap, o.style);
        });
      };
      const natural = () =>
        im.naturalWidth > 0 && im.naturalHeight > 0 ? im.naturalWidth / im.naturalHeight : known ? it.w / it.h : 1;
      go(known ? it.w / it.h : 1);

      if (!known || fx.includes("slide")) {
        if (im.complete && im.naturalWidth) go(natural());
        else im.addEventListener("load", () => go(natural()), { once: true });
      }
      return wrap;
    }

    let kfWarned = false;
    const kfWarn = (why) => kfWarned || ((kfWarned = true), log.warn("предпросмотр эффектов без движения:", why));
    function fxSync(wrap, style) {
      const names = String(wrap.style.getPropertyValue("--cpx-fx-an") || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "none");
      if (!names.length) return;
      const have = style.__cpxKf || (style.__cpxKf = new Set());
      const want = names.filter((n) => !have.has(n));
      if (!want.length) return;
      const src = document.getElementById("cpx-effects");
      const sheet = src && src.sheet;
      if (!style.sheet) return;
      if (!sheet) return kfWarn("нет листа #cpx-effects");
      for (const rule of sheet.cssRules) {
        if (rule.type !== 7 || !want.includes(rule.name) || have.has(rule.name)) continue;
        try {
          style.sheet.insertRule(rule.cssText, style.sheet.cssRules.length);
          have.add(rule.name);
        } catch (e) {
          CPX.report("emote-menu:kf", e);
        }
      }
      const lost = want.filter((n) => !have.has(n));
      if (lost.length) kfWarn("в #cpx-effects нет кадров " + lost.slice(0, 3).join(", "));
    }

    CPX.diag.add("emoteMenu", () => {
      const m = model({});
      return {
        sections: m.sections.map((s) => s.id + ":" + (s.items ? s.items.length : s.state)),
        all: m.all.length,
        recent: recent().length,
        fav: favList().length,
        twitch: m.twitch,
        fx: fxState(),
      };
    });

    return {
      model,
      size,
      learn,
      urls,
      stillUrls,
      img,
      recent,
      pushRecent,
      isFav,
      toggleFav,
      moveFavorite,
      setFolder,
      favList,
      search,
      FAV_MAX,
      askSelf,
      selfId,
      loadTwitch,
      PNAME,
      fx: {
        state: fxState,
        sig: fxSig,
        rows: fxRows,
        catalog: fxCatalog,
        recipe,
        pool: fxPool,
        pick: fxPick,
        wrap: fxWrap,
        sync: fxSync,
        size: fxSize,
        mask: maskOf,
      },
    };
  })();
}
