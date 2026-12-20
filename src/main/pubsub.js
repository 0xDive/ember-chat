export default function mainPubsub(CPX) {
  CPX.pubsub = (() => {
    const log = CPX.log("pubsub");
    const ev = new CPX.Emitter();
    const KEY = "__twitch_pubsub_events";
    let src = null;
    let value;

    function onNote(e) {
      let d = e && e.detail;
      if (typeof d === "string") {
        try {
          d = JSON.parse(d);
        } catch (_) {
          return;
        }
      }
      if (!d || typeof d !== "object" || typeof d.type !== "string" || !d.data || typeof d.data !== "object") return;
      ev.emit(d.type, d.data);
    }

    function attach(s) {
      if (s === src) return;
      if (src) src.removeEventListener("notification", onNote);
      src = s && typeof s.addEventListener === "function" ? s : null;
      if (src) {
        src.addEventListener("notification", onNote);
        log.debug("уведомления Twitch подключены");
      }
    }

    try {
      value = window[KEY];
      Object.defineProperty(window, KEY, {
        configurable: true,
        get: () => value,
        set: (v) => {
          value = v;
          CPX.safely("pubsub:attach", () => attach(v));
        },
      });
    } catch (_) {}

    CPX.boot.add(
      "pubsub",
      () => {
        if (window.top !== window) return;
        attach(window[KEY]);
        setInterval(() => CPX.safely("pubsub:attach", () => attach(window[KEY])), 2000);
      },
      33,
    );

    const api = { on: (type, fn) => ev.on(type, fn), attached: () => !!src };

    CPX.diag.add("pubsub", () => ({ attached: !!src }));
    return api;
  })();
}
