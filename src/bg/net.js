export default function bgNet(CPX) {
  CPX.net = (() => {
    const log = CPX.log("net");
    const etags = new Map();
    const inflight = new Map();
    const st = { total: 0, fail: 0, notModified: 0, byHost: Object.create(null) };

    function count(url) {
      st.total++;
      let host = "?";
      try {
        host = new URL(url).hostname;
      } catch (_) {}
      st.byHost[host] = (st.byHost[host] || 0) + 1;
    }

    const BODY_CAP = 90000;

    async function readJSON(url, res, onChunk) {
      if (!res.body || typeof res.body.getReader !== "function") return res.json();
      const reader = res.body.getReader();
      const parts = [];
      let n = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        n += value.length;
        if (n > 16 * 1024 * 1024 && /^https:\/\/(?:7tv\.io|cdn\.7tv\.app)\//i.test(url)) {
          await reader.cancel();
          throw new Error("7TV response exceeds 16 MiB");
        }
        onChunk();
      }
      const buf = new Uint8Array(n);
      let off = 0;
      for (const x of parts) {
        buf.set(x, off);
        off += x.length;
      }
      return JSON.parse(new TextDecoder().decode(buf));
    }

    async function once(url, o) {
      const headers = { ...o.headers };
      const init = { method: o.method || "GET", headers };
      if (o.body !== undefined) {
        init.body = typeof o.body === "string" ? o.body : JSON.stringify(o.body);
        headers["Content-Type"] = "application/json";
      }
      const cached = o.etag ? etags.get(url) : null;
      if (cached && cached.etag) headers["If-None-Match"] = cached.etag;
      const ctl = new AbortController();
      init.signal = ctl.signal;
      const tmo = o.timeout || 15000;
      let timer = setTimeout(() => ctl.abort(), tmo);
      const capT = setTimeout(() => ctl.abort(), Math.max(BODY_CAP, tmo * 2));
      let status = 0;
      try {
        const res = await fetch(url, init);
        CPX.clock.fromResponse(url, res);
        status = res.status;
        if (status === 304 && cached) {
          st.notModified++;
          return { ok: true, status, data: cached.data, notModified: true };
        }
        if (status === 404 && o.missingOk) return { ok: true, status, data: {}, notModified: false };
        if (!res.ok) {
          const ra = Number(res.headers.get("Retry-After"));
          return { ok: false, status, retryAfter: Number.isFinite(ra) && ra > 0 ? ra * 1000 : 0 };
        }

        const data = await readJSON(url, res, () => {
          clearTimeout(timer);
          timer = setTimeout(() => ctl.abort(), tmo);
        });
        if (o.etag) {
          const tag = res.headers.get("ETag");
          if (tag) etags.set(url, { etag: tag, data });
        }
        return { ok: true, status, data, notModified: false };
      } catch (e) {
        return { ok: false, status, error: String((e && e.name === "AbortError" ? "тайм-аут" : e && e.message) || e) };
      } finally {
        clearTimeout(timer);
        clearTimeout(capT);
        count(url);
      }
    }

    async function run(url, o) {
      const tries = 1 + Math.max(0, o.retries == null ? 1 : o.retries);
      let last = null;
      for (let i = 0; i < tries; i++) {
        last = await once(url, o);
        if (last.ok) return last;

        if (last.status >= 400 && last.status < 500 && last.status !== 429 && last.status !== 408) break;
        if (i + 1 < tries) {
          const pause = last.retryAfter || (o.retryDelay || 2000) * (i + 1) * (0.75 + Math.random() * 0.5);
          await CPX.sleep(Math.min(pause, 60000));
        }
      }
      st.fail++;
      log.debug("сбой запроса", url.slice(0, 160), last && (last.status || last.error));
      return last || { ok: false, status: 0 };
    }

    function fetchJSON(url, opts) {
      const o = opts || {};
      const key = !o.method || o.method === "GET" ? url + (o.missingOk ? "|m" : "") : null;
      let p = key && inflight.get(key);
      if (!p) {
        p = run(url, o);
        if (key) {
          inflight.set(key, p);
          p.finally(() => inflight.delete(key));
        }
      }
      return p.then((r) => (o.full ? r : r.ok ? r.data : null));
    }

    async function json(url, opts) {
      const r = await fetchJSON(url, Object.assign({ retries: 0 }, opts, { full: true }));
      if (r.ok) return r.data;
      throw Object.assign(new Error("сбой " + (r.status || r.error || "сети")), {
        netFail: true,
        quiet: true,
        status: r.status || 0,
        retryAfter: r.retryAfter || 0,
      });
    }

    class Backoff {
      constructor(min, max) {
        this.min = min || 5000;
        this.max = max || 300000;
        this.n = 0;
        this.until = 0;
      }
      ready(now) {
        return (now || Date.now()) >= this.until;
      }
      left() {
        return Math.max(0, this.until - Date.now());
      }
      ok() {
        this.n = 0;
        this.until = 0;
      }
      fail(r) {
        const s = (r && r.status) || 0;
        const refused = s >= 400 && s < 500 && s !== 408 && s !== 425 && s !== 429;
        this.n++;
        let w = refused ? this.max : Math.min(this.max, this.min * Math.pow(2, this.n - 1));
        w = Math.max(w * (0.8 + Math.random() * 0.4), (r && r.retryAfter) || 0);
        this.until = Date.now() + w;
        return w;
      }
    }

    CPX.diag.add("net", () => ({
      total: st.total,
      fail: st.fail,
      notModified: st.notModified,
      byHost: Object.assign({}, st.byHost),
    }));

    return {
      fetchJSON,
      json,
      Backoff,
    };
  })();
}
