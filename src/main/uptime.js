export default function mainUptime(CPX) {
  const SEL = "span.live-time";
  const DELAY = 250;
  const on = () => CPX.settings.get("channel.uptimeStart") !== false;

  CPX.i18n.add({
    ru: { "uptime.head": "Эфир начался", "uptime.today": "сегодня, {t}", "uptime.yesterday": "вчера, {t}" },
    en: { "uptime.head": "Stream started", "uptime.today": "today, {t}", "uptime.yesterday": "yesterday, {t}" },
  });

  function started(el) {
    const m = /(\d+):(\d{2}):(\d{2})/.exec(el.textContent || "");
    if (!m) return null;
    return Date.now() - ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000;
  }

  function fmt(ms) {
    const lang = CPX.i18n.lang === "ru" ? "ru-RU" : "en-US";
    const d = new Date(ms);
    const t = d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(new Date()) - day(d)) / 86400000);
    if (diff === 0) return CPX.t("uptime.today", { t });
    if (diff === 1) return CPX.t("uptime.yesterday", { t });
    return d.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "long" }) + ", " + t;
  }

  function bind(el) {
    if (el._cpxUptime) return;
    el._cpxUptime = true;
    el.addEventListener("mouseenter", () => {
      if (!on() || !CPX.ui || !CPX.ui.tip) return;
      const at = started(el);
      if (at == null) return;
      CPX.safely("uptime:tip", () =>
        CPX.ui.tip.show(el, { head: CPX.t("uptime.head"), text: fmt(at) }, { side: "top", delay: DELAY }),
      );
    });
    el.addEventListener("mouseleave", () => CPX.ui && CPX.ui.tip && CPX.ui.tip.hide());
  }

  CPX.boot.add(
    "uptime",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(SEL, bind);
    },
    73,
  );
}
