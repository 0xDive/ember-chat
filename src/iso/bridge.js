import { BRIDGE_ID } from "../common/bridge.js";

export default function isoBridge(CPX, syncViewer) {
  const log = CPX.log("iso-bridge");
  const HANDSHAKE_WINDOW_MS = 15000;
  const bornAt = Date.now();
  let pagePort = null;
  let bgPort = null;
  let bgUp = false;
  let dead = false;
  let retry = 0;
  let retryTimer = 0;
  const inflight = new Map();

  function toPage(msg) {
    if (pagePort) pagePort.postMessage(msg);
  }

  function evt(e, d) {
    toPage({ t: "evt", e, d });
  }

  function runtimeAlive() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function markDead() {
    if (dead) return;
    dead = true;
    bgUp = false;
    evt("bridge:dead", {});
    log.warn("расширение перезапущено — связь с фоном потеряна до обновления страницы");
  }

  function failInflight(code) {
    for (const id of inflight.keys()) toPage({ t: "res", id, ok: false, e: "фон недоступен", code });
    inflight.clear();
  }

  function connectBg() {
    clearTimeout(retryTimer);
    retryTimer = 0;
    if (dead) return;
    if (!runtimeAlive()) return markDead();
    let port;
    try {
      port = chrome.runtime.connect({ name: "cpx-tab" });
    } catch (e) {
      if (!runtimeAlive() || /context invalidated/i.test(String(e && e.message))) return markDead();
      scheduleReconnect();
      return;
    }
    bgPort = port;
    port.onMessage.addListener((m) => {
      if (bgPort !== port) return;
      if (!m || typeof m !== "object") return;
      if (m.t === "viewer") return syncViewer?.(m.values);
      if (m.t === "res") inflight.delete(m.id);
      if (m.t === "hello") {
        const wasDown = !bgUp;
        bgUp = true;
        retry = 0;
        if (wasDown) evt("bridge:bg", { up: true });
        return;
      }
      if (m.t === "keep") {
        try {
          port.postMessage({ t: "ping" });
        } catch (_) {}
        return;
      }
      toPage(m);
    });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (bgPort !== port) return;
      bgPort = null;
      if (bgUp) {
        bgUp = false;
        evt("bridge:bg", { up: false });
      }
      failInflight("bg-down");
      if (!runtimeAlive()) return markDead();
      scheduleReconnect();
    });
  }

  function resetBg(why) {
    if (dead) return;
    const old = bgPort;
    bgPort = null;
    if (old) {
      try {
        old.disconnect();
      } catch (_) {}
    }
    if (bgUp) {
      bgUp = false;
      evt("bridge:bg", { up: false });
    }
    failInflight("bg-down");
    if (!runtimeAlive()) return markDead();
    log.debug("связь с фоном заново:", why);
    retry = 0;
    connectBg();
  }

  function scheduleReconnect() {
    const delay = Math.min(5000, 200 * Math.pow(2, retry++));
    retryTimer = setTimeout(connectBg, delay);
  }

  function handleIso(m) {
    switch (m.m) {
      case "iso.ping":
        return true;
      case "iso.url":
        return chrome.runtime.getURL(String((m.p && m.p.path) || ""));
      case "iso.getText": {
        const url = chrome.runtime.getURL(String((m.p && m.p.path) || ""));
        return fetch(url).then((r) => r.text());
      }
      default: {
        const fn = isoMethods.get(m.m);
        if (fn) return fn((m.p && typeof m.p === "object" && m.p) || {});
        throw new Error("неизвестный метод моста: " + m.m);
      }
    }
  }
  const isoMethods = new Map();
  CPX.iso = { method: (name, fn) => isoMethods.set(name, fn), emit: (e, d) => evt(e, d) };

  function onPageMessage(e) {
    const m = e.data;
    if (!m || typeof m !== "object" || m.t !== "req" || typeof m.m !== "string") return;
    if (m.m.startsWith("iso.")) {
      Promise.resolve()
        .then(() => handleIso(m))
        .then(
          (r) => toPage({ t: "res", id: m.id, ok: true, r }),
          (err) => toPage({ t: "res", id: m.id, ok: false, e: String(err && err.message) }),
        );
      return;
    }
    if (dead) return toPage({ t: "res", id: m.id, ok: false, e: "расширение перезапущено", code: "dead" });
    if (!bgPort) {
      connectBg();
      if (!bgPort) return toPage({ t: "res", id: m.id, ok: false, e: "фон недоступен", code: "bg-down" });
    }
    inflight.set(m.id, true);
    try {
      bgPort.postMessage({ t: "req", id: m.id, m: m.m, p: m.p });
    } catch (e) {
      if (/disconnect|closed|invalidated/i.test(String(e && e.message))) resetBg("send");
      else {
        inflight.delete(m.id);
        toPage({ t: "res", id: m.id, ok: false, e: "запрос не передать", code: "bad" });
      }
    }
  }

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.cpxBridge !== "hello" || d.b !== BRIDGE_ID) return;
    if (pagePort) return;
    if (Date.now() - bornAt > HANDSHAKE_WINDOW_MS) {
      log.warn("позднее рукопожатие отклонено");
      return;
    }
    const ch = new MessageChannel();
    pagePort = ch.port1;
    pagePort.onmessage = onPageMessage;
    window.postMessage({ cpxBridge: "port", b: BRIDGE_ID, bgUp }, "*", [ch.port2]);
  });

  window.postMessage({ cpxBridge: "iso-ready", b: BRIDGE_ID }, "*");

  connectBg();

  setInterval(() => {
    if (bgPort) {
      try {
        bgPort.postMessage({ t: "ping" });
      } catch (_) {
        resetBg("ping");
      }
    } else if (!dead && !retryTimer) {
      connectBg();
    }
  }, 25000);

  window.addEventListener("pageshow", (e) => e.persisted && resetBg("bfcache"));
  document.addEventListener("resume", () => resetBg("resume"));

  CPX.diag.add("iso", () => ({ page: !!pagePort, bgUp, dead }));
}
