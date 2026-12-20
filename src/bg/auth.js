export default function bgAuth(CPX) {
  CPX.auth = (() => {
    const ME_KEY = "cpx.me";
    const ME_FRESH_MS = 5 * 60000;

    const ID_RE = /^\d{1,20}$/;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;

    let me = null;
    const tabMe = new Map();
    let meSeq = 0;

    const SWITCH_MIN_MS = 60000;
    let meSince = 0;
    let switchT = 0;
    let lastId = "";
    const loaded = chrome.storage.local
      .get(ME_KEY)
      .then((r) => {
        me = cleanMe(r?.[ME_KEY]);
      })
      .catch((e) => CPX.report("identity", e));
    function cleanMe(m) {
      if (!m || typeof m !== "object") return null;
      const id = String(m.id || "");
      const login = String(m.login || "").toLowerCase();
      if (!ID_RE.test(id) || !LOGIN_RE.test(login)) return null;
      return { id, login, displayName: String(m.displayName || login).slice(0, 40) };
    }

    function recomputeMe() {
      const now = Date.now();
      const all = [];
      for (const r of tabMe.values()) if (r.top && !r.incognito) all.push(r);
      if (!all.length) return;
      const fresh = all.filter((r) => now - r.at < ME_FRESH_MS);
      let best = null;
      for (const r of fresh.length ? fresh : all) if (r.me && (!best || r.seq > best.seq)) best = r;
      setMe(best ? best.me : null);
    }

    function setMe(next) {
      const prevId = me ? me.id : "";
      const nextId = next ? next.id : "";
      const sameLogin = me && next && me.login === next.login && me.displayName === next.displayName;
      if (prevId === nextId && (sameLogin || !next)) return;
      if (nextId && lastId && nextId !== lastId && meSince && Date.now() - meSince < SWITCH_MIN_MS) {
        if (!switchT)
          switchT = setTimeout(
            () => {
              switchT = 0;
              recomputeMe();
            },
            SWITCH_MIN_MS - (Date.now() - meSince) + 50,
          );
        return;
      }
      me = next;
      chrome.storage.local.set({ [ME_KEY]: me }).catch(() => {});
      if (prevId !== nextId) {
        if (nextId && nextId !== lastId) {
          if (lastId) {
            meSince = Date.now();
            setTimeout(() => CPX.router.toTabs("auth.stable", {}), SWITCH_MIN_MS + 100);
          }
          lastId = nextId;
        }
      }
    }
    CPX.router.ev.on("tab:close", (tab) => {
      if (tabMe.delete(tab)) recomputeMe();
    });

    CPX.router.handle(
      "auth.me",
      async (p, ctx) => {
        await loaded;
        const m = cleanMe(p && p.me);
        if (ctx.tab) {
          const s = ctx.sender || {};
          const incognito = !!(s.tab && s.tab.incognito);

          const top = ctx.tab.frameId === 0 || (s.documentLifecycle === "prerender" && !!(p && p.top === true));
          tabMe.set(ctx.tab, { me: m, at: Date.now(), seq: ++meSeq, incognito, top });
          if (top && !incognito) {
            recomputeMe();
          }
        }

        return { loggedIn: false, matches: false };
      },
      { page: true },
    );

    return {
      loaded,
      get me() {
        return me ? { ...me } : null;
      },
      meStableMs: () => (meSince ? Date.now() - meSince : Infinity),
    };
  })();
}
