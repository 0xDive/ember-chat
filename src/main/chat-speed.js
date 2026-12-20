export default function mainChatSpeed(CPX) {
  const WINDOW = 10000;
  const MINUTE = 60000;
  const START_MS = 3000;
  const SEL = "#chat-room-header-label";
  const on = () => CPX.settings.get("chat.speed") === true;

  CPX.i18n.add({
    ru: {
      "speed.val": "{n} сообщ./с",
      "speed.wait": "… сообщ./с",
      "speed.head": "Скорость чата",
      "speed.sec": "За 10 с",
      "speed.min": "За минуту",
      "speed.minV": "{n} сообщ.",
    },
    en: {
      "speed.val": "{n} msg/s",
      "speed.wait": "… msg/s",
      "speed.head": "Chat speed",
      "speed.sec": "Last 10 s",
      "speed.min": "Last minute",
      "speed.minV": "{n} messages",
    },
  });

  const S = { times: [], head: 0, since: 0, el: null, title: null, timer: 0, unsub: null, ch: "" };

  function prune(now) {
    const t = S.times;
    let h = S.head;
    while (h < t.length && now - t[h] > MINUTE) h++;
    if (h > 2000) {
      S.times = t.slice(h);
      h = 0;
    }
    S.head = h;
  }
  function counts(now) {
    prune(now);
    const t = S.times;
    let n10 = 0;
    for (let i = t.length - 1; i >= S.head && now - t[i] <= WINDOW; i--) n10++;
    return { n10, n60: t.length - S.head };
  }
  const num = (v, d) =>
    v.toLocaleString(CPX.i18n.lang === "ru" ? "ru-RU" : "en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  function rateText(now) {
    if (!S.since || now - S.since < START_MS) return CPX.t("speed.wait");
    const span = Math.min(WINDOW, now - S.since) / 1000;
    const r = counts(now).n10 / span;
    return CPX.t("speed.val", { n: num(r, r < 10 ? 1 : 0) });
  }

  function paint() {
    const now = Date.now();
    if (!S.el || !S.el.isConnected) return;
    const txt = rateText(now);
    if (S.el.textContent !== txt) S.el.textContent = txt;
  }

  function attach(h4) {
    if (!on() || (S.el && S.el.isConnected && h4.nextElementSibling === S.el)) return;
    if (S.el) S.el.remove();
    const el = document.createElement("span");
    el.className = "cpx-own cpx-chatspeed__val " + (typeof h4.className === "string" ? h4.className : "");
    el.addEventListener("mouseenter", () => {
      if (!CPX.ui || !CPX.ui.tip) return;
      const now = Date.now();
      const c = counts(now);
      CPX.safely("speed:tip", () =>
        CPX.ui.tip.show(
          el,
          {
            head: CPX.t("speed.head"),
            rows: [
              [CPX.t("speed.sec"), rateText(now)],
              [CPX.t("speed.min"), CPX.t("speed.minV", { n: num(c.n60, 0) })],
            ],
          },
          { side: "bottom", delay: 250 },
        ),
      );
    });
    el.addEventListener("mouseleave", () => CPX.ui && CPX.ui.tip && CPX.ui.tip.hide());
    h4.insertAdjacentElement("afterend", el);
    S.el = el;
    S.title = h4;
    paint();
  }

  function onMsg(m) {
    const T = CPX.chat.T;
    if (!m || !T || m.type !== T.MESSAGE || m.isHistorical) return;
    S.times.push(Date.now());
  }
  function reset() {
    S.ch = String((CPX.chat.state && CPX.chat.state.channelId) || "");
    S.times = [];
    S.head = 0;
    S.since = Date.now();
    paint();
  }

  function sync() {
    const want = on();
    document.documentElement.classList.toggle("cpx-chatspeed", want);
    if (!want) {
      if (S.unsub) S.unsub();
      S.unsub = null;
      clearInterval(S.timer);
      S.timer = 0;
      if (S.el) S.el.remove();
      S.el = null;
      return;
    }
    if (!S.unsub) {
      S.unsub = CPX.chat.onMessage((m) => onMsg(m));
      reset();
    }
    if (!S.timer) S.timer = setInterval(() => !document.hidden && CPX.safely("speed:paint", paint), 1000);
    const h4 = document.querySelector(SEL);
    if (h4) attach(h4);
  }

  CPX.boot.add(
    "chatSpeed",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(SEL, (h4) => CPX.safely("speed:attach", () => attach(h4)));

      const chk = () =>
        CPX.safely("speed:reset", () => String((CPX.chat.state && CPX.chat.state.channelId) || "") !== S.ch && reset());
      CPX.chat.on("change", chk);
      CPX.chat.on("attach", chk);
      CPX.settings.on("chat.speed", () => CPX.safely("speed:sync", sync));
      CPX.settings.on("general.lang", () => CPX.safely("speed:paint", paint));
      sync();
    },
    93,
  );

  CPX.diag.add("chatSpeed", () => ({
    on: on(),
    shown: !!(S.el && S.el.isConnected),
    text: S.el ? S.el.textContent : null,
    inMinute: S.times.length - S.head,
  }));
}
