export function detectLanguage(pref) {
  if (pref === "ru" || pref === "en") return pref;
  const nav = (typeof navigator !== "undefined" && (navigator.language || "")) || "";
  return /^(ru|uk|be|kk)\b/i.test(nav) ? "ru" : "en";
}

export default function commonI18n(CPX) {
  CPX.i18n = (() => {
    const dict = { ru: Object.create(null), en: Object.create(null) };
    let lang = detectLanguage("auto");

    function add(tables) {
      for (const l in tables) {
        if (!dict[l]) continue;
        Object.assign(dict[l], tables[l]);
      }
    }

    function t(key, vars) {
      let s = dict[lang][key];
      if (s == null) s = dict.en[key];
      if (s == null) return key;
      if (typeof s === "function") return s(vars || {});
      if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
      return s;
    }

    function plural(n, forms) {
      n = Math.abs(n) % 100;
      const n1 = n % 10;
      if (n > 10 && n < 20) return forms[2];
      if (n1 > 1 && n1 < 5) return forms[1];
      if (n1 === 1) return forms[0];
      return forms[2];
    }

    return {
      add,
      t,
      plural,
      setLang(pref) {
        lang = detectLanguage(pref);
      },
      get lang() {
        return lang;
      },
    };
  })();

  CPX.t = CPX.i18n.t;
}
