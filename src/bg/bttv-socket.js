export default function bgBttvSocket(CPX) {
  const log = CPX.log("bttv-socket");

  const WS_URL = "wss://sockets.betterttv.net/ws";
  let ws = null;
  let attempts = 0;
  let retryT = 0;
  let downAt = 0;
  let closeT = 0;
  const joined = new Set();
  const st = { connects: 0, events: 0 };

  const wanted = () =>
    CPX.settings.get("emotes.bttv") === false ? new Set() : new Set(CPX.emoteStore.wanted().keys());

  function send(name, data) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify({ name, data }));
      return true;
    } catch (_) {
      return false;
    }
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
    if (ws.readyState !== 1) return;
    for (const id of joined) {
      if (!want.has(id)) {
        send("part_channel", { name: "twitch:" + id });
        joined.delete(id);
      }
    }
    for (const id of want) if (!joined.has(id) && send("join_channel", { name: "twitch:" + id })) joined.add(id);
  }
  const syncSoon = CPX.debounce(CPX.guard("bttv-socket:sync", sync), 300);

  function connect() {
    clearTimeout(retryT);
    retryT = 0;
    if (ws) return;
    let sock;
    try {
      sock = new WebSocket(WS_URL);
    } catch (_) {
      return retry();
    }
    ws = sock;
    joined.clear();
    st.connects++;
    sock.onopen = () => {
      if (ws !== sock) return;
      attempts = 0;
      sync();

      if (downAt && Date.now() - downAt > 10000) {
        const since = downAt;
        CPX.safely("bttv-socket:refresh", () => CPX.emoteStore.refresh("bttv", since));
      }
      downAt = 0;
    };
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (_) {
        return;
      }
      const d = (m && m.data) || {};
      if (!/^emote_(create|update|delete)$/.test(m && m.name)) return;
      const ch = /^twitch:(\d{1,20})$/.exec(String(d.channel || ""));
      if (!ch) return;
      st.events++;
      CPX.safely("bttv-socket:event", () => CPX.emoteStore.bttvLive(ch[1], m.name, d));
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      joined.clear();
      if (wanted().size) {
        if (!downAt) downAt = Date.now();
        retry();
      }
    };
    sock.onerror = () => {};
  }

  function retry() {
    if (retryT) return;

    const wait = Math.min(60000, 2000 * Math.pow(2, attempts++)) * (0.5 + Math.random());
    retryT = setTimeout(() => {
      retryT = 0;
      if (wanted().size) connect();
    }, wait);
  }

  function close() {
    clearTimeout(retryT);
    retryT = 0;
    const s = ws;
    ws = null;
    joined.clear();
    if (s) {
      s.onclose = null;
      try {
        s.close();
      } catch (_) {}
    }
    log.debug("сокет BTTV закрыт — каналов нет");
  }

  CPX.router.ev.on("channels", syncSoon);
  CPX.emoteStore.ev.on("subs", syncSoon);
  CPX.settings.on((applied) => "emotes.bttv" in applied && syncSoon());
  CPX.boot.add("bttv-socket", () => syncSoon(), 34);

  CPX.diag.add("bttvSocket", () => ({
    state: ws ? ["connecting", "open", "closing", "closed"][ws.readyState] : "none",
    joined: joined.size,
    stats: Object.assign({}, st),
  }));
}
