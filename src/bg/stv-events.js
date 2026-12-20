export default function bgStvEvents(CPX) {
  CPX.stvEvents = (() => {
    const log = CPX.log("stv-events");
    const ev = new CPX.Emitter();
    const BASE = "wss://events.7tv.io/v3?app=ember-chat&version=" + encodeURIComponent(CPX.version);
    let ws = null;
    let sessionId = "";
    let hbMs = 45000;
    let lastMsg = 0;
    let connectAt = 0;
    let attempts = 0;
    let retryT = 0;
    let downAt = 0;
    let closeT = 0;
    const subs = new Map();
    const st = { connects: 0, dispatch: 0, subs: 0, errors: 0 };

    const stvOn = () => CPX.settings.get("emotes.stv") !== false;
    const cosmOn = () =>
      CPX.settings.get("emotes.paints") !== false || CPX.settings.get("emotes.badges.stv") !== false || stvOn();

    const key = (type, cond) => type + "|" + JSON.stringify(cond);

    function wanted() {
      const out = new Map();
      const add = (type, condition) => out.set(key(type, condition), { type, condition });
      for (const id of CPX.emoteStore.wanted().keys()) {
        if (cosmOn()) {
          const cond = id.startsWith("kick:")
            ? { ctx: "channel", platform: "KICK", id: id.slice(5) }
            : { ctx: "channel", platform: "TWITCH", id };
          add("entitlement.*", cond);
          add("cosmetic.*", cond);
          add("emote_set.*", cond);
        }
        const c = CPX.emoteStore.channel(id);
        if (c && stvOn()) {
          if (c.stvSetId) add("emote_set.*", { object_id: c.stvSetId });
          for (const o of c.stvOrigins.slice(0, 5)) add("emote_set.update", { object_id: o });
          if (c.stvOwner) add("user.*", { object_id: c.stvOwner });
        }
      }
      return out;
    }

    function send(obj) {
      if (ws && ws.readyState === 1) {
        try {
          ws.send(JSON.stringify(obj));
          return true;
        } catch (_) {
          return false;
        }
      }
      return false;
    }

    function sync() {
      const want = wanted();
      if (!want.size) {
        if (ws && !closeT) closeT = setTimeout(() => ((closeT = 0), wanted().size || close()), 60000);
        return;
      }
      clearTimeout(closeT);
      closeT = 0;
      if (!ws) return connect();
      if (ws.readyState !== 1 || !sessionId) return;
      for (const [k, s] of subs) {
        if (!want.has(k)) {
          send({ op: 36, d: { type: s.type, condition: s.condition } });
          subs.delete(k);
        }
      }
      for (const [k, s] of want) {
        if (!subs.has(k) && send({ op: 35, d: { type: s.type, condition: s.condition } })) {
          subs.set(k, s);
          st.subs++;
        }
      }
    }
    const syncSoon = CPX.debounce(CPX.guard("stv-events:sync", sync), 300);

    function connect() {
      clearTimeout(retryT);
      retryT = 0;
      if (ws) return;
      let sock;
      try {
        sock = new WebSocket(BASE);
      } catch (e) {
        return retry();
      }
      ws = sock;
      connectAt = Date.now();
      sessionId = "";
      subs.clear();
      st.connects++;
      sock.onmessage = (e) => {
        if (ws !== sock) return;
        lastMsg = Date.now();
        let m;
        try {
          m = JSON.parse(e.data);
        } catch (_) {
          return;
        }
        CPX.safely("stv-events:msg", () => onMessage(m));
      };
      sock.onclose = () => {
        if (ws !== sock) return;

        ws = null;
        sessionId = "";
        subs.clear();
        if (wanted().size) {
          if (!downAt) downAt = Date.now();
          retry();
        }
      };
      sock.onerror = () => {};
    }

    function onMessage(m) {
      const d = m.d || {};
      switch (m.op) {
        case 1:
          sessionId = String(d.session_id || "");
          hbMs = Math.max(10000, Number(d.heartbeat_interval) || 45000);
          attempts = 0;
          subs.clear();
          sync();

          if (downAt && Date.now() - downAt > 10000) {
            const since = downAt;
            CPX.safely("stv-events:refresh", () => CPX.emoteStore.refresh("stv", since));
          }
          downAt = 0;
          ev.emit("hello", sessionId);
          break;
        case 0:
          st.dispatch++;

          CPX.emoteStore.onStvDispatch(d.type, d.body);
          ev.emit("dispatch", d.type, d.body || {});
          break;
        case 4:
          drop();
          break;
        case 6:
          st.errors++;
          log.debug("ошибка EventAPI", d);
          break;
        case 7:
          log.debug("EventAPI закрыл поток", d.code, d.message);
          drop();
          break;
        default:
          break;
      }
    }

    function retry() {
      if (retryT) return;

      const wait = Math.min(60000, 1000 * Math.pow(2, attempts++)) * (0.5 + Math.random());
      retryT = setTimeout(() => {
        retryT = 0;
        if (wanted().size) connect();
      }, wait);
    }

    function drop() {
      const s = ws;
      ws = null;
      sessionId = "";
      subs.clear();
      if (s && wanted().size && !downAt) downAt = Date.now();
      if (s) {
        s.onclose = null;
        s.onmessage = null;
        try {
          s.close();
        } catch (_) {}
      }
      if (wanted().size) retry();
    }

    function close() {
      clearTimeout(retryT);
      retryT = 0;
      const s = ws;
      ws = null;
      sessionId = "";
      subs.clear();
      if (s) {
        s.onclose = null;
        try {
          s.close();
        } catch (_) {}
      }
    }

    function watch() {
      if (!ws) return;
      const now = Date.now();
      if (ws.readyState === 0 && now - connectAt > 15000) {
        return drop();
      }
      if (ws.readyState === 1 && now - Math.max(lastMsg, connectAt) > hbMs * 3) {
        return drop();
      }
    }

    CPX.router.ev.on("channels", syncSoon);
    CPX.router.ev.on("site:channels", syncSoon);
    CPX.emoteStore.ev.on("stvSets", syncSoon);
    CPX.emoteStore.ev.on("subs", syncSoon);
    CPX.settings.on((applied) => {
      if (Object.keys(applied).some((k) => k.startsWith("emotes."))) syncSoon();
    });

    CPX.boot.add(
      "stv-events",
      () => {
        setInterval(CPX.guard("stv-events:watch", watch), 5000);
        syncSoon();
      },
      33,
    );

    CPX.diag.add("stvEvents", () => ({
      state: ws ? ["connecting", "open", "closing", "closed"][ws.readyState] : "none",
      session: !!sessionId,
      subs: subs.size,
      stats: Object.assign({}, st),
    }));

    return {
      on: (name, fn) => ev.on(name, fn),
      get sessionId() {
        return sessionId;
      },
      sync: syncSoon,
    };
  })();
}
