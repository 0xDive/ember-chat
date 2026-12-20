export default function mainImgGate(CPX) {
  CPX.imgGate = (() => {
    const URL_STEPS = [5000, 120000, 300000, 900000, 1800000];
    const HOST_STEPS = [15000, 30000, 60000, 120000, 300000];
    const HOST_TRIP = 8;
    const PROBE_MS = 30000;
    const urls = new CPX.LRU(2000);
    const good = new CPX.LRU(3000);
    const hosts = new Map();
    const st = { denied: 0, fails: 0, trips: 0 };

    function hostOf(url) {
      try {
        return new URL(url).host;
      } catch (_) {
        return "";
      }
    }

    function allow(url, o) {
      if (!url) return true;
      const now = Date.now();
      const u = urls.map.get(url);
      if (u && now < u.until) {
        st.denied++;
        return false;
      }
      if (o && o.queued) return true;
      const h = hosts.get(hostOf(url));
      if (h && h.until) {
        if (now < h.until || now - h.probeAt < PROBE_MS) {
          st.denied++;
          return false;
        }
        h.probeAt = now;
        h.probeUrl = url;
      }
      return true;
    }

    function paused(url) {
      const h = hosts.get(hostOf(url));
      if (!h || !h.until) return false;
      const now = Date.now();
      if (now < h.until || now - h.probeAt < PROBE_MS) {
        st.denied++;
        return true;
      }
      h.probeAt = now;
      h.probeUrl = url;
      return false;
    }

    function ok(url) {
      if (!url) return;
      urls.delete(url);
      const fresh = !good.has(url);
      good.set(url, 1);
      const host = hostOf(url);
      const h = hosts.get(host);
      if (!h) return;
      if (h.until ? h.probeUrl === url : fresh) hosts.delete(host);
    }

    function fail(url) {
      if (!url) return;
      const now = Date.now();
      const u = urls.get(url) || { n: 0, until: 0, at: 0 };

      if (now - u.at < 2000) return;
      u.at = now;
      st.fails++;
      u.n++;
      u.until = now + URL_STEPS[Math.min(u.n, URL_STEPS.length) - 1];
      urls.set(url, u);
      const host = hostOf(url);
      if (!host) return;
      const h = hosts.get(host) || { streak: 0, trips: 0, until: 0, probeAt: 0 };
      h.streak++;
      if (h.probeAt || h.streak >= HOST_TRIP) {
        h.until = now + HOST_STEPS[Math.min(h.trips, HOST_STEPS.length - 1)];
        h.trips++;
        h.streak = 0;
        h.probeAt = 0;
        h.probeUrl = "";
        st.trips++;
      }
      hosts.set(host, h);
      if (hosts.size > 200) hosts.delete(hosts.keys().next().value);
    }

    function watch(im, url, o) {
      const errors = !o || o.errors !== false;
      const off = () => {
        im.removeEventListener("load", onLoad);
        im.removeEventListener("error", onError);
      };
      const onLoad = () => {
        off();
        ok(url);
      };
      const onError = () => {
        if (!errors) return;
        off();
        fail(url);
      };
      im.addEventListener("load", onLoad);
      im.addEventListener("error", onError);
      return off;
    }

    CPX.diag.add("imgGate", () => ({
      urls: urls.map.size,
      hostsPaused: [...hosts].filter(([, h]) => h.until > Date.now()).map(([k]) => k),
      denied: st.denied,
      fails: st.fails,
      trips: st.trips,
    }));

    return { allow, paused, ok, fail, watch };
  })();
}
