export default function mainGifUi(CPX) {
  const G = CPX.gifPicker;
  const log = CPX.log("gif-ui");
  const PAGE = 24;
  const MAX_SHOWN = 240;
  const DEBOUNCE = 350;
  const MIN_COL = 150;
  const GAP = 6;
  const R_MIN = 0.45;
  const R_MAX = 1.6;
  const ERR_SHOW = 7000;
  const SKEL = [0.72, 1.12, 0.58, 0.9, 1.3, 0.66, 1.0, 0.8];

  CPX.i18n.add({
    ru: {
      "gif.search": "Поиск GIF в GIPHY",
      "gif.region": "GIF — Twitch и GIPHY",
      "gif.grid": "GIF",
      "gif.s.fav": "Избранное",
      "gif.s.trend": "В тренде",
      "gif.s.results": "Результаты",
      "gif.checking": "Проверяем, можно ли слать GIF…",
      "gif.loading": "Загружаем GIF…",
      "gif.empty": "По запросу «{q}» ничего не нашлось",
      "gif.emptyFeed": "GIPHY ничего не прислал",
      "gif.emptyHint": "Попробуйте другие слова — по-английски GIPHY находит больше",
      "gif.error": "Не удалось загрузить GIF",
      "gif.moreErr": "Не удалось загрузить ещё",
      "gif.retry": "Повторить",
      "gif.unavail": "GIF недоступны",
      "gif.cooldown": "Следующую GIF можно через {n} с",
      "gif.rejected": "Twitch не разрешает отправить эту GIF — выберите другую",
      "gif.temp": "GIF временно недоступны — попробуйте позже",
      "gif.reply": "Twitch не умеет отправлять GIF ответом — уйдёт обычным сообщением",
      "gif.sent": "GIF отправлена",
      "gif.sending": "Отправляем…",
      "gif.star.add": "В избранное",
      "gif.star.remove": "Убрать из избранного",
      "gif.hint": "Щелчок — отправить · квадратик — сохранить",
      "gif.keys":
        "Стрелки — выбрать GIF · Enter — отправить · Shift+Enter — в избранное · Esc — очистить поиск, затем закрыть",
      "gif.untitled": "GIF без названия",
      "gif.powered": "Powered by GIPHY",
    },
    en: {
      "gif.search": "Search GIPHY",
      "gif.region": "GIFs — Twitch and GIPHY",
      "gif.grid": "GIFs",
      "gif.s.fav": "Favorites",
      "gif.s.trend": "Trending",
      "gif.s.results": "Results",
      "gif.checking": "Checking whether you can send GIFs…",
      "gif.loading": "Loading GIFs…",
      "gif.empty": "No GIFs found for “{q}”",
      "gif.emptyFeed": "GIPHY returned nothing",
      "gif.emptyHint": "Try different words",
      "gif.error": "Could not load GIFs",
      "gif.moreErr": "Could not load more",
      "gif.retry": "Retry",
      "gif.unavail": "GIFs are unavailable",
      "gif.cooldown": "You can send another GIF in {n}s",
      "gif.rejected": "Twitch doesn't allow this GIF in chat — pick another one",
      "gif.temp": "GIFs are temporarily unavailable — try again later",
      "gif.reply": "Twitch can't send a GIF as a reply — it will be sent as a regular message",
      "gif.sent": "GIF sent",
      "gif.sending": "Sending…",
      "gif.star.add": "Add to favorites",
      "gif.star.remove": "Remove from favorites",
      "gif.hint": "Click to send · square to favorite",
      "gif.keys": "Arrows to pick a GIF · Enter to send · Shift+Enter to favorite · Esc clears the search, then closes",
      "gif.untitled": "Untitled GIF",
      "gif.powered": "Powered by GIPHY",
    },
  });

  const el = (tag, attrs, kids) => CPX.el(tag, attrs, kids);
  const t = (k, v) => CPX.t(k, v);
  const reduced = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  let iconsAdded = false;
  function addIcons() {
    if (iconsAdded) return;
    iconsAdded = true;
    const ui = CPX.ui;
    ui.addIcon("gifStar", "M5 5h10v10H5z");
    ui.addIcon("gifImage", [
      "M4 4.2h12a1.3 1.3 0 0 1 1.3 1.3v9a1.3 1.3 0 0 1-1.3 1.3H4a1.3 1.3 0 0 1-1.3-1.3v-9A1.3 1.3 0 0 1 4 4.2z",
      "M2.9 13.4l4.3-4.1 3.4 3.2 2.2-2 4.3 4",
      "M13.3 7.7h.1",
    ]);
    ui.addIcon("gifLock", ["M6.6 9V6.9a3.4 3.4 0 0 1 6.8 0V9", "M5.2 9h9.6v7.4H5.2z", "M10 12v1.6"]);
  }

  function mount(container, opts) {
    if (!container || typeof container.appendChild !== "function")
      throw new Error("CPX.gifPicker.mount: нет контейнера");
    addIcons();
    opts = opts || {};
    const channelId = String(opts.channelId || (CPX.chat.state && CPX.chat.state.channelId) || "");
    const uid = CPX.uid ? CPX.uid() : String(Math.random()).slice(2, 10);
    const P = {
      dead: false,
      avail: null,
      q: "",
      seq: 0,
      ctl: null,
      view: "",
      feed: [],
      ids: new Set(),
      next: 0,
      done: false,
      loadingMore: false,
      moreErr: false,
      ncol: 0,
      sel: null,
      kb: false,
      hover: null,
      sending: null,
      err: "",
      errT: 0,
      sayT: 0,
      tick: 0,
      searchT: 0,
      raf: 0,
      offs: [],
    };

    const search = CPX.ui.input({
      icon: "search",
      placeholder: t("gif.search"),
      clearable: true,
      maxLength: 100,
      className: "cpx-gif-search",
      onInput: (v) => {
        clearSel();
        setQuery(v, false);
      },
      onEsc: () => {
        search.value = "";
        clearSel();
        setQuery("", true);
      },
    });
    search.input.setAttribute("aria-controls", "cpx-gif-list-" + uid);

    const notice = el("div", { class: "cpx-gif-notice", hidden: true });
    const noticeRows = {};
    const say = el("div", { class: "cpx-gif-say", role: "status", "aria-live": "polite" });
    const space = el("div", { class: "cpx-gif-space" });
    const more = el("div", { class: "cpx-gif-more", hidden: true });
    const scroll = el(
      "div",
      { class: "cpx-gif-scroll", id: "cpx-gif-list-" + uid, role: "listbox", "aria-label": t("gif.grid") },
      [space, more],
    );
    const footText = el("span", {
      class: "cpx-gif-foot__text",
      "data-cpx-tip": t("gif.keys"),
      "data-cpx-tip-side": "top",
    });
    const foot = el("div", { class: "cpx-gif-foot" }, [
      footText,
      el("span", { class: "cpx-gif-foot__brand", text: t("gif.powered") }),
    ]);
    const top = el("div", { class: "cpx-gif-top" }, [search]);
    const topHost = opts.topHost && typeof opts.topHost.appendChild === "function" ? opts.topHost : null;
    const root = el("div", { class: "cpx-gif", role: "region", "aria-label": t("gif.region") }, [
      topHost ? null : top,
      notice,
      el("div", { class: "cpx-gif-main" }, [scroll]),
      foot,
      say,
    ]);
    container.appendChild(root);
    if (topHost) {
      topHost.appendChild(top);
      top.addEventListener("keydown", onKey);
    }

    const favBlock = makeBlock("fav");
    const feedBlock = makeBlock("feed");

    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              for (const e of entries) {
                if (!e.isIntersecting) continue;
                io.unobserve(e.target);
                loadImg(e.target);
              }
            },
            { root: scroll, rootMargin: "320px 0px" },
          )
        : null;
    const ro = new ResizeObserver(CPX.guard("gif:resize", () => !P.dead && relayout(false)));
    ro.observe(scroll);

    scroll.addEventListener("scroll", () => schedule(), { passive: true });
    scroll.addEventListener("click", onClick);
    scroll.addEventListener("mouseover", onOver);
    scroll.addEventListener("mouseout", onOut);
    root.addEventListener("keydown", onKey);
    root.addEventListener("pointerenter", () => renderNotice());
    P.offs.push(
      G.on("favorites", () => !P.dead && favoritesChanged()),
      G.on("cooldown", (e) => !P.dead && e.channelId === channelId && renderNotice()),
      G.on("rejected", (e) => !P.dead && e.channelId === channelId && markRejected(e.gifId)),
    );

    updateFoot();
    showState("check");
    check(false);

    function check(fresh) {
      const seq = ++P.seq;
      showState("check");
      G.available(channelId, { fresh }).then((v) => {
        if (P.dead || seq !== P.seq) return;
        P.avail = v;
        if (!v.ok) {
          showState("unavail", v);
          return;
        }
        load();
      });
    }

    function load() {
      const seq = ++P.seq;
      if (P.ctl) P.ctl.abort();
      P.ctl = new AbortController();
      P.loadingMore = false;
      P.moreErr = false;
      if (!P.avail || !P.avail.ok) return;
      const q = P.q;
      showState("loading");
      G.feed({ channelId, q, offset: 0, limit: PAGE, signal: P.ctl.signal })
        .then((page) => {
          if (P.dead || seq !== P.seq) return;
          P.feed = [];
          P.ids = new Set();
          addItems(page.gifs);
          P.next = PAGE;
          P.done = !page.got || (page.total > 0 && P.next >= page.total);
          showData();
        })
        .catch((e) => {
          if (P.dead || seq !== P.seq || (e && e.code === "abort")) return;
          log.warn("лента GIF не загрузилась:", e && e.code, e && e.message);
          showState("error", { reason: e && e.code === "giphy" ? t("gif.err.giphy") : CPX.gql.describe(e) });
        });
    }

    function loadMore() {
      if (P.view !== "data" || P.loadingMore || P.done || !P.avail || !P.avail.ok) return;
      if (shownCount() >= MAX_SHOWN) {
        P.done = true;
        return;
      }
      const seq = P.seq;
      const offset = P.next;
      P.loadingMore = true;
      P.moreErr = false;
      renderMore();
      G.feed({ channelId, q: P.q, offset, limit: PAGE, signal: P.ctl && P.ctl.signal })
        .then((page) => {
          if (P.dead || seq !== P.seq) return;
          P.loadingMore = false;
          const before = P.feed.length;
          addItems(page.gifs);
          P.next += PAGE;
          if (page.total > 0 && P.next >= page.total) P.done = true;
          if (!page.got) P.done = true;
          for (let i = before; i < P.feed.length; i++) place(feedBlock, P.feed[i]);
          feedHead();
          renderMore();
          schedule();
        })
        .catch((e) => {
          if (P.dead || seq !== P.seq || (e && e.code === "abort")) return;
          P.loadingMore = false;
          P.moreErr = true;
          log.warn("подгрузка GIF не удалась:", e && e.code, e && e.message);
          renderMore();
        });
    }

    function addItems(gifs) {
      for (const g of gifs || []) {
        if (!g || P.ids.has(g.id)) continue;
        if (shownCount() >= MAX_SHOWN) {
          P.done = true;
          break;
        }
        P.ids.add(g.id);
        P.feed.push(g);
      }
    }

    const favShown = () => (P.q ? [] : G.favorites());
    const shownCount = () => P.feed.length + favShown().length;

    function setQuery(v, now) {
      const q = String(v || "")
        .trim()
        .slice(0, 100);
      clearTimeout(P.searchT);
      if (q === P.q) return;
      const go = () => {
        if (P.dead || q === P.q) return;
        P.q = q;
        clearSel();
        scroll.scrollTop = 0;
        if (P.avail && P.avail.ok) load();
      };
      if (now) go();
      else P.searchT = setTimeout(go, DEBOUNCE);
    }

    function lockSearch(on) {
      if (search.input.disabled === on) return;
      const rn = root.getRootNode();
      const had = !!rn && rn.activeElement === search.input;
      search.setDisabled(on);
      if (on) {
        const b = had && space.querySelector(".cpx-btn");
        if (b) b.focus({ preventScroll: true });
      } else if (
        rn &&
        (root.contains(rn.activeElement) ||
          (!rn.activeElement && (document.activeElement === document.body || document.activeElement === rn.host)))
      ) {
        search.input.focus({ preventScroll: true });
      }
    }

    function showState(kind, v) {
      P.view = kind;
      clearSel();
      more.hidden = true;
      if (kind !== "unavail") lockSearch(false);
      if (kind === "check" || kind === "loading") {
        const b = makeBlock("skel");
        space.replaceChildren(b.sec);
        b.head.hidden = true;
        cols(b);
        for (const r of SKEL) {
          const s = el("div", { class: "cpx-gif-tile cpx-k1 cpx-gif-tile--skel", "aria-hidden": "true" });
          s._r = r;
          s.style.aspectRatio = "1 / " + r;
          putInColumn(b, s);
        }
        space.appendChild(
          el("div", { class: "cpx-gif-wait", text: t(kind === "check" ? "gif.checking" : "gif.loading") }),
        );
        scroll.setAttribute("aria-busy", "true");
        updateFoot();
        return;
      }
      scroll.removeAttribute("aria-busy");
      let icon = "info";
      let title = "";
      let text = "";
      let retry = null;
      if (kind === "unavail") {
        title = t("gif.unavail");
        text = v.reason;
        icon = v.code === "tier" || v.code === "anon" ? "gifLock" : v.code === "error" ? "warning" : "info";
        if (v.code === "error") retry = () => check(true);
      } else if (kind === "error") {
        title = t("gif.error");
        text = v.reason;
        icon = "warning";
        retry = () => load();
      } else if (kind === "empty") {
        title = P.q ? t("gif.empty", { q: P.q }) : t("gif.emptyFeed");
        text = P.q ? t("gif.emptyHint") : "";
        icon = P.q ? "search" : "gifImage";
      }

      const box = el("div", { class: "cpx-gif-state cpx-mz-in cpx-gif-state--" + kind }, [
        el("span", { class: "cpx-gif-state__ico cpx-mz cpx-k2" }, [CPX.ui.icon(icon, 22)]),
        el("div", { class: "cpx-gif-state__title", text: title }),
        text ? el("div", { class: "cpx-gif-state__text", text }) : null,
      ]);
      if (retry)
        box.appendChild(
          CPX.ui.button({ label: t("gif.retry"), icon: "refresh", kind: "secondary", size: "sm", onClick: retry }),
        );
      space.replaceChildren(box);
      if (kind === "unavail") lockSearch(true);
      updateFoot();
      renderNotice();
    }

    function showData() {
      const favs = favShown();
      if (!favs.length && !P.feed.length) {
        showState("empty");
        return;
      }
      P.view = "data";
      lockSearch(false);
      scroll.removeAttribute("aria-busy");
      favBlock.items = favs;
      feedBlock.items = P.feed;
      space.replaceChildren(favBlock.sec, feedBlock.sec);
      favBlock.sec.hidden = !favs.length;
      favBlock.head.firstChild.textContent = t("gif.s.fav");
      favBlock.head.lastChild.textContent = String(favs.length);
      relayout(true);
      renderMore();
      renderNotice();
      updateFoot();
      schedule();
    }

    function feedHead() {
      feedBlock.head.firstChild.textContent = t(P.q ? "gif.s.results" : "gif.s.trend");
      feedBlock.head.lastChild.textContent = P.q ? String(P.feed.length) : "";
      feedBlock.sec.hidden = !P.feed.length;
    }

    function renderMore() {
      if (P.view !== "data") {
        more.hidden = true;
        return;
      }
      if (P.loadingMore) {
        more.replaceChildren(CPX.ui.spinner(16));
        more.hidden = false;
      } else if (P.moreErr) {
        more.replaceChildren(
          el("span", { text: t("gif.moreErr") }),
          CPX.ui.button({ label: t("gif.retry"), kind: "ghost", size: "sm", onClick: () => loadMore() }),
        );
        more.hidden = false;
      } else {
        more.replaceChildren();
        more.hidden = true;
      }
    }

    function makeBlock(kind) {
      const head = el("div", { class: "cpx-gif-head" }, [
        el("span", { class: "cpx-gif-head__t" }),
        el("span", { class: "cpx-gif-head__n" }),
      ]);
      const colsEl = el("div", { class: "cpx-gif-cols" });
      const sec = el("div", { class: "cpx-gif-sec cpx-gif-sec--" + kind, role: "group" }, [head, colsEl]);
      return { kind, sec, head, colsEl, cols: [], hs: [], items: [], tiles: new Map() };
    }

    function colCount() {
      const w = scroll.clientWidth - 16;
      return w > 0 ? Math.max(2, Math.floor((w + GAP) / (MIN_COL + GAP))) : 2;
    }

    function cols(b) {
      b.colsEl.replaceChildren();
      b.cols = [];
      b.hs = [];
      const n = P.ncol || colCount();
      for (let i = 0; i < n; i++) {
        const c = el("div", { class: "cpx-gif-col" });
        b.cols.push(c);
        b.hs.push(0);
        b.colsEl.appendChild(c);
      }
    }

    function putInColumn(b, tile) {
      let k = 0;
      for (let i = 1; i < b.hs.length; i++) if (b.hs[i] < b.hs[k] - 1e-6) k = i;
      b.cols[k].appendChild(tile);
      b.hs[k] += tile._r + 0.04;
    }

    function place(b, g) {
      let tile = b.tiles.get(g.id);
      if (!tile) {
        tile = makeTile(g, b.kind);
        b.tiles.set(g.id, tile);
      }
      putInColumn(b, tile);
    }

    function relayout(force) {
      if (P.view !== "data") return;
      const n = colCount();
      if (!force && n === P.ncol) return;
      P.ncol = n;
      for (const b of [favBlock, feedBlock]) {
        const keep = new Set(b.items.map((g) => g.id));
        for (const [id, tile] of b.tiles) {
          if (keep.has(id)) continue;
          if (io) io.unobserve(tile);
          if (P.sel === tile) clearSel();
          if (P.hover === tile) P.hover = null;
          b.tiles.delete(id);
        }
        cols(b);
        for (const g of b.items) place(b, g);
      }
      feedHead();
    }

    function makeTile(g, kind) {
      const r = g.w > 0 && g.h > 0 ? Math.max(R_MIN, Math.min(R_MAX, g.h / g.w)) : 1;
      const fav = G.isFavorite(g.id);
      const star = el("button", {
        type: "button",
        class: "cpx-gif-star cpx-k1",
        tabindex: "-1",
        "aria-label": t(fav ? "gif.star.remove" : "gif.star.add"),
      });
      star.appendChild(el("span", { class: "cpx-fav-sq", "aria-hidden": "true" }));
      const img = el("img", { class: "cpx-gif-img", alt: "", draggable: "false", decoding: "async" });
      const tile = el(
        "div",
        {
          class: "cpx-gif-tile cpx-k1" + (fav ? " cpx-fav" : ""),
          role: "option",
          "aria-selected": "false",
          "aria-label": g.title || t("gif.untitled"),
          id: "cpx-gif-" + uid + "-" + kind + "-" + g.id,
        },
        [img, star],
      );
      tile._g = g;
      tile._r = r;
      tile._img = img;
      tile._star = star;
      tile.style.aspectRatio = "1 / " + r.toFixed(4);
      if (G.isRejected(channelId, g.id)) setRejected(tile);
      img.addEventListener("load", () => tile.classList.add("cpx-in"));
      img.addEventListener("error", () => {
        if (g.still && img.dataset.cpxTry !== "still") {
          img.dataset.cpxTry = "still";
          img.src = g.still;
          return;
        }
        tile.classList.add("cpx-broken");
        tile.setAttribute("data-cpx-alt", g.title || "GIF");
      });
      if (io) io.observe(tile);
      else loadImg(tile);
      return tile;
    }

    function loadImg(tile) {
      const g = tile._g;
      if (!g || tile._img.src) return;
      tile._img.src = reduced() && g.still ? g.still : g.preview;
    }

    function setRejected(tile) {
      tile.classList.add("cpx-off");
      tile.setAttribute("aria-disabled", "true");
      tile.setAttribute("data-cpx-tip", (tile._g.title ? tile._g.title + "\n" : "") + t("gif.rejected"));
    }
    function markRejected(gifId) {
      for (const b of [favBlock, feedBlock]) {
        const tile = b.tiles.get(gifId);
        if (tile && !tile.classList.contains("cpx-off")) setRejected(tile);
      }
    }

    function allTiles() {
      if (P.view !== "data") return [];
      return Array.from(space.querySelectorAll(".cpx-gif-sec:not([hidden]) .cpx-gif-tile"));
    }

    function favoritesChanged() {
      for (const b of [favBlock, feedBlock])
        for (const tile of b.tiles.values()) setStar(tile, G.isFavorite(tile._g.id));
      if (P.view === "empty" && !P.q && G.favorites().length) {
        showData();
        return;
      }
      if (P.view !== "data" || P.q) return;

      const before = favBlock.sec.hidden ? 0 : favBlock.sec.offsetHeight;
      const below = scroll.scrollTop > before;
      const favs = G.favorites();
      favBlock.items = favs;
      favBlock.sec.hidden = !favs.length;
      favBlock.head.lastChild.textContent = String(favs.length);
      const keep = new Set(favs.map((g) => g.id));
      for (const [id, tile] of favBlock.tiles) {
        if (keep.has(id)) continue;
        if (io) io.unobserve(tile);
        if (P.sel === tile) clearSel();
        if (P.hover === tile) P.hover = null;
        favBlock.tiles.delete(id);
      }
      cols(favBlock);
      for (const g of favs) place(favBlock, g);
      if (!favs.length && !P.feed.length) {
        showState("empty");
        return;
      }
      if (below) scroll.scrollTop += (favBlock.sec.hidden ? 0 : favBlock.sec.offsetHeight) - before;
      updateFoot();
    }

    function setStar(tile, on) {
      tile.classList.toggle("cpx-fav", on);
      const label = t(on ? "gif.star.remove" : "gif.star.add");
      tile._star.setAttribute("aria-label", label);
    }

    function toggleFav(tile) {
      if (!tile || !tile._g) return;
      const on = G.toggleFavorite(tile._g);
      setStar(tile, on);
    }

    function send(tile) {
      if (!tile || !tile._g || P.sending) return;
      const g = tile._g;
      renderNotice();
      if (G.isRejected(channelId, g.id)) {
        setRejected(tile);
        CPX.ui.tip.show(tile, t("gif.rejected"));
        return;
      }
      if (G.cooldownLeft(channelId) > 0) {
        flashNotice();
        return;
      }
      P.sending = tile;
      tile.classList.add("cpx-busy");
      tile.appendChild(el("span", { class: "cpx-gif-busy", "aria-hidden": "true" }, [CPX.ui.spinner(22)]));
      setErr("");
      updateFoot();
      G.send(channelId, g, { searchTerm: P.q }).then((r) => {
        if (P.sending === tile) P.sending = null;
        tile.classList.remove("cpx-busy");
        const sp = tile.querySelector(".cpx-gif-busy");
        if (sp) sp.remove();
        if (P.dead) return;
        updateFoot();
        switch (r && r.outcome) {
          case "sent":
            if (typeof opts.onSent === "function")
              CPX.safely("gif:onSent", () => opts.onSent({ gif: g, messageId: r.messageId, channelId }));
            else CPX.ui.toast.ok(t("gif.sent"));
            renderNotice();
            break;
          case "cooldown":
            renderNotice();
            flashNotice();
            break;
          case "rejected":
            markRejected(g.id);
            if (tile.isConnected) CPX.ui.tip.show(tile, t("gif.rejected"));
            break;
          case "unavailable":
            setErr(t("gif.temp"));
            break;
          case "busy":
            break;
          default:
            setErr((r && r.error) || t("gif.err.send"));
        }
      });
    }

    function setErr(text) {
      clearTimeout(P.errT);
      P.err = text || "";
      if (P.err)
        P.errT = setTimeout(() => {
          P.err = "";
          renderNotice();
        }, ERR_SHOW);
      renderNotice();
    }

    function announce(text) {
      say.textContent = "";
      clearTimeout(P.sayT);
      P.sayT = setTimeout(() => {
        if (!P.dead) say.textContent = text;
      }, 60);
    }

    function renderNotice() {
      if (P.dead) return;
      const want = {};
      const left = P.avail && P.avail.ok ? G.cooldownLeft(channelId) : 0;
      if (left > 0) want.cool = ["clock", t("gif.cooldown", { n: left })];
      if (P.avail && P.avail.ok && G.replyActive()) want.info = ["info", t("gif.reply")];
      if (P.err) want.err = ["warning", P.err];
      let prev = null;
      for (const kind of ["cool", "info", "err"]) {
        const w = want[kind];
        let r = noticeRows[kind];
        if (!w) {
          if (r) r.row.remove();
          delete noticeRows[kind];
          continue;
        }
        if (!r) {
          const span = el("span", { text: w[1] });
          const tone = kind === "cool" ? "acc" : kind === "err" ? "bad" : "well";
          r = noticeRows[kind] = {
            row: el(
              "div",
              { class: "cpx-gif-notice__row cpx-mz cpx-k1 cpx-t-" + tone + " cpx-gif-notice__row--" + kind },
              [CPX.ui.icon(w[0], 14), span],
            ),
            span,
          };
          notice.insertBefore(r.row, prev ? prev.nextSibling : notice.firstChild);
          announce(w[1]);
        } else if (r.span.textContent !== w[1]) {
          r.span.textContent = w[1];
          if (kind === "err") announce(w[1]);
        }
        prev = r.row;
      }
      notice.hidden = !notice.firstChild;

      if (left > 0 && !P.tick) {
        P.tick = setInterval(() => {
          if (P.dead) return;
          if (G.cooldownLeft(channelId) <= 0) {
            clearInterval(P.tick);
            P.tick = 0;
          }
          renderNotice();
        }, 1000);
      }
    }

    function flashNotice() {
      const r = noticeRows.cool;
      if (!r) return;
      CPX.ui._.tap(r.row);
      announce(r.span.textContent);
    }

    function updateFoot() {
      const tile = P.hover || P.sel;
      if (P.sending) footText.textContent = t("gif.sending");
      else if (tile && tile._g) footText.textContent = tile._g.title || t("gif.untitled");
      else footText.textContent = P.view === "data" ? t("gif.hint") : t("gif.title");
      footText.classList.toggle("cpx-gif-foot__text--title", !!(tile && tile._g && !P.sending));
    }

    function tileOf(target) {
      const n = target && target.closest ? target.closest(".cpx-gif-tile") : null;
      return n && n._g ? n : null;
    }

    function onClick(e) {
      if (e.button !== 0) return;
      const star = e.target.closest && e.target.closest(".cpx-gif-star");
      const tile = tileOf(e.target);
      if (!tile) return;
      e.preventDefault();

      clearSel();
      if (star) {
        toggleFav(tile);
        return;
      }
      send(tile);
    }

    function animate(tile, on) {
      if (!tile || !reduced() || !tile._g.still || !tile._img.src) return;
      const want = on ? tile._g.preview : tile._g.still;
      if (tile._img.src !== want) tile._img.src = want;
    }

    function onOver(e) {
      const tile = tileOf(e.target);
      if (tile === P.hover) return;
      animate(P.hover, false);
      P.hover = tile;
      animate(tile, true);
      updateFoot();
    }

    function onOut(e) {
      if (e.relatedTarget && scroll.contains(e.relatedTarget)) return;
      animate(P.hover, false);
      P.hover = null;
      updateFoot();
    }

    function select(tile, reveal) {
      if (P.sel === tile) return;
      if (P.sel) {
        P.sel.classList.remove("cpx-sel");
        P.sel.setAttribute("aria-selected", "false");
      }
      P.sel = tile || null;
      if (P.sel) {
        P.sel.classList.add("cpx-sel");
        P.sel.setAttribute("aria-selected", "true");
        search.input.setAttribute("aria-activedescendant", P.sel.id);
        if (reveal) revealTile(P.sel);
      } else search.input.removeAttribute("aria-activedescendant");
      updateFoot();
    }
    function clearSel() {
      P.kb = false;
      select(null);
    }

    function revealTile(tile) {
      const tr = tile.getBoundingClientRect();
      const sr = scroll.getBoundingClientRect();
      if (tr.top < sr.top + 6) scroll.scrollTop -= sr.top + 6 - tr.top;
      else if (tr.bottom > sr.bottom - 6) scroll.scrollTop += tr.bottom - (sr.bottom - 6);
    }

    function neighbor(dir) {
      const list = allTiles();
      const cur = P.sel;
      if (!cur || !cur.isConnected) return list[0] || null;
      const c = cur.getBoundingClientRect();
      const cx = (c.left + c.right) / 2;
      const cy = (c.top + c.bottom) / 2;
      let best = null;
      let bs = Infinity;
      for (const n of list) {
        if (n === cur) continue;
        const r = n.getBoundingClientRect();
        const x = (r.left + r.right) / 2;
        const y = (r.top + r.bottom) / 2;
        let s = Infinity;

        if (dir === "down" && r.top >= c.bottom - 3) s = r.top - c.bottom + Math.abs(x - cx) * 3;
        else if (dir === "up" && r.bottom <= c.top + 3) s = c.top - r.bottom + Math.abs(x - cx) * 3;
        else if (dir === "right" && r.left >= c.right - 3) s = (r.left - c.right) * 3 + Math.abs(y - cy);
        else if (dir === "left" && r.right <= c.left + 3) s = (c.left - r.right) * 3 + Math.abs(y - cy);
        if (s < bs) {
          bs = s;
          best = n;
        }
      }
      return best;
    }

    function onKey(e) {
      if (P.dead || e.isComposing) return;
      const k = e.key;
      let done = false;
      if (k === "ArrowDown" || k === "ArrowUp") {
        if (P.view === "data") {
          if (!P.kb || !P.sel) {
            if (k === "ArrowDown") {
              P.kb = true;
              select(neighbor("down"), true);
              done = true;
            }
          } else {
            const n = neighbor(k === "ArrowDown" ? "down" : "up");
            if (n) select(n, true);
            else if (k === "ArrowUp") {
              clearSel();
              scroll.scrollTop = 0;
            }
            done = true;
          }
        }
      } else if (k === "ArrowLeft" || k === "ArrowRight") {
        if (P.kb && P.sel) {
          const n = neighbor(k === "ArrowLeft" ? "left" : "right");
          if (n) select(n, true);
          done = true;
        }
      } else if (k === "Home" || k === "End") {
        if (P.kb && P.sel) {
          let best = null;
          let bv = Infinity;
          for (const n of allTiles()) {
            const r = n.getBoundingClientRect();
            const v = k === "Home" ? r.top * 4 + r.left : -(r.bottom * 4 + r.right);
            if (v < bv) {
              bv = v;
              best = n;
            }
          }
          if (best) select(best, true);
          done = true;
        }
      } else if (k === "PageDown" || k === "PageUp") {
        if (P.view === "data") {
          scroll.scrollTop += (k === "PageDown" ? 1 : -1) * Math.max(60, scroll.clientHeight - 40);
          done = true;
        }
      } else if (k === "Enter") {
        if (P.kb && P.sel && P.sel.isConnected) {
          if (e.shiftKey) toggleFav(P.sel);
          else send(P.sel);
        } else setQuery(search.value, true);
        done = true;
      } else if (k === "Escape") {
        if (P.sel) clearSel();
        else if (typeof opts.onClose === "function") CPX.safely("gif:onClose", () => opts.onClose("esc"));
        done = true;
      } else if (P.kb && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        clearSel();
      }
      if (done) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    function schedule() {
      if (!P.raf && !P.dead) P.raf = requestAnimationFrame(onFrame);
    }
    function onFrame() {
      P.raf = 0;
      if (P.dead || P.view !== "data" || P.loadingMore || P.done || P.moreErr) return;

      const h = scroll.clientHeight || 1;
      if (scroll.scrollTop + h * 2 >= scroll.scrollHeight) loadMore();
    }

    function destroy() {
      if (P.dead) return;
      P.dead = true;
      P.seq++;
      if (P.ctl) P.ctl.abort();
      clearTimeout(P.searchT);
      clearTimeout(P.errT);
      clearTimeout(P.sayT);
      clearInterval(P.tick);
      cancelAnimationFrame(P.raf);
      ro.disconnect();
      if (io) io.disconnect();
      for (const off of P.offs) off();
      root.remove();
      top.remove();
    }

    return {
      destroy,
      focus() {
        if (!P.dead && search.input.isConnected) search.input.focus({ preventScroll: true });
      },
      el: root,
    };
  }

  G.mount = mount;
}
