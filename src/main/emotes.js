export default function mainEmotes(CPX) {
  CPX.emotes = (() => {
    const log = CPX.log("emotes");
    const ev = new CPX.Emitter();
    const ONLY_STV = CPX.world === "kick";
    const PROV = ONLY_STV ? ["stv"] : ["stv", "bttv", "ffz"];
    const ID_RE = /^(kick:)?\d{1,20}$/;

    const own = (d) =>
      ONLY_STV && d ? Object.assign({}, d, { bttv: [], ffz: [], ffzMods: [], ffzPaid: [], ffzBadges: null }) : d;
    const SETTING = { stv: "emotes.stv", bttv: "emotes.bttv", ffz: "emotes.ffz" };
    const NAME = { stv: "7tv", bttv: "bttv", ffz: "ffz" };
    const on = (p) => CPX.settings.get(SETTING[p]) !== false;

    const G = {
      v: -1,
      stv: new Map(),
      bttv: new Map(),
      ffz: new Map(),
      ffzMods: new Map(),
      merged: new Map(),
      ffzPaid: new Set(),
      loading: null,
    };
    const channels = new Map();
    const PARTNER_MS = 10 * 60000;

    const toMap = (list) => {
      const m = new Map();
      for (const r of list || []) if (r && r.n) m.set(r.n, r);
      return m;
    };

    function merge(src) {
      const m = new Map();
      for (const p of PROV) if (on(p)) for (const [n, r] of src[p]) m.set(n, r);
      return m;
    }

    function urls(rec) {
      if (rec._u) return rec._u;
      let u;
      if (rec.p === "7tv") {
        const base = rec.hu || "https://cdn.7tv.app/emote/" + rec.i;
        const x = rec.x || 4;
        const f = (s) => base + "/" + Math.min(s, x) + "x.webp";
        u = { 1: f(1), 2: f(2), 4: f(4) };
      } else if (rec.p === "bttv") {
        const base = "https://cdn.betterttv.net/emote/" + rec.i + "/";
        u = { 1: base + "1x.webp", 2: base + "2x.webp", 4: base + "3x.webp" };
      } else {
        u = rec.u || {};
      }
      const safe = { 1: CPX.safe.imgUrl(u[1]), 2: CPX.safe.imgUrl(u[2]), 4: CPX.safe.imgUrl(u[4]) };
      if (!safe[2]) safe[2] = safe[1];
      if (!safe[4]) safe[4] = safe[2];
      rec._u = safe;
      return safe;
    }

    function token(rec, scope) {
      return {
        kind: "emote",
        provider: NAME[rec.p] || rec.p,
        id: rec.i,
        name: rec.n,
        urls: urls(rec),
        w: rec.w || 0,
        h: rec.h || 0,
        zeroWidth: !!rec.z,
        animated: !!rec.a,
        ownerName: rec.o || "",
        baseName: rec.b || "",
        scope,
        modifierFlags: rec.m || 0,
      };
    }

    const sigOf = (d) =>
      [d.v, (d.stv || []).length, (d.bttv || []).length, (d.ffz || []).length, (d.ffzMods || []).length].join("|");

    function applyGlobal(d) {
      if (!d || typeof d !== "object") return;
      d = own(d);
      const sig = sigOf(d);
      if (sig === G.sig) return;
      G.sig = sig;
      G.v = d.v;
      G.stv = toMap(d.stv);
      G.bttv = toMap(d.bttv);
      G.ffz = toMap(d.ffz);
      G.ffzMods = toMap(d.ffzMods);
      G.ffzPaid = new Set(d.ffzPaid || []);
      G.merged = merge(G);
      ev.emit("change", null);
      CPX.line.refresh({ body: true });
    }

    function loadGlobal() {
      if (G.loading) return G.loading;
      G.loading = CPX.bg
        .call("emotes.global", null, { timeout: 60000 })
        .then(applyGlobal)
        .catch((e) => log.warn("глобальные смайлики не получены:", e.message))
        .finally(() => (G.loading = null));
      return G.loading;
    }

    function entry(id) {
      let c = channels.get(id);
      if (!c) {
        c = {
          id,
          login: "",
          v: -1,
          stv: new Map(),
          bttv: new Map(),
          ffz: new Map(),
          ffzMods: new Map(),
          merged: new Map(),
          ffzBadges: null,
          loaded: false,
          loading: null,
          tries: 0,
          sub: false,
          seen: 0,
        };
        channels.set(id, c);

        if (channels.size > 16) {
          const cur = CPX.chat.state && CPX.chat.state.channelId;
          const pick = (free) => [...channels.values()].find((x) => x.id !== id && x.id !== cur && (!free || !x.sub));
          const out = pick(true) || pick(false);
          if (out) channels.delete(out.id);
        }
      }
      return c;
    }

    function applyChannel(d) {
      if (!d || !d.id) return;
      d = own(d);
      const c = entry(String(d.id));
      const sig = sigOf(d);
      c.ffzBadges = d.ffzBadges || null;
      if (c.loaded && sig === c.sig) return;
      c.sig = sig;
      c.login = d.login || c.login;
      c.v = d.v;
      c.stv = toMap(d.stv);
      c.bttv = toMap(d.bttv);
      c.ffz = toMap(d.ffz);
      c.ffzMods = toMap(d.ffzMods);
      c.merged = merge(c);
      c.loaded = true;
      ev.emit("change", c.id);
      CPX.line.refresh({ channelId: c.id, body: true });
    }

    function loadChannel(id, login) {
      if (!ID_RE.test(String(id || ""))) return null;
      const c = entry(String(id));
      if (login && !c.login) c.login = login;
      if (c.loading) return c.loading;
      c.sub = true;
      c.loading = CPX.bg
        .call("emotes.channel", { id: c.id, login: c.login }, { timeout: 60000 })
        .then((d) => {
          c.loading = null;
          applyChannel(d);
        })
        .catch((e) => {
          log.warn("смайлики канала не получены:", c.id, e.message);
          c.sub = false;

          if (c.tries++ < 5) setTimeout(() => ((c.loading = null), loadChannel(c.id)), 15000 * c.tries);
          return new Promise(() => {});
        });
      return c.loading;
    }

    const curId = () => (CPX.chat.state && CPX.chat.state.channelId) || "";

    function channel(id, login) {
      if (!id) return null;
      id = String(id);
      let c = channels.get(id);
      if (!c) {
        loadChannel(id, login);
        c = channels.get(id);
      } else if (!c.sub && !c.loading) loadChannel(id, login);
      if (c && id !== curId()) c.seen = Date.now();
      return c && c.loaded ? c : null;
    }

    function wantedIds() {
      const cur = curId();
      const now = Date.now();
      const out = cur ? [cur] : [];
      for (const c of channels.values()) if (c.id !== cur && c.seen && now - c.seen < PARTNER_MS) out.push(c.id);
      return out.slice(0, 12);
    }

    function keep() {
      const ids = wantedIds();
      const want = new Set(ids);
      const drop = [...channels.values()].filter((c) => c.sub && !want.has(c.id));
      if (!drop.length) return;
      for (const c of drop) c.sub = false;

      CPX.bg.call("emotes.keep", { ids }).catch(() => drop.forEach((c) => (c.sub = true)));
    }

    const chId = (ctx) => (ctx && ctx.channelId) || (CPX.chat.state && CPX.chat.state.channelId) || "";

    CPX.tokens.addResolver(20, (word, ctx) => {
      const c = channel(chId(ctx));
      const r = c && c.merged.get(word);
      return r ? token(r, "channel") : null;
    });

    CPX.tokens.addResolver(30, (word) => {
      const r = G.merged.get(word);
      return r ? token(r, "global") : null;
    });

    CPX.bg.on("emotes.global", CPX.guard("emotes:global", applyGlobal));
    CPX.bg.on("emotes.channel", CPX.guard("emotes:channel", applyChannel));

    CPX.bg.on("bridge:bg", (d) => {
      if (!d || !d.up) return;
      loadGlobal();
      const want = new Set(wantedIds());
      for (const c of channels.values()) {
        c.sub = false;
        c.loading = null;
        if (want.has(c.id)) loadChannel(c.id);
      }
    });

    CPX.settings.onAny((ch) => {
      if (!PROV.some((p) => SETTING[p] in ch)) return;
      G.merged = merge(G);
      for (const c of channels.values()) c.merged = merge(c);
      ev.emit("change", null);
      CPX.line.refresh({ body: true });
    });

    CPX.boot.add(
      "emotes",
      () => {
        loadGlobal();
        const attach = (s) => {
          if (s) loadChannel(s.channelId, s.login);
          keep();
        };
        CPX.chat.on("attach", attach);
        CPX.chat.on("detach", () => keep());
        attach(CPX.chat.state);

        setInterval(CPX.guard("emotes:keep", keep), 60000);
      },
      50,
    );

    CPX.diag.add("emotes", () => ({
      global: {
        v: G.v,
        stv: G.stv.size,
        bttv: G.bttv.size,
        ffz: G.ffz.size,
        ffzMods: G.ffzMods.size,
        merged: G.merged.size,
        ffzPaid: G.ffzPaid.size,
      },
      channels: [...channels.values()].map((c) => ({
        id: c.id,
        login: c.login,
        loaded: c.loaded,
        sub: c.sub,
        stv: c.stv.size,
        bttv: c.bttv.size,
        ffz: c.ffz.size,
        ffzMods: c.ffzMods.size,
        merged: c.merged.size,
      })),
    }));

    return {
      token,
      urls,

      channel,
      load: loadChannel,
      global: () => G,

      ffzMod(word, channelId) {
        if (!on("ffz")) return null;
        const c = channelId && channels.get(String(channelId));
        return (c && c.ffzMods.get(word)) || G.ffzMods.get(word) || null;
      },
      ffzPaid: (login) => G.ffzPaid.has(String(login || "").toLowerCase()),

      ffzBadges(channelId) {
        const c = channelId && channels.get(String(channelId));
        return (c && c.ffzBadges) || null;
      },

      bttvCode: (word) => (on("bttv") && G.bttv.get(word)) || null,

      list(channelId) {
        const out = new Map();
        for (const [n, r] of G.merged) out.set(n, { rec: r, scope: "global" });
        const c = channelId && channels.get(String(channelId));
        if (c) for (const [n, r] of c.merged) out.set(n, { rec: r, scope: "channel" });
        return out;
      },
      on: (name, fn) => ev.on(name, fn),
    };
  })();
}
