export default function mainClipGrid(CPX) {
  CPX.clipGrid = (() => {
    const GRID = '[data-a-target="portrait-clip-grid"]';
    const CARD = '[data-a-target^="portrait-clips-card-"]';
    const grids = new Map();
    const tracked = new WeakSet();
    let unwatch = null;

    const ru = () => CPX.i18n.lang === "ru";
    const dates = new Map();
    function date(ms, full) {
      const locale = ru() ? "ru-RU" : "en-US";
      const key = locale + full;
      if (!dates.has(key))
        dates.set(
          key,
          new Intl.DateTimeFormat(locale, {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "Europe/Moscow",
            ...(full ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
          }),
        );
      return dates.get(key).format(ms) + (full ? (ru() ? " мск" : " MSK") : "");
    }

    function age(ms, now) {
      const seconds = (now - ms) / 1000;
      if (seconds < -60) return date(ms, false);
      if (seconds < 60) return ru() ? "только что" : "just now";
      const min = Math.round(seconds / 60);
      if (min < 60) return min + (ru() ? " мин назад" : "m ago");
      const hours = Math.round(seconds / 3600);
      if (hours < 24) return hours + (ru() ? " ч назад" : "h ago");
      if (seconds < 30 * 86400) {
        const days = Math.round(seconds / 86400);
        if (!ru()) return days + "d ago";
        const n = days % 10;
        const unit = days >= 11 && days <= 14 ? "дней" : n === 1 ? "день" : n >= 2 && n <= 4 ? "дня" : "дней";
        return days + " " + unit + " назад";
      }
      return date(ms, false);
    }

    let timer = 0;
    function tick() {
      clearTimeout(timer);
      timer = 0;
      if (document.hidden) return;
      const now = Date.now();
      for (const grid of grids.keys())
        for (const t of grid.querySelectorAll(".cpx-clip-by time")) {
          const value = age(t._cpxCreated, now);
          if (value !== t.textContent) t.textContent = value;
        }
      if (grids.size) timer = setTimeout(tick, 60000);
    }

    function byline(card, clip) {
      const old = card.querySelector(".cpx-clip-by");
      const cu = clip?.curator;
      const key = clip && [clip.slug, cu?.login, cu?.displayName, clip.createdAt, CPX.i18n.lang].join("|");
      if (key && old?._cpxKey === key) return;
      old?.remove();
      if (!clip) return;
      const ms = Date.parse(clip.createdAt);
      const login = cu?.login;
      const name = cu?.displayName || login;
      const by = CPX.el("div", { class: "cpx-own cpx-clip-by" });
      if (name) {
        const url = /^[a-z0-9_]{1,25}$/i.test(login || "") ? "https://www.twitch.tv/" + login : null;
        const title = (ru() ? "Автор клипа" : "Clipped by") + " · " + name;
        by.append(
          CPX.el("span", { class: "cpx-clip-author", title }, [
            CPX.el("span", { text: ru() ? "Автор" : "By" }),
            CPX.el(url ? "a" : "span", {
              text: name,
              dir: "auto",
              href: url,
              target: url && "_blank",
              rel: url && "noopener noreferrer",
            }),
          ]),
        );
      }
      if (ms > 0) {
        const t = CPX.el("time", {
          datetime: new Date(ms).toISOString(),
          title: date(ms, true),
          text: age(ms, Date.now()),
        });
        t._cpxCreated = ms;
        by.append(t);
      }
      by._cpxKey = key;
      if (by.childElementCount) card.append(by);
    }

    function preview(clip) {
      if (clip.previewThumbnailProperties?.blurReason !== "BLUR_NOT_REQUIRED") return "";
      const asset = Array.isArray(clip.assets) && clip.assets.find((a) => Math.abs(a?.aspectRatio - 16 / 9) < 0.02);
      const url = asset?.thumbnailURL || clip.thumbnailURL;
      return /^https:\/\/(?:static-cdn\.jtvnw\.net|clips-media-assets2\.twitch\.tv)\//.test(url) ? url : "";
    }

    function coverImage(art, url) {
      const cover = CPX.el("img", { class: "cpx-clip-cover", alt: "", loading: "lazy", decoding: "async" });
      cover.addEventListener(
        "load",
        () => {
          if (cover.naturalWidth > cover.naturalHeight) art.classList.add("cpx-clip-ready");
        },
        { once: true },
      );

      const small = url.includes("?") ? url : url.replace(/-1920x1080\.jpg$/, "-640x360.jpg");
      if (small !== url)
        cover.addEventListener(
          "error",
          () => {
            cover.src = url;
          },
          { once: true },
        );
      cover.src = small;
      art.append(cover);
    }

    function paint(card) {
      const link = card.querySelector('a[href*="/clip/"], a[href*="clips.twitch.tv/"]');
      const old = card.querySelector(".cpx-clip-art");
      const slug = link && CPX.clipView.slugOf(link.href);
      const clip = slug && CPX.react.upProps(link, (p) => p?.clip?.slug, 20)?.clip;
      if (!clip || clip.slug !== slug) {
        old?.remove();
        byline(card, null);
        return;
      }

      byline(card, clip);
      const url = link.querySelector("img:not(.cpx-clip-cover)") && preview(clip);
      const key = [slug, url, clip.viewCount, clip.durationSeconds, CPX.i18n.lang].join("|");
      if (old?.parentElement === link && old._cpxKey === key) return;
      old?.remove();
      const art = CPX.el("span", { class: "cpx-own cpx-clip-art", "aria-hidden": "true" });
      art._cpxKey = key;
      if (url) coverImage(art, url);
      const secs = Math.round(clip.durationSeconds);
      if (secs > 0 && secs < 3600)
        art.append(
          CPX.el("span", {
            class: "cpx-clip-time",
            text: Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"),
          }),
        );
      if (Number.isSafeInteger(clip.viewCount) && clip.viewCount >= 0) {
        const views = clip.viewCount.toLocaleString(CPX.i18n.lang === "ru" ? "ru-RU" : "en-US");
        art.append(CPX.el("span", { class: "cpx-clip-views", text: views }));
      }
      link.append(art);
    }

    function detach(grid) {
      grids.get(grid)?.disconnect();
      grids.delete(grid);
      for (const n of grid.querySelectorAll(".cpx-clip-art, .cpx-clip-by")) n.remove();
      if (!grids.size) {
        document.removeEventListener("visibilitychange", tick);
        clearTimeout(timer);
        timer = 0;
      }
    }
    function attach(grid) {
      if (!grid.isConnected || grids.has(grid)) return;
      const mo = new MutationObserver((records) => {
        const cards = new Set();
        for (const r of records) {
          if (r.target.closest(".cpx-clip-art, .cpx-clip-by")) continue;
          const card = r.target.closest(CARD);
          if (card) cards.add(card);
          else
            for (const el of r.addedNodes) {
              if (el.nodeType !== 1) continue;
              if (el.matches(CARD)) cards.add(el);
              else for (const item of el.querySelectorAll(CARD)) cards.add(item);
            }
        }
        for (const card of cards) if (grid.contains(card)) CPX.safely("clipGrid:card", () => paint(card));
      });
      grids.set(grid, mo);
      if (grids.size === 1) {
        document.addEventListener("visibilitychange", tick);
        tick();
      }
      mo.observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "src"] });
      if (!tracked.has(grid)) {
        tracked.add(grid);
        CPX.dom.gone(grid, () => {
          tracked.delete(grid);
          detach(grid);
        });
      }
      for (const card of grid.querySelectorAll(CARD)) paint(card);
    }
    function sync(on) {
      if (on && !unwatch) unwatch = CPX.dom.on(GRID, attach);
      if (!on && unwatch) {
        unwatch();
        unwatch = null;
        for (const grid of grids.keys()) detach(grid);
      }
    }
    CPX.settings.on("general.lang", () => {
      for (const grid of grids.keys()) for (const card of grid.querySelectorAll(CARD)) paint(card);
    });
    return { sync };
  })();
}
