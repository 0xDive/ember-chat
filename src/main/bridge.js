import { BRIDGE_ID } from "../common/bridge.js";

export default function mainBridge(CPX) {
  CPX.bg = (() => {
    const log = CPX.log("bridge");
    const ev = new CPX.Emitter();
    const pending = new Map();
    const early = [];
    let port = null;
    let seq = 0;
    let bgUp = false;
    let dead = false;
    let readyResolve;
    const ready = new Promise((r) => (readyResolve = r));

    function markDead(reason) {
      if (dead) return;
      dead = true;
      bgUp = false;
      for (const p of pending.values()) {
        clearTimeout(p.timer);
        p.reject(Object.assign(new Error("расширение перезапущено — обновите страницу"), { code: "dead" }));
      }
      pending.clear();
      ev.emit("bridge:dead", { reason: reason || "" });
    }

    function onPortMessage(e) {
      const m = e.data;
      if (!m || typeof m !== "object") return;
      if (m.t === "res") {
        const p = pending.get(m.id);
        if (!p) return;
        pending.delete(m.id);
        clearTimeout(p.timer);
        if (m.ok) p.resolve(m.r);
        else p.reject(Object.assign(new Error(m.e || "ошибка фона"), { code: m.code }));
      } else if (m.t === "evt") {
        if (m.e === "bridge:dead") return markDead();
        if (m.e === "bridge:bg") bgUp = !!(m.d && m.d.up);
        ev.emit(m.e, m.d);
      }
    }

    function attach(p) {
      port = p;
      for (const m of early.splice(0)) p.postMessage(m);
      readyResolve();
      log.debug("мост с ISOLATED установлен");
    }

    function handshake() {
      if (port) return;
      window.postMessage({ cpxBridge: "hello", v: 2, b: BRIDGE_ID, ver: CPX.version }, "*");
    }

    let probing = false;

    function probe(reason) {
      if (!port || dead || probing) return;
      probing = true;
      call("iso.ping", null, { timeout: 5000 })
        .catch((err) => {
          if (err && err.code === "timeout") {
            log.warn(
              "ISOLATED не отвечает (расширение обновлено или выключено) — связь с фоном до обновления страницы потеряна",
            );
            markDead(reason);
          }
        })
        .finally(() => (probing = false));
    }
    window.addEventListener("message", (e) => {
      const d = e.data;
      if (e.source !== window || !d || typeof d !== "object") return;
      if (d.cpxBridge === "port") {
        if (d.b !== BRIDGE_ID || port || !e.ports || !e.ports[0]) return;
        const p = e.ports[0];
        p.onmessage = onPortMessage;
        if (d.bgUp) bgUp = true;
        return attach(p);
      }

      if (d.cpxBridge === "hello")
        return (
          d.b !== BRIDGE_ID && ev.emit("bridge:twin", { ver: typeof d.ver === "string" ? d.ver.slice(0, 20) : "" })
        );
      if (d.cpxBridge !== "iso-ready") return;
      if (!port) return d.b === BRIDGE_ID && handshake();

      probe("");
    });
    handshake();

    function send(msg) {
      if (port) port.postMessage(msg);
      else early.push(msg);
    }

    function call(method, params, opts) {
      if (dead)
        return Promise.reject(
          Object.assign(new Error("расширение перезапущено — обновите страницу"), { code: "dead" }),
        );
      const id = ++seq;
      const timeout = (opts && opts.timeout) || 20000;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(Object.assign(new Error("нет ответа фона: " + method), { code: "timeout" }));
        }, timeout);
        pending.set(id, { resolve, reject, timer });
        send({ t: "req", id, m: method, p: params == null ? null : params });
      });
    }

    CPX.diag.add("bridge", () => ({ attached: !!port, bgUp, dead, pending: pending.size }));

    return {
      call,
      on: (name, fn) => ev.on(name, fn),
      probe,
      ready,
      get up() {
        return bgUp;
      },
      get dead() {
        return dead;
      },
    };
  })();
}
