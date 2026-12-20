export default function mainCosmetics(CPX) {
  CPX.cosm = (() => {
    const log = CPX.log("cosm");
    const ev = new CPX.Emitter();
    const ID_RE = /^(kick:)?\d{1,20}$/;
    const users = new CPX.LRU(8000);
    const paints7 = new CPX.LRU(2000);
    const badges7 = new CPX.LRU(800);
    const sets = new CPX.LRU(600);
    const xdefs = new Map();
    const personalCache = new CPX.LRU(2000);

    const pending = new Map();
    const inflight = new Set();
    let flushT = 0;

    function need(id, channelId) {
      if (inflight.has(id) || pending.has(id)) return;
      pending.set(id, channelId || "");
      if (!flushT) flushT = setTimeout(flush, 120);
    }

    function flush() {
      flushT = 0;
      if (!pending.size) return;

      const byCh = new Map();
      for (const [id, ch] of pending) {
        if (!byCh.has(ch)) byCh.set(ch, []);
        byCh.get(ch).push(id);
      }
      pending.clear();
      for (const [ch, all] of byCh) {
        for (let i = 0; i < all.length; i += 200) {
          const ids = all.slice(i, i + 200);
          ids.forEach((x) => inflight.add(x));
          CPX.bg
            .call("cosm.users", { ids, channelId: ch || null }, { timeout: 30000 })
            .then((d) => apply(d))
            .catch((e) => log.debug("cosm.users:", e.message))
            .finally(() => ids.forEach((x) => inflight.delete(x)));
        }
      }
    }

    const setWant = new Map();
    const setBusy = new Set();
    let setT = 0;
    function needSet(id, v) {
      if (!v || setBusy.has(id)) return;
      const have = sets.get(id);
      if (have && have.v === v) return;
      setWant.set(id, v);
      if (!setT) setT = setTimeout(fetchSets, 50);
    }
    function fetchSets() {
      setT = 0;
      const ids = [...setWant.keys()].slice(0, 50);
      ids.forEach((id) => {
        setWant.delete(id);
        setBusy.add(id);
      });
      if (setWant.size) setT = setTimeout(fetchSets, 50);
      if (!ids.length) return;
      CPX.bg
        .call("cosm.sets", { ids }, { timeout: 30000 })
        .then((d) => applySets(d && d.sets))
        .catch((e) => log.debug("cosm.sets:", e.message))
        .finally(() => ids.forEach((id) => setBusy.delete(id)));
    }
    function applySets(got) {
      if (!got || typeof got !== "object") return;
      const fresh = new Set();
      const edited = new Set();
      for (const id in got) {
        const x = got[id];
        if (!x || !x.v || !Array.isArray(x.list)) continue;
        const have = sets.get(id);
        if (have && have.v === x.v) continue;
        sets.set(id, { v: x.v, m: toMap(x.list), n: typeof x.n === "string" ? x.n.slice(0, 80) : "", f: +x.f || 0 });
        (have ? edited : fresh).add(id);
      }
      if (!fresh.size && !edited.size) return;
      for (const [uid, u] of users.map) {
        if (!u.s || !u.s.length) continue;
        const hitEdit = u.s.some((x) => edited.has(x));
        const hitFresh = u.s.some((x) => fresh.has(x));
        if (!hitEdit && !hitFresh) continue;
        personalCache.delete(uid);

        if (hitEdit || wordsHit(uid)) refreshUser(uid, true);
      }
    }

    const waitWords = new Map();

    const complete = (u) => !!u && !u.q && (!u.s || !u.s.length || u.s.every((x) => sets.map.has(x)));
    function rememberWord(id, word) {
      let w = waitWords.get(id);
      if (!w) {
        if (waitWords.size >= 2000) waitWords.delete(waitWords.keys().next().value);
        w = new Set();
        waitWords.set(id, w);
      }
      if (w.size < 100) w.add(word);
    }

    function wordsHit(id) {
      const w = waitWords.get(id);
      const m = personal(id);
      let hit = false;
      if (w && m) for (const x of w) if (m.has(x)) hit = true;
      if (complete(users.map.get(id))) waitWords.delete(id);
      return hit;
    }

    const toMap = (list) => {
      const m = new Map();
      for (const r of list || []) if (r && r.n) m.set(r.n, r);
      return m;
    };

    const decoSig = (u) => (u ? [u.p, u.b, (u.x || []).join(",")].join("|") : "");

    function personalSig(u) {
      if (!u || !u.s || !u.s.length) return "";
      let out = "";
      for (const s of u.s) {
        const x = sets.map.get(s);
        if (x) out += s + "@" + x.v + ",";
      }
      return out;
    }
    const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

    const toRefresh = new Map();
    let refreshQueued = false;
    function refreshUser(id, body) {
      toRefresh.set(id, toRefresh.get(id) || !!body);
      if (refreshQueued) return;
      refreshQueued = true;
      requestAnimationFrame(() => {
        refreshQueued = false;
        const list = [...toRefresh];
        toRefresh.clear();
        for (const [uid, b] of list) CPX.line.refresh(b ? { userId: uid, body: true } : { userId: uid });
        ev.emit(
          "change",
          list.map((x) => x[0]),
        );
      });
    }

    function apply(d) {
      if (!d || typeof d !== "object") return;

      const newPaints = new Set();
      const newBadges = new Set();
      for (const id in d.paints || {}) {
        if (same(paints7.get(id), d.paints[id])) continue;
        paints7.set(id, d.paints[id]);
        newPaints.add(id);
      }
      for (const id in d.badges || {}) {
        if (same(badges7.get(id), d.badges[id])) continue;
        badges7.set(id, d.badges[id]);
        newBadges.add(id);
      }
      for (const k in d.xdefs || {}) xdefs.set(k, d.xdefs[k]);
      const setV = d.setV && typeof d.setV === "object" ? d.setV : {};

      for (const id of Array.isArray(d.done) ? d.done : []) {
        const u = users.map.get(String(id));
        if (!u || !u.q) continue;
        const n = Object.assign({}, u);
        delete n.q;
        users.map.set(String(id), n);
        if (complete(n)) waitWords.delete(String(id));
      }

      for (const id of Array.isArray(d.forget) ? d.forget : []) {
        const u = users.map.get(String(id));
        if (u && u.q) users.delete(String(id));
      }
      for (const id in d.users || {}) {
        const next = d.users[id];
        if (!next || !ID_RE.test(id)) continue;
        const prev = users.get(id);
        users.set(id, next);
        const deco = prev ? decoSig(prev) !== decoSig(next) : !!(next.p || next.b || (next.x && next.x.length));
        let body = false;
        if (personalSig(prev) !== personalSig(next)) {
          personalCache.delete(id);

          body = complete(prev) || wordsHit(id);
        } else if (complete(next)) waitWords.delete(id);
        if (body || deco) refreshUser(id, body);
      }

      for (const id in setV) needSet(id, setV[id]);

      if (newPaints.size || newBadges.size) {
        for (const [id, u] of users.map) {
          if ((u.p && newPaints.has(u.p)) || (u.b && newBadges.has(u.b))) refreshUser(id, false);
        }
      }
    }

    function personal(userId) {
      const u = users.map.get(String(userId));
      if (!u || !u.s || !u.s.length) return null;
      const key = personalSig(u);
      const c = personalCache.map.get(userId);
      if (c && c.sig === key) return c.map;

      const m = new Map();
      for (const s of u.s) {
        const set = sets.get(s);
        if (set) for (const [n, r] of set.m) if (!m.has(n)) m.set(n, r);
      }
      const map = m.size ? m : null;
      personalCache.set(userId, { sig: key, map });
      return map;
    }

    function personalSets(userId) {
      const u = users.map.get(String(userId));
      if (!u || !u.s || !u.s.length) return [];
      const out = [];
      for (const s of u.s) {
        const set = sets.get(s);
        if (set && set.m.size) out.push({ id: s, n: set.n || "", f: set.f || 0, m: set.m });
      }
      return out;
    }

    CPX.tokens.addResolver(10, (word, ctx) => {
      if (!ctx || !ctx.user || !ctx.user.id || CPX.settings.get("emotes.stv") === false) return null;
      const id = String(ctx.user.id);
      if (!complete(users.map.get(id))) rememberWord(id, word);
      const m = personal(id);
      const r = m && m.get(word);
      return r ? CPX.emotes.token(r, "personal") : null;
    });

    CPX.bg.on("cosm.update", CPX.guard("cosm:update", apply));
    CPX.bg.on("bridge:bg", (d) => {
      if (!d || !d.up) return;

      for (const id of [...users.map.keys()].slice(-300)) need(id, (CPX.chat.state && CPX.chat.state.channelId) || "");
    });

    CPX.diag.add("cosm", () => ({
      users: users.size,
      withPaint: [...users.map.values()].filter((u) => u.p).length,
      withBadge: [...users.map.values()].filter((u) => u.b).length,
      withX: [...users.map.values()].filter((u) => u.x && u.x.length).length,
      withSets: [...users.map.values()].filter((u) => u.s && u.s.length).length,
      asking: [...users.map.values()].filter((u) => u.q).length,
      waitWords: waitWords.size,
      paints7: paints7.size,
      badges7: badges7.size,
      sets: sets.size,
      xdefs: xdefs.size,
    }));

    return {
      user(id, channelId) {
        id = String(id || "");
        if (!ID_RE.test(id)) return null;
        const u = users.get(id);
        if (!u) need(id, channelId);
        return u || null;
      },
      paint7: (id) => paints7.get(id) || null,
      badge7: (id) => badges7.get(id) || null,
      xdef: (k) => xdefs.get(k) || null,
      personal,
      personalSets,
      on: (name, fn) => ev.on(name, fn),
    };
  })();
}
