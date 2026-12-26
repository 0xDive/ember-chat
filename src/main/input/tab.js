import { swapLayout } from "../../common/personalization.js";
export default function mainInputTab(CPX) {
  const log = CPX.log("input:tab");
  const MIN = 2;
  const STRIP = 7;

  let st = null;
  let strip = null;

  const tabOn = () => CPX.settings.get("input.emotes") !== false && CPX.settings.get("input.tab") !== false;

  function inInput(t) {
    const ed = CPX.input.editorEl();
    return !!(ed && t && t instanceof Node && ed.contains(t));
  }

  function nicks(word) {
    const mp = CPX.input.provider("mention");
    if (!mp || typeof mp.getMatches !== "function") return [];
    let r = null;
    try {
      r = mp.getMatches(word, true);
    } catch (e) {
      CPX.report("input:tabNicks", e);
    }
    return Array.isArray(r) ? r.map((m) => String((m && m.replacement) || "")).filter(Boolean) : [];
  }

  function candidates(word) {
    const out = [];
    const seen = new Set();
    if (word.charAt(0) !== "@" && word.length >= MIN && CPX.input._tabEmotes) {
      let matches = CPX.input._tabEmotes(word);
      if (!matches.length && CPX.settings.get("input.layout")) matches = CPX.input._tabEmotes(swapLayout(word));
      for (const e of matches) {
        seen.add(e.token.toLowerCase());
        out.push(e);
      }
    }
    for (const t of nicks(word)) {
      const k = t.replace(/^@/, "").toLowerCase();
      if (seen.has(k) || seen.has(t.toLowerCase())) continue;
      seen.add(k);
      out.push({ token: t, nick: true });
    }
    return out;
  }

  function cursorAt(text) {
    const a = CPX.input.autocomplete();
    const p = a && typeof a.getCurrentCursorPosition === "function" ? Number(a.getCurrentCursorPosition()) : NaN;
    return p >= 0 && p <= text.length ? p : text.length;
  }

  function apply(text, s0, e0, matches, i, sep) {
    const token = matches[i].token;
    const value = text.slice(0, s0) + token + sep + text.slice(e0);
    const caret = Math.min(value.length, s0 + token.length + 1);
    st = { s0, token, matches, i, value, caret };
    CPX.input.setText(value, caret);
    show();
  }

  function tab(back) {
    const text = CPX.input.getText();
    const pos = cursorAt(text);
    if (st && st.value === text && st.caret === pos && st.matches.length > 1) {
      const n = st.matches.length;
      apply(text, st.s0, st.s0 + st.token.length, st.matches, (st.i + (back ? n - 1 : 1)) % n, "");
      return;
    }
    if (st && st.value === text && st.caret === pos) return;
    stop();
    let s0 = pos;
    while (s0 > 0 && !/\s/.test(text.charAt(s0 - 1))) s0--;
    let e0 = pos;
    while (e0 < text.length && !/\s/.test(text.charAt(e0))) e0++;
    let word = text.slice(s0, pos);
    if (word.charAt(0) === ":") word = word.slice(1);
    if (!word || (s0 === 0 && word.charAt(0) === "/")) return;
    const matches = candidates(word);
    if (!matches.length) return;
    apply(text, s0, e0, matches, back ? matches.length - 1 : 0, /\s/.test(text.charAt(e0)) ? "" : " ");
  }

  function show() {
    const ed = CPX.input.editorEl();

    const box = typeof CPX.input.box === "function" ? CPX.input.box() : ed && ed.closest(".chat-wysiwyg-input-box");
    if (!box || !st || st.matches.length < 2) return hide();
    if (!strip) {
      strip = CPX.el("div", { class: "cpx-own cpx-tabc cpx-mz cpx-k1 cpx-t-tip", role: "listbox" });

      strip.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const it = e.target instanceof Element ? e.target.closest("[data-i]") : null;
        if (!it || !st) return;
        const text = CPX.input.getText();
        if (text !== st.value) return stop();
        apply(text, st.s0, st.s0 + st.token.length, st.matches, Number(it.dataset.i), "");
        stop();
        CPX.input.focus();
      });
    }
    if (strip.parentNode !== box) box.appendChild(strip);
    const n = st.matches.length;
    const from = n > STRIP ? Math.min(Math.max(0, st.i - 2), n - STRIP) : 0;
    const items = [];
    for (let k = from; k < Math.min(n, from + STRIP); k++) {
      const m = st.matches[k];
      const on = k === st.i;
      const kids = [];
      if (m.nick) kids.push(CPX.el("span", { class: "cpx-tabc__at", text: "@" }));
      else if (m.src) {
        const img = CPX.el("img", { class: "cpx-tabc__img", alt: "" });
        const u = CPX.safe.imgUrl(m.src);
        if (u) {
          img.src = u;
          if (m.srcset) img.srcset = m.srcset;
          kids.push(img);
        }
      }
      kids.push(CPX.el("span", { class: "cpx-tabc__name", text: m.token.replace(/^@/, "") }));
      items.push(
        CPX.el(
          "div",
          {
            class: "cpx-tabc__it" + (on ? " cpx-tabc__it--on cpx-mz cpx-k1 cpx-t-acc" : ""),
            role: "option",
            "aria-selected": on ? "true" : "false",
            "data-i": String(k),
          },
          kids,
        ),
      );
    }
    items.push(CPX.el("span", { class: "cpx-tabc__n", text: st.i + 1 + "/" + n }));
    strip.replaceChildren(...items);
  }

  function hide() {
    if (strip && strip.parentNode) strip.remove();
  }

  function stop() {
    st = null;
    hide();
  }

  const onKey = CPX.guard("input:tabKey", (e) => {
    if (!inInput(e.target)) return;
    if (e.key !== "Tab") {
      if (st && !/^(Shift|Control|Alt|Meta)$/.test(e.key)) stop();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
    if (!tabOn() || CPX.input.suggesting()) return;
    if (!CPX.input.getText()) return;

    e.preventDefault();
    e.stopPropagation();
    tab(e.shiftKey);
  });

  CPX.boot.add(
    "input:tab",
    () => {
      window.addEventListener("keydown", onKey, true);

      window.addEventListener(
        "mousedown",
        (e) => {
          if (st && !(strip && e.target instanceof Node && strip.contains(e.target))) stop();
        },
        true,
      );
      document.addEventListener(
        "focusout",
        (e) => {
          if (st && inInput(e.target)) setTimeout(() => !inInput(document.activeElement) && stop(), 0);
        },
        true,
      );
      CPX.input.on("sent", stop);
      CPX.input.on("detach", stop);
      CPX.chat.on("change", stop);
      log.debug("перебор по Tab подключён");
    },
    76,
  );

  CPX.diag.add("inputTab", () => ({
    on: tabOn(),
    cycling: st ? { word: st.token, i: st.i, n: st.matches.length } : null,
    strip: !!(strip && strip.parentNode),
  }));
}
