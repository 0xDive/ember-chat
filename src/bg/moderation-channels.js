export default function installModerationChannels(CPX) {
  const log = CPX.log("moderation-channels");
  const ID_RE = /^\d{1,20}$/;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;

  const BAD_CH = (() => {
    const R = [
      [0x00, 0x1f],
      [0x7f, 0x9f],
      [0xad, 0xad],
      [0x61c, 0x61c],
      [0x200b, 0x200f],
      [0x2028, 0x202e],
      [0x2060, 0x206f],
      [0xfeff, 0xfeff],
    ];
    const u = (c) => String.fromCharCode(92) + "u" + c.toString(16).padStart(4, "0");
    return new RegExp("[" + R.map(([a, b]) => (a === b ? u(a) : u(a) + "-" + u(b))).join("") + "]", "g");
  })();
  const nick = (v, max) => (typeof v === "string" ? v.replace(BAD_CH, "").trim().slice(0, max) : "");

  const KEYS = {
    modch: "cpx.sb.modch",
    names: "cpx.sb.chnames",

    forbid: "cpx.sb.modforbid",
  };
  const store = { modch: {}, names: {}, forbid: {} };
  const loaded = chrome.storage.local
    .get(Object.values(KEYS))
    .then((r) => {
      for (const k in KEYS) {
        const v = r && r[KEYS[k]];
        if (v && typeof v === "object") store[k] = v;
      }
    })
    .catch(() => {});
  const savers = {};
  function save(k) {
    if (!savers[k]) {
      savers[k] = CPX.debounce(() => {
        chrome.storage.local.set({ [KEYS[k]]: store[k] }).catch((e) => log.warn("не сохранено", k, e && e.message));
      }, 300);
    }
    savers[k]();
  }

  async function ownAcc(acc) {
    if (!ID_RE.test(acc)) return false;
    try {
      await CPX.auth.loaded;
    } catch (_) {}
    const m = CPX.auth.me;

    if (m && m.id === acc) return !(CPX.auth.meStableMs() < 60000);
    return false;
  }

  const FORBID_TTL_MS = 12 * 3600000;
  function forbidden(acc) {
    const f = store.forbid[acc];
    if (!f) return new Set();
    const now = Date.now();
    return new Set(Object.keys(f).filter((id) => now - (f[id] || 0) < FORBID_TTL_MS));
  }
  function b64json(part) {
    const s = String(part || "")
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const bin = atob(s + "===".slice((s.length + 3) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  async function ticketRooms(acc) {
    const clean = (r) =>
      Array.isArray(r)
        ? r
            .map(String)
            .filter((x) => ID_RE.test(x))
            .slice(0, 200)
        : null;
    try {
      const all = ((await chrome.storage.local.get("cpx.auth")) || {})["cpx.auth"] || {};
      const rec = all[acc];
      if (!rec || rec.foreign || typeof rec.ticket !== "string") return null;
      const p = b64json(rec.ticket.split(".")[0]);
      return p && String(p.u) === acc ? clean(p.r) : null;
    } catch (_) {
      return null;
    }
  }

  CPX.router.handle(
    "sb.mod.list",
    async (p) => {
      const acc = String(p.acc || "");
      if (!(await ownAcc(acc))) return { channels: [], ticket: false };
      await loaded;
      const r = await ticketRooms(acc);
      const known = store.modch[acc] || {};
      const bad = forbidden(acc);
      const out = [];
      const add = (id, src) => {
        if (id === acc || out.some((c) => c.id === id)) return;
        if (src === "ticket" && bad.has(id)) return;
        const k = known[id] || store.names[id] || {};
        out.push({ id, login: k.login || "", name: k.name || k.login || "", src });
      };
      for (const id of r || []) add(id, "ticket");
      for (const id of Object.keys(known)) add(id, "page");
      return { channels: out, ticket: !!r };
    },
    { page: true },
  );

  CPX.router.handle(
    "sb.mod.note",
    async (p) => {
      const acc = String(p.acc || "");
      const id = String(p.id || "");
      if (!ID_RE.test(id) || id === acc || !(await ownAcc(acc))) return false;
      await loaded;
      const m = store.modch[acc] || (store.modch[acc] = {});
      const had = !!m[id];

      const fb = store.forbid[acc];
      if (p.mod && fb && fb[id]) {
        delete fb[id];
        if (!Object.keys(fb).length) delete store.forbid[acc];
        save("forbid");
      } else if (!p.mod && p.forbid) {
        const f = fb || (store.forbid[acc] = {});
        const now = Date.now();
        f[id] = now;
        for (const k of Object.keys(f)) if (now - (f[k] || 0) >= FORBID_TTL_MS) delete f[k];
        save("forbid");
      }
      if (p.mod) {
        const login = String(p.login || "").toLowerCase();
        m[id] = { login: LOGIN_RE.test(login) ? login : "", name: nick(p.name, 40), at: Date.now() };
        const ids = Object.keys(m);
        if (ids.length > 300) {
          ids.sort((a, b) => (m[a].at || 0) - (m[b].at || 0));
          for (const x of ids.slice(0, ids.length - 300)) delete m[x];
        }
      } else if (had) delete m[id];
      else return true;
      save("modch");
      return true;
    },
    { page: true },
  );

  CPX.router.handle(
    "sb.mod.names",
    async (p) => {
      await loaded;
      let n = 0;
      for (const it of Array.isArray(p.items) ? p.items.slice(0, 200) : []) {
        const id = String((it && it.id) || "");
        const login = String((it && it.login) || "").toLowerCase();
        if (!ID_RE.test(id) || !LOGIN_RE.test(login)) continue;
        store.names[id] = { login, name: nick(it.name, 40) || login, at: Date.now() };
        n++;
      }
      const ids = Object.keys(store.names);
      if (ids.length > 1000) {
        ids.sort((a, b) => (store.names[a].at || 0) - (store.names[b].at || 0));
        for (const x of ids.slice(0, ids.length - 1000)) delete store.names[x];
      }
      if (n) save("names");
      return n;
    },
    { page: true },
  );
}
