export default function bgChatters(CPX) {
  const log = CPX.log("chatters");
  const GQL = "https://gql.twitch.tv/gql";

  const CLIENT_ID = "kd1unb4b3q4t58fwlpcbzcbnm76a8fp";
  const QUERY = "query($name:String!){channel(name:$name){id chatters{count}}}";
  const TTL = 45000;
  const FRESH_GAP = 10000;
  const FAIL_TTL = 20000;
  const TIMEOUT = 10000;
  const RATE_MAX = 20;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  const cache = new CPX.LRU(50);
  const inflight = new Map();
  const recent = [];
  const st = { requests: 0, fail: 0, hits: 0, limited: 0, last: null };

  async function fetchCount(login) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
      const res = await fetch(GQL, {
        method: "POST",
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { "Client-ID": CLIENT_ID },
        body: JSON.stringify({ query: QUERY, variables: { name: login } }),
        signal: ctl.signal,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = await res.json();
      if (j?.errors?.length) throw new Error("ошибка GraphQL");
      const ch = j?.data?.channel;
      if (ch === undefined) throw new Error("ответ без data.channel");
      const n = ch?.chatters?.count;
      return Number.isInteger(n) && n >= 0 && n <= 2147483647 ? n : null;
    } finally {
      clearTimeout(timer);
    }
  }

  function limited(now) {
    if (recent.length && recent[recent.length - 1] > now) recent.fill(now);
    while (recent.length && now - recent[0] > 60000) recent.shift();
    return recent.length >= RATE_MAX;
  }

  CPX.router.handle(
    "chatters.count",
    async (p) => {
      const login = String((p && p.login) || "").toLowerCase();
      if (!LOGIN_RE.test(login)) throw Object.assign(new Error("неверный логин канала"), { code: "bad", quiet: true });
      const now = Date.now();
      let pr = inflight.get(login);
      const c = cache.get(login);
      const maxAge = p && p.fresh ? FRESH_GAP : c && c.err ? FAIL_TTL : TTL;

      if (!pr && c && now >= c.at && now - c.at < maxAge) {
        st.hits++;
        return { n: c.n, age: now - c.at, at: c.at, err: c.err, cached: true };
      }
      if (!pr) {
        if (limited(now)) {
          st.limited++;
          return { n: null, age: 0, err: true, cached: false };
        }
        recent.push(now);
        st.requests++;
        pr = fetchCount(login)
          .then(
            (n) => ({ n, err: false }),
            (e) => {
              st.fail++;
              log.debug("число «в чате» не получено:", login, e && e.message);
              return { n: null, err: true };
            },
          )
          .then((r) => {
            const at = Date.now();

            if (at < now || at - now > TIMEOUT) {
              cache.delete(login);
              return { n: null, err: true };
            }
            const result = { ...r, at };
            cache.set(login, result);
            st.last = { login, n: r.n, err: r.err, t: at };
            return result;
          })
          .finally(() => inflight.delete(login));
        inflight.set(login, pr);
      }
      const r = await pr;
      return { ...r, age: 0, cached: false };
    },
    { page: true },
  );

  CPX.diag.add("chatters", () => Object.assign({ logins: cache.size }, st));
}
