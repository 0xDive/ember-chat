export default function mainChatters(CPX) {
  CPX.channelInfo = CPX.channelInfo || {};

  CPX.channelInfo.chatters = (() => {
    const log = CPX.log("chatters");
    const SEL = 'strong[data-a-target="animated-channel-viewers-count"]';
    const SEL_MOD = ".modview-player-widget__viewcount";
    const supported = () => CPX.route.kind === "channel" || CPX.route.kind === "moderator";
    const SEL_OVL = '.persistent-player p[data-test-selector="stream-info-card-component__description"]';
    const QUERY = "query($name:String!){channel(name:$name){id chatters{count}}}";
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const CLICK_GAP = 10000;
    const MIN_NEXT = 5000;
    const MAX_AGE = 100000;
    const valid = (n) => Number.isInteger(n) && n >= 0 && n <= 2147483647;
    let period = [50000, 70000];

    CPX.i18n.add({
      ru: {
        "chatters.tip": "В чате — зрители, которые вошли в Twitch и подключены к чату",
        "chatters.tipClick": "Щёлкните, чтобы обновить",
        "chatters.head": "В чате",
        "chatters.limit": "Возможно, Twitch ограничил счётчик. В чате может быть больше пользователей.",
        "chatters.aria": "В чате {n}. {note}Щёлкните, чтобы обновить",
      },
      en: {
        "chatters.tip": "In chat — viewers who are logged in to Twitch and connected to the chat",
        "chatters.tipClick": "Click to refresh",
        "chatters.head": "In chat",
        "chatters.limit": "Twitch may be capping this count. The actual number of users in chat could be higher.",
        "chatters.aria": "{n} in chat. {note}Click to refresh",
      },
    });

    const st = { via: "none", apolloDead: false, apollo: 0, bg: 0, fail: 0, dup: false, last: null };
    let cur = null;
    let syncTimer = 0;
    let retryApolloAt = 0;

    const on = () => CPX.settings.get("channel.chatters") !== false;

    function channelFiber(strong) {
      return CPX.react.up(strong, (x) => typeof x.memoizedProps?.channelLogin === "string", 12);
    }

    function loginOf(strong) {
      const login = CPX.route.login;
      if (!strong || !supported() || !login || !LOGIN_RE.test(login)) return "";
      if (CPX.route.kind === "moderator") {
        const widget = strong.closest(".modview-player-widget");
        return strong.matches(SEL_MOD) &&
          widget &&
          CPX.modPlayer.root() === widget &&
          !widget.classList.contains("modview-player-widget--offline")
          ? login
          : "";
      }
      const f = channelFiber(strong);
      if (!f) return login;
      const active = f.stateNode?.props?.channelLogin;
      if (typeof active === "string") return active.toLowerCase() === login ? login : "";
      const current = f.memoizedProps.channelLogin.toLowerCase();
      const other = f.alternate?.memoizedProps;
      if (typeof other?.channelLogin === "string" && current !== other.channelLogin.toLowerCase()) {
        if (current !== login && other.channelLogin.toLowerCase() !== login) return "";
        const shown = viewerLabel(strong);
        if (shown && matchesCount(other.viewCount, shown) && !matchesCount(f.memoizedProps.viewCount, shown)) {
          return other.channelLogin.toLowerCase() === login ? login : "";
        }
      }
      return current === login ? login : "";
    }

    function attached(c) {
      return on() && c.el.isConnected && c.el.parentElement === c.ref.parentElement && loginOf(c.ref) === c.login;
    }

    function fmt(n) {
      const lang = document.documentElement.getAttribute("lang") || (CPX.i18n.lang === "ru" ? "ru-RU" : "en-US");
      try {
        return new Intl.NumberFormat(lang).format(n);
      } catch (_) {
        return String(n);
      }
    }

    function viewerLabel(strong) {
      const label = strong.nextElementSibling;
      if (!label?.matches("p")) return "";

      return label.textContent.replace(/^\P{Nd}+|\P{Nd}+$/gu, "").replace(/\s/g, " ");
    }

    const matchesCount = (n, shown) => valid(n) && fmt(n).replace(/\s/g, " ") === shown;

    function viewers(c) {
      if (CPX.route.kind === "moderator") return null;
      const props = CPX.listKit?.presentation()?.props;
      const shared = props?.sharedChatDataByChannelID;
      if (!(shared instanceof Map) || shared.size || props.isCurrentChannelActiveInSharedChat) return null;
      if (typeof props.channelLogin !== "string" || props.channelLogin.toLowerCase() !== c.login) return null;
      const shown = viewerLabel(c.ref);
      if (!shown) return null;
      const f = channelFiber(c.ref);
      for (const p of [f?.memoizedProps, f?.alternate?.memoizedProps]) {
        if (typeof p?.channelLogin !== "string" || p.channelLogin.toLowerCase() !== c.login) continue;
        if (matchesCount(p.viewCount, shown)) return p.viewCount;
      }
      return null;
    }

    function suspectLimit(c, at, now) {
      const n = c.n;
      const v = n > 0 && n % 100000 === 0 && CPX.safely("chatters:viewers", () => viewers(c));
      if (!v || v < n * 1.25) {
        c.series = null;
        return false;
      }
      let s = c.series;
      if (s && (s.n !== n || now < s.last || now - s.last > MAX_AGE)) {
        c.series = null;
        s = null;
      }

      if (!at || at < c.opened || at > now) return !!s && c.limited;
      if (!s) {
        c.series = { n, first: at, last: at, samples: 1, low: v, high: v };
        return false;
      }
      if (at - s.last >= 40000) {
        s.last = at;
        s.samples++;
        s.low = Math.min(s.low, v);
        s.high = Math.max(s.high, v);
      }
      return s.samples >= 3 && s.last - s.first >= 100000 && s.high - s.low >= s.low * 0.005;
    }

    const enhancerHere = (c) => !!(c && c.host && c.host.querySelector(".enhancer-chatters"));

    const LOOK = [
      ["--cpx-ch-family", "fontFamily"],
      ["--cpx-ch-size", "fontSize"],
      ["--cpx-ch-weight", "fontWeight"],
      ["--cpx-ch-lh", "lineHeight"],
      ["--cpx-ch-ls", "letterSpacing"],
      ["--cpx-ch-num", "fontVariantNumeric"],
    ];
    function matchViewers(c) {
      const ref = c.ref;
      if (!ref) return;
      const cs = getComputedStyle(ref);
      for (const [v, k] of LOOK) if (c.el.style.getPropertyValue(v) !== cs[k]) c.el.style.setProperty(v, cs[k]);
    }

    function clearCount(c) {
      clearInterval(c.shuf);
      c.shuf = 0;
      c.n = c.series = null;
      c.sampleAt = 0;
      c.limited = false;
    }

    const caption = (c) => "(" + fmt(c.n) + (c.limited ? "*" : "") + ")";

    function showTip(el, delay) {
      const c = cur;
      if (!c || el.hidden || !el.isConnected) return;
      const tip = c.limited
        ? { head: CPX.t("chatters.head"), value: fmt(c.n), text: CPX.t("chatters.limit") }
        : { text: CPX.t("chatters.tip") };
      tip.foot = CPX.t("chatters.tipClick");
      CPX.ui?.tip?.show(el, tip, { side: el === c.ovl ? "bottom" : "top", delay });
    }

    const hideTip = (el) => CPX.safely("chatters:hide", () => CPX.ui?.tip?.hide(el));

    function render() {
      const c = cur;
      if (!c) return;
      CPX.safely("chatters:font", () => matchViewers(c));
      st.dup = enhancerHere(c);
      const now = Date.now();
      if (st.dup || now < c.sampleAt || now - c.sampleAt >= MAX_AGE) clearCount(c);
      const show = c.n != null;
      const text = show ? caption(c) : "";
      const note = c.limited ? CPX.t("chatters.limit") + " " : "";
      const aria = show ? CPX.t("chatters.aria", { n: fmt(c.n), note }) : "";
      for (const el of [c.el, c.ovl]) {
        el.hidden = !show;
        if (!c.shuf && el.textContent !== text) el.textContent = text;
        if (!show) {
          el.removeAttribute("aria-label");
          hideTip(el);
        } else if (el.getAttribute("aria-label") !== aria) {
          el.setAttribute("aria-label", aria);
          if (el.matches(":hover, :focus-visible")) CPX.safely("chatters:tip", () => showTip(el, 0));
        }
        el.classList.toggle("cpx-chatters--busy", c.busy && c.manual);
        el.setAttribute("aria-busy", String(c.busy));
      }
    }

    function shuffle(c) {
      if (!c.el || CPX.mz.reduced()) return;
      const s = caption(c);
      let k = 0;
      clearInterval(c.shuf);
      c.shuf = setInterval(() => {
        if (c !== cur || ++k > 6) {
          clearInterval(c.shuf);
          c.shuf = 0;
          return render();
        }
        c.el.textContent = c.ovl.textContent = s.replace(/\d/g, () => String(Math.floor(Math.random() * 10)));
      }, 35);
    }

    function drop() {
      if (!cur) return;
      clearTimeout(cur.timer);
      clearCount(cur);
      for (const el of [cur.el, cur.ovl]) {
        hideTip(el);
        el.remove();
      }
      cur = null;
      st.dup = false;
    }

    function schedule(c, delay) {
      clearTimeout(c.timer);
      c.due = Date.now() + delay;
      c.timer = setTimeout(() => tick(c), Math.max(0, delay));
    }

    function nextDelay(age) {
      const [lo, hi] = period;
      return Math.max(lo + Math.random() * (hi - lo) - (age || 0), Math.min(MIN_NEXT, lo));
    }

    function tick(c) {
      if (c !== cur) return;
      c.timer = 0;

      if (document.hidden) return;
      refresh(c, false);
    }

    async function refresh(c, fresh) {
      if (c.busy || c !== cur || document.hidden) return;
      if (!attached(c)) return sync();
      const started = Date.now();
      if (started < c.opened || started < c.sampleAt) {
        c.opened = started;
        retryApolloAt = 0;
        clearCount(c);
      }
      if (enhancerHere(c)) {
        render();
        return schedule(c, nextDelay(0));
      }
      c.busy = true;
      c.manual = fresh;
      CPX.safely("chatters:render", render);
      let n = null;
      let err = false;
      let age = 0;
      let observed;
      let via = "";
      try {
        if (!st.apolloDead && started >= retryApolloAt) {
          try {
            const d = await CPX.gql.query(QUERY, { name: c.login }, { fetchPolicy: "no-cache", timeout: 10000 });
            const v = d?.channel?.chatters?.count;
            if (!valid(v)) throw Object.assign(new Error("нет числа в ответе"), { code: "empty" });
            n = v;
            via = "apollo";
            st.apollo++;
          } catch (e) {
            if (c !== cur) return;

            if (e?.code === "parse" || (e?.code === "graphql" && /integrity/i.test(e.message))) {
              st.apolloDead = true;
              log.info("Apollo не отдаёт число «в чате» (" + ((e && e.message) || "?") + ") — дальше через фон");
            } else if (e?.code !== "no-apollo") {
              retryApolloAt = Date.now() + 300000;
            }
          }
        }
        if (c !== cur) return;
        if (!via && !attached(c)) {
          c.busy = false;
          return sync();
        }
        if (!via && document.hidden) {
          c.busy = false;
          clearTimeout(c.timer);
          c.timer = 0;
          return;
        }
        if (!via && !enhancerHere(c)) {
          const r = await CPX.bg.call("chatters.count", { login: c.login, fresh: !!fresh }, { timeout: 15000 });
          via = "bg";
          st.bg++;
          age = r?.age;
          err = !!r?.err || !valid(age) || age >= 45000;
          if (!err && r.at != null) {
            observed = r.at;

            const elapsed = Date.now() - observed;
            if (
              !Number.isSafeInteger(observed) ||
              elapsed < -1000 ||
              elapsed >= 45000 ||
              Math.abs(elapsed - age) > 16000
            )
              err = true;
            else age = Math.max(age, elapsed);
          } else if (r?.cached || age > 0) observed = 0;
          if (err) age = 0;
          else if (valid(r.n)) n = r.n;
        }
      } catch (e) {
        err = true;
        log.debug("число «в чате» не получено:", e && e.message);
      }
      c.busy = false;
      if (c !== cur) return;
      const now = Date.now();
      if (err) st.fail++;
      if (!attached(c)) return sync();
      const expired = now < started || now - started >= MAX_AGE;
      schedule(c, expired ? 0 : nextDelay(age));
      if (enhancerHere(c) || err || n == null || expired) {
        clearCount(c);
      } else {
        c.n = n;
        c.sampleAt = now - age;
        c.limited = suspectLimit(c, document.hidden ? 0 : (observed ?? now), now);
      }
      if (via) st.via = via;
      st.last = { login: c.login, n: c.n, via, err, t: Date.now() };
      render();
      if (fresh && !document.hidden && c.n != null) shuffle(c);
    }

    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      const c = cur;
      if (!c || c.busy || (e.currentTarget !== c.el && e.currentTarget !== c.ovl) || e.currentTarget.hidden) return;
      const now = Date.now();
      if (now >= c.lastClick && now - c.lastClick < CLICK_GAP) return;
      c.lastClick = now;
      clearTimeout(c.timer);
      c.timer = 0;
      refresh(c, true);
    }

    function make(ovl) {
      const el = CPX.el("span", {
        class: "cpx-own cpx-chatters" + (ovl ? " cpx-chatters--ovl" : ""),
        role: "button",
        tabindex: "0",
      });
      el.hidden = true;
      el.addEventListener("click", onClick);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") onClick(e);
      });
      const tip = (delay) => CPX.safely("chatters:tip", () => showTip(el, delay));
      const hide = () => hideTip(el);
      el.addEventListener("mouseenter", () => tip(250));
      el.addEventListener("focus", () => el.matches(":focus-visible") && tip(0));
      el.addEventListener("mouseleave", hide);
      el.addEventListener("blur", hide);
      return el;
    }

    const watched = new WeakSet();
    function watch(node) {
      if (watched.has(node)) return;
      watched.add(node);
      CPX.dom.gone(node, () => {
        watched.delete(node);
        scheduleSync(0);
      });
    }

    function overlay(login) {
      for (const row of document.querySelectorAll(SEL_OVL)) {
        const card = row.closest(".stream-info-card") || row.closest(".persistent-player");
        const title = card?.querySelector('strong[data-a-target="player-info-title"] a');
        if (!title || title.pathname.toLowerCase().replace(/^\/|\/$/g, "") === login) return row;
      }
      return null;
    }

    function sync() {
      if (!on() || !supported()) return drop();
      const mod = CPX.route.kind === "moderator";
      const rows = document.querySelectorAll(mod ? SEL_MOD : SEL);
      const strong = Array.from(rows).find((el) => (mod || rows.length === 1 || channelFiber(el)) && loginOf(el));
      if (!strong) {
        if (cur && cur.login === CPX.route.login && !rows.length) {
          const now = Date.now();
          if (!cur.resumeUntil) cur.resumeUntil = now + 1500;
          if (cur.resumeUntil > now && cur.resumeUntil - now <= 1500) {
            clearTimeout(cur.timer);
            cur.timer = 0;
            for (const el of [cur.el, cur.ovl]) {
              hideTip(el);
              el.remove();
            }
            scheduleSync(cur.resumeUntil - now);
            return;
          }
        }
        drop();
        if (
          rows.length &&
          !document.hidden &&
          !(mod && CPX.modPlayer.root()?.classList.contains("modview-player-widget--offline"))
        )
          scheduleSync(1500);
        return;
      }
      const login = CPX.route.login;
      const now = Date.now();
      if (!cur || cur.login !== login || (cur.resumeUntil && now >= cur.resumeUntil)) {
        drop();
        cur = { login, opened: now, n: null, el: make(false), ovl: make(true), timer: 0, busy: false, lastClick: 0 };
      }
      if (cur.resumeUntil && !cur.busy && cur.due > now && cur.due - now <= MAX_AGE) schedule(cur, cur.due - now);
      cur.resumeUntil = 0;
      cur.ref = strong;
      cur.host = strong.parentElement;
      if (mod) {
        if (strong.nextElementSibling !== cur.el) strong.after(cur.el);
      } else if (cur.el.parentElement !== cur.host) cur.host.appendChild(cur.el);
      watch(cur.el);
      const ovlHost = mod ? null : overlay(login);
      if (!ovlHost) {
        hideTip(cur.ovl);
        cur.ovl.remove();
      } else {
        if (cur.ovl.parentElement !== ovlHost || cur.ovl.nextSibling) ovlHost.appendChild(cur.ovl);
        watch(cur.ovl);
      }

      const overdue = !cur.timer || now >= cur.due || now < cur.sampleAt;
      if (!cur.busy && (overdue || (st.dup && !enhancerHere(cur)))) schedule(cur, 0);
      if (cur.series) cur.limited = suspectLimit(cur, 0, now);
      render();
    }

    function scheduleSync(ms) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(CPX.guard("chatters:sync", sync), ms || 0);
    }

    CPX.boot.add(
      "chatters",
      () => {
        if (window.top !== window) return;
        const appeared = (node) => {
          watch(node);
          scheduleSync(0);
        };
        CPX.dom.on(SEL, appeared);

        CPX.dom.on(".modview-player-widget", (widget) => {
          if (CPX.route.kind !== "moderator") return;
          const mo = new MutationObserver(() => scheduleSync(0));
          mo.observe(widget, { attributes: true, attributeFilter: ["class"] });
          CPX.dom.gone(widget, () => mo.disconnect());
        });
        CPX.dom.on(SEL_MOD, appeared);
        CPX.dom.on(".enhancer-chatters", appeared);
        CPX.dom.on('.stream-info-card strong[data-a-target="player-info-title"] a', () => scheduleSync(0));
        CPX.dom.on(SEL_OVL, () => scheduleSync(0));
        CPX.settings.on("channel.chatters", () => scheduleSync(0));
        CPX.settings.on("general.lang", () => CPX.safely("chatters:lang", render));

        CPX.route.on((next, prev) => {
          if (cur && (!supported() || cur.login !== CPX.route.login || (prev && prev.kind !== CPX.route.kind))) drop();
          scheduleSync(300);
        });
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden) sync();
        });
        scheduleSync(0);
      },
      73,
    );

    const api = {
      diag: () => ({
        on: on(),
        login: cur ? cur.login : "",
        shown: !!(cur && cur.el && cur.el.isConnected && !cur.el.hidden),
        n: cur ? cur.n : null,
        limited: !!cur?.limited,
        via: st.via,
        apolloDead: st.apolloDead,
        requests: { apollo: st.apollo, bg: st.bg, fail: st.fail },
        enhancer: st.dup,
        last: st.last,
      }),
    };

    return api;
  })();
}
