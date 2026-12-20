export default function bgEmoteParse(CPX) {
  CPX.emoteParse = (() => {
    const STV_CDN = "//cdn.7tv.app/emote/";
    const BTTV_ZW = new Set([
      "SoSnowy",
      "IceCold",
      "SantaHat",
      "TopHat",
      "ReinDeer",
      "CandyCane",
      "cvMask",
      "cvHazmat",
    ]);

    const str = (v, max = 100) => (typeof v === "string" ? v.slice(0, max) : v == null ? "" : String(v).slice(0, max));
    const int = (v) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n > 0 && n < 4096 ? n : 0;
    };

    function stv(e, o) {
      if (!e || typeof e !== "object") return null;
      const data = e.data;
      if (!data || typeof data !== "object") return null;
      if ((Number(data.flags) || 0) & (1 << 24)) return null;
      if (o && o.personal === true && !(Array.isArray(data.state) && data.state.includes("PERSONAL"))) return null;
      const host = data.host || {};
      const id = str(data.id || e.id, 40);
      const name = str(e.name || data.name);
      if (!id || !name || !host.url || !Array.isArray(host.files) || !host.files.length) return null;
      const webp = host.files.filter((f) => f && f.format === "WEBP");
      const has = (n) => webp.some((f) => f.name === n);
      const one = webp.find((f) => f.name === "1x.webp") || {};
      const rec = { n: name, p: "7tv", i: id, w: int(one.width), h: int(one.height) };
      if (data.animated) rec.a = 1;
      if (((e.flags || 0) & 1) === 1 || ((data.flags || 0) & 256) === 256) rec.z = 1;
      const owner = data.owner && (data.owner.display_name || data.owner.username);
      if (owner) rec.o = str(owner, 40);
      if (data.name && data.name !== name) rec.b = str(data.name);
      rec.x = has("4x.webp") ? 4 : has("3x.webp") ? 3 : has("2x.webp") ? 2 : 1;
      if (rec.x === 4) delete rec.x;
      const url = String(host.url);
      if (url !== STV_CDN + id) rec.hu = url.startsWith("//") ? "https:" + url : url;
      return rec;
    }

    function bttv(e, shared) {
      if (!e || typeof e !== "object" || !e.id || !e.code) return null;
      const rec = { n: str(e.code), p: "bttv", i: str(e.id, 40), w: int(e.width), h: int(e.height) };
      if (e.animated) rec.a = 1;
      if (BTTV_ZW.has(rec.n)) rec.z = 1;
      if (e.modifier) rec.mod = 1;
      if (shared && e.user) rec.o = str(e.user.displayName || e.user.name, 40);
      return rec;
    }

    function ffz(e) {
      if (!e || typeof e !== "object" || e.id == null || !e.name) return null;
      const pick = (src) => {
        if (!src || typeof src !== "object") return null;
        const one = src["1"];
        if (!one) return null;
        const fix = (u) => (typeof u === "string" && u.startsWith("//") ? "https:" + u : u);
        return { 1: fix(one), 2: fix(src["2"] || one), 4: fix(src["4"] || src["2"] || one) };
      };
      const anim = pick(e.animated);
      const urls = anim || pick(e.urls);
      if (!urls) return null;
      const rec = { n: str(e.name), p: "ffz", i: str(e.id, 20), w: int(e.width), h: int(e.height), u: urls };
      if (anim) rec.a = 1;
      const owner = e.owner && (e.owner.display_name || e.owner.name);
      if (owner) rec.o = str(owner, 40);
      if (e.modifier) rec.m = Number(e.modifier_flags) || 0;
      return rec;
    }

    function ffzSets(d, defaults) {
      const list = [];
      const mods = [];
      const only = Array.isArray(defaults) ? new Set(defaults.map(String)) : null;
      for (const sid of Object.keys((d && d.sets) || {})) {
        for (const e of (d.sets[sid] && d.sets[sid].emoticons) || []) {
          const r = ffz(e);
          if (!r) continue;

          if (r.m) mods.push(r);
          else if (!only || only.has(sid)) {
            delete r.m;
            list.push(r);
          }
        }
      }
      return { list, mods };
    }

    function hash(s) {
      let h = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
      }
      return (h >>> 0).toString(36);
    }

    const sig = (x) => hash(JSON.stringify(x instanceof Map ? [...x.values()] : x === undefined ? null : x) || "");

    function applyStvChanges(mp, body) {
      const res = { changed: false, reload: false, ev: [] };
      const list = (arr, k) =>
        (Array.isArray(arr) ? arr : []).filter((x) => x && x.key === "emotes" && x[k]).map((x) => x[k]);
      const pushed = list(body.pushed, "value");
      const pulled = list(body.pulled, "old_value");
      const used = [];
      const full = (v) => v.data && v.data.host && (v.data.host.files || []).length > 0;
      function take(o) {
        const cur = o.name ? mp.get(o.name) : null;
        if (cur && (!o.id || cur.i === o.id)) {
          mp.delete(o.name);
          res.changed = true;
          return cur;
        }
        if (o.id) {
          for (const [n, e] of mp) {
            if (e.i === o.id) {
              mp.delete(n);
              res.changed = true;
              return e;
            }
          }
        }
        return null;
      }
      function put(v, prev) {
        let e = full(v) ? stv(v) : null;
        if (!e && prev && v.name && (!v.id || v.id === prev.i)) e = Object.assign({}, prev, { n: str(v.name) });
        if (!e) {
          if (v.data !== null) res.reload = true;
          return null;
        }
        mp.set(e.n, e);
        res.changed = true;
        return e;
      }
      const named = (e, name) => e || { n: str(name) };

      function note(prev, o, v, e) {
        const to = (e && e.n) || str(v.name);
        if (!prev || !to) return;
        const from = prev.n || str(o.name);
        const same = !!(v.id && v.id === prev.i);
        if (same && from === to) return;
        res.ev.push({ t: same ? "ren" : "rep", from, e: named(e, to) });
      }
      for (const o of pulled) {
        let i = pushed.findIndex((p, j) => !used[j] && p.id && p.id === o.id);
        if (i < 0) i = pushed.findIndex((p, j) => !used[j] && p.name && p.name === o.name);
        const prev = take(o);
        if (i < 0) {
          if (prev) res.ev.push({ t: "del", e: prev });
          continue;
        }
        used[i] = true;
        note(prev, o, pushed[i], put(pushed[i], prev));
      }
      for (const u of Array.isArray(body.updated) ? body.updated : []) {
        if (!u) continue;
        if (u.key === "origins") {
          res.reload = true;
          continue;
        }
        if (u.key !== "emotes") continue;
        const o = u.old_value || {};
        const v = u.value || {};
        const nv = Object.assign({}, v, { id: v.id || o.id, name: v.name || o.name });
        const prev = take(o);
        note(prev, o, nv, put(nv, prev && nv.id === prev.i ? prev : null));
      }
      pushed.forEach((p, j) => {
        if (used[j]) return;
        const had = p.name ? mp.get(p.name) : null;
        const e = put(p, null);
        if (had && e) {
          if (had.i !== e.i) res.ev.push({ t: "rep", from: had.n, e });
          return;
        }
        if (e || (p.data !== null && p.name)) res.ev.push({ t: "add", e: named(e, p.name) });
      });
      return res;
    }

    function toMap(list) {
      const m = new Map();
      for (const r of list || []) if (r && r.n) m.set(r.n, r);
      return m;
    }

    return { stv, bttv, ffz, ffzSets, applyStvChanges, toMap, hash, sig, BTTV_ZW };
  })();
}
