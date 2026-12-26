export default function mainEmoteMenuUi(CPX) {
  const EM = CPX.emoteMenu;
  const log = CPX.log("emote-menu");

  const NATIVE = (CPX.input && CPX.input.EMOTE_BTN) || 'button[data-a-target="emote-picker-button"]';
  const BTTV_BTN = "#bttv-emote-picker-button-container button";
  const TILE_MIN = 36;
  const TILE_PAD = 8;
  const EMOJI_TILE = { w: 38, h: 40 };
  const WIDTH = 404;
  const WIDTH_MIN = 300;
  const WIDTH_MAX = 760;
  const NARROW = 380;
  const fxPreviewMax = () => (S && S.root && S.root.clientWidth > 0 && S.root.clientWidth < NARROW ? 56 : 88);

  CPX.i18n.add({
    ru: {
      "emm.button": "Смайлики Ember",
      "emm.nativeTip": "Смайлики Ember · Shift+щелчок — окно Twitch",
      "emm.bttvTip": "Смайлики Ember · Shift+щелчок — окно BetterTTV",
      "emm.search": "Поиск во всех наборах",
      "emm.conflict": "В чате появится {p}",
      "emm.searchEmoji": "Поиск эмодзи",
      "emm.searchFx": "Поиск эффектов",
      "emm.tab.emotes": "Смайлики",
      "emm.tab.emoji": "Эмодзи",
      "emm.tab.gif": "GIF",
      "emm.fx.tab": "Эффекты",
      "emm.tabs": "Вкладки меню",
      "emm.nav": "Разделы",
      "emm.grid": "Смайлики",
      "emm.hint": "Shift — не закрывать · квадратик — в избранное · правый щелчок — эффекты",
      "emm.hintNoFx": "Shift — не закрывать · квадратик или Alt — в избранное",
      "emm.hintEmoji": "Щелчок — вставить · Shift+щелчок — не закрывать",
      "emm.hintK": "Квадратик — в избранное · правый щелчок — эффекты",
      "emm.hintKNoFx": "Квадратик или Alt — в избранное",
      "emm.hintKEmoji": "Щелчок — вставить",
      "emm.detach": "Открепить окно",
      "emm.noInput": "Поле ввода не найдено — откройте чат канала",
      "emm.zw": "Zero-width: встаёт поверх предыдущего смайлика",
      "emm.zwShort": "Zero-width",
      "emm.fav.add": "В избранное",
      "emm.fav.remove": "Убрать из избранного",
      "emm.fav.added": "«{name}» — в избранном",
      "emm.fav.removed": "«{name}» убран из избранного",
      "emm.fav.full": "В избранном уже {n} смайликов — уберите лишние, чтобы добавить новый",
      "emm.menu.fx": "Эффекты…",
      "emm.menu.insert": "Вставить, не закрывая",
      "emm.tone": "Оттенок кожи",
      "emm.tone.0": "Без оттенка",
      "emm.tone.1": "Светлый",
      "emm.tone.2": "Средне-светлый",
      "emm.tone.3": "Средний",
      "emm.tone.4": "Средне-тёмный",
      "emm.tone.5": "Тёмный",
      "emm.emoji.recent": "Недавние",
      "emm.gif.off": "GIF недоступны",
      "emm.fx.added": "«{code}» у курсора — теперь выберите смайлик",
      "emm.fx.before": "Пишется перед смайликом",
      "emm.fx.beforePlus": "Перед смайликом · видно только в Ember",
      "emm.fx.after": "Пишется после смайлика",
    },
    en: {
      "emm.button": "Ember emotes",
      "emm.nativeTip": "Ember emotes · Shift+click for the Twitch one",
      "emm.bttvTip": "Ember emotes · Shift+click for the BetterTTV one",
      "emm.search": "Search all sets",
      "emm.conflict": "Chat will show {p}",
      "emm.searchEmoji": "Search emoji",
      "emm.searchFx": "Search effects",
      "emm.tab.emotes": "Emotes",
      "emm.tab.emoji": "Emoji",
      "emm.tab.gif": "GIF",
      "emm.fx.tab": "Effects",
      "emm.tabs": "Menu tabs",
      "emm.nav": "Sections",
      "emm.grid": "Emotes",
      "emm.hint": "Shift keeps it open · square: favorite · Right-click: effects",
      "emm.hintNoFx": "Shift keeps it open · square or Alt: favorite",
      "emm.hintEmoji": "Click to insert · Shift+click keeps it open",
      "emm.hintK": "Square: favorite · Right-click: effects",
      "emm.hintKNoFx": "Square or Alt: favorite",
      "emm.hintKEmoji": "Click to insert",
      "emm.detach": "Detach the window",
      "emm.noInput": "Chat input not found — open a channel chat",
      "emm.zw": "Zero-width: sits on top of the previous emote",
      "emm.zwShort": "Zero-width",
      "emm.fav.add": "Add to favorites",
      "emm.fav.remove": "Remove from favorites",
      "emm.fav.added": "“{name}” added to favorites",
      "emm.fav.removed": "“{name}” removed from favorites",
      "emm.fav.full": "You already have {n} favorite emotes — remove some to add a new one",
      "emm.menu.fx": "Effects…",
      "emm.menu.insert": "Insert and keep open",
      "emm.tone": "Skin tone",
      "emm.tone.0": "Default",
      "emm.tone.1": "Light",
      "emm.tone.2": "Medium-light",
      "emm.tone.3": "Medium",
      "emm.tone.4": "Medium-dark",
      "emm.tone.5": "Dark",
      "emm.emoji.recent": "Recent",
      "emm.gif.off": "GIFs are unavailable",
      "emm.fx.added": "“{code}” is at the cursor — now pick an emote",
      "emm.fx.before": "Goes before the emote",
      "emm.fx.beforePlus": "Before the emote · only Ember shows it",
      "emm.fx.after": "Goes after the emote",
    },
  });

  const el = (tag, attrs, kids) => CPX.el(tag, attrs, kids);
  const t = (k, v) => CPX.t(k, v);
  const menuOn = () => CPX.settings.get("input.menu") !== false;
  const keepOn = () => CPX.settings.get("input.menuKeep") !== false;

  const stays = () => !!(S && (S.win || keepOn()));
  const fxOn = () => CPX.settings.get("emotes.effects") !== false;
  const reduced = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const gifApi = () => (CPX.gifPicker && typeof CPX.gifPicker.mount === "function" ? CPX.gifPicker : null);

  let S = null;
  let refreshT = 0;

  function isOpen() {
    return !!(S && S.h && (S.win ? S.h.isOpen : S.h.open));
  }

  function open(o) {
    o = o || {};
    if (isOpen()) {
      if (o.view) setView(o.view, o.item);
      return S.h;
    }
    S = {
      view: "emotes",
      q: { emotes: "", emoji: "", effects: "" },
      mdl: null,
      sig: "",
      hover: null,
      tab: null,
      nav: "",
      preview: null,
      fxView: null,
      back: "emotes",
      scrollTop: { emotes: 0, emoji: 0 },
      pack: "",
      packScroll: new Map(),
      fxSig: "",
      flash: null,
      focusInput: false,
      recentSnap: EM.recent(),
      gif: null,
      gifH: null,
      trigger: o.trigger || null,
    };
    EM.askSelf();
    build();

    const strict = !!CPX.ui.inputAnchor();
    const anchor = strict
      ? () => CPX.ui.inputAnchor()
      : () => {
          const r = CPX.ui.chatRect();
          return { left: r.right - 12, top: r.bottom - 12, width: 1, height: 1 };
        };
    const mine = S;
    S.h = CPX.ui.popover({
      anchor,
      side: "top",
      align: "end",
      offset: 8,
      width: WIDTH,

      matchWidth: strict ? { min: WIDTH_MIN, max: WIDTH_MAX } : null,
      className: "cpx-emm-pop",
      kind: "cpx-emote-menu",
      tone: "panel",

      keepFocus: true,
      trigger: o.trigger || null,

      inside: strict && keepOn() ? chatField : null,
      label: t("emm.button"),
      content: S.root,
      onClose: (reason) => closed(mine, reason),
    });
    nativeActive(true);
    refresh(true);
    setView(o.view || "emotes", o.item);
    probeGif();

    CPX.safely("emote-menu:tw", () => EM.loadTwitch());
    CPX.ui.ready.then(() =>
      requestAnimationFrame(() => {
        if (S !== mine || !isOpen()) return;
        relayout();
        if (S.view !== "item") focusSearch();
      }),
    );
    return S.h;
  }

  function close(reason) {
    if (isOpen()) S.h.close(reason || "close");
  }

  function toggle(o) {
    if (isOpen()) close("toggle");
    else open(o);
  }

  function closed(mine, reason) {
    if (mine.moving) return;
    if (mine.ro) mine.ro.disconnect();
    if (mine.grid) mine.grid.destroy();
    if (mine.egrid) mine.egrid.destroy();
    animReset();
    dropGif(mine);
    clearTimeout(mine.flashT);
    clearTimeout(mine.learnT);
    clearTimeout(refreshT);
    refreshT = 0;
    if (S === mine) S = null;
    nativeActive(false, mine);

    if (mine.focusInput || reason === "esc") CPX.safely("emote-menu:focus", () => CPX.input.focus());
    log.debug("меню закрыто:", reason);
  }

  function finish() {
    if (!S) return;
    S.focusInput = true;
    close("done");
  }

  function chatField() {
    const r = CPX.input.root();
    return (r && (r.querySelector(".chat-input__textarea") || r.querySelector('[data-a-target="chat-input"]'))) || null;
  }

  function detach() {
    if (!S || S.win || !isOpen()) return false;
    const mine = S;
    const pop = S.h;
    const r = pop.el.getBoundingClientRect();
    const win = CPX.ui.window({
      kind: "cpx-emote-menu",
      header: false,
      bare: true,
      pinned: true,
      pinnable: false,
      dragAnywhere: true,
      className: "cpx-emm-win",
      width: Math.round(r.width),
      body: S.root,
      focus: false,
      label: t("emm.button"),
      onClose: (reason) => closed(mine, reason),
    });
    mine.moving = true;
    pop.close("float");
    mine.moving = false;
    S.win = win;
    S.h = win;
    win.move(r.left, r.top);
    setDetachBtn();
    CPX.ui.tip.hide();
    updateFoot();

    if (S.view === "gif") {
      if (S.gifH && S.gifH.focus) CPX.safely("emote-menu:gif:focus", () => S.gifH.focus());
    } else if (S.view !== "item") focusSearch();
    return true;
  }

  function setDetachBtn() {
    const b = S && S.detachBtn;
    if (!b) return;
    const label = S.win ? t("ui.close") : t("emm.detach");
    b.textContent = "";
    b.appendChild(CPX.ui.icon(S.win ? "close" : "external", 14));
    b.setAttribute("aria-label", label);
    b.setAttribute("data-cpx-tip", label);
    b.classList.toggle("cpx-emm-detach--x", !!S.win);
  }

  function build() {
    S.style = document.createElement("style");
    S.search = CPX.ui.input({
      icon: "search",
      placeholder: t("emm.search"),
      clearable: true,
      className: "cpx-emm-search",
      onInput: (v) => setQuery(v),
      onEsc: () => {
        S.search.value = "";
        setQuery("");
      },
    });
    S.toneBtn = el("button", {
      type: "button",
      class: "cpx-emm-tone cpx-mz cpx-k1 cpx-t-field",
      "aria-label": t("emm.tone"),
      "data-cpx-tip": t("emm.tone"),
      hidden: true,
    });
    S.toneBtn.addEventListener("click", onToneClick);
    S.top = el("div", { class: "cpx-emm-top" }, [S.search, S.toneBtn]);

    S.gifTop = el("div", { class: "cpx-emm-giftop", hidden: true });

    S.detachBtn = el("button", { type: "button", class: "cpx-emm-detach cpx-mz cpx-k1 cpx-t-field" });
    S.detachBtn.addEventListener("click", () => (S && S.win ? close("close") : detach()));
    S.bar = el("div", { class: "cpx-emm-bar" }, [S.top, S.gifTop, S.detachBtn]);
    setDetachBtn();
    S.tabs = el("div", { class: "cpx-emm-tabs", role: "tablist", "aria-label": t("emm.tabs") });
    S.tabs.addEventListener("click", onTabClick);
    S.space = el("div", { class: "cpx-emm-space" });
    S.scroll = el("div", { class: "cpx-emm-scroll", role: "listbox", "aria-label": t("emm.grid") }, [S.space]);
    S.espace = el("div", { class: "cpx-emm-space" });
    S.escroll = el(
      "div",
      { class: "cpx-emm-scroll", role: "listbox", "aria-label": t("emm.tab.emoji"), hidden: true },
      [S.espace],
    );
    S.gifBox = el("div", { class: "cpx-emm-gifbox", hidden: true });
    S.fxBox = el("div", { class: "cpx-emm-fxbox", hidden: true });

    S.main = el("div", { class: "cpx-emm-main", "data-nodrag": "" }, [S.scroll, S.escroll, S.gifBox, S.fxBox]);
    S.side = el("div", {
      class: "cpx-emm-side",
      role: "tablist",
      "aria-orientation": "vertical",
      "aria-label": t("emm.nav"),
      "data-nodrag": "",
    });
    S.side.addEventListener("click", onSideClick);
    S.body = el("div", { class: "cpx-emm-body" }, [S.main, S.side]);
    S.foot = el("div", { class: "cpx-emm-foot" });
    S.root = el("div", { class: "cpx-emm" }, [S.style, S.bar, S.tabs, S.body, S.foot]);

    S.root.addEventListener("mousedown", (e) => {
      const x = e.target;
      // The popover also prevents mousedown to keep focus, which would cancel native dragging.
      if (e.button === 0 && x.closest?.('.cpx-emm-cell[draggable="true"]')) {
        e.stopPropagation();
        return;
      }
      if (
        !(x instanceof Element) ||
        !x.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")
      )
        e.preventDefault();
    });

    const mine = S;
    S.grid = new EM.Grid({
      scroll: S.scroll,
      space: S.space,
      tile: tileOf,
      cell: emoteCell,
      fill: fillEmote,
      update: updateEmoteCell,
      pre: preloadEmote,
      onPreIdle: () => S === mine && (animPump(), aheadKick()),
      onView: () => S === mine && (animSweep(), aheadKick()),
      onSpy: (nav) => S === mine && S.view === "emotes" && !S.q.emotes && setNav(nav),
      onSel: () => S === mine && updateFoot(),
    });
    S.egrid = new EM.Grid({
      scroll: S.escroll,
      space: S.espace,
      tile: () => EMOJI_TILE,
      cell: emojiCell,
      fill: fillEmoji,
      update: (b, it) => b.dataset.filled && fillEmoji(b, it),
      onSpy: (nav) => S === mine && S.view === "emoji" && !S.q.emoji && setNav(nav),
      onSel: () => S === mine && updateFoot(),
    });
    for (const [sc, g] of [
      [S.scroll, S.grid],
      [S.escroll, S.egrid],
    ]) {
      sc.addEventListener("scroll", () => g.schedule(), { passive: true });
      sc.addEventListener("click", (e) => onCellClick(e, g));
      sc.addEventListener("contextmenu", (e) => onCellMenu(e, g));
      sc.addEventListener("mouseover", (e) => onCellOver(e, g));
      sc.addEventListener("mouseleave", () => setHover(null));
    }
    let dragged = "";
    const itemKey = (e) => mine.grid.flat[mine.grid.indexOf(e.target)]?.it.k;
    S.scroll.addEventListener("dragstart", (e) => {
      if (!e.target.closest(".cpx-emm-cell")?.draggable) return;
      dragged = itemKey(e);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("application/x-ember-favorite", dragged);
    });
    S.scroll.addEventListener("dragover", (e) => {
      if (dragged && itemKey(e)) e.preventDefault();
    });
    S.scroll.addEventListener("dragend", () => {
      dragged = "";
    });
    S.scroll.addEventListener("drop", (e) => {
      if (!dragged || !itemKey(e)) return;
      e.preventDefault();
      EM.moveFavorite(dragged, itemKey(e));
      dragged = "";
      refresh(true);
    });
    S.root.addEventListener("keydown", onKey);
    S.ro = new ResizeObserver(
      CPX.guard("emote-menu:resize", () => {
        if (S !== mine) return;

        S.root.classList.toggle("cpx-emm--narrow", S.root.clientWidth > 0 && S.root.clientWidth < NARROW);
        const g = curGrid();
        if (!g) return;
        const w = g.scroll.clientWidth;
        if (w && w !== g.width) relayout();
        else g.schedule();
      }),
    );
    S.ro.observe(S.root);
    S.ro.observe(S.scroll);
    S.ro.observe(S.escroll);
    renderTabs();
  }

  const curGrid = () => (!S ? null : S.view === "emotes" ? S.grid : S.view === "emoji" ? S.egrid : null);

  function focusSearch() {
    if (S && S.search && S.search.input.isConnected && !S.top.hidden) S.search.input.focus({ preventScroll: true });
  }

  function renderTabs() {
    S.tabs.textContent = "";
    const tab = (id, label, icon, extra) => {
      const b = el(
        "button",
        Object.assign(
          { type: "button", class: "cpx-emm-ttab", role: "tab", "data-v": id, "aria-selected": "false" },
          extra || {},
        ),
      );
      b.classList.add("cpx-mz", "cpx-k1");
      if (icon) b.appendChild(CPX.ui.icon(icon, 14));
      b.appendChild(el("span", { text: label }));
      S.tabs.appendChild(b);
      return b;
    };
    tab("emotes", t("emm.tab.emotes"), "smile");
    tab("emoji", t("emm.tab.emoji"), "emmEmoji");
    const g = S.gif;
    if (gifApi() && g && !g.hidden) {
      const b = tab(
        "gif",
        t("emm.tab.gif"),
        "emmGif",
        g.ok ? {} : { "aria-disabled": "true", "data-cpx-tip": g.reason || t("emm.gif.off") },
      );
      if (!g.ok) b.classList.add("cpx-emm-ttab--off");
    }
    if (fxOn()) tab("effects", t("emm.fx.tab"), "emmSparkle", { class: "cpx-emm-ttab cpx-emm-ttab--fx" });
    S.tab = null;
    setTabSel(S.view === "item" ? "effects" : S.view);
  }

  function setTabSel(v) {
    if (!S || v === S.tab) return;
    S.tab = v;
    for (const b of S.tabs.children) {
      const on = b.dataset.v === v;
      b.classList.toggle("cpx-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    }
  }

  function onTabClick(e) {
    const b = e.target.closest && e.target.closest(".cpx-emm-ttab");
    if (!b || !S) return;
    const v = b.dataset.v;
    if (b.getAttribute("aria-disabled") === "true") {
      CPX.ui.toast({ text: (S.gif && S.gif.reason) || t("emm.gif.off"), kind: "info" });
      return;
    }
    if (v === "effects" && S.view === "effects") return setView("emotes");
    setView(v);
    focusSearch();
  }

  function probeGif() {
    const api = gifApi();
    if (!api) return;
    const mine = S;
    const ch = (CPX.chat.state && CPX.chat.state.channelId) || "";
    Promise.resolve()
      .then(() => (typeof api.available === "function" ? api.available(ch) : { ok: true }))
      .then((r) => {
        if (S !== mine) return;
        r = r || {};
        S.gif = { ok: !!r.ok, reason: typeof r.reason === "string" ? r.reason.slice(0, 200) : "", hidden: !!r.hidden };
        renderTabs();
        if (S.view === "gif" && (!S.gif.ok || S.gif.hidden)) setView("emotes");
      })
      .catch((e) => {
        CPX.report("emote-menu:gif", e);
        if (S === mine) {
          S.gif = { ok: false, reason: t("emm.gif.off"), hidden: false };
          renderTabs();
        }
      });
  }

  function dropGif(st) {
    st = st || S;
    if (st && st.gifH) {
      const h = st.gifH;
      st.gifH = null;
      CPX.safely("emote-menu:gif:destroy", () => h.destroy && h.destroy());
    }
  }

  function sigOf(m) {
    const part = (x) => (x.items ? x.title + ":" + x.items.map((it) => it.k + "=" + it.n).join("|") : x.state);
    return (
      m.nav.map((n) => n.avatar || "").join(",") +
      m.sections.map((x) => x.id + "=" + part(x)).join(",") +
      "#" +
      (m.results ? m.results.length + "/" + (m.results[0] ? m.results[0].k : "") : -1)
    );
  }

  const emoteModel = () => EM.model({ q: S.q.emotes, recent: S.recentSnap });

  function refresh(force) {
    if (!S) return;

    if ((S.view === "effects" || S.view === "item") && EM.fx.sig() !== S.fxSig) rebuildFx();
    const m = emoteModel();
    const sig = sigOf(m);
    if (!force && sig === S.sig) return;
    S.sig = sig;
    S.mdl = m;
    if (!m.sections.some((s) => s.id === S.pack)) {
      S.pack =
        (m.sections.find((s) => s.kind === "channel" && s.items) || m.sections.find((s) => s.items) || m.sections[0])
          ?.id || "";
      S.hover = null;
      S.grid.reset();
    }
    if (S.view === "emotes") {
      renderSide();
      S.grid.sections = gridSections(m);
      S.grid.relayout({ anchor: true });
      selectBest();
      updateFoot();
    } else S.dirty = true;
  }

  function refreshSoon() {
    if (refreshT) return;
    refreshT = setTimeout(() => {
      refreshT = 0;
      CPX.safely("emote-menu:refresh", () => refresh(false));
    }, 250);
  }

  function gridSections(m) {
    if (m.q)
      return [
        {
          id: "results",
          nav: "",
          title: t("emm.s.results"),
          count: true,
          items: m.results,
          empty: t("emm.empty.search", { q: m.q }),
        },
      ];
    return m.sections
      .filter((s) => s.id === S.pack)
      .map((s) => ({
        id: s.id,
        nav: s.nav,
        title: s.title,
        count: !!s.items,
        items: s.items,
        state: s.state,
        text: s.text,
      }));
  }

  function tileOf(it) {
    const s = EM.size(it);
    return { w: Math.max(TILE_MIN, s.w + TILE_PAD), h: s.h + TILE_PAD };
  }

  function relayout() {
    if (!S) return;
    if (S.view === "emotes") {
      if (!S.mdl) return;
      S.grid.sections = gridSections(S.mdl);
      S.grid.relayout({ anchor: true });
      selectBest();
    } else if (S.view === "emoji") {
      S.egrid.sections = emojiSections();
      S.egrid.relayout({ anchor: true });
      selectBest();
    }
    updateFoot();
  }

  function selectBest() {
    const g = curGrid();
    if (!g) return;
    const q = S.view === "emotes" ? S.q.emotes : S.q.emoji;
    if (q && g.sel < 0 && g.flat.length) g.setSel(0, false);
  }

  function setQuery(v) {
    if (!S) return;
    const q = String(v || "");
    if (S.view === "effects") {
      S.q.effects = q;
      if (S.fxView && S.fxView.filter) S.fxView.filter(q);
      return;
    }
    if (S.view === "emoji") {
      S.q.emoji = q;
      S.egrid.reset();
      S.egrid.set(emojiSections());
      selectBest();
      setNav(S.egrid.nav);
      updateFoot();
      return;
    }
    showPack(S.pack, q);
  }

  function showPack(pack, q) {
    if (!S.q.emotes) S.packScroll.set(S.pack, S.grid.scroll.scrollTop);
    S.pack = pack;
    S.q.emotes = q;
    S.hover = null;
    S.grid.reset();
    if (q || S.mdl.q) {
      S.mdl.q = q.trim();
      S.mdl.results = EM.search(S.mdl.all, q);
    }
    S.grid.set(gridSections(S.mdl));
    if (!q) {
      S.grid.scroll.scrollTop = S.packScroll.get(S.pack) || 0;
      S.grid.paint();
    }
    selectBest();
    setNav(S.pack);
    updateFoot();
  }

  function emoteCell(it, i) {
    const fav = EM.isFav(it);
    const b = el("button", {
      type: "button",
      class:
        "cpx-emm-cell cpx-emm-cell--wait cpx-mz cpx-k1" +
        (it.zw ? " cpx-emm-cell--zw" : "") +
        (fav ? " cpx-emm-cell--fav" : ""),
      tabindex: "-1",
      role: "option",
      "aria-label": it.n,
      "data-i": String(i),
    });
    describeEmote(b, it);

    b.appendChild(el("span", { class: "cpx-emm-star", "data-act": "fav", "aria-hidden": "true" }));

    const still = EM.img(it, {
      still: true,
      size: EM.size(it),
      prio: 0,
      className: "cpx-emm-img cpx-emm-img--still",
      onDead: (img) => img.remove(),
    });
    if (still) {
      learnFrom(it, still);
      loadedOf(b, still);
      b.insertBefore(still, b.firstChild);
    } else if (it.p === "7tv") {
      plainEmote(b, it);
    }
    return b;
  }

  const emoteText = (it) => el("span", { class: "cpx-emm-cell__txt", text: it.n });

  function loadedOf(b, im) {
    if (im.complete && im.naturalWidth > 0) return b.classList.remove("cpx-emm-cell--wait");
    im.addEventListener("load", () => b.classList.remove("cpx-emm-cell--wait"), { once: true });
  }

  function slow7tv() {
    const R = CPX.imgRoute;
    return !!(R && R.slow && R.slow());
  }

  function plainEmote(b, it) {
    const im = EM.img(it, { size: EM.size(it), prio: 0, onDead: (img) => img.remove() });
    if (!im) {
      b.classList.remove("cpx-emm-cell--wait");
      return b.insertBefore(emoteText(it), b.firstChild);
    }
    learnFrom(it, im);
    loadedOf(b, im);
    b.insertBefore(im, b.firstChild);
  }

  const ANIM_MAX = 32;
  const ANIM_MAX_PRE = 24;
  const ANIM_GONE_MS = 500;
  const ANIM_SLOT_MS = 30000;
  const anim = { q: [], busy: 0, gen: 0, live: new Set(), dirty: false, soon: false };
  const animOk = new CPX.LRU(3000);
  const animMax = () => (S && S.grid && S.grid.preActive() ? ANIM_MAX_PRE : ANIM_MAX);
  function animQueue(b, it) {
    const j = { b, it, gen: anim.gen, at: Date.now() };
    if (animOk.has(it.k)) return animLoad(Object.assign(j, { free: true }));
    anim.q.push(j);
    anim.dirty = true;

    if (anim.soon) return;
    anim.soon = true;
    queueMicrotask(() => {
      anim.soon = false;
      CPX.safely("emote-menu:anim", animPump);
    });
  }

  function animSweep() {
    clearTimeout(anim.sweepT);
    anim.sweepT = 0;
    anim.dirty = true;
    const now = Date.now();
    let wait = false;
    for (const rec of [...anim.live]) {
      if (rec.b.isConnected) {
        rec.goneAt = 0;
        continue;
      }
      if (!rec.goneAt) rec.goneAt = now;
      if (now - rec.goneAt >= ANIM_GONE_MS) {
        if (rec.im && !(CPX.imgRoute && CPX.imgRoute.cancel && CPX.imgRoute.cancel(rec.im))) {
          rec.im.removeAttribute("srcset");
          rec.im.removeAttribute("src");
        }
        rec.cancelled = true;
        rec.end();
      } else wait = true;
    }

    if (wait) anim.sweepT = setTimeout(() => CPX.safely("emote-menu:sweep", animSweep), ANIM_GONE_MS);
    animPump();
  }

  function animReset() {
    anim.gen++;
    anim.q.length = 0;
    anim.busy = 0;
    anim.live.clear();
    clearTimeout(anim.sweepT);
    ahead.gen++;
    ahead.busy = 0;
    ahead.spent = 0;
    ahead.done.clear();
    clearTimeout(ahead.t);
  }

  const AHEAD_MAX = 16;
  const AHEAD_MAX_PRE = 12;
  const AHEAD_BUDGET = 250;
  const AHEAD_WAIT = 30000;
  const AHEAD_KICK = 150;
  const ahead = { busy: 0, spent: 0, gen: 0, done: new Set(), t: 0 };

  function aheadAllowed() {
    if (CPX.imgRoute && CPX.imgRoute.pending && CPX.imgRoute.pending(1) > 0) return false;
    const c = navigator.connection;
    return !(c && c.saveData);
  }

  function aheadKick() {
    clearTimeout(ahead.t);
    ahead.t = setTimeout(() => CPX.safely("emote-menu:ahead", aheadPump), AHEAD_KICK);
  }

  function aheadPump() {
    if (!S || !S.grid || S.view !== "emotes" || !isOpen() || !aheadAllowed()) return;
    const g = S.grid;
    const max = g.preActive() ? AHEAD_MAX_PRE : AHEAD_MAX;
    if (ahead.busy >= max || ahead.spent >= AHEAD_BUDGET) return;
    if (anim.q.length || anim.busy) return;
    const vr = g.visibleRange();
    if (!vr) return;
    const [a, b] = vr;
    const n = Math.max(1, b - a + 1);
    const flat = g.flat || [];
    const hi = Math.min(flat.length - 1, b + Math.round(1.5 * n));
    const lo = Math.max(0, a - Math.round(0.5 * n));
    const gen = ahead.gen;
    const take = (i) => {
      const f = flat[i];
      const it = f && f.it;
      if (!it || ahead.done.has(it.k) || !EM.stillUrls(it)) return;
      if (it.p === "7tv" && slow7tv()) return;
      ahead.done.add(it.k);
      const im = EM.img(it, { size: EM.size(it), detached: true, prio: 2 });
      if (!im) return;
      ahead.busy++;
      ahead.spent++;
      let fin = false;
      const done = () => {
        if (fin) return;
        fin = true;
        clearTimeout(t);
        if (gen !== ahead.gen) return;
        ahead.busy = Math.max(0, ahead.busy - 1);
        aheadPump();
      };
      const t = setTimeout(done, AHEAD_WAIT);
      im.addEventListener("load", () => (animOk.set(it.k, 1), done()), { once: true });
      im.addEventListener("error", done, { once: true });
    };

    for (let i = b + 1; i <= hi && ahead.busy < max && ahead.spent < AHEAD_BUDGET; i++) take(i);
    for (let i = a - 1; i >= lo && ahead.busy < max && ahead.spent < AHEAD_BUDGET; i--) take(i);
  }
  function animPump() {
    if (slow7tv()) {
      const rest = [];
      for (const j of anim.q.splice(0)) {
        if (j.it && j.it.p === "7tv") delete j.b.dataset.filled;
        else rest.push(j);
      }
      anim.q.push(...rest);
      if (!rest.length) return;
    }
    if (anim.dirty) {
      anim.dirty = false;

      const g = S && S.grid;
      if (g && g.rank && anim.q.length > 1) {
        for (const j of anim.q) j.r = g.rank(+j.b.dataset.i);
        anim.q.sort((x, y) => x.r - y.r);
      }
    }
    while (anim.busy < animMax() && anim.q.length) {
      const j = anim.q.shift();

      if (!j.b.isConnected && Date.now() - j.at > ANIM_GONE_MS) {
        delete j.b.dataset.filled;
        continue;
      }
      anim.busy++;
      animLoad(j);
    }
  }
  function animLoad(j) {
    const { b, it } = j;
    b.dataset.animOn = "1";
    let fin = false;
    const rec = { b, goneAt: 0, end: () => end() };
    anim.live.add(rec);
    const end = () => {
      if (fin) return;
      fin = true;
      clearTimeout(t);
      anim.live.delete(rec);
      if (j.gen !== anim.gen) return;
      if (!j.free) anim.busy = Math.max(0, anim.busy - 1);
      animPump();
      if (!anim.q.length && !anim.busy) aheadKick();
    };
    const t = setTimeout(end, ANIM_SLOT_MS);

    const im = EM.img(it, {
      size: EM.size(it),
      anchor: b,
      prio: j.prio != null ? j.prio : 1,
      onDead: () => {
        if (rec.cancelled) return;
        end();
        b.dataset.animDead = "1";
      },
    });
    if (!im) return end();
    rec.im = im;
    learnFrom(it, im);
    im.addEventListener(
      "load",
      () => {
        if (rec.cancelled) return;
        end();
        animOk.set(it.k, 1);
        b.classList.remove("cpx-emm-cell--wait");
        const cur = b.querySelector(".cpx-emm-img--still");
        if (cur) cur.replaceWith(im);
        else if (!im.isConnected) b.insertBefore(im, b.firstChild);
      },
      { once: true },
    );
  }

  function learnFrom(it, im) {
    if (it.w > 0 && it.h > 0) return;
    if (it.p === "twitch") return;
    im.addEventListener(
      "load",
      () => {
        if (EM.learn(it, im.naturalWidth, im.naturalHeight)) learnedSoon();
      },
      { once: true },
    );
  }

  function preloadEmote(it) {
    if (it.p !== "7tv") return null;
    if (slow7tv()) return null;
    const c = navigator.connection;
    if (c && c.saveData) return null;

    return EM.img(it, Object.assign(EM.stillUrls(it) ? { still: true } : {}, { detached: true, prio: 2 }));
  }

  function describeEmote(b, it) {
    b.draggable = EM.isFav(it) && S.pack.startsWith("fav") && !S.q.emotes;
    b.setAttribute("aria-label", it.n + " · " + itemLabel(it));
    if (it.conflict) b.dataset.cpxTip = t("emm.conflict", { p: it.conflict });
    else if (it.zw) b.dataset.cpxTip = t("emm.zw");
    else delete b.dataset.cpxTip;
  }

  function updateEmoteCell(b, it) {
    describeEmote(b, it);
    const fav = EM.isFav(it);
    b.classList.toggle("cpx-emm-cell--fav", fav);
  }

  function fillEmote(b, it) {
    if (EM.stillUrls(it)) return animAfterStill(b, it);

    if (b.querySelector(".cpx-emm-img, .cpx-emm-cell__txt")) return;
    plainEmote(b, it);
  }

  function animAfterStill(b, it) {
    if (it.p === "7tv" && slow7tv()) return;
    const still = b.querySelector(".cpx-emm-img--still");
    if (!still || (still.complete && still.naturalWidth > 0)) return animQueue(b, it);
    still.addEventListener(
      "load",
      () => {
        if (b.isConnected && S && !b.dataset.animOn) animQueue(b, it);
      },
      { once: true },
    );
  }

  function learnedSoon() {
    if (!S || S.learnT) return;
    const mine = S;
    S.learnT = setTimeout(() => {
      if (S !== mine) return;
      S.learnT = 0;
      CPX.safely("emote-menu:learn", () => {
        if (S.view === "emotes") S.grid.relayout({ anchor: true });
        else S.dirty = true;
      });
    }, 200);
  }

  function emojiSections() {
    const E = CPX.emoji;
    const q = S.q.emoji.trim();
    if (q)
      return [
        {
          id: "e:results",
          nav: "",
          title: t("emm.s.results"),
          count: true,
          items: E.search(q),
          empty: t("emm.empty.search", { q }),
        },
      ];
    const out = [];
    const rec = E.recent();
    if (rec.length)
      out.push({ id: "e:recent", nav: "e:recent", title: t("emm.emoji.recent"), items: rec.slice(0, 27) });
    for (const c of E.cats())
      out.push({ id: "e:" + c.key, nav: "e:" + c.key, title: c.title, count: true, items: c.items });
    return out;
  }

  function emojiCell(it, i) {
    return el("button", {
      type: "button",
      class: "cpx-emm-cell cpx-mz cpx-k1 cpx-emm-cell--emoji",
      tabindex: "-1",
      role: "option",
      "aria-label": it.en.split("|")[0],
      "data-i": String(i),
    });
  }
  function fillEmoji(b, it) {
    b.textContent = CPX.emoji.text(it);
  }

  function renderTone() {
    const tn = CPX.emoji.tone();
    S.toneBtn.textContent = CPX.emoji.TONES[tn];
    S.toneBtn.setAttribute("aria-label", t("emm.tone") + ": " + t("emm.tone." + tn));
    S.toneBtn.dataset.cpxTip = t("emm.tone") + ": " + t("emm.tone." + tn);
  }

  function onToneClick() {
    if (!S) return;
    const cur = CPX.emoji.tone();
    CPX.ui.menu({
      anchor: S.toneBtn,
      side: "bottom",
      align: "end",
      label: t("emm.tone"),
      items: CPX.emoji.TONES.map((g, i) => ({
        id: "tone" + i,
        label: g + "  " + t("emm.tone." + i),
        checked: i === cur,
      })),
      onSelect: (item) => {
        const v = +String(item.id).slice(4);
        CPX.emoji.setTone(v);
        if (!S) return;
        renderTone();

        S.egrid.relayout({ anchor: true });
        updateFoot();
      },
    });
  }

  function renderSide() {
    S.side.textContent = "";
    const v = S.view;
    S.side.hidden = !(v === "emotes" || v === "emoji");
    S.body.classList.toggle("cpx-emm-body--side", !S.side.hidden);
    if (S.side.hidden) return;
    const add = (nav, tip, fill) => {
      const b = el("button", {
        type: "button",
        class: "cpx-emm-sideb cpx-mz cpx-k1",
        role: "tab",
        "data-nav": nav,
        "aria-label": tip,
        "data-cpx-tip": tip,
        "data-cpx-tip-side": "left",
        "aria-selected": "false",
      });
      fill(b);
      S.side.appendChild(b);
    };
    if (v === "emotes") {
      if (!S.mdl) return;
      let last = "";
      for (const n of S.mdl.nav) {
        const grp = n.id.split(":")[0];
        if (last && grp !== last && grp !== "recent")
          S.side.appendChild(el("span", { class: "cpx-emm-side__sep", "aria-hidden": "true" }));
        last = grp;
        add(n.id, n.tip, (b) => {
          if (n.provider) {
            b.dataset.provider = n.provider;
            const mark =
              n.provider === "7tv"
                ? CPX.ui.icon("logo7tv", 19)
                : el("span", { class: "cpx-emm-side__provider", text: n.provider.toUpperCase() });
            b.appendChild(mark);
            if (grp === "gl")
              b.appendChild(el("span", { class: "cpx-emm-side__scope" }, [CPX.ui.icon("emmGlobe", 11)]));
            return;
          }
          const src = n.avatar && CPX.safe.imgUrl(n.avatar);
          const em =
            !src && n.item
              ? EM.img(n.item, {
                  box: { w: 24, h: 22 },
                  className: "cpx-emm-side__em",
                  onDead: (im) => im.replaceWith(CPX.ui.icon(n.icon || "smile", 16)),
                })
              : null;
          const fallback = () =>
            n.folder || n.id.startsWith("tw:o:")
              ? el("span", {
                  class: "cpx-emm-side__initial",
                  text: Array.from(n.tip).slice(0, 2).join("").toUpperCase(),
                })
              : CPX.ui.icon(n.icon || "emmTwitch", 16);
          if (em) b.appendChild(em);
          else if (src) {
            const im = el("img", {
              class: "cpx-emm-side__av cpx-k1",
              alt: "",
              draggable: "false",
              decoding: "async",
              loading: "lazy",
            });
            im.src = src;
            im.addEventListener("error", () => im.replaceWith(fallback()), { once: true });
            b.appendChild(im);
          } else b.appendChild(fallback());
        });
      }
    } else {
      if (CPX.emoji.recent().length)
        add("e:recent", t("emm.emoji.recent"), (b) => b.appendChild(CPX.ui.icon("clock", 16)));
      for (const c of CPX.emoji.cats())
        add("e:" + c.key, c.title, (b) => b.appendChild(el("span", { class: "cpx-emm-side__emo", text: c.icon })));
    }
    S.nav = "";
    const g = curGrid();
    setNav(v === "emotes" ? S.pack : g ? g.nav : "");
  }

  function setNav(nav) {
    if (!S) return;
    S.nav = nav;
    const q = S.view === "emotes" ? S.q.emotes : S.q.emoji;
    for (const b of S.side.children) {
      if (!b.dataset || !b.dataset.nav) continue;
      const on = !q && b.dataset.nav === nav;
      if (on === b.classList.contains("cpx-on")) continue;
      b.classList.toggle("cpx-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");

      if (on && S.side.scrollHeight > S.side.clientHeight) {
        const top = b.offsetTop;
        if (top < S.side.scrollTop || top + b.offsetHeight > S.side.scrollTop + S.side.clientHeight)
          S.side.scrollTop = Math.max(0, top - S.side.clientHeight / 2);
      }
    }
  }

  function onSideClick(e) {
    const b = e.target.closest && e.target.closest(".cpx-emm-sideb");
    if (!b || !S) return;
    const nav = b.dataset.nav;
    const g = curGrid();
    if (!g) return;

    const q = S.view === "emotes" ? S.q.emotes : S.q.emoji;
    if (S.view === "emotes") {
      S.search.value = "";
      showPack(nav, "");
      return;
    }
    if (q) {
      S.search.value = "";
      setQuery("");
    }
    g.jump(nav, !reduced());
    setNav(nav);
  }

  function setHover(it) {
    if (!S || it === S.hover) return;
    S.hover = it;
    updateFoot();
  }

  function onCellOver(e, g) {
    const i = g.indexOf(e.target);
    const it = i >= 0 && g.flat[i] ? g.flat[i].it : null;
    setHover(it);

    if (it && it.p === "7tv" && g === S.grid && slow7tv() && EM.stillUrls(it)) {
      const b = g.node(i);
      if (b && !b.dataset.animOn) animLoad({ b, it, gen: anim.gen, at: Date.now(), free: true, prio: 0 });
    }
  }

  function itemLabel(it) {
    if (it.p === "twitch") return t("tip.emote.twitch") + (it.set && it.set !== "Twitch" ? " · " + it.set : "");
    if (it.p === "bttv" && it.s === "channel" && it.own) return t("tip.emote.bttv.shared");
    return t("tip.emote." + it.p + "." + (it.s === "personal" || it.s === "channel" ? it.s : "global"));
  }

  function updateFoot(fxRow) {
    if (!S || !S.foot) return;
    const f = S.foot;
    f.hidden = S.view === "item" || S.view === "gif";
    if (f.hidden) return;
    f.textContent = "";
    const hint = (text) => f.appendChild(el("div", { class: "cpx-emm-foot__hint", text }));
    if (S.view === "effects") {
      if (!fxRow) return hint(t("emm.fx.hint"));
      const name = CPX.fx.title(fxRow.effect);
      const where = t(fxRow.src === "ffz" ? "emm.fx.after" : "emm.fx.before");
      f.appendChild(
        el("div", { class: "cpx-emm-foot__text" }, [
          el("div", { class: "cpx-emm-foot__name" }, [
            name,
            " ",
            el("code", { class: "cpx-emm-foot__code", text: fxRow.code }),
          ]),
          el("div", {
            class: "cpx-emm-foot__sub",
            text: fxRow.locked ? t("emm.fx.locked") : where,
          }),
        ]),
      );
      return;
    }
    const g = curGrid();
    const it = S.hover || (g ? g.selected() : null);
    if (!it) {
      if (S.flash && Date.now() < S.flash.until) {
        f.appendChild(el("div", { class: "cpx-emm-foot__hint cpx-emm-foot__hint--flash", text: S.flash.text }));
        return;
      }
      const k = stays() ? "emm.hintK" : "emm.hint";
      return hint(S.view === "emoji" ? t(stays() ? "emm.hintKEmoji" : "emm.hintEmoji") : t(fxOn() ? k : k + "NoFx"));
    }
    if (S.view === "emoji") {
      const en = it.en.split("|")[0];
      const ru = CPX.i18n.lang === "ru" && it.ru ? it.ru.split(", ")[0] : "";
      f.appendChild(el("span", { class: "cpx-emm-foot__pic cpx-emm-foot__emo", text: CPX.emoji.text(it) }));
      const text = el("div", { class: "cpx-emm-foot__text" }, [
        el("div", { class: "cpx-emm-foot__name", text: ru || en }),
      ]);
      if (ru) text.appendChild(el("div", { class: "cpx-emm-foot__sub", text: en }));
      f.appendChild(text);
      return;
    }
    const pic = el("span", { class: "cpx-emm-foot__pic" });
    const im = EM.img(it, { box: { w: 56, h: 28 }, className: "cpx-emm-foot__img" });
    if (im) pic.appendChild(im);

    const sub = it.zw ? [t("emm.zwShort"), itemLabel(it)] : [itemLabel(it)];
    if (it.conflict) sub.unshift(t("emm.conflict", { p: it.conflict }));
    if (it.own && it.p !== "twitch") sub.push(t("tip.by", { name: it.own }));
    const name = el("div", { class: "cpx-emm-foot__name" }, [el("span", { text: it.n })]);
    if (EM.isFav(it)) name.appendChild(el("span", { class: "cpx-emm-foot__fav", "aria-label": t("emm.g.fav") }));
    f.appendChild(pic);
    f.appendChild(
      el("div", { class: "cpx-emm-foot__text" }, [
        name,
        el("div", { class: "cpx-emm-foot__sub", text: sub.join(" · ") }),
      ]),
    );
  }

  function flash(text) {
    if (!S) return;
    S.flash = { text, until: Date.now() + 6000 };
    clearTimeout(S.flashT);
    const mine = S;
    S.flashT = setTimeout(() => S === mine && updateFoot(), 6100);
    updateFoot();
  }

  function put(text, keep, word) {
    const ok = CPX.safely("emote-menu:insert", () => CPX.input.insert(text, { word: word !== false }));
    if (!ok) {
      CPX.ui.toast.error(t("emm.noInput"));
      return false;
    }
    if (!keep && !stays()) finish();
    return true;
  }

  function refocus() {
    const mine = S;
    setTimeout(() => S === mine && isOpen() && S.view !== "item" && focusSearch(), 150);
  }

  function insertItem(it, keep) {
    if (S && S.view === "emoji") {
      if (put(CPX.emoji.text(it), keep, false)) CPX.emoji.pushRecent(it);
      return;
    }
    if (put(it.n, keep)) EM.pushRecent(it);
  }

  function toggleFav(it) {
    if (!it || !S) return;
    const on = EM.toggleFav(it);
    if (on === null) {
      CPX.ui.toast({ text: t("emm.fav.full", { n: EM.FAV_MAX }), kind: "info" });
      return;
    }
    flash(t(on ? "emm.fav.added" : "emm.fav.removed", { name: it.n }));

    for (const c of S.space.querySelectorAll(".cpx-emm-cell[data-i]")) {
      const f = S.grid.flat[+c.dataset.i];
      if (f && f.it.k === it.k) updateEmoteCell(c, it);
    }
    refresh(false);
  }

  function onCellClick(e, g) {
    if (!S) return;
    const i = g.indexOf(e.target);
    if (i < 0 || !g.flat[i]) return;
    const it = g.flat[i].it;
    g.setSel(i, false);
    if (g === S.grid && (e.altKey || (e.target.closest && e.target.closest("[data-act='fav']")))) {
      toggleFav(it);
      return;
    }

    const a = S.root.getRootNode().activeElement;
    const inside = !!a && S.root.contains(a);
    insertItem(it, e.shiftKey);
    if (e.shiftKey && inside) refocus();
  }

  function onCellMenu(e, g) {
    if (!S) return;
    e.preventDefault();
    if (g !== S.grid) return;
    const i = g.indexOf(e.target);
    if (i < 0 || !g.flat[i]) return;
    g.setSel(i, false);
    itemMenu(g.flat[i].it, e);
  }

  function editFolder(it) {
    // Popovers are layered above modals. A detached picker is already below them.
    if (!S.win) close("folder");
    const ru = CPX.i18n.lang === "ru";
    const rows = EM.favList();
    const field = CPX.ui.input({
      label: ru ? "Папка избранного" : "Favorite folder",
      value: rows.find((r) => r.k === it.k)?.folder,
      maxLength: 32,
      clearable: true,
    });
    const input = field.querySelector("input");
    const names = Array.from(new Set(rows.map((r) => r.folder).filter(Boolean)));
    const choices = el(
      "div",
      { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
      names.map((name) =>
        CPX.ui.button({
          label: name,
          kind: "ghost",
          onClick: () => {
            input.value = name;
          },
        }),
      ),
    );
    CPX.ui.modal({
      title: it.n,
      width: 360,
      className: "cpx-card-warn",
      body: [
        field,
        choices,
        el("span", {
          text: ru ? "Пустое название убирает смайлик из папки." : "Leave blank to remove from the folder.",
        }),
      ],
      buttons: [
        { label: t("ui.cancel"), kind: "ghost" },
        {
          label: ru ? "Сохранить" : "Save",
          kind: "primary",
          onClick: () => {
            EM.setFolder(it.k, input.value);
            refresh(true);
          },
        },
      ],
    });
  }
  function itemMenu(it, e, anchor) {
    const fav = EM.isFav(it);
    const items = [{ id: "fav", label: t(fav ? "emm.fav.remove" : "emm.fav.add"), icon: "emmStar" }];
    if (fav) items.push({ id: "folder", label: CPX.i18n.lang === "ru" ? "Папка избранного…" : "Favorite folder…" });
    if (fxOn()) items.push({ id: "fx", label: t("emm.menu.fx"), icon: "emmSparkle" });
    if (!stays()) items.push("-", { id: "keep", label: t("emm.menu.insert"), icon: "plus" });
    CPX.ui.menu({
      items,
      event: e && e.clientX ? e : null,
      anchor: e && e.clientX ? null : anchor,

      owner: S.h,
      label: it.n,
      onSelect: (x) => {
        if (!S) return;
        if (x.id === "fav") toggleFav(it);
        else if (x.id === "folder") editFolder(it);
        else if (x.id === "fx") setView("item", it, { kb: !(e && e.clientX) });
        else if (x.id === "keep") {
          insertItem(it, true);
          refocus();
        }
      },
    });
  }

  function setView(v, it, o) {
    if (!S) return;
    if ((v === "effects" || v === "item") && !fxOn()) v = "emotes";
    if (v === "item" && !it) v = "effects";
    if (v === "gif" && !(gifApi() && S.gif && S.gif.ok && !S.gif.hidden))
      v = S.view === "gif" ? "emotes" : S.view || "emotes";
    const prev = S.view;
    if (prev === "emotes" || prev === "emoji") S.scrollTop[prev] = curGrid().scroll.scrollTop;
    if (prev === "gif" && v !== "gif") dropGif();
    if (v === "item") S.back = prev === "item" ? S.back : prev;
    S.view = v;
    S.root.dataset.view = v;
    S.scroll.hidden = v !== "emotes";
    S.escroll.hidden = v !== "emoji";
    S.gifBox.hidden = v !== "gif";
    S.fxBox.hidden = !(v === "effects" || v === "item");
    S.top.hidden = v === "item" || v === "gif";
    S.gifTop.hidden = v !== "gif";
    S.bar.hidden = v === "item";
    S.tabs.hidden = v === "item";
    S.toneBtn.hidden = v !== "emoji";
    S.fxBox.textContent = "";
    S.fxView = null;
    S.hover = null;
    if (v !== "item" && v !== "gif") {
      S.search.value = S.q[v] || "";
      S.search.input.placeholder = t(
        v === "effects" ? "emm.searchFx" : v === "emoji" ? "emm.searchEmoji" : "emm.search",
      );
      S.search.input.setAttribute("aria-label", S.search.input.placeholder);
    }
    if (v === "emoji") renderTone();
    renderSide();
    if (v === "effects") renderCatalog();
    else if (v === "item") renderItem(it, { kb: !!(o && o.kb) });
    else if (v === "gif") mountGif();
    else {
      const mine = S;
      const show = () => {
        if (S !== mine || S.view !== v) return true;
        const g = curGrid();
        if (!g.scroll.clientWidth) return false;
        if (v === "emoji") {
          if (!g.rows.length || g.scroll.clientWidth !== g.width) g.set(emojiSections());
        } else if (S.dirty || g.scroll.clientWidth !== g.width || !g.rows.length) {
          S.dirty = false;
          g.sections = gridSections(S.mdl);
          g.relayout();
        }
        g.scroll.scrollTop = S.scrollTop[v] || 0;
        g.paint();
        selectBest();
        renderSide();
        updateFoot();
        return true;
      };
      if (!show()) requestAnimationFrame(show);
    }
    setTabSel(v === "item" ? "effects" : v);
    updateFoot();
  }

  function mountGif() {
    const api = gifApi();
    if (!api) return;
    dropGif();
    S.gifBox.textContent = "";
    S.gifTop.textContent = "";
    const mine = S;
    const ch = (CPX.chat.state && CPX.chat.state.channelId) || "";
    S.gifH =
      CPX.safely("emote-menu:gif:mount", () =>
        api.mount(S.gifBox, {
          channelId: ch,
          topHost: S.gifTop,
          onSent: () => S === mine && !S.win && finish(),
          onClose: () => S === mine && close("gif"),
        }),
      ) || null;
    requestAnimationFrame(
      () => S === mine && S.gifH && S.gifH.focus && CPX.safely("emote-menu:gif:focus", () => S.gifH.focus()),
    );
  }

  function rebuildFx() {
    if (!S || !S.fxView) return;
    const old = S.fxView;
    const top = old.scroller ? old.scroller.scrollTop : 0;
    const hadFocus = (() => {
      const a = S.root.getRootNode().activeElement;
      return !!a && old.el.contains(a);
    })();
    S.fxBox.textContent = "";
    S.fxView = null;
    if (S.view === "effects") {
      if (S.preview && !S.preview.any) S.preview = null;
      renderCatalog();
    } else if (S.view === "item" && old.item) renderItem(old.item, { selected: old.selected(), refocus: hadFocus });
    if (S.fxView && S.fxView.scroller) S.fxView.scroller.scrollTop = top;
  }

  function renderCatalog() {
    S.fxSig = EM.fx.sig();
    if (!S.preview) S.preview = EM.fx.pick(null);
    const v = EM.views.catalog({
      style: S.style,
      maxW: fxPreviewMax(),
      preview: S.preview,
      q: S.q.effects,
      onPick: pickEffect,
      onShuffle: () => {
        S.preview = EM.fx.pick(S.preview && S.preview.any);
        S.fxBox.textContent = "";
        renderCatalog();
      },
      onHover: (r) => updateFoot(r),
    });
    S.fxView = v;
    S.fxBox.appendChild(v.el);
  }

  function pickEffect(row, e) {
    if (row.locked) {
      CPX.ui.toast({ text: t("emm.fx.locked"), kind: "info" });
      return;
    }
    if (!put(row.code, true)) return;

    if (!(e && e.shiftKey)) {
      setView("emotes");
      flash(t("emm.fx.added", { code: row.code }));
    }
    refocus();
  }

  function renderItem(it, o) {
    o = o || {};
    S.fxSig = EM.fx.sig();
    const v = EM.views.item({
      style: S.style,
      maxW: fxPreviewMax(),
      item: it,
      selected: o.selected,
      onBack: () => {
        setView(S.back || "emotes");
        focusSearch();
      },
      onInsert: (text, e, item) => {
        if (put(text, !!(e && e.shiftKey))) EM.pushRecent(item);
      },
    });
    S.fxView = v;
    S.fxBox.appendChild(v.el);
    if (o.selected && !o.refocus) return;
    const mine = S;
    requestAnimationFrame(() => S === mine && S.fxView === v && v.focus(!!o.kb));
  }

  function onKey(e) {
    if (!S || e.isComposing) return;
    if (S.side.contains(e.target)) {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const tabs = Array.from(S.side.querySelectorAll("[data-nav]"));
        const index = tabs.indexOf(e.target);
        if (index < 0) return;
        e.preventDefault();
        e.stopPropagation();
        const next = tabs[(index + tabs.length + (e.key === "ArrowUp" ? -1 : 1)) % tabs.length];
        next.focus();
        next.click();
      }
      return;
    }
    let done = false;
    if (S.view === "emotes" || S.view === "emoji") done = keyGrid(e, curGrid());
    else if (S.view === "effects" || S.view === "item") done = S.fxView && S.fxView.key ? S.fxView.key(e) : false;
    if (done) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function keyGrid(e, g) {
    const k = e.key;
    if (g.key(e, { onTop: focusSearch })) return true;
    if (k === "Enter") {
      const it = g.selected();
      if (!it) return false;
      const keep = e.shiftKey || stays();
      insertItem(it, keep);
      if (keep) refocus();
      return true;
    }
    if (g === S.grid && (k === "ContextMenu" || (k === "F10" && e.shiftKey))) {
      const it = g.selected();
      if (it) itemMenu(it, null, g.node(g.sel) || S.search.input);
      return true;
    }
    return false;
  }

  function inChatInput(b) {
    const r = b && CPX.input.root();
    return r && r.contains(b) ? b : null;
  }
  const nativeBtn = () => {
    const r = CPX.input.root();
    return (r && r.querySelector(NATIVE)) || null;
  };

  const pickerBtn = (target) => inChatInput(target && target.closest ? target.closest(NATIVE + ", " + BTTV_BTN) : null);

  function syncNativeFlag() {
    const h = document.documentElement;
    if (!h) return;
    if (menuOn()) h.dataset.cpxEmm = "on";
    else delete h.dataset.cpxEmm;
  }

  function nativeActive(on, st) {
    st = st || S;
    const b = (st && st.trigger && st.trigger.isConnected && st.trigger) || nativeBtn();
    if (!b) return;
    b.classList.toggle("cpx-emm-native--on", !!on);
    if (on) b.setAttribute("aria-expanded", "true");
    else b.setAttribute("aria-expanded", "false");
  }

  function closeNative() {
    CPX.safely("emote-menu:closeNative", () => {
      const c = CPX.input.controller();
      const p = c && c.props;
      if (p && p.isShowingEmotePicker && typeof p.closeEmotePicker === "function") p.closeEmotePicker();
    });
  }

  function onNativeClick(e) {
    if (!menuOn()) return;
    const b = pickerBtn(e.target);
    if (!b) return;
    if (e.shiftKey) {
      close("native");
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    closeNative();
    CPX.ui.tip.hide();
    toggle({ trigger: b });
  }

  let tipFor = null;
  function onNativeOver(e) {
    if (!menuOn()) return;
    const b = pickerBtn(e.target);
    if (!b || b === tipFor) return;
    tipFor = b;
    CPX.ui.tip.show(b, t(b.matches(NATIVE) ? "emm.nativeTip" : "emm.bttvTip"), { side: "top", delay: 350 });
  }
  function onNativeOut(e) {
    if (!tipFor) return;
    const to = e.relatedTarget;
    if (to && tipFor.contains(to)) return;
    tipFor = null;
    CPX.ui.tip.hide();
  }

  function addIcons() {
    const ui = CPX.ui;

    ui.addIcon("emmChannel", ["M3.3 4.8h13.4v9H3.3z", "M7.4 16.6h5.2", "M10 13.8v2.8"]);
    ui.addIcon("emmTwitch", [
      "M4.2 4.2h11.6a1 1 0 0 1 1 1v7.6a1 1 0 0 1-1 1H9.2l-4 3v-3h-1a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1z",
      "M8.2 7.4v3.4M12 7.4v3.4",
    ]);
    ui.addIcon("emmGlobe", [
      "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z",
      "M3.2 10h13.6",
      "M10 3c2 2 3 4.4 3 7s-1 5-3 7c-2-2-3-4.4-3-7s1-5 3-7z",
    ]);
    ui.addIcon("emmSparkle", [
      "M9 3l1.5 4.2L14.7 8.7l-4.2 1.5L9 14.4l-1.5-4.2L3.3 8.7l4.2-1.5z",
      "M15 12.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z",
    ]);
    ui.addIcon("emmLock", ["M6.6 9V6.9a3.4 3.4 0 0 1 6.8 0V9", "M5.2 9h9.6v7.4H5.2z", "M10 12v1.6"]);
    ui.addIcon("emmUnlock", ["M6.6 9V6.9a3.4 3.4 0 0 1 6.6-1.2", "M5.2 9h9.6v7.4H5.2z", "M10 12v1.6"]);
    ui.addIcon("emmStar", ["M5 5h10v10H5z"]);
    ui.addIcon("emmBolt", ["M11 2.6L4.6 11h4.8l-1 6.4L15.4 9h-4.8z"]);
    ui.addIcon("emmCrown", ["M3.4 6.6l3.6 3 3-5 3 5 3.6-3-1.4 8.2H4.8z", "M4.8 16.6h10.4"]);
    ui.addIcon("emmEmoji", [
      "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z",
      "M7.3 8.3v.3M12.7 8.3v.3",
      "M6.8 11.8c.8 1.4 1.9 2.1 3.2 2.1s2.4-.7 3.2-2.1",
    ]);
    ui.addIcon("emmGif", [
      "M3.2 4.6h13.6v10.8H3.2z",
      "M9 8.2H7.4a1.4 1.4 0 0 0-1.4 1.4v.8a1.4 1.4 0 0 0 1.4 1.4H9V10H8",
      "M11.2 8.2v3.6",
      "M13.4 11.8V8.2h2",
    ]);
  }

  const WARM_N = 150;
  const WARM_MAX = 6;
  const WARM_DELAY = 4000;
  const warmed = new Set();
  let warmT = 0;
  function warmSoon(id) {
    const st = CPX.chat.state;

    if (!id || warmed.has(id) || !menuOn() || !st || st.channelId !== id || !(CPX.twitch && CPX.twitch.me())) return;
    clearTimeout(warmT);
    warmT = setTimeout(() => {
      const run = () => CPX.safely("emote-menu:warm", () => warm(id));
      if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 5000 });
      else run();
    }, WARM_DELAY);
  }
  function warm(id) {
    const st = CPX.chat.state;
    if (isOpen() || warmed.has(id) || !st || st.channelId !== id) return;
    warmed.add(id);
    const list = [];
    for (const s of EM.model({ q: "" }).sections) {
      for (const it of s.items || []) if (list.length < WARM_N && it.p === "7tv") list.push(it);
      if (list.length >= WARM_N) break;
    }
    let i = 0;
    let busy = 0;
    const pump = () => {
      while (busy < WARM_MAX && i < list.length && !isOpen() && !slow7tv()) {
        const im = preloadEmote(list[i++]);
        if (!im) continue;
        busy++;
        let fin = false;
        const done = () => {
          if (fin) return;
          fin = true;
          clearTimeout(t);
          busy--;
          pump();
        };
        const t = setTimeout(done, 30000);
        im.addEventListener("load", done, { once: true });
        im.addEventListener("error", done, { once: true });
      }
    };
    pump();
  }

  CPX.boot.add(
    "emote-menu",
    () => {
      addIcons();
      window.addEventListener(
        "click",
        (event) => {
          if (!event.altKey || !event.isTrusted || !menuOn()) return;
          const wrap = event.target.closest?.(".cpx-em,[data-cpx-emote]");
          if (!wrap) return;
          const token = wrap.__cpxEmote;
          const p = token?.provider || "twitch",
            id = token?.id || wrap.dataset.cpxEmote,
            n = token?.name || wrap.dataset.cpxEmoteName;
          if (!id || !n || !/^(7tv|bttv|ffz|twitch)$/.test(p)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          const on = EM.toggleFav({ p, tid: id, n });
          CPX.ui.toast(
            t(on === null ? "emm.fav.full" : on ? "emm.fav.added" : "emm.fav.removed", { name: n, n: EM.FAV_MAX }),
          );
        },
        true,
      );

      window.addEventListener("click", CPX.guard("emote-menu:native", onNativeClick), true);
      window.addEventListener("pointerover", CPX.guard("emote-menu:nativeTip", onNativeOver), true);
      window.addEventListener("pointerout", CPX.guard("emote-menu:nativeTip", onNativeOut), true);
      syncNativeFlag();

      CPX.dom.on("#bttv-emote-picker-button-container", () =>
        document.documentElement.setAttribute("data-cpx-bttvbtn", ""),
      );
      CPX.settings.onAny((ch) => {
        if ("input.menu" in ch) syncNativeFlag();
        if ("input.menu" in ch && !menuOn()) close("off");
        if ("general.lang" in ch) close("lang");
        if (!isOpen()) return;
        if ("emotes.effects" in ch) {
          if (!fxOn() && (S.view === "effects" || S.view === "item")) setView("emotes");
          renderTabs();
          updateFoot();
        }
        if (Object.keys(ch).some((k) => k.startsWith("emotes.")) || "input.menuFav" in ch || "input.layout" in ch)
          refreshSoon();
        if ("input.emojiTone" in ch && S.view === "emoji") {
          renderTone();
          S.egrid.relayout({ anchor: true });
        }
      });

      CPX.emotes.on("change", (id) => {
        if (!isOpen()) return warmSoon(id);
        const st = CPX.chat.state;
        if (!id || (st && st.channelId === id)) refreshSoon();
      });

      CPX.cosm.on("change", (ids) => {
        if (!isOpen()) return;
        const me = EM.selfId();
        if (me && Array.isArray(ids) && ids.some((x) => String(x) === me)) refreshSoon();
      });
      if (CPX.twitchEmoteSets) CPX.twitchEmoteSets.on("change", () => isOpen() && refreshSoon());
      CPX.chat.on("attach", () => {
        if (menuOn()) EM.askSelf();
        if (isOpen()) refreshSoon();
      });
      CPX.chat.on("detach", () => close("detach"));

      CPX.input.on("sent", () => {
        if (isOpen() && !S.win && keepOn()) close("sent");
      });
    },
    79,
  );

  EM.open = open;
  EM.close = close;
  EM.toggle = toggle;
  EM.isOpen = isOpen;
}
