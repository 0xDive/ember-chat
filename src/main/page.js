export default function mainPage(CPX) {
  CPX.route = (() => {
    const ev = new CPX.Emitter();
    const LOGIN = "([a-z0-9_]{1,25})";
    const RULES = [
      [new RegExp("^/popout/moderator/" + LOGIN + "/chat"), "moderator"],
      [new RegExp("^/popout/u/" + LOGIN + "/stream-manager"), "dashboard"],
      [new RegExp("^/popout/" + LOGIN + "/chat"), "popout"],
      [new RegExp("^/embed/" + LOGIN + "/chat"), "embed"],
      [new RegExp("^/moderator/" + LOGIN), "moderator"],
      [new RegExp("^/u/" + LOGIN + "/stream-manager"), "dashboard"],
      [new RegExp("^/" + LOGIN + "/dashboard"), "dashboard"],
      [new RegExp("^/videos/(\\d+)"), "video"],
      [new RegExp("^/" + LOGIN + "/video/(\\d+)"), "video"],
    ];

    const RESERVED = new Set(
      "directory settings subscriptions inventory wallet drops search downloads jobs p turbo friends messages payments prime store user videos popout embed moderator u products team".split(
        " ",
      ),
    );
    let cur = parse();

    function parse() {
      const host = location.hostname;
      const path = location.pathname.toLowerCase();
      if (host === "player.twitch.tv") {
        const ch = String(new URLSearchParams(location.search).get("channel") || "").toLowerCase();
        return { kind: "player", login: /^[a-z0-9_]{1,25}$/.test(ch) ? ch : "", path: path + location.search };
      }
      if (host === "dashboard.twitch.tv") {
        const m = /^\/u\/([a-z0-9_]{1,25})/.exec(path);
        return { kind: "dashboard", login: m ? m[1] : "", path };
      }
      for (const [re, kind] of RULES) {
        const m = re.exec(path);
        if (m) return { kind, login: kind === "video" && !isNaN(+m[1]) ? "" : m[1], path };
      }
      const m = /^\/([a-z0-9_]{1,25})(\/|$)/.exec(path);
      if (m && !RESERVED.has(m[1])) return { kind: "channel", login: m[1], path };
      return { kind: "other", login: "", path };
    }

    function update() {
      const next = parse();
      if (next.path === cur.path && next.kind === cur.kind && next.login === cur.login) return;
      const prev = cur;
      cur = next;
      ev.emit("change", cur, prev);
    }

    for (const fn of ["pushState", "replaceState"]) {
      const orig = history[fn];
      history[fn] = function (...args) {
        const r = orig.apply(this, args);
        queueMicrotask(update);
        return r;
      };
    }
    window.addEventListener("popstate", update);

    return {
      get kind() {
        return cur.kind;
      },
      get login() {
        return cur.login;
      },
      get path() {
        return cur.path;
      },
      get current() {
        return Object.assign({}, cur);
      },
      on: (fn) => ev.on("change", fn),
    };
  })();

  CPX.twitch = (() => {
    let apolloCache = null;

    function readCookie(name) {
      const m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return m ? m[1] : null;
    }

    const ME_TTL_MS = 2000;
    let meCache = null;
    function readMe() {
      try {
        const raw = readCookie("twilight-user");
        if (!raw) return null;
        const u = JSON.parse(decodeURIComponent(raw));
        if (!u || !u.id) return null;

        return {
          id: String(u.id),
          login: String(u.login || "").toLowerCase(),
          displayName: String(u.displayName || u.login || ""),
        };
      } catch (_) {
        return null;
      }
    }
    function me() {
      const now = Date.now();
      if (!meCache || now - meCache.at >= ME_TTL_MS) meCache = { at: now, v: readMe() };
      return meCache.v && Object.assign({}, meCache.v);
    }

    function apollo() {
      if (apolloCache && apolloCache.query) return apolloCache;
      const f = CPX.react.down(
        CPX.react.root(),
        (n) =>
          n.pendingProps &&
          n.pendingProps.value &&
          n.pendingProps.value.client &&
          typeof n.pendingProps.value.client.query === "function",
        60,
        20000,
      );
      apolloCache = f ? f.pendingProps.value.client : null;
      return apolloCache;
    }

    return { me, apollo };
  })();

  CPX.diag.add("page", () => ({ route: CPX.route.current, me: CPX.twitch.me() ? "есть" : "нет" }));
}
