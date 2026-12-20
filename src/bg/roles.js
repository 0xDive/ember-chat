export default function bgRoles(CPX) {
  const HOST = "https://roles.tv";
  const KEY = "card.otherRoles";
  const idOk = (v) => typeof v === "string" && /^[1-9]\d{0,19}$/.test(v);
  const number = (v) => Number.isSafeInteger(v) && v >= 0;
  const cursorOk = (v) => typeof v === "string" && v.length <= 1024 && !/[\u0000-\u001f\u007f]/.test(v);
  const fail = (error) => ({ error });

  function parse(data, id, type) {
    if (type === "count") {
      const r = data?.data?.roles;
      if (data?.data?.id !== id || !number(r?.moderators) || !number(r?.vips) || !number(r.moderators + r.vips))
        return fail("invalid");
      return { moderators: r.moderators, vips: r.vips };
    }
    if (
      !number(data?.total) ||
      !Array.isArray(data.data) ||
      data.data.length > 100 ||
      !(data.cursor === null || cursorOk(data.cursor))
    )
      return fail("invalid");
    const rows = [];
    for (const x of data.data) {
      if (!idOk(x?.id) || typeof x.login !== "string" || !/^[a-z0-9_]{1,25}$/i.test(x.login)) continue;
      if ("active" in x && x.active !== true) continue;
      rows.push({ id: x.id, login: x.login });
    }
    return { total: data.total, rows, cursor: data.cursor || "" };
  }

  const MAX_BYTES = 1000000;
  async function readRoles(response, job) {
    if (!response.ok || !response.body || Number(response.headers.get("Content-Length")) > MAX_BYTES) {
      response.body?.cancel().catch(() => {});
      return fail("unavailable");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "",
      size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) return fail("invalid");
        text += decoder.decode(value, { stream: true });
      }
      return parse(JSON.parse(text + decoder.decode()), job.id, job.type);
    } finally {
      reader.cancel().catch(() => {});
    }
  }

  function retryAt(header) {
    const v = (header || "").trim();
    const t = /^\d+$/.test(v) ? Date.now() + Number(v) * 1000 : Date.parse(v);
    return Number.isFinite(t) && t > Date.now() ? t : Date.now() + 30000;
  }

  function service(request, allowed) {
    const cache = new Map(),
      pending = new Map(),
      queue = [],
      running = new Set();
    let until = 0;
    let generation = 0;

    async function run(job, ctrl) {
      if (!(await allowed()) || ctrl.signal.aborted) return fail("disabled");
      if (Date.now() < until) return fail("limit");
      const response = await request(job.url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        cache: "no-store",
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return fail("disabled");
      if (response.status === 429) {
        response.body?.cancel().catch(() => {});
        until = Math.max(until, retryAt(response.headers.get("Retry-After")));
        return fail("limit");
      }
      return readRoles(response, job);
    }

    function pump() {
      while (running.size < 3 && queue.length) {
        const job = queue.shift();
        const ctrl = new AbortController();
        running.add(ctrl);
        const timer = setTimeout(() => ctrl.abort(), 9000);
        run(job, ctrl)
          .catch(() => fail("unavailable"))
          .then((v) => {
            clearTimeout(timer);
            running.delete(ctrl);
            if (job.generation === generation) {
              pending.delete(job.key);
              if (job.type === "count" && v.error !== "disabled" && v.error !== "limit") {
                if (cache.size >= 300) cache.delete(cache.keys().next().value);
                cache.set(job.id, { value: v, expires: Date.now() + (v.error ? 30000 : 300000) });
              }
              job.resolve(v);
            } else job.resolve(fail("disabled"));
            pump();
          });
      }
    }

    async function query({ type, id, cursor = "" }) {
      if (
        !idOk(id) ||
        !["count", "moderators", "vips"].includes(type) ||
        !cursorOk(cursor) ||
        (type === "count" && cursor)
      )
        return fail("invalid");
      const epoch = generation;
      if (!(await allowed()) || epoch !== generation) return fail("disabled");
      if (type === "count") {
        const entry = cache.get(id);
        if (entry?.expires > Date.now()) return entry.value;
        cache.delete(id);
      }
      if (Date.now() < until) return fail("limit");
      const key = type + ":" + id + ":" + cursor;
      if (pending.has(key)) return pending.get(key);
      if (queue.length >= 9) return fail("busy");
      const url = new URL(type === "count" ? "/api/user/id/" + id : "/api/stats/user/" + type + "/id/" + id, HOST);
      if (type !== "count") url.searchParams.set("per_page", "100");
      if (cursor) url.searchParams.set("after", cursor);
      const result = new Promise((resolve) => queue.push({ key, url: url.href, id, type, generation, resolve }));
      pending.set(key, result);
      pump();
      return result;
    }

    function clear() {
      generation++;
      for (const job of queue.splice(0)) job.resolve(fail("disabled"));
      pending.clear();
      cache.clear();
      for (const ctrl of running) ctrl.abort();
    }
    return { query, clear };
  }

  async function allowed() {
    await CPX.settings.load();
    if (!CPX.settings.get(KEY)) return false;
    try {
      const p = await chrome.permissions.getAll();
      return (
        p.origins.includes(HOST + "/*") &&
        (!Array.isArray(p.data_collection) || CPX.ROLE_DATA.every((k) => p.data_collection.includes(k))) &&
        CPX.settings.get(KEY) === true
      );
    } catch (_) {
      return false;
    }
  }

  const client = service((url, opts) => fetch(url, opts), allowed);

  CPX.router.handle("card.roles", (p) => client.query(p), { page: true });

  async function sync() {
    await CPX.settings.load();
    if (CPX.settings.get(KEY) && !(await allowed())) await CPX.settings.set({ [KEY]: false });
  }
  chrome.permissions.onRemoved.addListener((p) => {
    if (!p.origins?.includes(HOST + "/*") && !p.data_collection?.some((k) => CPX.ROLE_DATA.includes(k))) return;
    client.clear();
    sync().catch(() => {});
  });
  CPX.settings.on((changes) => {
    if (!(KEY in changes)) return;
    client.clear();
    if (changes[KEY]) sync().catch(() => {});
    else chrome.permissions.remove({ origins: [HOST + "/*"] }).catch(() => {});
  });
  CPX.boot.add("cardRoles", sync, 29);
}
