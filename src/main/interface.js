export default function mainInterface(CPX) {
  CPX.iface = (() => {
    const HIDE = {
      "ui.hidePrime": "prime",
      "ui.hideGetBits": "getbits",
      "ui.hideTurbo": "turbo",
      "ui.sideNoForYou": "foryou",
      "ui.sideHideSortLabel": "sortlbl",
      "ui.sideShowAll": "showall",
      "ui.sideHideOffline": "hideoff",
      "ui.sidePin": "pin",
      "ui.sideNoRecs": "recs",
      "ui.sideNoActive": "active-channels",
      "ui.sideNoSimilar": "similar",
      "ui.sideNoStories": "stories",
      "ui.sideNoStreak": "streak",
      "ui.hideDisclosure": "disclosure",
      "ui.hideBitsOffer": "bitsoffer",
      "ui.hideSubUpgrade": "subup",
      "ui.hideFollow": "follow",
      "ui.hideNotify": "notify",
      "ui.hideGift": "gift",
      "ui.hideCheer": "cheer",
      "ui.hideBitsBalance": "bitsbal",
      "ui.hideLeaderboard": "leader",
      "ui.hideRecaps": "recaps",
    };
    const CAROUSEL = '[data-js-selector="carousel-content"]';
    const RECAP_PATH = /^\/([a-z0-9_]{1,25})\/recaps\//;
    const SIDE = [
      "ui.sideSortOnce",
      "ui.sideShowAll",
      "ui.sideHideOffline",
      "ui.sidePin",
      "ui.sideNoRecs",
      "ui.sideNoSimilar",
      "ui.sideNoForYou",
      "ui.sideNoStories",
      "ui.sideNoStreak",
    ];
    const INFO = ["ui.hideBitsOffer", "ui.hideSubUpgrade", "ui.hideFollow", "ui.hideNotify", "ui.hideGift"];
    const INFO_MARKS = INFO.map((key) => '[data-cpx-ui="' + HIDE[key] + '"]').join(",");
    const CARD = 'a[data-a-id^="followed-channel-"]';
    const INFO_SEL = "#live-channel-stream-information, .channel-info-content";
    const TOP_SEL = ".persistent-player .top-bar";
    const NOTIFY = /уведомлен|notification/i;
    const SORT_VIEWERS = "viewers_desc";
    const LEADER_SEL = '[class*="bitsLeaderboard"], [class*="channel-leaderboard"], [class*="channelLeaderboard"]';
    const UPGRADE = /повысить уровень|upgrade/i;
    const SHOW_MAX = 30;

    CPX.i18n.add({
      ru: {
        "iface.pin": "Закрепить наверху",
        "iface.unpin": "Открепить",
        "iface.pinMax": "Закрепить можно не больше {n} каналов — сначала открепите какой-нибудь",
      },
      en: {
        "iface.pin": "Pin to the top",
        "iface.unpin": "Unpin",
        "iface.pinMax": "You can pin at most {n} channels — unpin one first",
      },
    });
    const PIN_MAX = 100;

    const S = {
      side: null,
      sideMo: null,
      raf: 0,
      clicks: [],
      boxes: {},
      infoRaf: 0,
      leaderOff: null,
      streakMo: null,
      streakT: 0,
      sortAt: 0,
    };
    const get = (k) => !!CPX.settings.get(k);
    const any = (keys) => keys.some(get);

    function clipGrid() {
      const clips = CPX.route.kind === "channel" && /^\/[a-z0-9_]{1,25}\/clips\/?$/i.test(location.pathname);
      const on = clips && get("ui.clipGrid");
      document.documentElement.classList.toggle("cpx-clip-grid", on);
      CPX.clipGrid.sync(on);
    }

    function applyClasses() {
      clipGrid();
      const root = document.documentElement;
      for (const k in HIDE) root.classList.toggle("cpx-ui-" + HIDE[k], get(k));
    }

    function markNav(avatar) {
      const nav = avatar.closest('nav[data-a-target="top-nav-container"], .top-nav');
      if (!nav) return;
      let slot = avatar;
      while (slot.parentElement && slot.parentElement !== nav && slot.parentElement.children.length < 3)
        slot = slot.parentElement;
      const g = slot.parentElement;
      if (g && g !== nav && !g.hasAttribute("data-cpx-navgroup")) g.setAttribute("data-cpx-navgroup", "");
    }

    function sectionOf(el) {
      return CPX.react.upProps(el, (p) => p?.section != null, 40)?.section || null;
    }

    function kindOf(sec) {
      const id = String((sec && (sec.sectionId || sec.type)) || "");
      if (!id) return "";
      if (/similar/i.test(id)) return "similar";
      if (/recommended/i.test(id)) return "recs";
      if (/followed/i.test(id)) return "followed";
      return "other";
    }
    function markSection(el) {
      const k = kindOf(sectionOf(el));
      if (k && el.getAttribute("data-cpx-side") !== k) el.setAttribute("data-cpx-side", k);
    }

    const loginOf = (a) => {
      const m = /^\/([a-z0-9_]{1,25})\/?$/i.exec(a.getAttribute("href") || "");
      return m ? m[1].toLowerCase() : "";
    };
    const childOf = (box, el) => {
      while (el && el.parentElement !== box) el = el.parentElement;
      return el || null;
    };
    function pinsList() {
      const v = CPX.settings.get("ui.sidePins");
      return Array.isArray(v) ? v.map((x) => String(x).toLowerCase()) : [];
    }

    function followedSection(root) {
      const s = root.querySelector('.side-nav-section[data-cpx-side="followed"]');
      if (s) return s;
      const a = root.querySelector(CARD);
      return a && a.closest(".side-nav-section");
    }

    function unorder(box) {
      if (!box) return;
      box.classList.remove("cpx-side-sorted");
      for (const c of box.children)
        if (c.hasAttribute("data-cpx-ord")) {
          c.style.removeProperty("order");
          c.removeAttribute("data-cpx-ord");
        }
    }

    function orderFollowed(sec) {
      const cards = [...sec.querySelectorAll(CARD)];
      const box = cards.length ? cards[0].closest(".tw-transition-group") : null;
      if (S.box && S.box !== box) unorder(S.box);
      S.box = box && sec.contains(box) ? box : null;
      if (!S.box) return;
      const pins = get("ui.sidePin") ? pinsList() : [];
      if (!pins.length) return unorder(S.box);
      const data = sectionOf(sec) || {};
      const live = new Set();
      for (const s of Array.isArray(data.streams) ? data.streams : []) {
        const l = s && s.user && s.user.login;
        if (l) live.add(String(l).toLowerCase());
      }
      const items = [];
      const seen = new Set();
      cards.forEach((a, i) => {
        const item = childOf(S.box, a);
        if (!item || seen.has(item)) return;
        seen.add(item);
        const login = loginOf(a);

        const on = Array.isArray(data.streams) ? live.has(login) : !a.querySelector(".side-nav-card__avatar--offline");
        const pi = pins.indexOf(login);
        items.push({ item, offline: on ? 0 : 1, rank: pi < 0 ? pins.length : pi, i });
      });
      items.sort((x, y) => x.offline - y.offline || x.rank - y.rank || x.i - y.i);
      S.box.classList.add("cpx-side-sorted");
      let n = 0;
      for (const it of items) setOrder(it.item, n++);
      for (const c of S.box.children) if (!seen.has(c)) setOrder(c, n++);
    }
    function setOrder(el, n) {
      const v = String(n);
      if (el.style.order !== v) el.style.order = v;
      if (!el.hasAttribute("data-cpx-ord")) el.setAttribute("data-cpx-ord", "");
    }

    const FOLLOWED_ID = "provider-side-nav-followed-channels-1";
    function listState(sec) {
      const card = sec.querySelector(CARD);
      const f =
        card &&
        CPX.react.up(
          card,
          (n) => {
            const p = n.memoizedProps;
            const h = n.memoizedState;
            return !!(
              p &&
              p.section &&
              p.section.sectionId === FOLLOWED_ID &&
              "initialDisplayAmount" in p &&
              h &&
              typeof h.memoizedState === "number" &&
              h.queue &&
              typeof h.queue.dispatch === "function" &&
              h.next &&
              typeof h.next.memoizedState === "number"
            );
          },
          60,
        );
      if (!f) return null;
      const p = f.memoizedProps;
      const all = (p.section.streams || []).length + (p.section.offlineChannels || []).length;
      return { hook: f.memoizedState, total: Math.min(all, p.maxDisplayCount || Infinity) };
    }

    function showAll(sec) {
      const st = CPX.safely("iface:listState", () => listState(sec));
      if (st) {
        if (st.hook.memoizedState >= st.total || !budget()) return false;
        st.hook.queue.dispatch(st.total);
        return true;
      }
      const b = sec.querySelector('button[data-a-target="side-nav-show-more-button"]');
      if (!b || /меньше|less/i.test(b.textContent || "") || !budget()) return false;
      b.click();
      return true;
    }

    function budget() {
      const now = Date.now();
      S.clicks = S.clicks.filter((t) => now - t < 60000);
      if (S.clicks.length >= SHOW_MAX) return false;
      S.clicks.push(now);
      return true;
    }

    function makePin() {
      const b = CPX.el("button", { type: "button", class: "cpx-own cpx-pin" });
      b.appendChild(CPX.glyph("pinG", 16, { cell: 2 }));
      const stop = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
      for (const t of ["mousedown", "mouseup", "pointerdown", "pointerup", "dblclick"])
        b.addEventListener(t, (e) => e.stopPropagation());
      b.addEventListener("click", (e) => {
        stop(e);
        const login = b.dataset.login;
        if (!login) return;
        const list = pinsList();
        const i = list.indexOf(login);
        if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
        if (i < 0 && list.length >= PIN_MAX) {
          if (CPX.ui && CPX.ui.toast) CPX.ui.toast(CPX.t("iface.pinMax", { n: PIN_MAX }));
          return;
        }
        if (i >= 0) list.splice(i, 1);
        else list.push(login);
        CPX.settings.set("ui.sidePins", list);
      });
      b.addEventListener(
        "mouseenter",
        () => CPX.ui && CPX.ui.tip && CPX.ui.tip.show(b, b.getAttribute("aria-label"), { side: "right", delay: 200 }),
      );
      b.addEventListener("mouseleave", () => CPX.ui && CPX.ui.tip && CPX.ui.tip.hide());
      return b;
    }

    function pinButtons(sec) {
      const on = get("ui.sidePin");
      const list = on ? pinsList() : [];
      for (const a of sec.querySelectorAll(CARD)) {
        const card = a.closest(".side-nav-card") || a.parentElement;
        if (!card) continue;
        const login = loginOf(a);
        const pinned = on && list.includes(login);
        if (card.hasAttribute("data-cpx-pinned") !== pinned) card.toggleAttribute("data-cpx-pinned", pinned);
        let b = card.querySelector(":scope > .cpx-pin");
        if (!on || !login) {
          if (b) b.remove();
          continue;
        }
        if (!b) card.appendChild((b = makePin()));
        if (b.dataset.login !== login) b.dataset.login = login;
        const label = CPX.t(pinned ? "iface.unpin" : "iface.pin");
        if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
        if (b.classList.contains("cpx-pin--on") !== pinned) {
          b.classList.toggle("cpx-pin--on", pinned);
          b.setAttribute("aria-pressed", String(pinned));
        }
      }
    }

    function fyTight(root) {
      let first = null;
      const collapsed = root.matches(".side-nav--collapsed") || !!root.querySelector(".side-nav--collapsed");
      const title = get("ui.sideNoForYou") && !collapsed ? root.querySelector(".side-nav__title") : null;
      for (let el = title && title.nextElementSibling; el; el = el.nextElementSibling) {
        if (el.getBoundingClientRect().height <= 0) continue;

        const sec = el.matches(".side-nav-section") ? el : el.querySelector(".side-nav-section");
        const hdr = sec && sec.querySelector(".followed-side-nav-header--expanded, .side-nav-header");
        first = hdr && Math.abs(hdr.getBoundingClientRect().top - el.getBoundingClientRect().top) < 12 ? hdr : el;
        break;
      }
      for (const el of root.querySelectorAll("[data-cpx-first]"))
        if (el !== first) el.removeAttribute("data-cpx-first");
      if (first && !first.hasAttribute("data-cpx-first")) first.setAttribute("data-cpx-first", "");
      document.documentElement.classList.toggle("cpx-ui-fytight", !!title);
    }

    function sortOnce(root) {
      if (!get("ui.sideSortOnce") || Date.now() - S.sortAt < 3000) return;
      const btn = root.querySelector(".followed-side-nav-header button");
      const f =
        btn &&
        CPX.react.up(
          btn,
          (n) => n.memoizedProps && n.memoizedProps.sort && typeof n.memoizedProps.sort.setSortType === "function",
          20,
        );
      const sort = f && f.memoizedProps.sort;
      if (!sort) return;
      S.sortAt = Date.now();
      const opts = CPX.react.down(
        f,
        (n) =>
          n.memoizedProps &&
          Array.isArray(n.memoizedProps.options) &&
          typeof n.memoizedProps.onOptionSelected === "function",
        30,
        2000,
      );

      if (
        sort.type !== SORT_VIEWERS &&
        !(opts && !opts.memoizedProps.options.some((o) => o && o.type === SORT_VIEWERS))
      )
        sort.setSortType(SORT_VIEWERS);
      CPX.settings.set("ui.sideSortOnce", false).catch(() => {});
    }

    function refreshSide() {
      S.raf = 0;
      const root = S.side;
      if (!root || !root.isConnected) return;
      fyTight(root);
      sortOnce(root);
      for (const sec of root.querySelectorAll(".side-nav-section")) markSection(sec);
      const sec = followedSection(root);
      if (!sec) return;
      orderFollowed(sec);
      if (get("ui.sideShowAll")) showAll(sec);
      pinButtons(sec);
      hideOffline(sec);
    }

    function hideOffline(sec) {
      const on = get("ui.sideHideOffline");
      const cards = [...sec.querySelectorAll(CARD)];
      const box = cards.length ? cards[0].closest(".tw-transition-group") : null;
      const live = new Set();
      const data = on ? sectionOf(sec) || {} : {};
      const known = Array.isArray(data.streams);
      const streams = known ? data.streams : [];
      for (const x of streams) if (x && x.user && x.user.login) live.add(String(x.user.login).toLowerCase());
      for (const a of cards) {
        const item = (box && childOf(box, a)) || a.closest(".side-nav-card") || a;
        const card = a.closest(".side-nav-card");
        const off = on && (known ? !live.has(loginOf(a)) : !!a.querySelector(".side-nav-card__avatar--offline"));
        const hide = off && !(card && card.hasAttribute("data-cpx-pinned"));
        if (item.hasAttribute("data-cpx-off") !== hide) item.toggleAttribute("data-cpx-off", hide);
      }
      if (sec.hasAttribute("data-cpx-nomore") !== on) sec.toggleAttribute("data-cpx-nomore", on);
      if (!on || get("ui.sideShowAll")) return;
      const st = CPX.safely("iface:listState", () => listState(sec));
      if (st && st.hook.memoizedState < Math.min(streams.length, st.total) && budget())
        st.hook.queue.dispatch(Math.min(streams.length, st.total));
    }
    const scheduleSide = () => {
      if (!S.raf) S.raf = requestAnimationFrame(() => CPX.safely("iface:side", refreshSide));
    };

    function cleanSide() {
      document.documentElement.classList.remove("cpx-ui-fytight");
      if (S.sideMo) S.sideMo.disconnect();
      S.sideMo = null;
      unorder(S.box);
      S.box = null;
      for (const b of document.querySelectorAll(".cpx-pin")) b.remove();
      for (const c of document.querySelectorAll("[data-cpx-pinned]")) c.removeAttribute("data-cpx-pinned");
      for (const c of document.querySelectorAll("[data-cpx-off]")) c.removeAttribute("data-cpx-off");
      for (const c of document.querySelectorAll("[data-cpx-nomore]")) c.removeAttribute("data-cpx-nomore");
    }

    function syncSide() {
      if (!any(SIDE)) return cleanSide();
      const root = S.side && S.side.isConnected ? S.side : document.querySelector(".side-nav");
      if (!root) return;
      if (root !== S.side || !S.sideMo) {
        if (S.sideMo) S.sideMo.disconnect();
        S.side = root;
        S.sideMo = new MutationObserver(scheduleSide);
        S.sideMo.observe(root, { childList: true, subtree: true, characterData: true });
      }
      scheduleSide();
    }

    function wrapOf(b, box) {
      let el = b;
      for (
        let i = 0;
        i < 8 && el.parentElement && el.parentElement !== box && el.parentElement.childElementCount === 1;
        i++
      )
        el = el.parentElement;
      return el;
    }
    function btnKind(b) {
      const t = (b.textContent || "").trim();
      const a = (b.getAttribute("aria-label") || "").trim();
      const d = b.getAttribute("data-a-target") || "";
      if (/^bits\b/i.test(t) || /^bits\b/i.test(a)) return "bitsoffer";
      if (UPGRADE.test(t) || UPGRADE.test(a)) return "subup";
      if (d === "follow-button" || d === "unfollow-button") return "follow";
      if (d === "gift-button") return "gift";
      if (NOTIFY.test(a) || /notification/i.test(d)) return "notify";
      return "";
    }
    function scanBox(box) {
      const want = new Map();
      for (const b of box.querySelectorAll("button")) {
        const k = btnKind(b);
        if (k) want.set(wrapOf(b, box), k);
      }

      for (const el of box.querySelectorAll(INFO_MARKS)) if (!want.has(el)) el.removeAttribute("data-cpx-ui");
      for (const [el, v] of want) if (el.getAttribute("data-cpx-ui") !== v) el.setAttribute("data-cpx-ui", v);
    }
    function scanInfo() {
      S.infoRaf = 0;
      for (const k in S.boxes) if (S.boxes[k].el.isConnected) scanBox(S.boxes[k].el);
    }
    const scheduleInfo = () => {
      if (!S.infoRaf) S.infoRaf = requestAnimationFrame(() => CPX.safely("iface:info", scanInfo));
    };

    function attachInfo(box, key) {
      if (!any(INFO)) return;

      if (key === "info") for (let p = box.parentElement; p; p = p.parentElement) if (p.matches(INFO_SEL)) box = p;
      const cur = S.boxes[key];
      if (cur && cur.el === box) return;
      if (cur) cur.mo.disconnect();
      const mo = new MutationObserver(scheduleInfo);
      mo.observe(box, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["aria-label", "data-a-target"],
      });
      S.boxes[key] = { el: box, mo };
      scheduleInfo();
    }
    function syncInfo() {
      if (!any(INFO)) {
        for (const k in S.boxes) S.boxes[k].mo.disconnect();
        S.boxes = {};
        return;
      }
      const box = document.querySelector(INFO_SEL);
      if (box) attachInfo(box, "info");
      const top = document.querySelector(TOP_SEL);
      if (top) attachInfo(top, "top");
    }

    const LEADER_MAX_H = 320;
    const CHAT_BOUND =
      'section, .chat-room__content, .stream-chat, .chat-shell, [data-test-selector="chat-room-component-layout"]';
    const LEADER_FOREIGN =
      '.cpx-own, .chat-list--default, .chat-list--other, .chat-scrollable-area__message-container, .chat-input, [data-a-target="chat-input"], .chat-room__notifications, [class*="community-highlight"], [class*="pinned-chat"], [class*="pinnedChat"]';
    function markLeader(el) {
      if (el.closest('[data-cpx-ui="leader"]')) return;
      let x = el;
      for (let i = 0; i < 40; i++) {
        const p = x.parentElement;
        if (!p || p.matches(CHAT_BOUND) || p === document.body) break;
        if (p.getBoundingClientRect().height > LEADER_MAX_H || p.querySelector(LEADER_FOREIGN)) break;
        x = p;
      }
      if (x.getAttribute("data-cpx-ui") !== "leader") x.setAttribute("data-cpx-ui", "leader");
    }
    function syncLeader() {
      if (get("ui.hideLeaderboard")) {
        if (!S.leaderOff) S.leaderOff = CPX.dom.on(LEADER_SEL, markLeader);
      } else if (S.leaderOff) {
        S.leaderOff();
        S.leaderOff = null;
      }
    }

    const STREAK_RE = /сохраните (?:вашу|свою) серию|save your (?:watch )?streak|keep your (?:watch )?streak/i;
    const CLICKABLE = 'a, button, [role="button"], [role="link"]';
    function markStreak() {
      S.streakT = 0;
      let marked = false;
      const nav = document.querySelector(".side-nav");
      if (!nav) return;
      const w = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!STREAK_RE.test(n.textContent || "")) continue;
        const t = n.parentElement;
        if (!t || t.closest('[data-cpx-ui="streak"]')) continue;

        let x = t.closest(CLICKABLE) || t;
        if (!nav.contains(x)) continue;
        const grp = x.closest('[role="group"]');
        if (
          grp &&
          nav.contains(grp) &&
          !grp.classList.contains("side-nav-section") &&
          !grp.querySelector(".side-nav-section")
        )
          x = grp;
        else
          for (let i = 0; i < 8; i++) {
            const p = x.parentElement;
            if (!p || p === nav || p.classList.contains("side-nav-section") || p.childElementCount !== 1) break;
            x = p;
          }
        x.setAttribute("data-cpx-ui", "streak");
        marked = true;
      }

      if (marked) scheduleSide();
    }
    function syncStreak() {
      const on = get("ui.sideNoStreak");
      if (on && !S.streakMo) {
        S.streakMo = new MutationObserver(() => {
          if (!S.streakT) S.streakT = setTimeout(() => CPX.safely("iface:streak", markStreak), 1000);
        });
        S.streakMo.observe(document.body, { childList: true, subtree: true });
        CPX.safely("iface:streak", markStreak);
      } else if (!on && S.streakMo) {
        S.streakMo.disconnect();
        S.streakMo = null;
        clearTimeout(S.streakT);
        S.streakT = 0;
      }
    }

    const recaps = new Map();
    const VIDEO = 'a[href^="/videos/"], a[href*="twitch.tv/videos/"]';
    function recapParent(c) {
      const parent = c.closest(".preview-card-carousel")?.parentElement;
      return parent && !parent.matches("body, html, main, #root, [role=main]") ? parent : null;
    }
    function loadingRecaps(box) {
      let f = CPX.react.fiber(box)?.return;
      for (let i = 0; f && i < 5 && typeof f.type !== "string"; i++, f = f.return) {
        let hook = f.memoizedState;
        for (let j = 0; hook && j < 16; j++, hook = hook.next) {
          const query = hook.memoizedState?.current?.query;
          if (query?.definitions?.[0]?.name?.value === "ClipRecaps") return true;
        }
      }
      return false;
    }
    function recapBox(c) {
      const box = recapParent(c);
      if (!c.childElementCount) {
        return box &&
          box.childElementCount === 1 &&
          box.querySelectorAll(CAROUSEL).length === 1 &&
          !box.querySelector(VIDEO) &&
          loadingRecaps(box)
          ? box
          : null;
      }

      if (c.querySelector(VIDEO)) return null;
      const card = c.querySelector("button, a");
      if (!card || !CPX.react.upProps(card, (p) => p?.recap != null, 6)) return null;
      return box &&
        box.querySelectorAll("h2, h3").length === 1 &&
        box.querySelectorAll(CAROUSEL).length === 1 &&
        !box.querySelector(VIDEO)
        ? box
        : c;
    }
    function markRecaps(c) {
      if (!c.isConnected || !get("ui.hideRecaps")) return;
      let state = recaps.get(c);
      if (!state) {
        const mo = new MutationObserver(CPX.guard("iface:recaps", () => updateRecap(c, state)));
        state = { mo, box: null };
        recaps.set(c, state);
        CPX.dom.gone(c, () => {
          clearRecap(state);
          recaps.delete(c);
        });
      }

      state.mo.disconnect();

      state.mo.observe(recapParent(c) || c, {
        childList: true,
        subtree: true,

        attributes: true,
        attributeFilter: ["aria-label", "href", "src"],
      });
      updateRecap(c, state);
    }
    function updateRecap(c, state) {
      if (!c.isConnected) return;
      const box = recapBox(c);
      if (state.box === box && (!box || box.getAttribute("data-cpx-ui") === "recaps")) return;
      if (state.box) state.box.removeAttribute("data-cpx-ui");
      state.box = box;
      if (box) box.setAttribute("data-cpx-ui", "recaps");
    }
    function clearRecap(state) {
      state.mo.disconnect();

      if (state.box && ![...recaps.values()].some((s) => s !== state && s.box === state.box))
        state.box.removeAttribute("data-cpx-ui");
      state.box = null;
    }
    function syncRecaps() {
      if (!get("ui.hideRecaps")) {
        for (const state of recaps.values()) clearRecap(state);
        return;
      }
      for (const c of document.querySelectorAll(CAROUSEL)) markRecaps(c);
      const m = RECAP_PATH.exec(location.pathname.toLowerCase());
      if (m) location.replace("/" + m[1]);
    }

    function sync() {
      applyClasses();
      syncRecaps();
      syncSide();
      syncInfo();
      syncLeader();
      syncStreak();
    }

    CPX.boot.add(
      "iface",
      () => {
        if (window.top !== window) return;
        applyClasses();
        CPX.dom.on('[data-a-target="user-menu-toggle"]', (n) => CPX.safely("iface:nav", () => markNav(n)));
        CPX.dom.on(".side-nav-section", (el) => CPX.safely("iface:section", () => markSection(el)));
        CPX.dom.on(".side-nav", (el) => {
          if (el === S.side && S.sideMo) return;
          if (S.sideMo) S.sideMo.disconnect();
          S.sideMo = null;
          S.side = el;
          if (any(SIDE)) syncSide();
        });
        CPX.dom.on(INFO_SEL, (box) => attachInfo(box, "info"));
        CPX.dom.on(TOP_SEL, (box) => attachInfo(box, "top"));
        CPX.dom.on(CAROUSEL, markRecaps);
        CPX.settings.onAny((ch) => {
          if (Object.keys(ch).some((k) => k.startsWith("ui."))) CPX.safely("iface:sync", sync);
        });
        CPX.settings.ready.then(() => CPX.safely("iface:sync", sync));

        CPX.route.on(() => {
          clipGrid();
          CPX.safely("iface:recaps", syncRecaps);
          setTimeout(() => CPX.safely("iface:route", () => (syncSide(), syncInfo())), 500);
        });
      },
      93,
    );

    const diag = () => ({
      on: Object.keys(HIDE).filter(get),
      navGroup: !!document.querySelector("[data-cpx-navgroup]"),
      side: Object.fromEntries(
        [...document.querySelectorAll(".side-nav-section[data-cpx-side]")].map((s) => [
          s.getAttribute("data-cpx-side"),
          s.querySelectorAll("a[data-a-id]").length,
        ]),
      ),
      sorted: !!(S.box && S.box.classList.contains("cpx-side-sorted")),
      pins: pinsList().length,
      marked: [...document.querySelectorAll("[data-cpx-ui]")].map((e) => e.getAttribute("data-cpx-ui")),
    });
    CPX.diag.add("iface", diag);

    const api = { state: diag };

    return api;
  })();
}
