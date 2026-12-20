export default function mainEmojiModel(CPX) {
  CPX.emoji = (() => {
    const log = CPX.log("emoji");
    const RECENT_KEY = "input.emojiRecent";
    const TONE_KEY = "input.emojiTone";
    const RECENT_MAX = 36;
    const TONE_CH = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"];

    let parsed = null;

    function parse() {
      if (parsed) return parsed;
      const D = CPX.emojiData;
      const cats = [];
      const all = [];
      const byE = new Map();
      if (!D || !Array.isArray(D.cats) || !Array.isArray(D.list)) {
        log.warn("нет данных эмодзи");
        return (parsed = { cats, all, byE });
      }
      const ru = CPX.i18n.lang === "ru";
      D.cats.forEach((c, i) => {
        const items = [];
        for (const line of String(D.list[i] || "").split("\n")) {
          if (!line) continue;
          const f = line.split("\t");
          const it = { k: "emoji:" + f[0], e: f[0], en: f[1] || "", ru: f[2] || "", t: f[3] || "", cat: c[0] };
          items.push(it);
          all.push(it);
          byE.set(it.e, it);
        }
        cats.push({ key: c[0], title: ru ? c[2] : c[1], icon: c[3], items });
      });
      parsed = { cats, all, byE };
      return parsed;
    }

    CPX.settings.on("general.lang", () => {
      parsed = null;
    });

    const tone = () => {
      const v = +CPX.settings.get(TONE_KEY) || 0;
      return v >= 0 && v <= 5 ? v : 0;
    };
    let toneLocal = null;
    const curTone = () => (toneLocal != null ? toneLocal : tone());
    function setTone(v) {
      v = Math.max(0, Math.min(5, Math.round(+v || 0)));
      toneLocal = v;
      CPX.settings.set(TONE_KEY, v).catch((e) => log.warn("оттенок не сохранился:", e && e.message));
    }
    CPX.settings.on(TONE_KEY, () => {
      toneLocal = null;
    });

    function withTone(it, t) {
      if (!t || !it.t) return it.e;
      if (it.t.charAt(0) === "T") {
        const v = it.t.slice(1).split(" ");
        return v[t - 1] || it.e;
      }
      const cps = Array.from(it.e);
      let rest = cps.slice(1);
      if (rest[0] === String.fromCharCode(0xfe0f)) rest = rest.slice(1);
      return cps[0] + TONE_CH[t] + rest.join("");
    }
    const text = (it) => withTone(it, curTone());

    function rank(hay, q, sep) {
      const at = hay.indexOf(q);
      if (at < 0) return -1;
      if (hay.split(sep).includes(q)) return 0;
      const r = rankWord(hay, q, at);
      return r < 0 ? r : r + 1;
    }
    function rankWord(hay, q, at) {
      let best = 2;
      for (let i = at; i >= 0; i = hay.indexOf(q, i + 1)) {
        const start = i === 0 || /[\s|,:-]/.test(hay.charAt(i - 1));
        if (!start) continue;
        const end = i + q.length >= hay.length || /[\s|,:-]/.test(hay.charAt(i + q.length));
        if (end) return 0;
        best = 1;
      }
      return best;
    }
    function search(q) {
      q = String(q || "")
        .trim()
        .toLowerCase()
        .replace(/ё/g, "е");
      if (!q) return [];
      const P = parse();
      const direct = P.byE.get(q);
      const hits = [];
      P.all.forEach((it, i) => {
        if (it === direct) return;
        const a = rank(it.en, q, "|");
        const b = rank(it.ru.toLowerCase().replace(/ё/g, "е"), q, ", ");
        const r = a < 0 ? b : b < 0 ? a : Math.min(a, b);
        if (r >= 0) hits.push({ it, r, i });
      });
      hits.sort((x, y) => x.r - y.r || x.i - y.i);
      const out = hits.map((h) => h.it);
      if (direct) out.unshift(direct);
      return out;
    }

    let recentLocal = null;
    let recentPending = null;
    function recentRaw() {
      const raw = recentLocal || CPX.settings.get(RECENT_KEY);
      return Array.isArray(raw)
        ? raw.filter((x) => typeof x === "string" && x && x.length <= 40).slice(0, RECENT_MAX)
        : [];
    }
    function recent() {
      const P = parse();
      const out = [];
      for (const e of recentRaw()) {
        const it = P.byE.get(e);
        if (it) out.push(it);
      }
      return out;
    }
    const saveRecent = CPX.debounce(() => {
      const list = recentPending;
      recentPending = null;
      if (!list) return;
      CPX.settings.set(RECENT_KEY, list).catch((e) => log.warn("недавние эмодзи не сохранились:", e && e.message));
    }, 600);
    function pushRecent(it) {
      if (!it || !it.e) return;
      recentLocal = [it.e].concat(recentRaw().filter((e) => e !== it.e)).slice(0, RECENT_MAX);
      recentPending = recentLocal;
      saveRecent();
    }
    CPX.settings.on(RECENT_KEY, () => {
      if (!recentPending) recentLocal = null;
    });

    CPX.diag.add("emoji", () => ({
      parsed: !!parsed,
      count: parsed ? parsed.all.length : 0,
      recent: recentRaw().length,
      tone: curTone(),
    }));

    return {
      cats: () => parse().cats,
      search,
      recent,
      pushRecent,
      tone: curTone,
      setTone,
      text,
      withTone,
      TONES: TONE_CH.map((t) => "✋" + t),
    };
  })();
}
