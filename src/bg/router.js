export default function bgRouter(CPX) {
  CPX.router = (() => {
    const ev = new CPX.Emitter();
    const handlers = new Map();
    const tabs = new Set();
    const siteTabs = new Set();
    const extPorts = new Set();
    const TWITCH_URL = /^https:\/\/([a-z0-9-]+\.)*twitch\.tv\//i;
    const SITE_URL = { kick: /^https:\/\/kick\.com\//i };
    const SITE_ID = { kick: /^kick:\d{1,20}$/ };
    const siteOfId = (id) => Object.keys(SITE_ID).find((k) => SITE_ID[k].test(id)) || "";

    const SITE_METHODS = new Set([
      "tab.setChannels",
      "settings.getAll",
      "settings.set",
      "clock.get",
      "emotes.global",
      "emotes.channel",
      "emotes.keep",
      "cosm.users",
      "cosm.sets",
      "diag.bg",
    ]);
    const SITE_EVENTS = new Set([
      "settings.changed",
      "clock",
      "emotes.global",
      "emotes.channel",
      "cosm.update",
      "site.off",
    ]);

    const SITE_SETTING = /^(general\.(lang|noAppear|consent)$|emotes\.|input\.|player\.ambient|kick\.)/;
    const siteSetting = (k) => SITE_SETTING.test(String(k));
    function siteEvent(e, d) {
      if (!SITE_EVENTS.has(e)) return undefined;
      if (e !== "settings.changed") return d;
      const ch = {};
      for (const k in (d && d.changes) || {}) if (siteSetting(k)) ch[k] = d.changes[k];
      return Object.keys(ch).length ? { changes: ch } : undefined;
    }
    const viewerKey = (key) => key === "general.lang" || /^chat\.(preview|twir|confirmUpload)/.test(key);
    // Only the active service flag crosses into the isolated script. Keys stay in storage.
    let ruina = true;
    const uploaderReady = chrome.storage.local.get("uploaders").then(({ uploaders }) => {
      ruina = (uploaders?.active ?? "ruina") === "ruina";
    });
    function sendViewer(port, values) {
      const filtered = Object.fromEntries(Object.entries(values).filter(([k]) => viewerKey(k)));
      void uploaderReady.then(() => post(port, { t: "viewer", values: { ...filtered, ruina } }));
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.uploaders) return;
      ruina = (changes.uploaders.newValue?.active ?? "ruina") === "ruina";
      CPX.settings.load().then((values) => {
        for (const t of [...tabs, ...siteTabs]) sendViewer(t.port, values);
      });
    });
    function sendEvt(t, e, d) {
      if (t.site !== "twitch") {
        d = siteEvent(e, d);
        if (d === undefined) return;
      }
      post(t.port, { t: "evt", e, d });
    }
    const KEEP_MS = 20000;
    let keepTimer = 0;
    const pageTabs = () => tabs.size + siteTabs.size;
    function keepAwake() {
      if (pageTabs() && !keepTimer) {
        keepTimer = setInterval(() => {
          for (const t of tabs) post(t.port, { t: "keep" });
          for (const t of siteTabs) post(t.port, { t: "keep" });
        }, KEEP_MS);
      } else if (!pageTabs() && keepTimer) {
        clearInterval(keepTimer);
        keepTimer = 0;
      }
    }

    function handle(name, fn, opts) {
      handlers.set(name, { fn, page: !!(opts && opts.page) });
    }

    async function dispatch(name, params, ctx) {
      if (/^(?:eblo\.|auth\.login|consent\.|plus\.setProfile|native\.)/.test(name)) throw new Error("Service disabled");
      const h = handlers.get(name);
      if (!h) throw Object.assign(new Error("неизвестный метод " + name), { code: "unknown" });
      if (ctx.from === "page" && !h.page)
        throw Object.assign(new Error("метод недоступен странице: " + name), { code: "forbidden" });
      if (ctx.tab && ctx.tab.site !== "twitch" && !SITE_METHODS.has(name))
        throw Object.assign(new Error("метод недоступен сайту " + ctx.tab.site + ": " + name), { code: "forbidden" });
      return await h.fn(params || {}, ctx);
    }

    function post(port, msg) {
      try {
        port.postMessage(msg);
        return true;
      } catch (_) {
        return false;
      }
    }

    function allChannels(set) {
      const out = new Map();
      for (const t of set || tabs) for (const [id, login] of t.channels) out.set(id, login);
      return out;
    }

    chrome.runtime.onConnect.addListener((port) => {
      const sender = port.sender || {};
      if (sender.id !== chrome.runtime.id) return port.disconnect();

      if (port.name === "cpx-ext") {
        if (!sender.url || !sender.url.startsWith(chrome.runtime.getURL(""))) return port.disconnect();
        extPorts.add(port);
        port.onDisconnect.addListener(() => extPorts.delete(port));
        return;
      }

      if (port.name === "ember-media") return;
      if (port.name !== "cpx-tab") return port.disconnect();
      const site = !sender.url
        ? ""
        : TWITCH_URL.test(sender.url)
          ? "twitch"
          : Object.keys(SITE_URL).find((k) => SITE_URL[k].test(sender.url)) || "";
      if (!site) return port.disconnect();
      const other = site !== "twitch";
      const set = other ? siteTabs : tabs;

      const tab = {
        port,
        tabId: sender.tab ? sender.tab.id : -1,
        frameId: sender.frameId || 0,
        url: sender.url,
        site,
        channels: new Map(),
      };
      set.add(tab);
      keepAwake();
      post(port, { t: "hello" });
      CPX.settings.load().then((values) => sendViewer(port, values));
      ev.emit(other ? "site:open" : "tab:open", tab);

      port.onMessage.addListener((m) => {
        if (!m || typeof m !== "object") return;
        if (m.t === "ping") return;
        if (m.t !== "req" || typeof m.m !== "string") return;
        dispatch(m.m, m.p, { from: "page", tab, sender }).then(
          (r) => post(port, { t: "res", id: m.id, ok: true, r: r === undefined ? null : r }),
          (e) => {
            if (e && e.code !== "forbidden" && e.code !== "unknown" && !e.quiet) CPX.report("call:" + m.m, e);
            post(port, { t: "res", id: m.id, ok: false, e: String((e && e.message) || e), code: e && e.code });
          },
        );
      });

      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        set.delete(tab);
        keepAwake();
        const had = tab.channels.size > 0;
        tab.channels.clear();
        ev.emit(other ? "site:close" : "tab:close", tab);
        if (had) ev.emit(other ? "site:channels" : "channels", allChannels(set));
      });
    });

    const EXT_ORIGIN = chrome.runtime.getURL("");
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (!msg || !msg.cpxCall || sender.id !== chrome.runtime.id) return false;
      if (typeof sender.url !== "string" || !sender.url.startsWith(EXT_ORIGIN)) return false;
      dispatch(msg.m, msg.p, { from: "ext", sender }).then(
        (r) => sendResponse({ ok: true, r: r === undefined ? null : r }),
        (e) => sendResponse({ ok: false, e: String((e && e.message) || e), code: e && e.code }),
      );
      return true;
    });

    handle(
      "tab.setChannels",
      (p, ctx) => {
        const other = ctx.tab.site !== "twitch";
        const list = Array.isArray(p.channels) ? p.channels.slice(0, 10) : [];
        const next = new Map();
        for (const c of list) {
          const id = String((c && c.id) || "");
          if (other ? siteOfId(id) === ctx.tab.site : /^\d{1,20}$/.test(id))
            next.set(
              id,
              String(c.login || "")
                .toLowerCase()
                .slice(0, 40),
            );
        }
        ctx.tab.channels = next;
        if (other) ev.emit("site:channels", allChannels(siteTabs));
        else {
          ev.emit("tab:channels", ctx.tab);
          ev.emit("channels", allChannels());
        }
        return true;
      },
      { page: true },
    );

    handle("diag.bg", () => CPX.diag());

    return {
      handle,
      dispatch,
      ev,

      toTab(tab, e, d) {
        sendEvt(tab, e, d);
      },

      toChannel(channelId, e, d) {
        const id = String(channelId);
        for (const t of siteOfId(id) ? siteTabs : tabs) if (t.channels.has(id)) sendEvt(t, e, d);
      },

      broadcast(e, d) {
        if (e === "settings.changed" && Object.keys(d.changes).some(viewerKey)) {
          CPX.settings.load().then((values) => {
            for (const t of [...tabs, ...siteTabs]) sendViewer(t.port, values);
          });
        }
        for (const t of tabs) post(t.port, { t: "evt", e, d });
        for (const t of siteTabs) sendEvt(t, e, d);
        for (const p of extPorts) post(p, { t: "evt", e, d });
      },

      toTabs(e, d) {
        for (const t of tabs) post(t.port, { t: "evt", e, d });
      },

      toSite(site, e, d) {
        for (const t of siteTabs) if (t.site === site) post(t.port, { t: "evt", e, d });
      },

      toExt(e, d) {
        for (const p of extPorts) post(p, { t: "evt", e, d });
      },
      get tabs() {
        return tabs;
      },
      get siteTabs() {
        return siteTabs;
      },
      pageTabs,
      channels: () => allChannels(tabs),
      siteChannels: () => allChannels(siteTabs),
      siteSetting,
      siteOfId,
    };
  })();

  CPX.diag.add("router", () => ({
    tabs: CPX.router.tabs.size,
    channels: [...CPX.router.channels().values()],
    siteTabs: [...CPX.router.siteTabs].map((t) => t.site + (t.frameId ? "@" + t.frameId : "")),
    siteChannels: [...CPX.router.siteChannels().keys()],
  }));
}
