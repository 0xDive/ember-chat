export default function bgSites(CPX) {
  CPX.sites = (() => {
    const log = CPX.log("sites");
    const ev = new CPX.Emitter();
    const SITES = {
      kick: {
        label: "Kick",
        origins: ["https://kick.com/*"],
        tabs: ["https://kick.com/*"],
        scripts: [
          {
            id: "cpx-kick-iso",
            matches: ["https://kick.com/*"],
            js: ["kick-iso.js"],
            css: ["kick.css"],
            runAt: "document_start",
            allFrames: false,
          },
          {
            id: "cpx-kick-main",
            matches: ["https://kick.com/*"],
            js: ["kick.js"],
            runAt: "document_start",
            allFrames: false,
            world: "MAIN",
          },
        ],
        hint: { id: "cpx-kick-hint", icon: "kick", url: { hostEquals: "kick.com", schemes: ["https"] } },
      },
    };
    const ST = {};
    for (const k of Object.keys(SITES)) ST[k] = { on: false, known: false };
    let chain = Promise.resolve();
    let readyResolve;
    const ready = new Promise((r) => (readyResolve = r));

    async function granted(site) {
      try {
        // Permission to read preview metadata on all HTTPS sites must not enable Kick.
        const { origins } = await chrome.permissions.getAll();
        return SITES[site].origins.every((origin) => origins.includes(origin));
      } catch (_) {
        return false;
      }
    }

    const sig = (s) =>
      JSON.stringify([s.id, s.matches, s.js || [], s.css || [], s.runAt, !!s.allFrames, s.world || "ISOLATED"]);

    async function syncScripts(site, want) {
      const S = chrome.scripting;
      if (!S || !S.registerContentScripts) return;
      const list = SITES[site].scripts;
      const have = await S.getRegisteredContentScripts({ ids: list.map((s) => s.id) }).catch(() => []);
      if (!want) {
        if (have.length) await S.unregisterContentScripts({ ids: have.map((s) => s.id) });
        return;
      }
      if (have.length === list.length && list.every((s) => have.some((h) => sig(h) === sig(s)))) return;
      if (have.length) await S.unregisterContentScripts({ ids: have.map((s) => s.id) });
      try {
        await S.registerContentScripts(list.map((s) => Object.assign({ persistAcrossSessions: true }, s)));
      } catch (e) {
        if (!/persistAcrossSessions/i.test(String(e && e.message))) throw e;
        await S.registerContentScripts(list);
      }
      log.info("скрипты", SITES[site].label, "зарегистрированы");
    }

    async function injectOpen(site) {
      const S = chrome.scripting;
      const cfg = SITES[site];
      const open = await chrome.tabs.query({ url: cfg.tabs }).catch(() => []);
      const ours = new Set([...CPX.router.siteTabs].filter((t) => t.site === site).map((t) => t.tabId));
      const iso = cfg.scripts.find((s) => !s.world);
      const main = cfg.scripts.find((s) => s.world === "MAIN");
      for (const t of open) {
        if (typeof t.id !== "number" || ours.has(t.id) || t.discarded) continue;
        const target = { tabId: t.id };
        try {
          if (iso.css) await S.insertCSS({ target, files: iso.css });
          await S.executeScript({ target, files: iso.js });
          await S.executeScript({ target, files: main.js, world: "MAIN" });
        } catch (e) {
          log.warn("не встал во вкладку", cfg.label + ":", e && e.message);
        }
      }
    }

    async function iconData(name) {
      const out = {};
      for (const n of [16, 32]) {
        const r = await fetch(chrome.runtime.getURL("icons/" + name + "-" + n + ".png"));
        const bmp = await createImageBitmap(await r.blob());
        const c = new OffscreenCanvas(n, n);
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0, n, n);
        out[n] = g.getImageData(0, 0, n, n);
      }
      return out;
    }

    async function syncHint(site, want) {
      const dc = chrome.declarativeContent;
      if (!dc || !dc.onPageChanged) return;
      const h = SITES[site].hint;
      const rules = await new Promise((r) => dc.onPageChanged.getRules([h.id], (x) => r(x || [])));
      if (want === rules.length > 0) return;
      await new Promise((r) => dc.onPageChanged.removeRules([h.id], () => r()));
      if (!want) return;
      const imageData = await iconData(h.icon);
      await new Promise((r) =>
        dc.onPageChanged.addRules(
          [
            {
              id: h.id,
              conditions: [new dc.PageStateMatcher({ pageUrl: h.url })],
              actions: [new dc.SetIcon({ imageData })],
            },
          ],
          () => r(),
        ),
      );
    }

    function hidePageAction(tab) {
      const pa = chrome.pageAction;
      if (
        !tab ||
        !ST[tab.site] ||
        !ST[tab.site].on ||
        !pa ||
        !pa.hide ||
        typeof tab.tabId !== "number" ||
        tab.tabId < 0
      )
        return;
      Promise.resolve(pa.hide(tab.tabId)).catch(() => {});
    }

    function sync(site, reason) {
      chain = chain
        .then(async () => {
          const st = ST[site];
          const g = await granted(site);
          const was = st.on;
          st.on = g;
          await syncScripts(site, g).catch((e) => CPX.report("sites:scripts:" + site, e));
          await syncHint(site, !g).catch((e) => CPX.report("sites:hint:" + site, e));
          if (!st.known || was !== g) {
            st.known = true;
            log.info(SITES[site].label, g ? "включён" : "выключен", "(" + reason + ")");
            ev.emit("change", site, g);
            const tabs = [...CPX.router.siteTabs].filter((t) => t.site === site);
            if (g && was === false && reason === "added")
              await injectOpen(site).catch((e) => CPX.report("sites:inject:" + site, e));
            if (!g) for (const t of tabs) CPX.router.toTab(t, "site.off", {});
            if (g) for (const t of tabs) hidePageAction(t);
          }
        })
        .catch((e) => CPX.report("sites:sync", e));
      return chain;
    }
    const syncAll = (reason) => Promise.all(Object.keys(SITES).map((s) => sync(s, reason)));

    const touched = (p) =>
      Object.keys(SITES).filter(
        (s) => !!(p && Array.isArray(p.origins) && p.origins.some((o) => SITES[s].origins.includes(o))),
      );
    if (chrome.permissions && chrome.permissions.onAdded) {
      chrome.permissions.onAdded.addListener((p) => touched(p).forEach((s) => sync(s, "added")));
      chrome.permissions.onRemoved.addListener((p) => touched(p).forEach((s) => sync(s, "removed")));
    }
    CPX.router.ev.on("site:open", hidePageAction);
    CPX.router.ev.on("site:channels", () => {
      for (const t of CPX.router.siteTabs) hidePageAction(t);
    });

    if (chrome.scripting && chrome.scripting.unregisterContentScripts)
      chrome.scripting.unregisterContentScripts({ ids: ["cpx-yt-iso", "cpx-yt-main"] }).catch(() => {});

    syncAll("start").finally(() => readyResolve());

    CPX.router.handle("sites.state", async () => {
      await ready;
      const out = {};
      for (const s of Object.keys(SITES)) out[s] = { on: await granted(s) };
      return out;
    });

    return {
      ev,
      ready,
      on: (site) => !!(ST[site] && ST[site].on),
      anyOn: () => Object.values(ST).some((x) => x.on),
      list: () => Object.keys(SITES),
    };
  })();

  CPX.diag.add("sites", () => {
    const out = {};
    for (const s of CPX.sites.list())
      out[s] = { on: CPX.sites.on(s), tabs: [...CPX.router.siteTabs].filter((t) => t.site === s).length };
    return out;
  });
}
