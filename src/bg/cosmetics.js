export default function bgCosmetics(CPX) {
  CPX.cosm = (() => {
    const P = CPX.emoteParse;
    const net = CPX.net;
    const ev = new CPX.Emitter();
    const GQL = "https://7tv.io/v3/gql";
    const REST = "https://7tv.io/v3/";
    const SUB_ROLE = "01F37R3RFR0000K96678WEQT01";
    const SET_PERSONAL = 4;
    const SET_COMMERCIAL = 8;
    const USER_TTL = 30 * 60000;
    const ID_RE = /^(kick:)?\d{1,20}$/;
    const OID_RE = /^[A-Za-z0-9]{1,40}$/;

    const users = new CPX.LRU(30000);
    const asked = new CPX.LRU(30000);
    const paints = new CPX.LRU(3000);
    const badges = new CPX.LRU(1000);
    const sets = new CPX.LRU(800);
    const sources = [];
    const st = { gqlUsers: 0, gqlCosm: 0, restSets: 0, events: 0, lookFails: 0, unknown: 0, tooComplex: 0 };

    const stvOn = () =>
      CPX.settings.get("emotes.paints") !== false ||
      CPX.settings.get("emotes.badges.stv") !== false ||
      CPX.settings.get("emotes.stv") !== false;
    const usable = (flags) => ((+flags || 0) & (SET_PERSONAL | SET_COMMERCIAL)) !== 0;

    const rgba = (c) => (c == null || !Number.isFinite(+c) ? null : +c >>> 0);
    function layer(g) {
      if (!g || typeof g !== "object") return null;
      const fn = ["LINEAR_GRADIENT", "RADIAL_GRADIENT", "URL"].includes(g.function) ? g.function : "LINEAR_GRADIENT";
      const out = { fn, angle: +g.angle || 0, shape: g.shape === "ellipse" ? "ellipse" : "circle", repeat: !!g.repeat };
      if (fn === "URL") out.img = typeof g.image_url === "string" ? g.image_url.slice(0, 500) : "";
      out.stops = (Array.isArray(g.stops) ? g.stops : [])
        .slice(0, 32)
        .map((s) => [Math.min(1, Math.max(0, +s.at || 0)), rgba(s.color)])
        .filter((s) => s[1] != null);
      if (Array.isArray(g.at) && g.at.length === 2) out.at = [+g.at[0] || 0, +g.at[1] || 0];

      const size = Array.isArray(g.size) ? g.size : g.canvas_size;
      if (Array.isArray(size) && size.length === 2) out.size = [+size[0] || 1, +size[1] || 1];
      if (typeof g.canvas_repeat === "string" && /^[a-z-]{0,20}$/.test(g.canvas_repeat)) out.rep = g.canvas_repeat;
      return out;
    }
    function normPaint(d) {
      if (!d || !d.id) return null;
      const layers = (Array.isArray(d.gradients) && d.gradients.length ? d.gradients : [d])
        .slice(0, 6)
        .map(layer)
        .filter(Boolean);
      return {
        id: String(d.id).slice(0, 40),
        name: String(d.name || "").slice(0, 60),
        color: rgba(d.color),
        layers,
        shadows: (Array.isArray(d.shadows) ? d.shadows : [])
          .slice(0, 4)
          .map((s) => [+s.x_offset || 0, +s.y_offset || 0, Math.max(0, +s.radius || 0), rgba(s.color)])
          .filter((s) => s[3] != null),
      };
    }
    function normBadge(d) {
      if (!d || !d.id) return null;
      const host = d.host || {};
      let base = String(host.url || "");
      if (!base) return null;
      if (base.startsWith("//")) base = "https:" + base;
      const files = (host.files || []).filter((f) => f && (!f.format || f.format === "WEBP")).map((f) => f.name);

      const pick = (...names) =>
        base + "/" + (files.length ? names.find((n) => files.includes(n)) || "1x.webp" : names[0]);
      return {
        id: String(d.id).slice(0, 40),
        title: String(d.tooltip || d.name || "7TV").slice(0, 80),
        u: { 1: pick("1x.webp"), 2: pick("2x.webp", "1x.webp"), 4: pick("4x.webp", "3x.webp", "2x.webp", "1x.webp") },
      };
    }

    const dirty = {
      users: new Set(),
      paints: new Set(),
      badges: new Set(),
      sets: new Set(),
      done: new Set(),
      forget: new Set(),
    };
    const setVer = (id) => {
      const s = sets.get(id);
      return s ? s.v : "";
    };
    const flushSoon = CPX.debounce(CPX.guard("cosm:flush", flush), 250);
    function mark(kind, id) {
      dirty[kind].add(id);
      flushSoon();
    }

    function userOut(id, channelId, out) {
      const rec = users.get(id);
      const u = { p: null, b: null, s: [], x: [] };
      if (rec) {
        u.p = rec.p || null;
        u.b = rec.b || null;
        u.s = rec.s || [];
      } else if (stvOn()) u.q = 1;
      for (const src of id.startsWith("kick:") ? [] : sources) {
        try {
          for (const k of src.keys(id, channelId) || []) {
            u.x.push(k);
            if (out && !out.xdefs[k]) {
              const d = src.def(k);
              if (d) out.xdefs[k] = d;
            }
          }
        } catch (e) {
          CPX.report("cosm:source:" + src.name, e);
        }
      }
      if (out) {
        if (u.p && paints.has(u.p)) out.paints[u.p] = paints.get(u.p);
        if (u.b && badges.has(u.b)) out.badges[u.b] = badges.get(u.b);
        for (const s of u.s) if (setVer(s)) out.setV[s] = setVer(s);
      }
      return u;
    }

    function flush() {
      if (
        !dirty.users.size &&
        !dirty.paints.size &&
        !dirty.badges.size &&
        !dirty.sets.size &&
        !dirty.done.size &&
        !dirty.forget.size
      )
        return;
      const out = { users: {}, paints: {}, badges: {}, setV: {}, xdefs: {} };
      for (const id of dirty.users) {
        const ch = asked.map.get(id);
        out.users[id] = userOut(id, typeof ch === "string" ? ch : null, out);
      }
      for (const id of dirty.paints) if (paints.has(id)) out.paints[id] = paints.get(id);
      for (const id of dirty.badges) if (badges.has(id)) out.badges[id] = badges.get(id);
      for (const id of dirty.sets) if (setVer(id)) out.setV[id] = setVer(id);
      const done = [...dirty.done].filter((id) => !dirty.users.has(id));
      if (done.length) out.done = done;
      const forget = [...dirty.forget].filter((id) => !dirty.users.has(id) && !users.has(id));
      if (forget.length) out.forget = forget;
      for (const k in dirty) dirty[k].clear();
      CPX.router.broadcast("cosm.update", out);
    }

    const defWant = new Set();
    const defFails = new Map();
    let defBusy = false;
    let defNextAt = 0;
    const defBo = new net.Backoff();
    let defT = 0;
    const defSoon = CPX.debounce(() => defBatch(), 300);

    function needDef(id) {
      if (!id || !OID_RE.test(id) || paints.has(id) || badges.has(id)) return;
      defWant.add(id);
      defSoon();
    }
    async function defBatch() {
      if (defBusy || !defWant.size) return;
      const wait = defNextAt - Date.now();
      if (wait > 0) {
        if (!defT) defT = setTimeout(() => ((defT = 0), defBatch()), wait);
        return;
      }
      defBusy = true;
      const ids = [...defWant].slice(0, 50);
      ids.forEach((i) => defWant.delete(i));
      const q =
        "{cosmetics(list:[" +
        ids.map((i) => JSON.stringify(i)).join(",") +
        "]){paints{id name function color angle shape image_url repeat stops{at color} gradients{function canvas_repeat canvas_size at stops{at color} image_url shape angle repeat} shadows{x_offset y_offset radius color}} badges{id name tooltip host{url files{name format}}}}}";
      st.gqlCosm++;
      const r = await net.fetchJSON(GQL, {
        method: "POST",
        body: { query: q },
        timeout: 15000,
        retries: 0,
        full: true,
      });
      defBusy = false;
      const d = r.ok ? r.data : null;
      const c = d && d.data && d.data.cosmetics;
      if (!c) {
        for (const i of ids) {
          const n = (defFails.get(i) || 0) + 1;
          defFails.set(i, n);
          if (n <= 3) defWant.add(i);
        }
        if (defFails.size > 2000) defFails.clear();
      }
      if (c) {
        for (const p of c.paints || []) {
          const n = normPaint(p);
          if (n) {
            paints.set(n.id, n);
            mark("paints", n.id);
          }
        }
        for (const b of c.badges || []) {
          const n = normBadge(b);
          if (n) {
            badges.set(n.id, n);
            mark("badges", n.id);
          }
        }
      }
      if (c) defBo.ok();
      else defBo.fail(r);
      defNextAt = c ? Date.now() + 300 : defBo.until;
      if (defWant.size) defBatch();
    }

    const setQueue = [];
    const setFails = new Map();
    const setBo = new net.Backoff();
    let setBusy = false;
    let setT = 0;
    function needSet(id) {
      if (!id || !OID_RE.test(id) || setQueue.includes(id)) return;

      const cur = sets.get(id);
      if (cur === null || (cur && !(cur.ev && !cur.m.size))) return;
      setQueue.push(id);
      if (setQueue.length > 200) setQueue.shift();
      pumpSets();
    }
    async function pumpSets() {
      if (setBusy || !setQueue.length) return;

      if (!setBo.ready()) {
        if (!setT) setT = setTimeout(() => ((setT = 0), pumpSets()), setBo.left() + 50);
        return;
      }
      setBusy = true;
      const id = setQueue.shift();
      st.restSets++;
      const r = await net.fetchJSON(REST + "emote-sets/" + id, {
        timeout: 15000,
        missingOk: true,
        retries: 0,
        full: true,
      });
      const d = r.ok ? r.data : null;
      if (d) setBo.ok();
      else setBo.fail(r);
      if (d && d.id) {
        if (d.flags != null && !usable(d.flags)) sets.set(id, null);
        else {
          const personal = ((+d.flags || 0) & 4) === 4;
          const m = P.toMap((d.emotes || []).map((x) => P.stv(x, { personal })));
          const v = P.sig(m);
          const was = sets.get(id);

          sets.set(id, { m, v, n: String(d.name || "").slice(0, 80), f: +d.flags || 0 });
          if (!was || was.v !== v) mark("sets", id);
        }
      } else if (d) sets.set(id, null);
      else {
        const n = (setFails.get(id) || 0) + 1;
        setFails.set(id, n);
        if (n <= 3) setQueue.push(id);
        if (setFails.size > 1000) setFails.clear();
      }
      setBusy = false;
      if (setQueue.length && !setT) setT = setTimeout(() => ((setT = 0), pumpSets()), d ? 250 : setBo.left() + 50);
    }

    function userRec(id) {
      let r = users.get(id);
      if (!r) {
        r = { p: null, b: null, s: [], at: 0, ev: 0 };
        users.set(id, r);
      }
      return r;
    }

    const lookQ = [];
    const lookSet = new Set();
    let lookT = 0;
    let lookBusy = false;
    let lastBatch = 0;
    const lookBo = new net.Backoff();
    const later = new CPX.LRU(5000);
    const LATER_MS = 60000;
    let batchSize = 40;
    const PROBE = 50;

    function forget(id) {
      lookSet.delete(id);
      mark("forget", id);
    }
    function needUser(id) {
      if (!stvOn() || !ID_RE.test(id) || lookSet.has(id)) return;
      const r = users.get(id);
      if (r && Date.now() - r.at < USER_TTL) return;
      const t = later.get(id);
      if ((t && Date.now() < t) || (!lookBo.ready() && lookQ.length >= PROBE)) return forget(id);
      lookSet.add(id);
      lookQ.push(id);
      if (lookQ.length > 3000) forget(lookQ.shift());
      scheduleLook();
    }
    function scheduleLook() {
      if (lookT || lookBusy || !lookQ.length) return;

      const gap = Math.max(0, lastBatch + 1500 - Date.now(), lookBo.left());
      lookT = setTimeout(
        () => {
          lookT = 0;
          lookBatch();
        },
        Math.max(gap, lookQ.length >= batchSize ? 0 : 3000),
      );
    }
    async function lookBatch() {
      const ids = lookQ.splice(0, batchSize);
      if (!ids.length) return;
      lookBusy = true;
      lastBatch = Date.now();
      const q =
        "{" +
        ids
          .map((t, i) => {
            const [platform, id] = t.startsWith("kick:") ? ["KICK", t.slice(5)] : ["TWITCH", t];
            return (
              "a" +
              i +
              ":userByConnection(platform:" +
              platform +
              ',id:"' +
              id +
              '"){style{paint_id badge_id} roles emote_sets(entitled:true){id flags}}'
            );
          })
          .join(" ") +
        "}";
      st.gqlUsers++;
      const res = await net.fetchJSON(GQL, {
        method: "POST",
        body: { query: q },
        timeout: 15000,
        retries: 0,
        full: true,
      });
      lookBusy = false;
      const data = res.ok && res.data && typeof res.data.data === "object" ? res.data.data : null;
      const errs = res.ok && res.data && Array.isArray(res.data.errors) ? res.data.errors : [];
      if (!data && ids.length > 1 && errs.some((e) => /too complex/i.test(String((e && e.message) || "")))) {
        CPX.report("cosm:too-complex", new Error("7TV: Query is too complex (пачка " + ids.length + ")"));
        st.tooComplex++;
        batchSize = Math.max(1, Math.min(batchSize, Math.floor(ids.length / 2)));
        lookQ.unshift(...ids);
        scheduleLook();
        return;
      }
      if (!data) {
        lookBo.fail(res);
        st.lookFails++;
        for (const t of ids) forget(t);
        while (lookQ.length > PROBE) forget(lookQ.pop());
        scheduleLook();
        return;
      }
      lookBo.ok();
      ids.forEach((t, i) => {
        lookSet.delete(t);

        if (!Object.hasOwn(data, "a" + i)) {
          later.set(t, Date.now() + LATER_MS);
          st.unknown++;
          mark("forget", t);
          return;
        }
        const u = data["a" + i] || {};
        const style = u.style || {};
        const r = userRec(t);
        const fresh = r.ev && Date.now() - r.ev < 10 * 60000;
        const before = JSON.stringify([r.p, r.b, r.s]);
        if (!fresh) {
          r.p = typeof style.paint_id === "string" && OID_RE.test(style.paint_id) ? style.paint_id : null;
          r.b = typeof style.badge_id === "string" && OID_RE.test(style.badge_id) ? style.badge_id : null;
        }
        if ((u.roles || []).includes(SUB_ROLE)) {
          const s = (u.emote_sets || []).filter((x) => x && usable(x.flags) && OID_RE.test(x.id)).map((x) => x.id);
          r.s = [...new Set(r.s.concat(s))].slice(0, 8);
        }
        r.at = Date.now();
        if (r.p) needDef(r.p);
        if (r.b) needDef(r.b);
        for (const s of r.s) needSet(s);

        if (before !== JSON.stringify([r.p, r.b, r.s])) mark("users", t);
        else if (asked.has(t)) mark("done", t);
      });
      scheduleLook();
    }

    function keysOf(u) {
      const out = [];
      for (const x of (u && u.connections) || []) {
        if (!x || !/^\d{1,20}$/.test(String(x.id))) continue;
        if (x.platform === "TWITCH") out.push(String(x.id));
        else if (x.platform === "KICK") out.push("kick:" + x.id);
      }
      return out;
    }

    function onDispatch(type, body) {
      st.events++;
      const o = (body && body.object) || {};
      if (type === "cosmetic.create") {
        if (o.kind === "PAINT" && o.data) {
          const n = normPaint(o.data);
          if (n) {
            paints.set(n.id, n);
            mark("paints", n.id);
          }
        } else if (o.kind === "BADGE" && o.data) {
          const n = normBadge(o.data);
          if (n) {
            badges.set(n.id, n);
            mark("badges", n.id);
          }
        }
      } else if (type === "entitlement.create" || type === "entitlement.delete") {
        const keys = keysOf(o.user);
        const ref = String(o.ref_id || "");
        if (!keys.length || !OID_RE.test(ref) || !["PAINT", "BADGE", "EMOTE_SET"].includes(o.kind)) return;
        const on = type === "entitlement.create";
        for (const tid of keys) {
          const r = userRec(tid);
          if (o.kind === "PAINT") r.p = on ? ref : r.p === ref ? null : r.p;
          else if (o.kind === "BADGE") r.b = on ? ref : r.b === ref ? null : r.b;
          else r.s = on ? [...new Set(r.s.concat(ref))].slice(0, 8) : r.s.filter((x) => x !== ref);
          r.ev = Date.now();
          if (!r.at) r.at = Date.now();
          mark("users", tid);
        }
        if (on && o.kind === "EMOTE_SET") needSet(ref);
        if (on && (o.kind === "PAINT" || o.kind === "BADGE")) needDef(ref);
      } else if (type === "entitlement.reset") {
        if (o.kind !== "BADGE") return;
        const ref = String(o.ref_id || "");
        if (o.data && o.data.host) {
          const n = normBadge(Object.assign({ id: ref }, o.data));
          if (n && JSON.stringify(badges.get(n.id) || null) !== JSON.stringify(n)) {
            badges.set(n.id, n);
            mark("badges", n.id);
          }
        }
        if (!OID_RE.test(ref)) return;
        let any = false;
        for (const tid of keysOf(o.user)) {
          const r = userRec(tid);
          if (r.b === ref) continue;
          r.b = ref;
          r.ev = Date.now();
          if (!r.at) r.at = Date.now();
          mark("users", tid);
          any = true;
        }
        if (any) needDef(ref);
      } else if (type === "emote_set.create") {
        if (o.id && OID_RE.test(o.id) && usable(o.flags) && !sets.get(o.id))
          sets.set(o.id, { m: new Map(), v: "", ev: 1, n: String(o.name || "").slice(0, 80), f: +o.flags || 0 });
      } else if (type === "emote_set.update") {
        const s = body && body.id && sets.get(body.id);
        if (!s) return;
        const res = P.applyStvChanges(s.m, body);
        if (res.changed) {
          s.v = P.sig(s.m);
          mark("sets", body.id);
        }
        if (res.reload) {
          sets.delete(body.id);
          needSet(body.id);
        }
      }
    }

    CPX.stvEvents.on("dispatch", CPX.guard("cosm:dispatch", onDispatch));

    CPX.router.handle(
      "cosm.users",
      (p) => {
        const ids = (Array.isArray(p.ids) ? p.ids : [])
          .slice(0, 200)
          .map(String)
          .filter((x) => ID_RE.test(x));
        const channelId = ID_RE.test(String(p.channelId || "")) ? String(p.channelId) : null;
        const out = { users: {}, paints: {}, badges: {}, setV: {}, xdefs: {} };
        for (const id of ids) {
          asked.set(id, channelId || 1);
          needUser(id);
          const u = userOut(id, channelId, out);
          if (u.p && !out.paints[u.p]) needDef(u.p);
          if (u.b && !out.badges[u.b]) needDef(u.b);
          for (const s of u.s) if (!out.setV[s]) needSet(s);
          out.users[id] = u;
        }
        return out;
      },
      { page: true },
    );

    CPX.router.handle(
      "cosm.sets",
      (p) => {
        const out = { sets: {} };
        for (const id of (Array.isArray(p.ids) ? p.ids : []).slice(0, 50).map(String)) {
          if (!OID_RE.test(id)) continue;
          const s = sets.get(id);
          if (s && s.v) out.sets[id] = { v: s.v, list: [...s.m.values()], n: s.n || "", f: s.f || 0 };
          else if (s === undefined) needSet(id);
        }
        return out;
      },
      { page: true },
    );

    CPX.settings.on((applied) => {
      if (["emotes.paints", "emotes.badges.stv", "emotes.stv"].some((k) => applied[k] === true)) {
        for (const id of [...asked.map.keys()].slice(-500)) needUser(id);
      }
    });

    CPX.diag.add("cosm", () => ({
      users: users.size,
      withPaint: [...users.map.values()].filter((r) => r.p).length,
      withBadge: [...users.map.values()].filter((r) => r.b).length,
      withSets: [...users.map.values()].filter((r) => r.s.length).length,
      paints: paints.size,
      badges: badges.size,
      sets: sets.size,
      asked: asked.size,
      queue: lookQ.length,
      stats: Object.assign({}, st),
    }));

    return {
      ev,
      addSource(src) {
        sources.push(src);
      },

      sourceChanged() {
        for (const [id, ch] of asked.map) {
          for (const src of sources) {
            let ks = null;
            try {
              ks = src.keys(id, typeof ch === "string" ? ch : null);
            } catch (_) {}
            if (ks && ks.length) {
              mark("users", id);
              break;
            }
          }
        }
        flushSoon();
      },
      user: (id) => users.get(String(id)) || null,

      paint: (id) => paints.get(id) || null,
      badge: (id) => badges.get(id) || null,
    };
  })();
}
