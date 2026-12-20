export default function mainPlayerVod(CPX) {
  const CUR = '[data-a-target="player-seekbar-current-time"]';

  const name = (value) => ({ kind: "Name", value });
  const field = (n) => ({ kind: "Field", name: name(n), arguments: [], directives: [] });
  const FRAG = {
    kind: "Document",
    definitions: [
      {
        kind: "FragmentDefinition",
        name: name("CpxVodClock"),
        typeCondition: { kind: "NamedType", name: name("Video") },
        directives: [],
        selectionSet: { kind: "SelectionSet", selections: [field("createdAt"), field("broadcastType")] },
      },
    ],
  };
  const S = { vid: "", start: null };
  const nodes = new Map();
  const on = () => CPX.settings.get("player.vodClock") !== false;

  CPX.i18n.add({
    ru: { "vodclock.tip": "Время эфира по вашим часам" },
    en: { "vodclock.tip": "Live time in your local time" },
  });

  const vodId = () => {
    const m = /\/videos?\/(\d+)/.exec(location.pathname);
    return CPX.route.kind === "video" && m ? m[1] : "";
  };
  const lang = () => (CPX.i18n.lang === "ru" ? "ru-RU" : "en-US");

  function startOf(id) {
    if (S.vid !== id) {
      S.vid = id;
      S.start = null;
    }
    if (S.start !== null) return S.start;
    const ap = CPX.twitch.apollo();
    let v = null;
    try {
      v = ap && ap.cache.readFragment({ id: "Video:" + id, fragment: FRAG });
    } catch (_) {
      v = null;
    }
    if (!v || !v.createdAt) return null;
    const t = Date.parse(v.createdAt);
    S.start = v.broadcastType === "ARCHIVE" && t > 0 ? t : 0;
    return S.start;
  }

  function secs(txt) {
    const p = String(txt || "")
      .trim()
      .split(":");
    if (p.length < 2 || p.some((x) => !/^\d+$/.test(x))) return null;
    return p.reduce((a, x) => a * 60 + +x, 0);
  }

  function fmt(ms) {
    const d = new Date(ms);
    const t = d.toLocaleTimeString(lang(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (CPX.settings.get("player.vodClockDate") === false) return t;
    const opt = { day: "numeric", month: "short" };
    if (d.getFullYear() !== new Date().getFullYear()) opt.year = "numeric";
    return d.toLocaleDateString(lang(), opt) + ", " + t;
  }

  function render(n) {
    const id = vodId();
    const st = on() && id ? startOf(id) : 0;
    const s = secs(n.cur.textContent);
    const show = !!st && s != null;
    n.el.hidden = !show;
    if (!show) return;
    n.at = st + s * 1000;
    const txt = fmt(n.at);
    if (n.el.textContent !== txt) n.el.textContent = txt;
  }
  const renderAll = () => nodes.forEach((n) => CPX.safely("vodclock:render", () => render(n)));

  function attach(cur) {
    if (nodes.has(cur)) return;
    const n = { cur, el: CPX.el("p", { class: cur.className + " cpx-own cpx-vodclock" }), at: 0, mo: null };
    n.el.hidden = true;
    n.el.addEventListener("mouseenter", () => {
      if (!n.at || !CPX.ui || !CPX.ui.tip) return;
      const full = new Date(n.at).toLocaleDateString(lang(), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      CPX.safely("vodclock:tip", () =>
        CPX.ui.tip.show(n.el, { head: CPX.t("vodclock.tip"), text: full }, { side: "top", delay: 250 }),
      );
    });
    n.el.addEventListener("mouseleave", () => CPX.ui && CPX.ui.tip && CPX.ui.tip.hide());
    cur.after(n.el);
    n.mo = new MutationObserver(CPX.guard("vodclock:tick", () => render(n)));
    n.mo.observe(cur, { childList: true, characterData: true, subtree: true });
    nodes.set(cur, n);

    CPX.dom.gone(cur, () => {
      n.mo.disconnect();
      n.el.remove();
      nodes.delete(cur);
    });
    render(n);
  }

  CPX.boot.add(
    "vodClock",
    () => {
      if (window.top !== window) return;
      CPX.dom.on(CUR, attach);
      CPX.settings.on("player.vodClock", renderAll);
      CPX.settings.on("player.vodClockDate", renderAll);
      CPX.route.on(renderAll);
    },
    74,
  );
}
