import createClipPlayer from "./player.js";
export default function mainClipView(CPX) {
  CPX.clipView = (() => {
    const t = CPX.t;
    const el = CPX.el;
    const log = CPX.log("clips");
    const SIDE = 320;
    const SIDE_MAX = 400;
    const SIDE_MIN_H = 320;

    const FILL_W = 0.88;
    const FILL_H = 0.84;
    const NARROW = 860;
    const clipPlayer = createClipPlayer(CPX);
    const PAGES = new Set(["channel", "video", "other"]);
    const SLUG = "([A-Za-z0-9][A-Za-z0-9_-]{3,99})";
    const RE_CLIPS = new RegExp("^https://clips\\.twitch\\.tv/" + SLUG + "/?(?:[?#]|$)");
    const RE_PAGE = new RegExp("^https://(?:www\\.|m\\.)?twitch\\.tv/[A-Za-z0-9_]{1,25}/clip/" + SLUG + "/?(?:[?#]|$)");
    const NOT_SLUG = new Set(["embed", "create", "api", "clips"]);
    const Q =
      "query CpxClipView($slug: ID!) { clip(slug: $slug) { id slug title viewCount createdAt durationSeconds videoOffsetSeconds " +
      "broadcaster { id login displayName profileImageURL(width: 70) } curator { id login displayName } game { id displayName } " +
      "video { id } thumbnailURL(width: 480, height: 272) " +
      'playbackAccessToken(params: {platform: "web", playerBackend: "mediaplayer", playerType: "site"}) { signature value } ' +
      "videoQualities { frameRate quality sourceURL codecs } } }";

    CPX.i18n.add({
      ru: {
        "cv.loading": "Загружаем клип…",
        "cv.gone": "Клип не найден",
        "cv.goneSub": "Возможно, его удалили",
        "cv.fail": "Не удалось загрузить клип",
        "cv.errVideo": "Видео клипа не загрузилось",
        "cv.open": "Открыть на Twitch",
        "cv.copy": "Копировать ссылку",
        "cv.copied": "Ссылка скопирована",
        "cv.vodAt": "Смотреть в записи с {t}",
        "cv.by": "Автор клипа",
        "cv.views": "Просмотры",
        "cv.dur": "Длина",
      },
      en: {
        "cv.loading": "Loading the clip…",
        "cv.gone": "Clip not found",
        "cv.goneSub": "It may have been deleted",
        "cv.fail": "Couldn’t load the clip",
        "cv.errVideo": "The clip video didn’t load",
        "cv.open": "Open on Twitch",
        "cv.copy": "Copy link",
        "cv.copied": "Link copied",
        "cv.vodAt": "Watch the VOD from {t}",
        "cv.by": "Clipped by",
        "cv.views": "Views",
        "cv.dur": "Length",
      },
    });

    const ICO = {
      link: "M2 15h3v1H2zm0 1h2v3H2zm0 3h3v1H2zm1-5h3v1H3zm0 6h7v1H3zm1-7h3v1H4zm0 8h4v1H4zm1-9h3v1H5zm1-1h3v1H6zm1-1h2v1H7zm0 5h3v1H7zm0 1h2v1H7zm1-2h3v1H8zm0 5h3v1H8zm1-6h3v1H9zm0 5h3v1H9zm1-11h3v1h-3zm0 1h2v1h-2zm0 4h3v1h-3zm0 5h3v1h-3zm1-11h3v1h-3zm0 5h3v1h-3zm0 5h3v1h-3zm1-11h3v1h-3zm0 5h3v1h-3zm0 5h2v1h-2zm1-11h3v1h-3zm0 5h3v1h-3zm1-6h7v1h-7zm0 5h3v1h-3zm1-6h5v1h-5zm0 5h2v1h-2zm0 5h3v1h-3zm0 1h2v1h-2zm1-2h3v1h-3zm1-1h3v1h-3zm1-1h3v1h-3zm1-5h3v1h-3zm0 4h2v1h-2zm1-3h2v3h-2z",
      open: "M3 5h8v2H5v12h12v-6h2v8H3zM13 3h8v2h-8zM19 5h2v6h-2zM17 5h2v2h-2zM15 7h2v2h-2zM13 9h2v2h-2zM11 11h2v2h-2z",
      view: "M15.2 6h2.2v1.2h2.2v1.2h1v1.2h1.1v1.2h1.1v2.4h-1v1.2h-1.2v1.2h-1v1.2h-2.2V18h-2.2v1.2H8.8V18H6.6v-1.2H4.4v-1.2h-1v-1.2H2.3v-1.2H1.2v-2.4h1V9.6h1.2V8.4h1V7.2h2.2V6h2.2V4.8h6.4zm-5.4 9.6v1.2h4.4v-1.2zm-1-1.2v1.2h1v-1.2zm5.4 0v1.2h1v-1.2zM7.7 9.6v4.8h1V9.6zm3.2 0v1.2h-1v2.4h1v1.2h2.2v-1.2h1v-2.4h-1V9.6zm4.3 0v4.8h1.1V9.6zM8.8 8.4v1.2h1V8.4zm5.4 0v1.2h1V8.4zM9.8 7.2v1.2h4.4V7.2z",
      clock:
        "M8 2h8v2H8zM5 4h3v2H5zM16 4h3v2h-3zM3 6h2v3H3zM19 6h2v3h-2zM2 9h2v6H2zM20 9h2v6h-2zM3 15h2v3H3zM19 15h2v3h-2zM5 18h3v2H5zM16 18h3v2h-3zM8 20h8v2H8zM11 6h2v7h-2zM13 11h4v2h-4z",
    };
    function ico(name, size) {
      const NS = "http://www.w3.org/2000/svg";
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("width", size || 24);
      s.setAttribute("height", size || 24);
      s.setAttribute("viewBox", "0 0 24 24");
      s.setAttribute("shape-rendering", "crispEdges");
      s.setAttribute("aria-hidden", "true");
      s.setAttribute("class", "cv__ico");
      const p = document.createElementNS(NS, "path");
      p.setAttribute("fill", "currentColor");
      p.setAttribute("d", ICO[name]);
      s.appendChild(p);
      return s;
    }

    const okImg = (u) => /^https:\/\/(static-cdn\.jtvnw\.net|clips-media-assets2\.twitch\.tv)\//.test(String(u || ""));
    const okLogin = (s) => /^[a-z0-9_]{1,25}$/.test(String(s || ""));
    const clipUrl = (c) =>
      c && c.broadcaster && okLogin(c.broadcaster.login)
        ? "https://www.twitch.tv/" + c.broadcaster.login + "/clip/" + encodeURIComponent(c.slug)
        : "https://clips.twitch.tv/" + encodeURIComponent(c.slug);

    function slugOf(href) {
      const m = RE_CLIPS.exec(href) || RE_PAGE.exec(href);
      return m && !NOT_SLUG.has(m[1].toLowerCase()) ? m[1] : "";
    }
    function openUrl(url) {
      try {
        window.open(url, "_blank", "noopener,noreferrer");
      } catch (_) {}
    }
    function copy(text) {
      const done = () => CPX.ui.toast.ok(t("cv.copied"));
      try {
        navigator.clipboard.writeText(text).then(done, () => {});
      } catch (_) {}
    }

    function when(iso) {
      const d = new Date(iso);
      if (!(d.getTime() > 0)) return "";
      try {
        const loc = CPX.i18n.lang === "ru" ? "ru-RU" : "en-US";
        const day = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric" })
          .format(d)
          .replace(/\s*г\.$/, "");
        return day + " · " + new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit" }).format(d);
      } catch (_) {
        return d.toISOString().slice(0, 16).replace("T", " · ");
      }
    }

    const hms = (s) => {
      s = Math.max(0, Math.floor(Number(s) || 0));
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0");
    };
    const mmss = (s) => {
      s = Math.max(0, Math.round(Number(s) || 0));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    };

    const tParam = (s) => {
      s = Math.max(0, Math.floor(Number(s) || 0));
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return (h ? h + "h" : "") + (h || m ? m + "m" : "") + (s % 60) + "s";
    };

    function keys(root, handle) {
      root.addEventListener("keydown", (e) => {
        if (e.key === "Escape") return;
        e.stopPropagation();
        if (!handle || e.isComposing) return;
        const tg = e.composedPath()[0];
        if (
          tg instanceof Element &&
          tg.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")
        )
          return;
        if (handle(e)) e.preventDefault();
      });
    }

    function plan(nat) {
      const VW = window.innerWidth;
      const VH = window.innerHeight;
      const fit = (aw, ah) => Math.min(aw / nat.w, ah / nat.h);
      const boxW = Math.floor(VW * FILL_W);
      const boxH = Math.floor(VH * FILL_H);
      const side = Math.max(SIDE, Math.min(SIDE_MAX, Math.round(VW * 0.15)));
      if (VW >= NARROW) {
        const s = fit(boxW - side, boxH);
        const h = Math.round(nat.h * s);
        if (h >= SIDE_MIN_H) return { col: false, w: Math.round(nat.w * s), h, side };
      }
      const s = fit(VW >= NARROW ? boxW : VW - 32, Math.floor(VH * (VW >= NARROW ? 0.62 : 0.58)));
      return { col: true, w: Math.round(nat.w * s), h: Math.round(nat.h * s), side };
    }
    let hevcBad = false;

    function sources(c) {
      const tok = c.playbackAccessToken;
      if (!tok || !tok.signature || !tok.value) return [];
      const codecOf = (s) => (/hvc1|hev1|hevc/i.test(s) ? "hevc" : /av01|av1/i.test(s) ? "av1" : "avc");
      const out = [];
      for (const q of c.videoQualities || []) {
        if (q && /^https:\/\//.test(q.sourceURL || "") && Number(q.quality) > 0)
          out.push({
            h: Number(q.quality),
            fps: Number(q.frameRate) || 0,
            codec: codecOf(q.codecs || ""),
            url: q.sourceURL,
          });
      }
      try {
        const u = String(JSON.parse(tok.value).clip_uri || "");
        const m = /\/(h264|hevc|av1)\/(\d{3,4})\/index\.mp4$/.exec(u);
        if (/^https:\/\//.test(u) && m && !out.some((x) => x.url === u))
          out.push({ h: Number(m[2]), fps: 0, codec: codecOf(m[1]), url: u });
      } catch (_) {}
      const v = document.createElement("video");
      const can = {
        avc: true,
        hevc:
          !hevcBad &&
          (v.canPlayType('video/mp4; codecs="hvc1.1.6.L150.90"') === "probably" ||
            v.canPlayType('video/mp4; codecs="hev1.1.6.L150.90"') === "probably"),
        av1: v.canPlayType('video/mp4; codecs="av01.0.08M.08"') === "probably",
      };
      return out
        .filter((x) => can[x.codec])
        .sort((a, b) => b.h - a.h || b.fps - a.fps)
        .map((x) => ({
          h: x.h,
          codec: x.codec,
          url:
            x.url +
            (x.url.includes("?") ? "&" : "?") +
            "sig=" +
            encodeURIComponent(tok.signature) +
            "&token=" +
            encodeURIComponent(tok.value),
        }));
    }

    let cur = null;
    let seq = 0;

    async function open(slug, o) {
      o = o || {};
      if (!slug || !CPX.ui) return null;
      if (cur) cur.close();
      const my = ++seq;
      let nat = { w: 16, h: 9 };
      let player = null;
      let data = null;
      let closed = false;
      let ducked = null;
      let chat = null;

      const amb = el("img", { class: "cv__amb", alt: "", "aria-hidden": "true" });
      const slot = el("div", { class: "cv__slot" });
      const stage = el("div", { class: "cv__stage" }, [amb, slot]);
      const side = el("aside", { class: "cv__side" });
      const body = el("div", { class: "cv" }, [stage, side]);
      const setPoster = (u) => {
        if (okImg(u)) amb.src = u;
      };
      setPoster(o.poster);
      const waitNode = () =>
        el("div", { class: "cv__wait" }, [
          okImg(o.poster) ? el("img", { class: "cv__poster", src: o.poster, alt: "" }) : null,
          el("span", { class: "cv__waitt", text: t("cv.loading") }),
        ]);
      slot.append(waitNode());

      let box = null;
      function apply() {
        if (!box) return;
        const pl = plan(nat);
        body.classList.toggle("cv--col", pl.col);
        box.classList.toggle("cv-col", pl.col);
        stage.style.width = pl.w + "px";
        stage.style.height = pl.h + "px";
        box.style.width = (pl.col ? Math.max(pl.w, 240) : pl.w + pl.side) + "px";
        box.style.height = pl.col ? "" : pl.h + "px";
      }
      const onResize = () => apply();
      const offRoute = CPX.route && CPX.route.on ? CPX.route.on(() => h.close()) : null;

      const h = CPX.ui.modal({
        title: "",
        body,
        buttons: [],
        className: "cpx-clipv",
        onClose: () => {
          closed = true;
          window.removeEventListener("resize", onResize);
          if (typeof offRoute === "function") offRoute();
          if (player) player.destroy();
          if (chat) chat.destroy();
          for (const m of body.querySelectorAll("video")) {
            try {
              m.pause();
              m.removeAttribute("src");
              m.load();
            } catch (_) {}
          }
          if (document.fullscreenElement && stage.matches(":fullscreen") && document.exitFullscreen)
            document.exitFullscreen().catch(() => {});
          clipPlayer.unduck(ducked);
          ducked = null;
          if (cur === h) cur = null;
        },
      });
      box = h.el;
      box.setAttribute("aria-label", t("cv.loading"));
      stage.tabIndex = -1;
      cur = h;
      apply();
      box.classList.add("cv-anim");
      window.addEventListener("resize", onResize);
      keys(box, (e) => !!(player && player.key(e)));
      ducked = clipPlayer.duck();

      const fail = (title, sub) => {
        slot.textContent = "";
        slot.append(
          el("div", { class: "cv__err" }, [
            CPX.ui.icon("warning", 28) || "",
            el("strong", { text: title }),
            sub ? el("span", { text: sub }) : null,
            CPX.ui.button({
              label: t("cv.open"),
              kind: "ghost",
              size: "sm",
              onClick: () => openUrl(data ? clipUrl(data) : "https://clips.twitch.tv/" + encodeURIComponent(slug)),
            }),
          ]),
        );
      };

      try {
        const d = await CPX.gql.query(Q, { slug }, { timeout: 15000 });
        data = d && d.clip;
      } catch (e) {
        log.debug("клип не загрузился:", slug, e && e.message);
        if (my !== seq || closed) return null;
        fail(t("cv.fail"), CPX.gql.describe ? CPX.gql.describe(e) : "");
        return h;
      }
      if (my !== seq || closed) return null;
      if (!data || !data.slug) {
        fail(t("cv.gone"), t("cv.goneSub"));
        return h;
      }
      box.setAttribute("aria-label", data.title || data.slug);
      setPoster(data.thumbnailURL);
      fillSide(side, data);

      chat = CPX.clipChat ? CPX.safely("clipchat", () => CPX.clipChat.create(data, box, h)) : null;
      if (chat) side.insertBefore(chat.node, side.querySelector(".cv__bottom"));

      const srcs = sources(data);
      if (!srcs.length) {
        fail(t("cv.errVideo"));
        return h;
      }
      const v = el("video", { class: "cv__media", playsinline: true, preload: "auto" });
      if (okImg(data.thumbnailURL)) v.poster = data.thumbnailURL;
      v.addEventListener("loadedmetadata", () => {
        if (v.videoWidth > 0 && v.videoHeight > 0 && (v.videoWidth !== nat.w || v.videoHeight !== nat.h)) {
          nat = { w: v.videoWidth, h: v.videoHeight };
          apply();
        }
      });
      let si = 0;
      v.dataset.q = srcs[0].h;
      v.src = srcs[0].url;
      const pv = CPX.player && CPX.player.get();
      let vol = -1;
      try {
        if (pv && pv.mp && typeof pv.mp.getVolume === "function") vol = Math.round(pv.mp.getVolume() * 100);
      } catch (_) {}
      player = clipPlayer.create(v, {
        fsTarget: () => stage,

        volumeDefault: vol >= 0 && vol <= 100 ? vol : 50,
      });
      v.addEventListener("error", () => {
        if (closed || !player || !player.el.parentNode) return;
        if (++si < srcs.length) {
          const at = v.currentTime || 0;
          log.debug("клип: файл", srcs[si - 1].h + "p", srcs[si - 1].codec, "не открылся — беру", srcs[si].h + "p");
          if (srcs[si - 1].codec === "hevc") hevcBad = true;
          if (at > 0) v.addEventListener("loadedmetadata", () => (v.currentTime = at), { once: true });
          v.dataset.q = srcs[si].h;
          v.src = srcs[si].url;
          v.play().catch(() => {});
          return;
        }
        player.destroy();
        player = null;
        fail(t("cv.errVideo"));
      });
      slot.textContent = "";
      slot.append(player.el);
      if (chat) chat.attach(v);
      player.autoplay();
      return h;
    }

    function fillSide(side, c) {
      const b = c.broadcaster || {};
      const ava = okImg(b.profileImageURL)
        ? el("img", { class: "cv__ava", src: b.profileImageURL, alt: "" })
        : el("span", { class: "cv__ava cv__ava--none" }, [CPX.ui.icon("user", 20) || ""]);
      const name = okLogin(b.login)
        ? el("a", {
            class: "cv__who",
            href: "https://www.twitch.tv/" + b.login,
            target: "_blank",
            rel: "noopener noreferrer",
            text: b.displayName || b.login,
          })
        : el("span", { class: "cv__who", text: b.displayName || "" });
      const game = c.game && c.game.displayName ? el("div", { class: "cv__game", text: c.game.displayName }) : null;
      const chan = el("div", { class: "cv__chan" }, [ava, el("div", { class: "cv__chanin" }, [name, game])]);
      const cu = c.curator || {};
      const by = cu.login
        ? el("div", { class: "cv__by" }, [
            el("span", { text: t("cv.by") + " " }),
            okLogin(cu.login)
              ? el("a", {
                  href: "https://www.twitch.tv/" + cu.login,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  text: cu.displayName || cu.login,
                })
              : el("span", { text: cu.displayName || cu.login }),
          ])
        : null;
      const url = clipUrl(c);
      const vod =
        c.video && /^\d+$/.test(String(c.video.id)) && c.videoOffsetSeconds != null
          ? "https://www.twitch.tv/videos/" + c.video.id + "?t=" + tParam(c.videoOffsetSeconds)
          : "";
      const acts = el(
        "div",
        { class: "cv__acts", role: "group" },
        [
          { icon: "link", label: t("cv.copy"), fn: () => copy(url) },
          { icon: "open", label: t("cv.open"), fn: () => openUrl(url) },
        ]
          .filter(Boolean)
          .map((a) => {
            const btn = el(
              "button",
              { type: "button", class: "cv__act", "aria-label": a.label, "data-cpx-tip": a.label },
              [ico(a.icon)],
            );
            btn.addEventListener("click", a.fn);
            return btn;
          }),
      );
      const stat = (icon, text, label) =>
        el("span", { class: "cv__stat", "data-cpx-tip": label }, [ico(icon, 16), el("span", { text })]);
      const foot = el("div", { class: "cv__foot" }, [
        el("span", { class: "cv__when", text: when(c.createdAt) }),
        el("span", { class: "cv__stats" }, [
          stat("view", CPX.listKit.num(Number(c.viewCount) || 0), t("cv.views")),
          stat("clock", mmss(c.durationSeconds), t("cv.dur")),
        ]),
      ]);
      side.textContent = "";
      const toVod = vod
        ? CPX.ui.button({
            label: t("cv.vodAt", { t: hms(c.videoOffsetSeconds) }),
            kind: "ghost",
            size: "sm",
            icon: "external",
            onClick: () => openUrl(vod),
          })
        : null;
      if (toVod) toVod.classList.add("cv__vod");
      side.append(
        ...[
          chan,
          c.title ? el("h2", { class: "cv__title", dir: "auto", text: c.title }) : null,
          by,
          toVod,
          el("div", { class: "cv__bottom" }, [acts, foot]),
        ].filter(Boolean),
      );
    }

    const likeBars = new WeakSet();
    function shortLike(share) {
      const bar = share.closest('div:has(> strong[aria-hidden="true"])')?.parentElement;
      if (!bar || likeBars.has(bar)) return;
      likeBars.add(bar);
      function update() {
        for (const label of bar.querySelectorAll(':scope > div > strong[aria-hidden="true"]')) {
          const node = label.firstChild;
          if (node?.nodeType !== Node.TEXT_NODE || node.nextSibling || node.data !== "Отметка «Нравится»") continue;
          if (label.parentElement.querySelector("button[aria-pressed]")) node.data = "Лайк";
        }
      }
      update();
      const observer = new MutationObserver(update);
      observer.observe(bar, { subtree: true, childList: true, characterData: true });
      CPX.dom.gone(bar, () => {
        observer.disconnect();
        likeBars.delete(bar);
      });
    }

    CPX.boot.add(
      "clipView",
      () => {
        if (window !== window.top) return;
        CPX.dom.on('[data-a-target="clip-feed-share-button"]', shortLike);
        window.addEventListener(
          "click",
          (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            if (CPX.settings.get("ui.clipView") === false || !PAGES.has(CPX.route && CPX.route.kind)) return;
            let a = null;
            for (const n of e.composedPath()) {
              if (n instanceof Element && n.tagName === "A" && n.hasAttribute("href")) {
                a = n;
                break;
              }
            }
            if (!a || a.hasAttribute("download")) return;
            const slug = slugOf(a.href);
            if (!slug) return;

            if (slug === slugOf(location.href)) return;

            const card = a.closest('[data-a-target^="portrait-clips-card-"], [data-a-target^="clips-card-"]');
            if (card) {
              const clip = CPX.react.upProps(a, (p) => p?.clip?.slug, 20)?.clip;
              const reason = clip?.previewThumbnailProperties?.blurReason;
              if (clip && clip.slug !== slug) return;
              if ((reason || card.matches('[data-a-target^="portrait-clips-card-"]')) && reason !== "BLUR_NOT_REQUIRED")
                return;
            }
            const img = a.querySelector(".cpx-clip-ready .cpx-clip-cover") || a.querySelector("img");
            e.preventDefault();
            e.stopImmediatePropagation();
            open(slug, { event: e, poster: img && img.currentSrc ? img.currentSrc : img && img.src });
          },
          true,
        );
      },
      87,
    );

    CPX.diag.add("clipView", () => ({ on: CPX.settings.get("ui.clipView") !== false, open: !!cur }));
    return { open, slugOf, _cur: () => cur };
  })();
}
