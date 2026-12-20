export default function bgCardLogs(CPX) {
  const log = CPX.log("card-logs");
  const HOSTS = ["https://logs.twitchmetrics.xyz", "https://logs.spanix.team", "https://logs.zonian.dev"];
  const EPOCH = "2015-01-01T00:00:00Z";
  const PAGE = 100;
  const TIMEOUT = 25000;
  const REST_MS = 5 * 60000;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  const ID_RE = /^\d{1,20}$/;
  const MAX_RAW = 8192;
  const restUntil = new Map();
  const st = { tail: 0, older: 0, fail: 0, optout: 0 };

  const alive = () => HOSTS.filter((h) => !(restUntil.get(h) > Date.now()));
  const iso = (ms) => new Date(ms).toISOString();

  function userPath(host, channel, userId) {
    return host + "/channel/" + encodeURIComponent(channel) + "/userid/" + encodeURIComponent(userId);
  }

  function tsOf(m) {
    const raw = String(m.raw || "");
    const at = raw.indexOf("tmi-sent-ts=");
    if (at >= 0) {
      const n = parseInt(raw.slice(at + 12, at + 30), 10);
      if (n > 0) return n;
    }
    const t = Date.parse(m.timestamp || "");
    return Number.isFinite(t) ? t : 0;
  }

  function linesOf(data) {
    const list = data && Array.isArray(data.messages) ? data.messages : [];
    const out = [];
    for (const m of list) {
      if (!m || typeof m.raw !== "string" || !m.raw || m.raw.length > MAX_RAW) continue;
      const t = tsOf(m);
      if (t > 0) out.push({ raw: m.raw.replace(/[\r\n]+$/, ""), t });
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  }

  async function ask(host, channel, userId, q) {
    const url = userPath(host, channel, userId) + "?" + q + "&json";
    const r = await CPX.net.fetchJSON(url, { timeout: TIMEOUT, retries: 0, full: true });
    if (r && r.ok) {
      const lines = linesOf(r.data);
      return { kind: lines.length ? "ok" : "empty", lines };
    }
    const s = (r && r.status) || 0;
    if (s === 403) return { kind: "optout", lines: [] };
    if (s === 404) return { kind: "empty", lines: [] };
    if (s === 429 || s >= 500) park(host, Math.min(REST_MS, (r && r.retryAfter) || REST_MS), s);
    st.fail++;
    return { kind: "fail", lines: [], status: s };
  }
  function park(host, ms, why) {
    restUntil.set(host, Date.now() + ms);
    log.debug("архив в простое на", Math.round(ms / 1000), "с:", host, why);
  }

  function usable(r, before) {
    const lines = r.lines.filter((l) => l.t < before);
    return { lines, newest: lines.length ? lines[lines.length - 1].t : 0 };
  }

  const FRESH_MS = 10 * 60000;
  async function page(channel, userId, before, boundary) {
    const hosts = alive();
    if (!hosts.length) return { status: "unavailable", lines: [] };
    const partial = hosts.length < HOSTS.length;
    const q = "from=" + EPOCH + "&to=" + iso(before - 1) + "&limit=" + PAGE + "&reverse=true";
    const res = await new Promise((resolve) => {
      const out = [];
      let left = hosts.length;
      let over = false;
      const finish = () => {
        if (over) return;
        over = true;
        resolve(out.slice());
      };
      for (const h of hosts) {
        ask(h, channel, userId, q)
          .catch(() => ({ kind: "fail", lines: [], status: 0 }))
          .then((r) => {
            if (over) return;
            r.host = h;
            out.push(r);
            left--;
            if (r.kind === "ok") {
              const u = usable(r, before);
              if (u.lines.length >= PAGE && boundary - u.newest <= FRESH_MS) return finish();
            }
            if (!left) finish();
          });
      }
    });
    if (res.some((r) => r.kind !== "fail"))
      for (const r of res)
        if (r.kind === "fail" && !(restUntil.get(r.host) > Date.now())) park(r.host, REST_MS, r.status || "нет ответа");
    let best = null;
    for (const r of res) {
      if (r.kind !== "ok") continue;
      const u = usable(r, before);
      if (!u.lines.length) continue;
      if (!best || u.newest > best.newest || (u.newest === best.newest && u.lines.length > best.lines.length)) best = u;
    }
    if (best) return { status: "ok", lines: best.lines.map((l) => l.raw) };
    const kinds = res.map((r) => r.kind);

    if (kinds.includes("fail")) return { status: "unavailable", lines: [] };
    if (kinds.includes("optout")) {
      st.optout++;
      return { status: "optout", lines: [] };
    }

    return { status: "exhausted", lines: [], partial };
  }

  const tail = (channel, userId) => (st.tail++, page(channel, userId, CPX.clock.now() + 60000, CPX.clock.now()));
  const older = (channel, userId, before) => (st.older++, page(channel, userId, before, before));

  CPX.router.handle(
    "card.logs",
    async (p) => {
      const channel = String((p && p.channel) || "").toLowerCase();
      const userId = String((p && p.userId) || "");
      if (!LOGIN_RE.test(channel) || !ID_RE.test(userId)) return { status: "exhausted", lines: [] };
      if (p.mode === "tail") return tail(channel, userId);
      const before = Math.floor(Number(p.before));
      if (!Number.isFinite(before) || before <= Date.parse(EPOCH)) return { status: "exhausted", lines: [] };
      return older(channel, userId, before);
    },
    { page: true },
  );

  const stv = new CPX.LRU(500);
  const STV_FRESH_MS = 10 * 60000;
  CPX.router.handle(
    "card.stv",
    async (p) => {
      const id = String((p && p.id) || "");
      if (!ID_RE.test(id)) return { avatar: "" };
      const c = stv.get(id);
      if (c && Date.now() - c.at < STV_FRESH_MS) return { avatar: c.avatar };
      const d = await CPX.net.fetchJSON("https://7tv.io/v3/users/twitch/" + id, { timeout: 15000, missingOk: true });
      if (!d) return { avatar: "" };
      let url = String((d.user && d.user.avatar_url) || "");
      if (url.startsWith("//")) url = "https:" + url;
      url = url.replace(/\.avif(\?|$)/, ".webp$1");
      const avatar = CPX.safe.imgUrl(url);
      stv.set(id, { avatar, at: Date.now() });
      return { avatar };
    },
    { page: true },
  );

  CPX.diag.add("cardLogs", () => ({
    tail: st.tail,
    older: st.older,
    fail: st.fail,
    optout: st.optout,
    resting: HOSTS.filter((h) => restUntil.get(h) > Date.now()).map((h) => h.replace("https://", "")),
  }));
}
