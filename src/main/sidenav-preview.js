export default function mainSidenavPreview(CPX) {
  CPX.sidenavPreview = (() => {
    const log = CPX.log("sidenav");

    const NAV = '[data-a-target^="side-nav-bar"]';
    const LINK = "a.side-nav-card__link, a.side-nav-card";

    const TIP = ".online-side-nav-channel-tooltip__body, .side-nav-guest-star-tooltip__body";
    const BOX = "cpx-snprev";
    const INTENT_MS = 60;
    const VIDEO_MS = 150;
    const VIDEO_WAIT_MS = 12000;
    const WARM_DELAY_MS = 120;
    const WARM_IDLE_MS = 5 * 60000;
    const SPARE_IDLE_MS = 60000;
    const POOL_MAX = 2;
    const PREDICT_MS = 300;
    const WARM_PAGE_MS = 3000;
    const APPROACH_PX = 160;
    const WARM_EVERY_MS = 5000;
    const PLAY_FALLBACK_MS = 900;
    const WARN_FRESH_MS = 60000;
    const DEAD_MS = 15000;
    const BOX_GONE_MS = 700;

    const PAUSE_DELAY_MS = 350;
    const PREFETCH_N = 12;
    const PREFETCH_PAR = 4;
    const STUCK_MS = 700;
    const GATE_TTL = 3 * 60 * 1000;
    const PLAYER = "https://player.twitch.tv";
    const PROXY = "twitch-embed-player-proxy";
    const CMD_PAUSE = 2;
    const CMD_PLAY = 3;
    const CMD_CHANNEL = 5;
    const CMD_QUALITY = 8;
    const CMD_MUTED = 10;
    const KICK_MS = 3500;
    const LOW = "160p30";
    const FRAME = "640x360";
    const NO_NAV = new Set(["popout", "embed", "moderator", "dashboard", "player"]);
    const HREF_RE = /^\/([a-z0-9_]{1,25})\/?$/i;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const GATE_Q =
      "query($l:[String!]){users(logins:$l){login stream{id contentClassificationLabels{id} contentClassificationLabelPolicyProperties{signPostProperties{signPost contentClassificationLabels} contentGateProperties{contentGate}}}}}";

    const ACK_KEY = "content-classification-labels-acknowledged";

    CPX.i18n.add({
      ru: {
        "sidenav.video": "Предпросмотр трансляции",
        "sidenav.why.warn": "Только кадр: у трансляции предупреждение Twitch",
        "sidenav.why.gate": "Только кадр: Twitch ограничил просмотр",
        "sidenav.why.blocked": "Браузер не дал запустить видео",
        "sidenav.why.timeout": "Видео не запустилось",
        "sidenav.why.ended": "Трансляция недоступна",
        "sidenav.why.geo": "Видео недоступно в вашем регионе",
        "sidenav.why.vpn": "Twitch не показывает видео через VPN или прокси",
        "sidenav.why.error": "Плеер Twitch не смог показать видео",
      },
      en: {
        "sidenav.video": "Stream preview",
        "sidenav.why.warn": "Thumbnail only: the stream has a Twitch content warning",
        "sidenav.why.gate": "Thumbnail only: restricted by Twitch",
        "sidenav.why.blocked": "The browser blocked the video",
        "sidenav.why.timeout": "The video didn't start",
        "sidenav.why.ended": "Stream unavailable",
        "sidenav.why.geo": "The video isn't available in your region",
        "sidenav.why.vpn": "Twitch doesn't show the video over a VPN or proxy",
        "sidenav.why.error": "The Twitch player couldn't show the video",
      },
    });

    let mode = "off";
    const mature = true;
    let width = 320;
    let navEl = null;
    let unsubs = [];
    let hov = null;
    const pool = [];
    let warmT = 0;
    let lastY = 0;
    let lastHoverY = null;
    let warmedAt = 0;
    let pageWarmT = 0;
    let navRect = null;
    let navRectAt = 0;
    const prefetching = new Set();
    const preQ = [];
    let preBusy = 0;
    let standDown = "";
    const owner = new WeakMap();
    const loaded = new CPX.LRU(64);
    const gates = new CPX.LRU(300);
    const pending = new Map();
    const stats = {
      hovers: 0,
      frames: 0,
      frameErrors: 0,
      videos: 0,
      switches: 0,
      players: 0,
      predicted: 0,
      predictHits: 0,
      autoQuality: 0,
      prefetched: 0,
      videosShown: 0,
      noVideo: 0,
      matureVideos: 0,
      offline: 0,
      here: 0,
      unstuck: 0,
      gateQueries: 0,
      gateErrors: 0,
      why: null,
      lastFrameMs: null,
      lastVideoMs: null,
    };

    function cardProps(a) {
      const f = CPX.react.up(
        a,
        (x) => x.memoizedProps && "userLogin" in x.memoizedProps && "offline" in x.memoizedProps,
        16,
      );
      return f ? f.memoizedProps : null;
    }

    function loginOf(a) {
      const m = HREF_RE.exec(a.getAttribute("href") || "");
      return m ? m[1].toLowerCase() : "";
    }

    function watching(login) {
      const k = CPX.route.kind;
      return (k === "channel" || k === "video") && CPX.route.login === login;
    }

    function onOver(e) {
      lastY = e.clientY;
      const t = e.target;
      const a = t && t.closest ? t.closest(LINK) : null;
      if (hov && hov.a === a) return;
      if (hov) leave();
      if (a) enter(a);
    }

    function onOut(e) {
      if (!hov) return;
      const to = e.relatedTarget;
      if (to && hov.a.contains(to)) return;

      const tip = hov.box && hov.box.isConnected ? hov.box.closest("[data-popper-placement]") : null;
      if (to && tip && tip.contains(to)) return;
      leave();
    }

    function enter(a) {
      if (trubbel()) return;
      const p = cardProps(a);
      let login = loginOf(a);
      if (!login && p && typeof p.userLogin === "string" && LOGIN_RE.test(p.userLogin.toLowerCase()))
        login = p.userLogin.toLowerCase();
      const here = !!login && watching(login);
      if (!login || (p && p.offline) || here) {
        if (here) stats.here++;
        else if (login) stats.offline++;
        hov = { a, off: true };

        removeBoxes();
        return;
      }
      const url = frameUrl(login);
      const h = {
        a,
        login,
        url,
        t0: performance.now(),
        ready: loaded.has(url),
        box: null,
        intentT: 0,
        videoT: 0,
        gate: null,
      };
      hov = h;
      stats.hovers++;

      const r = a.getBoundingClientRect();
      const y = r.top + r.height / 2;
      h.dir = lastHoverY != null && y < lastHoverY ? -1 : 1;
      lastHoverY = y;
      for (const c of liveCards(y).slice(1, 7)) prefetch(c.l);
      h.intentT = setTimeout(
        CPX.guard("sidenav:intent", () => intent(h)),
        INTENT_MS,
      );

      const old = document.querySelector("." + BOX);
      if (old) adopt(old, h);
      else {
        const tip = document.querySelector(TIP);
        if (tip) fill(tip);
      }
    }

    function leave() {
      const h = hov;
      hov = null;
      if (!h || h.off) return;
      clearTimeout(h.intentT);
      clearTimeout(h.videoT);
      clearTimeout(h.predictT);
      const p = of(h);
      if (p) release(p);
    }

    function intent(h) {
      if (hov !== h || trubbel()) return;
      if (!h.ready) loadFrame(h);
      if (mode === "video") {
        gate(h.login);
        h.videoT = setTimeout(
          CPX.guard("sidenav:video", () => videoDue(h)),
          VIDEO_MS - INTENT_MS,
        );
      }
    }

    function frameUrl(login) {
      const url =
        "https://static-cdn.jtvnw.net/previews-ttv/live_user_" +
        login +
        "-" +
        FRAME +
        ".jpg?cpx=" +
        Math.floor(Date.now() / 60000);
      return CPX.safe.imgUrl(url);
    }

    const COLLAB_RE =
      /добавля\S* вас в (?:свой )?список избранн|постучитесь, чтобы|added you to (?:their|his|her) favou?rite|adds you to (?:their|his|her) favou?rite|knock to ask/i;
    function tidyCollab(body) {
      const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!COLLAB_RE.test(n.textContent || "")) continue;
        let x = n.parentElement;
        if (!x || x.closest("[data-cpx-collab]") || x.closest("button")) continue;

        const own = (n.textContent || "").trim().length;
        while (
          x.parentElement &&
          x.parentElement !== body &&
          !x.parentElement.querySelector("button, ." + BOX) &&
          x.parentElement.textContent.trim().length <= own + 2
        )
          x = x.parentElement;
        x.setAttribute("data-cpx-collab", "text");
      }
      for (const b of body.querySelectorAll("button")) {
        if (b.closest("." + BOX) || b.classList.contains("cpx-snprev-btn")) continue;
        b.classList.add("cpx-own", "cpx-mz", "cpx-k1", "cpx-t-raised", "cpx-mzb", "cpx-snprev-btn");
      }
    }

    function fill(body) {
      const h = hov;
      if (!h || h.off || mode === "off" || !h.url) return;
      if (body.querySelector(":scope > ." + BOX)) return;

      const box = CPX.el("div", {
        class: "cpx-own " + BOX + " cpx-mz cpx-k2 cpx-t-well",
        style: { width: width + "px" },
      });
      body.prepend(box);
      watch();
      CPX.dom.gone(box, () => {
        if (!document.querySelector("." + BOX)) unwatch();
        const o = owner.get(box);

        if (o && o.box === box) o.box = null;
      });
      adopt(box, h);
      tidyCollab(body);
      setTimeout(() => body.isConnected && tidyCollab(body), 150);

      if (mode === "video" && h.gate && !h.why && allowed(h.gate) && !of(h)) playFor(h);
    }

    function adopt(box, h) {
      const prev = owner.get(box);
      if (prev && prev !== h && prev.box === box) prev.box = null;
      owner.set(box, h);
      h.box = box;
      if (box.dataset.login !== h.login) {
        for (const n of box.querySelectorAll("img, ." + BOX + "-why")) n.remove();
        box.classList.remove(BOX + "--live");
        box.dataset.login = h.login;
      }
      if (of(h)) sync();
      if (h.ready) paintFrame(h, false);

      const w = box.querySelector("." + BOX + "-why");
      if (w && !h.why) w.remove();
      paintWhy(h);
    }

    function loadFrame(h) {
      const url = h.url;
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      const decoded = img.decode ? img.decode() : new Promise((ok, no) => ((img.onload = ok), (img.onerror = no)));
      decoded.then(
        CPX.guard("sidenav:frame", () => {
          loaded.set(url, true);
          if (hov !== h) return;
          h.ready = true;
          paintFrame(h, true);
        }),
        CPX.guard("sidenav:frame", () => {
          stats.frameErrors++;

          if (hov === h && h.box && mode !== "video") {
            h.box.remove();
            h.box = null;
          }
        }),
      );
    }

    function paintFrame(h, fade) {
      const box = h.box;
      if (!box || !box.isConnected || box.querySelector("img")) return;

      box.prepend(
        CPX.el("img", {
          class: BOX + "-img cpx-k2" + (fade ? " cpx-mz-in" : ""),
          src: h.url,
          alt: "",
          draggable: "false",
        }),
      );
      stats.frames++;
      stats.lastFrameMs = Math.round(performance.now() - h.t0);
    }

    function removeBoxes() {
      for (const b of document.querySelectorAll("." + BOX)) b.remove();
    }

    function gateOf(u) {
      const s = u && u.stream;
      const pp = s && s.contentClassificationLabelPolicyProperties;
      const sp = pp && pp.signPostProperties;
      const cg = pp && pp.contentGateProperties && pp.contentGateProperties.contentGate;
      if (cg !== "CONTENT_GATE_NOT_REQUIRED" || !sp || typeof sp.signPost !== "string") return { v: "no", labels: [] };
      if (sp.signPost === "SIGN_POST_NOT_REQUIRED") return { v: "ok", labels: [] };

      const ids = Array.isArray(sp.contentClassificationLabels)
        ? sp.contentClassificationLabels
        : (s.contentClassificationLabels || []).map((x) => x && x.id);
      return { v: "warn", labels: ids.filter((x) => typeof x === "string") };
    }

    function acknowledged(labels) {
      if (!labels.length) return true;
      let a = null;
      try {
        a = JSON.parse(localStorage.getItem(ACK_KEY) || "null");
      } catch (_) {
        return false;
      }
      if (!a || typeof a !== "object") return false;
      const me = CPX.twitch.me();
      if (me) {
        const l = a.loggedIn && a.loggedIn[me.id];
        return Array.isArray(l) && labels.every((x) => l.includes(x));
      }
      const lo = a.loggedOut || {};
      const now = Date.now();
      return labels.every((x) => typeof lo[x] === "number" && lo[x] > now);
    }

    function allowed(g) {
      if (!g || g.v === "no") return false;
      return g.v === "ok" || g.v === "unknown" || g.v === "pending" || mature || acknowledged(g.labels);
    }

    function fresh(login) {
      const g = gates.get(login);
      return !!g && Date.now() - g.t < GATE_TTL;
    }

    function gate(login) {
      if (fresh(login)) return Promise.resolve(gates.get(login));
      if (pending.has(login)) return pending.get(login);
      const logins = [login];
      if (navEl) {
        for (const a of navEl.querySelectorAll(LINK)) {
          const l = loginOf(a);
          if (l && !logins.includes(l) && !fresh(l) && !pending.has(l) && !watching(l)) logins.push(l);
          if (logins.length >= 40) break;
        }
      }
      stats.gateQueries++;
      const req = CPX.gql
        .query(GATE_Q, { l: logins }, { timeout: 5000 })
        .then((d) => {
          const now = Date.now();
          for (const l of logins) gates.set(l, { v: "no", labels: [], t: now });
          for (const u of (d && d.users) || [])
            if (u && typeof u.login === "string")
              gates.set(u.login.toLowerCase(), Object.assign(gateOf(u), { t: now }));
        })
        .catch((e) => {
          const t = Date.now() - GATE_TTL + 30000;
          for (const l of logins) gates.set(l, { v: "unknown", labels: [], t });
          stats.gateErrors++;
          log.warn("не узнал про предупреждения Twitch:", e && (e.code || e.message));
        })
        .then(() => {
          for (const l of logins) pending.delete(l);
        });

      for (const l of logins)
        pending.set(
          l,
          req.then(() => gates.get(l) || null),
        );
      return pending.get(login);
    }

    const alive = (p) => pool.includes(p);

    const of = (h) => (h ? pool.find((p) => p.h === h) || null : null);

    function videoDue(h) {
      if (hov !== h || mode !== "video" || trubbel() || h.why || document.hidden) return;
      let g = fresh(h.login) ? gates.get(h.login) : null;

      if (g && g.v === "warn" && Date.now() - g.t > WARN_FRESH_MS) {
        gates.delete(h.login);
        g = null;
      }
      if (g) return decide(h, g);

      h.gate = { v: "pending", labels: [] };
      playFor(h);
      gate(h.login).then(CPX.guard("sidenav:gate", (g2) => hov === h && mode === "video" && g2 && decide(h, g2)));
    }

    function decide(h, g) {
      h.gate = g;
      const p = of(h);

      if (!allowed(g)) {
        stats.noVideo++;
        if (p) release(p);
        why(h, g.v === "warn" ? "warn" : "gate");
        predictSoon(h);
        return;
      }
      if (p && !wrongMature(p, g)) return;
      if (p) release(p);
      playFor(h);
    }

    function wrongMature(p, g) {
      return g.v === "warn" ? !p.mature : p.mature;
    }

    function pick(h) {
      for (const p of pool.slice()) if (!p.h && !p.ready && Date.now() - p.born > DEAD_MS) destroyPlayer(p);
      for (const p of pool.slice()) {
        if (p.cur !== h.login || (p.h && p.h !== h)) continue;
        if (wrongMature(p, h.gate)) {
          destroyPlayer(p);
          continue;
        }
        if (p.predicted) stats.predictHits++;
        return p;
      }
      const free = pool.filter((p) => !p.h).sort((a, b) => b.predicted - a.predicted || a.used - b.used);
      for (const p of free) {
        if (!wrongMature(p, h.gate)) return p;
        destroyPlayer(p);
      }
      return null;
    }

    function playFor(h) {
      if (document.hidden) return;
      let p = pick(h);
      if (!p) {
        while (pool.length >= POOL_MAX)
          destroyPlayer(pool.filter((x) => !x.h).sort((a, b) => a.used - b.used)[0] || pool[0]);
        p = createPlayer(h.login, h.gate.v === "warn", true);
        stats.videos++;
      } else stats.switches++;
      if (h.gate.v === "warn") stats.matureVideos++;
      attach(p, h);
    }

    function playerSrc(login, mat, autoplay) {
      return (
        PLAYER +
        "/?channel=" +
        encodeURIComponent(login) +
        "&parent=" +
        encodeURIComponent(location.hostname) +
        "&player=site&quality=" +
        LOW +
        "&muted=true&controls=false&enableExtensions=false&autoplay=" +
        (autoplay ? "true" : "false") +
        (mat ? "&showMature=false" : "")
      );
    }

    function createPlayer(login, mat, autoplay) {
      const f = CPX.el("iframe", {
        class: "cpx-k2",
        src: playerSrc(login, mat, autoplay),
        title: CPX.t("sidenav.video"),
        tabindex: "-1",
        "aria-hidden": "true",
        scrolling: "no",
      });
      const wrap = CPX.el("div", { class: "cpx-own " + BOX + "-layer" }, [f]);
      document.documentElement.appendChild(wrap);
      const p = {
        f,
        wrap,
        win: f.contentWindow,
        mature: !!mat,
        cur: login,
        phase: autoplay ? "load" : "warm",
        h: null,
        want: "",
        used: Date.now(),
        born: Date.now(),
        predicted: false,
        fresh: false,
        ready: false,
        sawIdle: false,
        played: false,
        tuned: false,
        buffered: false,
        kicked: false,
        live: false,
        hadBox: false,
        goneAt: 0,
        rect: "",
        quietAt: 0,
        pb: "",
        timer: 0,
        kickT: 0,
        playT: 0,
        idleT: 0,
        pauseT: 0,
      };
      pool.push(p);
      stats.players++;
      if (!autoplay) armIdle(p);
      return p;
    }

    function destroyPlayer(p) {
      const i = pool.indexOf(p);
      if (i < 0) return;
      pool.splice(i, 1);
      for (const t of [p.timer, p.kickT, p.playT, p.idleT, p.pauseT]) clearTimeout(t);
      p.wrap.remove();
      if (p.h && p.h.box) p.h.box.classList.remove(BOX + "--live");
    }

    function destroyAll() {
      for (const p of pool.slice()) destroyPlayer(p);
    }

    function armIdle(p) {
      clearTimeout(p.idleT);
      const check = () => {
        if (!alive(p) || p.h) return;
        const left = (pool.length > 1 ? SPARE_IDLE_MS : WARM_IDLE_MS) - (Date.now() - p.used);
        if (left <= 0) destroyPlayer(p);
        else p.idleT = setTimeout(checkG, left);
      };
      const checkG = CPX.guard("sidenav:idle", check);
      p.idleT = setTimeout(checkG, SPARE_IDLE_MS);
    }

    function attach(p, h) {
      for (const t of [p.idleT, p.timer, p.kickT, p.pauseT]) clearTimeout(t);
      p.h = h;
      p.used = Date.now();
      p.predicted = false;
      p.live = false;
      p.kicked = false;
      p.hadBox = false;
      p.goneAt = 0;
      p.wrap.classList.remove(BOX + "-layer--live");
      p.timer = setTimeout(() => alive(p) && p.h === h && !p.live && fail(p, "timeout"), VIDEO_WAIT_MS);
      sync();
      if (!p.ready) {
        p.want = h.login;
        return;
      }
      go(p, h.login);
    }

    function go(p, login) {
      p.want = "";
      clearTimeout(p.kickT);
      p.kickT = setTimeout(() => alive(p) && p.h && !p.live && kick(p), KICK_MS);
      if (p.cur === login) {
        const idle = p.phase === "warm" || p.phase === "paused" || p.phase === "preload";

        if (!idle && p.pb === "Playing" && p.buffered) return reveal(p);
        if (p.phase === "load") return;

        if (p.buffered || p.phase === "warm" || p.phase === "paused") {
          p.phase = "resume";
          send(p, CMD_MUTED, true);
          send(p, CMD_PLAY, null);
          return;
        }

        p.phase = "switch";
        p.played = false;
        if (p.sawIdle && p.pb === "Ready") playNow(p);
        armPlay(p);
        return;
      }

      channel(p, login, "switch");
      armPlay(p);
    }

    function channel(p, login, phase) {
      p.cur = login;
      p.phase = phase;
      p.pb = "";
      p.sawIdle = p.played = p.tuned = p.autoSeen = p.buffered = false;
      p.fresh = true;
      send(p, CMD_MUTED, true);
      send(p, CMD_CHANNEL, login);
    }

    function playNow(p) {
      p.played = true;
      send(p, CMD_PLAY, null);
    }

    function tune(p) {
      if (p.tuned) return;
      p.tuned = true;
      send(p, CMD_QUALITY, LOW);
    }

    function armPlay(p, n) {
      clearTimeout(p.playT);
      p.playT = setTimeout(() => {
        if (!alive(p) || p.phase !== "switch" || p.buffered || !p.h) return;
        send(p, CMD_PLAY, null);
        if ((n || 0) < 2) armPlay(p, (n || 0) + 1);
      }, PLAY_FALLBACK_MS);
    }

    function release(p) {
      p.h = null;
      p.used = Date.now();
      p.live = false;
      p.want = "";
      for (const t of [p.timer, p.kickT, p.playT]) clearTimeout(t);
      p.wrap.classList.remove(BOX + "-layer--live");

      clearTimeout(p.pauseT);
      p.pauseT = setTimeout(() => {
        if (!alive(p) || p.h || !p.ready) return;
        send(p, CMD_PAUSE, null);

        if (p.phase === "switch" && !p.buffered) p.phase = "preload";
        else if (p.phase !== "warm" && p.phase !== "preload") p.phase = "paused";
      }, PAUSE_DELAY_MS);
      armIdle(p);
    }

    function predictSoon(h) {
      clearTimeout(h.predictT);
      h.predictT = setTimeout(
        CPX.guard("sidenav:predict", () => predict(h)),
        PREDICT_MS,
      );
    }

    function predict(h) {
      if (hov !== h || mode !== "video" || !navEl || document.hidden) return;
      const order = liveOrder();
      const i = order.indexOf(h.login);
      if (i < 0) return;
      const d = h.dir || 1;
      const next = [order[i + d], order[i - d]].find((l) => l && l !== h.login && (!fresh(l) || allowed(gates.get(l))));
      if (!next || pool.some((p) => p.cur === next)) return;
      const g = fresh(next) ? gates.get(next) : { v: "pending", labels: [] };
      let p = pool.filter((x) => !x.h).sort((a, b) => a.used - b.used)[0];
      if (p && (wrongMature(p, g) || !p.ready)) return;
      if (!p) {
        if (pool.length >= POOL_MAX) return;
        p = createPlayer(next, g.v === "warn" && allowed(g), false);
        p.predicted = true;
        stats.predicted++;
        return;
      }
      preload(p, next);
      stats.predicted++;
    }

    function preload(p, login) {
      clearTimeout(p.pauseT);
      send(p, CMD_PAUSE, null);
      channel(p, login, "preload");
      p.predicted = true;
      p.used = Date.now();
      armIdle(p);
    }

    function liveOrder() {
      const out = [];
      if (!navEl) return out;
      for (const a of navEl.querySelectorAll(LINK)) {
        const l = loginOf(a);
        if (!l || watching(l) || out.includes(l)) continue;
        const pr = cardProps(a);
        if (pr && pr.offline) continue;
        out.push(l);
      }
      return out;
    }

    function send(p, cmd, params) {
      try {
        p.win.postMessage({ eventName: cmd, params, namespace: PROXY }, PLAYER);
      } catch (_) {}
    }

    function kick(p) {
      if (p.kicked) return;
      p.kicked = true;
      clearTimeout(p.kickT);
      send(p, CMD_MUTED, true);
      send(p, CMD_PLAY, null);
    }

    function fail(p, reason) {
      const h = p.h;
      if (!alive(p) || !h) return;
      release(p);
      if (!p.ready) destroyPlayer(p);
      why(h, reason);
    }

    function why(h, reason) {
      h.why = reason;
      stats.why = reason;
      log.info("видео не пошло:", h.login, reason);
      paintWhy(h);
    }

    function paintWhy(h) {
      const box = h.box;
      if (!h.why || !box || !box.isConnected) return;
      const text = CPX.t("sidenav.why." + h.why);
      const w = box.querySelector("." + BOX + "-why");
      if (w) w.lastChild.textContent = text;
      else
        box.appendChild(
          CPX.el("span", { class: BOX + "-why cpx-mz cpx-k1 cpx-t-tip cpx-mz-in" }, [
            CPX.glyph("warn", 10, { cell: 2 }),
            CPX.el("span", { text }),
          ]),
        );
    }

    function errWhy(x) {
      const c =
        typeof x === "number" ? x : x && typeof x === "object" ? Number(x.code != null ? x.code : x.errorCode) : NaN;
      return c === 1 ? "geo" : c === 3 ? "vpn" : "error";
    }

    function hasFrames(s) {
      const vs = s.stats && s.stats.videoStats;
      const r = vs && vs.videoResolution;
      return s.currentTime > 0 || (typeof r === "string" && /^[1-9]\d*x[1-9]/.test(r));
    }

    function onMsg(e) {
      if (e.origin !== PLAYER) return;
      const p = pool.find((x) => x.win === e.source);
      if (!p) return;
      const m = e.data;
      if (!m || typeof m !== "object") return;
      const ev = m.eventName;
      if (ev === "video.ready") {
        if (p.ready) return;
        p.ready = true;
        send(p, CMD_MUTED, true);
        if (p.phase === "load") {
          p.tuned = true;
          send(p, CMD_QUALITY, LOW);
          if (!p.h) {
            send(p, CMD_PAUSE, null);
            p.phase = "paused";
            armIdle(p);
            return;
          }
          if (!p.want || p.want === p.cur) {
            p.want = "";
            p.kickT = setTimeout(() => alive(p) && p.h && !p.live && kick(p), KICK_MS);
            return;
          }
        }
        if (p.h && p.want) go(p, p.want);
      } else if (ev === "UPDATE_STATE" && m.namespace === PROXY) {
        onState(p, m.params || {});
      } else if (ev === "online") {
        if (p.fresh || p.phase === "switch" || p.phase === "resume") tune(p);
        if (p.h && p.phase === "switch" && !p.buffered) send(p, CMD_PLAY, null);
      } else if (ev === "playbackBlocked") {
        if (!p.h) return;
        if (p.kicked) fail(p, "blocked");
        else kick(p);
      } else if (ev === "offline" || ev === "ended") {
        if (p.h) fail(p, "ended");
      } else if (ev === "error") {
        if (p.h) fail(p, errWhy(m.params));
        destroyPlayer(p);
      }
    }

    function onState(p, s) {
      const ch = typeof s.channelName === "string" ? s.channelName.toLowerCase() : "";
      if (ch && ch !== p.cur) return;
      const pb = s.playback;
      if (pb) p.pb = pb;

      if (pb === "Playing" && s.muted === false) return destroyPlayer(p);
      if (pb === "Idle") p.sawIdle = true;

      if (pb === "Buffering" && (!p.fresh || p.sawIdle)) {
        p.buffered = true;
        p.fresh = false;
        tune(p);
      }
      if (!p.h) {
        if (pb === "Ready" && p.phase === "preload" && p.sawIdle) p.phase = "warm";

        const quiet = p.phase === "paused" || p.phase === "warm" || p.phase === "preload";
        if (quiet && (pb === "Playing" || pb === "Buffering") && p.ready && Date.now() - p.quietAt > 1000) {
          p.quietAt = Date.now();
          send(p, CMD_PAUSE, null);
        }
        return;
      }
      if (pb === "Ready") {
        if (p.phase === "switch" && p.sawIdle && !p.played) playNow(p);
      } else if (pb === "Playing") {
        if (p.buffered && s.quality === "auto" && p.live && !p.autoSeen) {
          p.autoSeen = true;
          stats.autoQuality++;
        }

        if (!p.live && hasFrames(s) && p.buffered) reveal(p);
      } else if (pb === "Ended") fail(p, "ended");
    }

    function reveal(p) {
      if (trubbel()) return;
      p.live = true;
      for (const t of [p.timer, p.kickT]) clearTimeout(t);
      if (p.h.box) p.h.box.classList.add(BOX + "--live");
      stats.videosShown++;
      stats.lastVideoMs = Math.round(performance.now() - p.h.t0);
      sync();
      predictSoon(p.h);
    }

    let syncRaf = 0;
    function sync() {
      if (!syncRaf) syncRaf = requestAnimationFrame(syncG);
    }
    function syncNow() {
      syncRaf = 0;
      const p = pool.find((x) => x.h);
      if (!p) return;
      const box = p.h.box && p.h.box.isConnected ? p.h.box : null;
      const r = box ? box.getBoundingClientRect() : null;
      if (r && r.width > 0 && r.height > 0) {
        p.hadBox = true;
        p.goneAt = 0;
        const k = Math.round(r.left) + "," + Math.round(r.top) + "," + Math.round(r.width) + "," + Math.round(r.height);
        if (k !== p.rect) {
          p.rect = k;
          const st = p.wrap.style;
          st.transform = "translate(" + Math.round(r.left) + "px, " + Math.round(r.top) + "px)";
          st.width = Math.round(r.width) + "px";
          st.height = Math.round(r.height) + "px";
        }
        p.wrap.classList.toggle(BOX + "-layer--live", p.live);
      } else {
        p.wrap.classList.remove(BOX + "-layer--live");

        if (p.hadBox) {
          if (!p.goneAt) p.goneAt = performance.now();
          else if (performance.now() - p.goneAt > BOX_GONE_MS) return release(p);
        }
      }
      syncRaf = requestAnimationFrame(syncG);
    }
    const syncG = CPX.guard("sidenav:sync", syncNow);

    function onNavEnter(e) {
      lastY = e.clientY;
      if (mode === "off" || trubbel()) return;
      clearTimeout(warmT);
      warmT = setTimeout(CPX.guard("sidenav:warm", warmUp), WARM_DELAY_MS);
    }

    function onNavLeave() {
      clearTimeout(warmT);
      warmT = 0;
    }

    function onDocMove(e) {
      if (mode === "off" || warmT || !navEl || hov || performance.now() - warmedAt < WARM_EVERY_MS) return;
      const now = performance.now();
      if (!navRect || now - navRectAt > 1000) {
        navRect = navEl.getBoundingClientRect();
        navRectAt = now;
      }

      if (
        !navRect.width ||
        e.clientX > navRect.right + APPROACH_PX ||
        e.clientX < navRect.left - APPROACH_PX ||
        e.clientY < navRect.top ||
        e.clientY > navRect.bottom
      )
        return;
      lastY = e.clientY;
      warmT = setTimeout(CPX.guard("sidenav:warm", warmUp), 0);
    }

    function liveCards(y) {
      const out = [];
      if (!navEl) return out;
      for (const a of navEl.querySelectorAll(LINK)) {
        const l = loginOf(a);
        if (!l || watching(l)) continue;
        const pr = cardProps(a);
        if (pr && pr.offline) continue;
        const r = a.getBoundingClientRect();
        if (!r.height) continue;
        out.push({ l, d: Math.abs(r.top + r.height / 2 - y) });
      }
      return out.sort((x, z) => x.d - z.d);
    }

    function warmUp(quiet) {
      warmT = 0;
      if (mode === "off" || !navEl || trubbel() || document.hidden) return;
      if (quiet !== true) warmedAt = performance.now();
      const cards = liveCards(lastY);
      if (!cards.length) return;
      if (quiet !== true) for (const c of cards.slice(0, PREFETCH_N)) prefetch(c.l);
      if (mode !== "video") return;
      gate(cards[0].l);
      if (!pool.length) return void createPlayer(cards[0].l, false, false);
      for (const p of pool) if (!p.h) armIdle(p);

      if (quiet !== true && !hov && !pool.some((p) => p.cur === cards[0].l)) {
        const g = fresh(cards[0].l) ? gates.get(cards[0].l) : { v: "pending", labels: [] };
        const p = pool
          .filter((x) => !x.h && x.ready && (x.phase === "warm" || x.phase === "paused") && !wrongMature(x, g))
          .sort((a, b) => a.used - b.used)[0];
        if (p && allowed(g)) preload(p, cards[0].l);
      }
    }

    function prefetch(login) {
      const url = frameUrl(login);
      if (!url || loaded.has(url) || prefetching.has(url)) return;
      prefetching.add(url);
      preQ.push(url);
      pumpPre();
    }

    function pumpPre() {
      while (preBusy < PREFETCH_PAR && preQ.length) {
        const url = preQ.shift();
        preBusy++;
        const img = new Image();
        img.decoding = "async";
        img.fetchPriority = "low";
        const done = (ok) => {
          preBusy = Math.max(0, preBusy - 1);
          prefetching.delete(url);
          if (ok) {
            loaded.set(url, true);
            stats.prefetched++;
          }
          pumpPre();
        };
        img.onload = () => done(true);
        img.onerror = () => done(false);
        img.src = url;
      }
    }

    const OPT = { capture: true, passive: true };
    let guardOn = false;
    let lastT;
    let raf = 0;
    let stuckT = 0;
    let stuckN = 0;

    function watch() {
      if (guardOn) return;
      guardOn = true;
      document.addEventListener("mousemove", onMoveG, OPT);
      document.addEventListener("mouseout", onDocOutG, OPT);
      document.addEventListener("scroll", onScrollG, OPT);
      document.addEventListener("visibilitychange", onHiddenG);
    }

    function unwatch() {
      if (!guardOn) return;
      guardOn = false;
      document.removeEventListener("mousemove", onMoveG, OPT);
      document.removeEventListener("mouseout", onDocOutG, OPT);
      document.removeEventListener("scroll", onScrollG, OPT);
      document.removeEventListener("visibilitychange", onHiddenG);
      cancelAnimationFrame(raf);
      clearTimeout(stuckT);
      raf = stuckT = stuckN = 0;
      lastT = undefined;
    }

    function onMove(e) {
      lastT = e.target;
      if (!raf) raf = requestAnimationFrame(checkG);
    }

    function onDocOut(e) {
      if (e.relatedTarget) return;
      lastT = null;
      if (!raf) raf = requestAnimationFrame(checkG);
    }

    function inside(t, box) {
      if (t === null) return false;
      if (!t || !t.isConnected) return true;
      const tip = box.closest("[data-popper-placement]");
      if (tip && tip.contains(t)) return true;
      const c = t.closest(".side-nav-card");
      const a = c && (c.matches(LINK) ? c : c.querySelector(LINK));
      const o = owner.get(box);
      return !!a && !!o && (a === o.a || loginOf(a) === o.login);
    }

    function check() {
      raf = 0;
      const box = document.querySelector("." + BOX);
      if (!box) return;
      if (inside(lastT, box)) {
        clearTimeout(stuckT);
        stuckT = stuckN = 0;
        return;
      }
      if (hov && !hov.off) leave();
      if (!stuckT) stuckT = setTimeout(stuckG, STUCK_MS);
    }

    function stuck() {
      stuckT = 0;
      const box = document.querySelector("." + BOX);
      if (!box || inside(lastT, box)) return;
      if (!stuckN) {
        stuckN = 1;
        stats.unstuck++;
        closeTip(box);
        stuckT = setTimeout(stuckG, STUCK_MS);
        return;
      }
      log.info("подсказка Twitch не закрылась — убираем свой блок");
      removeBoxes();
    }

    function closeTip(box) {
      const o = owner.get(box);
      for (const n of [box.parentElement, o && o.a && o.a.isConnected ? o.a : null]) {
        if (n) n.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
      }
    }

    function drop() {
      leave();
      removeBoxes();
    }

    function onScroll(e) {
      const t = e.target;
      if (navEl && t && t.nodeType === 1 && (navEl.contains(t) || t.contains(navEl))) drop();
    }

    function onHidden() {
      if (!document.hidden) return;

      const box = document.querySelector("." + BOX);
      if (box) closeTip(box);
      drop();
      destroyAll();
    }

    const onMoveG = CPX.guard("sidenav:move", onMove);
    const onDocOutG = CPX.guard("sidenav:docout", onDocOut);
    const onScrollG = CPX.guard("sidenav:scroll", onScroll);
    const onHiddenG = CPX.guard("sidenav:hidden", onHidden);
    const checkG = CPX.guard("sidenav:check", check);
    const stuckG = CPX.guard("sidenav:stuck", stuck);

    function trubbel() {
      if (standDown) return true;
      if (!document.getElementsByClassName("trubbel-sidebar-preview").length) return false;
      standDown = "trubbel";
      log.info("на странице превью Trubbel (FFZ) — наш предпросмотр молчит до перезагрузки");
      leave();
      destroyAll();
      removeBoxes();
      return true;
    }

    function onRoute() {
      if (hov || document.querySelector("." + BOX)) drop();
    }

    const onOverG = CPX.guard("sidenav:over", onOver);
    const onOutG = CPX.guard("sidenav:out", onOut);
    const onMsgG = CPX.guard("sidenav:msg", onMsg);
    const onNavEnterG = CPX.guard("sidenav:navin", onNavEnter);

    const onVisG = CPX.guard("sidenav:vis", () => {
      if (!document.hidden) return warmPage();
      clearTimeout(pageWarmT);
      drop();
      destroyAll();
    });

    function warmPage() {
      clearTimeout(pageWarmT);
      if (mode !== "video") return;
      pageWarmT = setTimeout(
        CPX.guard("sidenav:pagewarm", () => !pool.length && !hov && warmUp(true)),
        WARM_PAGE_MS,
      );
    }
    const onNavLeaveG = CPX.guard("sidenav:navout", onNavLeave);
    const onDocMoveG = CPX.guard("sidenav:approach", onDocMove);
    const MOVE_OPT = { passive: true };

    function attachNav(el) {
      if (el === navEl) return;
      detachNav();
      navEl = el;
      el.addEventListener("mouseover", onOverG);
      el.addEventListener("mouseout", onOutG);
      el.addEventListener("mouseenter", onNavEnterG);
      el.addEventListener("mouseleave", onNavLeaveG);
      navRect = null;
      warmPage();
    }

    function detachNav() {
      if (!navEl) return;
      navEl.removeEventListener("mouseover", onOverG);
      navEl.removeEventListener("mouseout", onOutG);
      navEl.removeEventListener("mouseenter", onNavEnterG);
      navEl.removeEventListener("mouseleave", onNavLeaveG);
      navEl = null;
      onNavLeave();
      clearTimeout(pageWarmT);
    }

    function onTipOpen(el) {
      const h = document.documentElement;
      h.setAttribute("data-cpx-snprev", "open");
      CPX.dom.gone(el, () => {
        if (h.getAttribute("data-cpx-snprev") === "open" && !document.querySelector(TIP))
          h.setAttribute("data-cpx-snprev", "");
      });
    }

    function enable() {
      if (unsubs.length) return;
      unsubs.push(
        CPX.dom.on(NAV, attachNav),
        CPX.dom.on(TIP, fill),
        CPX.dom.on(TIP, onTipOpen),
        CPX.route.on(CPX.guard("sidenav:route", onRoute)),
      );
      window.addEventListener("message", onMsgG);
      document.addEventListener("visibilitychange", onVisG);
      document.addEventListener("mousemove", onDocMoveG, MOVE_OPT);

      document.documentElement.setAttribute("data-cpx-snprev", "");
    }

    function disable() {
      for (const u of unsubs) u();
      unsubs = [];
      detachNav();
      leave();
      destroyAll();
      preQ.length = 0;
      removeBoxes();
      unwatch();
      window.removeEventListener("message", onMsgG);
      document.removeEventListener("visibilitychange", onVisG);
      document.removeEventListener("mousemove", onDocMoveG, MOVE_OPT);
      document.documentElement.removeAttribute("data-cpx-snprev");
    }

    function apply() {
      const m = CPX.settings.get("sidenav.preview");
      mode = m === "frame" || m === "video" ? m : "off";
      width = CPX.safe.num(CPX.settings.get("sidenav.previewSize"), 160, 640, 320);
      if (mode === "off") return disable();
      const shown = of(hov);
      if (mode !== "video") destroyAll();
      else if (shown && !allowed(hov.gate)) release(shown);
      for (const b of document.querySelectorAll("." + BOX)) b.style.width = width + "px";
      enable();
      if (mode === "video" && !pool.length) warmPage();
    }

    function state() {
      return {
        mode,
        mature,
        width,
        standDown: standDown || null,
        nav: !!(navEl && navEl.isConnected),
        hover: hov && !hov.off ? hov.login : null,
        player: (() => {
          const p = pool.find((x) => x.h) || pool[0];
          return p
            ? {
                login: p.cur,
                hover: p.h ? p.h.login : null,
                phase: p.phase,
                ready: p.ready,
                live: p.live,
                mature: p.mature,
              }
            : null;
        })(),
        players: pool.map((p) => ({
          login: p.cur,
          phase: p.phase,
          ready: p.ready,
          hover: !!p.h,
          predicted: p.predicted,
        })),
        boxes: document.querySelectorAll("." + BOX).length,
        guard: guardOn,
        gates: gates.size,
        stats: Object.assign({}, stats),
      };
    }

    CPX.boot.add(
      "sidenav-preview",
      () => {
        if (NO_NAV.has(CPX.route.kind)) return;
        const applyG = CPX.guard("sidenav:apply", apply);
        CPX.settings.on("sidenav.preview", applyG);
        CPX.settings.on("sidenav.previewSize", applyG);
        CPX.settings.ready.then(applyG);
      },
      74,
    );

    CPX.diag.add("sidenavPreview", state);

    const api = { state };

    return api;
  })();
}
