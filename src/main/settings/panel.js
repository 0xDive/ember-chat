export default function mainSettingsPanel(CPX) {
  CPX.settingsPanel = (() => {
    const log = CPX.log("panel");
    const W = 900;
    const H = 640;
    const ROOT_ID = "cpx-navbtn";

    CPX.i18n.add({
      ru: { "panel.title": "Настройки Ember", "panel.tip": "Ember" },
      en: { "panel.title": "Ember settings", "panel.tip": "Ember" },
    });

    const LOGO =
      '<svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true"><path fill="#ff905b" d="M32 2C35 15 18 20 21 32c-4-2-6-6-6-10C3 35 6 46 13 52L9 62l15-4C43 65 62 49 56 31c-2-6-5-10-10-13 2 6 0 11-2 12C46 18 40 8 32 2Z"/><path fill="#351e19" d="M34 28c0 8-11 11-11 18a10 10 0 0 0 20 0c0-7-5-14-9-18Z"/><path fill="#ffe1a3" d="M34 40c-1 4-6 7-6 11a5 5 0 0 0 10 0c0-4-1-7-4-11Z"/></svg>';

    const brandIcon = () =>
      CPX.el("span", { class: "cpx-navbtn__brand", "aria-hidden": "true" }, [CPX.el.trusted(LOGO)]);

    let win = null;
    let frame = null;
    let btn = null;

    function template(group) {
      const all = [...group.querySelectorAll('button[class*="ScButtonIcon"]')].filter(
        (b) => !b.closest("#" + ROOT_ID) && b.querySelector("svg"),
      );
      const label = (b) => b.getAttribute("aria-label") || "";
      return (
        all.find((b) => /уведомл|notif|переписк|whisper|prime/i.test(label(b))) ||
        all.find((b) => !/поиск|search/i.test(label(b))) ||
        all[0] ||
        null
      );
    }

    function makeButton(tpl) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", CPX.t("panel.title"));
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-expanded", "false");

      const fig =
        tpl && tpl.firstElementChild && tpl.firstElementChild.querySelector("svg") ? tpl.firstElementChild : null;
      const wrap = fig && fig.querySelector("svg") ? fig.querySelector("svg").parentElement : null;
      if (tpl) b.className = tpl.className;
      else b.className = "cpx-navbtn__fallback";
      const icon = brandIcon();
      if (fig && wrap && wrap !== fig) {
        const f = document.createElement("div");
        f.className = fig.className;
        const w = document.createElement("div");
        w.className = wrap.className;
        w.appendChild(icon);
        f.appendChild(w);
        b.appendChild(f);
      } else b.appendChild(icon);
      b.addEventListener("click", (e) => {
        e.preventDefault();
        CPX.ui.tip.hide();

        toggle();
      });
      b.addEventListener("mouseenter", () =>
        CPX.safely("panel:tip", () => {
          CPX.ui.tip.show(b, CPX.t("panel.tip"), { side: "bottom" });
        }),
      );
      b.addEventListener("mouseleave", () => CPX.ui.tip.hide());
      return b;
    }

    let groupMo = null;

    function mount(avatar) {
      if (window.top !== window) return;
      const nav = avatar.closest('nav[data-a-target="top-nav-container"], .top-nav');
      if (!nav) return;

      let slot = avatar;
      while (slot.parentElement && slot.parentElement !== nav && slot.parentElement.children.length < 3)
        slot = slot.parentElement;
      const group = slot.parentElement;
      if (!group || group === nav) return;
      const old = document.getElementById(ROOT_ID);
      if (old && old.parentElement === group && placed(old, anchorOf(group, slot))) return keepFirst(old, group, slot);
      if (old) old.remove();
      const tpl = template(group);

      const root = document.createElement("div");
      root.id = ROOT_ID;
      root.className = "cpx-own cpx-navbtn";
      btn = makeButton(tpl);
      btn.setAttribute("aria-expanded", String(!!win));
      root.appendChild(btn);
      group.insertBefore(root, anchorOf(group, slot));
      CPX.dom.gone(root, () => {
        if (avatar.isConnected) setTimeout(() => CPX.safely("panel:mount", () => mount(avatar)), 0);
      });
      keepFirst(root, group, slot);
    }

    const FOREIGN = /seventv|ffz|bttv|betterttv/i;
    const isForeign = (c) =>
      FOREIGN.test(
        String(c.className) + " " + c.id + " " + String((c.firstElementChild && c.firstElementChild.className) || ""),
      );
    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };

    function anchorOf(group, slot) {
      const prime =
        group.querySelector(":scope > .top-nav__prime") ||
        childOf(group, group.querySelector('[data-a-target="prime-offers-icon"]'));
      if (prime) return prime;
      for (const c of group.children) {
        if (c.id === ROOT_ID || isForeign(c)) continue;
        const b = c.querySelector("button[aria-label]");
        if (b && /^(поиск|search)$/i.test(b.getAttribute("aria-label").trim())) continue;
        return c;
      }
      return slot;
    }

    const MOVE_MAX = 8;
    const MOVE_WIN = 3000;
    const MOVE_REST = 20000;
    let moves = [];

    function placed(root, a) {
      let x = root.nextElementSibling;
      while (x && x !== a && isForeign(x)) x = x.nextElementSibling;
      return x === a;
    }
    let restUntil = 0;
    function keepFirst(root, group, slot) {
      if (groupMo) groupMo.disconnect();
      const fix = () => {
        if (!root.isConnected || !slot.isConnected || slot.parentElement !== group)
          return groupMo && groupMo.disconnect();
        const a = anchorOf(group, slot);
        if (a === root || placed(root, a)) return;
        const now = Date.now();
        if (now < restUntil) return;
        moves = moves.filter((t) => now - t < MOVE_WIN);
        if (moves.length >= MOVE_MAX) {
          restUntil = now + MOVE_REST;
          log.warn("кнопку в верхней панели кто-то переставляет — не спорим", MOVE_REST / 1000, "с");
          setTimeout(() => CPX.safely("panel:keep", fix), MOVE_REST + 50);
          return;
        }
        moves.push(now);
        group.insertBefore(root, a);
      };
      groupMo = new MutationObserver(() => CPX.safely("panel:keep", fix));
      groupMo.observe(group, { childList: true });
      fix();
    }

    function templateRow(bal) {
      return (
        bal.querySelector('[data-test-selector="recent-raids-button"]') ||
        [...bal.querySelectorAll("button.tw-interactable")].find(
          (b) => b.children.length === 1 && b.firstElementChild.children.length === 2 && b.querySelector("svg"),
        )
      );
    }

    function ensureGearItem(bal) {
      if (!bal.isConnected || bal.querySelector(".cpx-set-item")) return;
      const tpl = templateRow(bal);
      if (!tpl) return;
      const item = tpl.cloneNode(true);
      item.classList.add("cpx-set-item");
      item.removeAttribute("data-test-selector");
      item.removeAttribute("data-a-target");
      item.firstElementChild.firstElementChild.textContent = CPX.t("panel.title");
      const svg = item.querySelector("svg");
      if (svg) {
        const ico = CPX.el("span", { style: { display: "inline-flex", color: "#b8a7f0" } }, [CPX.el.trusted(LOGO)]);
        svg.replaceWith(ico);
      }
      item.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        const gear = document.querySelector('[data-a-target="chat-settings"]');
        if (gear) gear.click();
        setTimeout(() => open(), 0);
      });
      tpl.parentElement.appendChild(item);
    }

    function watchGear() {
      CPX.dom.on('[data-a-target="chat-settings-balloon"]', (bal) => {
        CPX.safely("panel:gear", () => ensureGearItem(bal));

        let queued = false;
        const mo = new MutationObserver(() => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => {
            queued = false;
            CPX.safely("panel:gear", () => ensureGearItem(bal));
          });
        });
        mo.observe(bal, { childList: true, subtree: true });
        CPX.dom.gone(bal, () => mo.disconnect());
      });
    }

    let baseUrl = null;
    async function pageUrl() {
      if (!baseUrl) baseUrl = await CPX.bg.call("iso.url", { path: "pages/options.html" });
      return (
        baseUrl + "?embed=1&light=" + (document.documentElement.classList.contains("tw-root--theme-light") ? "1" : "0")
      );
    }

    async function open(section) {
      const hash = section ? "#" + CPX.safe.ident(String(section)) : "";
      if (win) {
        if (section && frame) showIn(CPX.safe.ident(String(section)));
        win.focus();
        return win;
      }
      let url;
      try {
        url = (await pageUrl()) + hash;
      } catch (e) {
        log.warn("адрес страницы настроек не получить:", e && e.message);
        return null;
      }
      if (win) return win;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const sizeW = () => Math.max(320, Math.min(W, window.innerWidth - 32));
      const sizeH = () => Math.max(320, Math.min(H, window.innerHeight - 96));
      const w = sizeW();
      const h = sizeH();
      frame = CPX.el("iframe", { class: "cpx-set__frame", src: url, title: CPX.t("panel.title") });
      shown = section ? CPX.safe.ident(String(section)) : "";
      const title = CPX.el("span", { class: "cpx-set__title", text: "Ember" });

      const x = (vw - w) / 2 + w / 3;
      const y = Math.max(56, (vh - h) / 2) + h / 5;
      win = CPX.ui.window({
        kind: "cpx-settings",
        title,
        label: CPX.t("panel.title"),
        body: frame,
        width: w,
        height: h,
        at: { x, y },
        pinnable: false,
        autoClose: false,
        className: "cpx-set",
        trigger: btn,
        onClose: () => {
          window.removeEventListener("resize", onResize);
          win = null;
          frame = null;
          if (btn) btn.setAttribute("aria-expanded", "false");
        },
      });

      function onResize() {
        if (!win || !win.el) return;
        win.el.style.width = sizeW() + "px";
        win.el.style.height = sizeH() + "px";
        win.fit();
      }
      window.addEventListener("resize", onResize);
      if (btn) btn.setAttribute("aria-expanded", "true");
      return win;
    }

    function close() {
      if (win) win.close("close");
    }

    function toggle(section) {
      if (win) close();
      else open(section);
    }

    let shown = "";
    function showIn(id) {
      if (!frame || !frame.contentWindow || !baseUrl) return;
      try {
        frame.contentWindow.postMessage({ cpxPanel: "show", id }, new URL(baseUrl).origin);
      } catch (_) {}
    }

    function chatLook() {
      const root = CPX.list && typeof CPX.list.root === "function" ? CPX.list.root() : null;
      const line = root && root.querySelector(".cpx-msg:not(.cpx-msg--inline)");
      if (!line) return { known: false, light: document.documentElement.classList.contains("tw-root--theme-light") };
      const cs = getComputedStyle(line);
      const v = (n) => cs.getPropertyValue(n).trim();
      const st = CPX.chat.state;
      return {
        known: true,
        w: Math.round(line.getBoundingClientRect().width),
        fs: parseFloat(cs.fontSize) || 0,
        lh: parseFloat(cs.lineHeight) || 0,
        light: document.documentElement.classList.contains("tw-root--theme-light"),
        ts: root.classList.contains("cpx-ts-on"),
        me: (st && st.me && (st.me.displayName || st.me.login)) || "",
        c: {
          bg: v("--color-background-base"),
          text: v("--color-text-base"),
          alt: v("--color-text-alt"),
          alt2: v("--color-text-alt-2"),
          hover: v("--color-background-interactable-alpha-hover"),
        },
      };
    }
    function sendLook() {
      if (!frame || !frame.contentWindow || !baseUrl) return;
      try {
        frame.contentWindow.postMessage({ cpxPanel: "look", look: chatLook() }, new URL(baseUrl).origin);
      } catch (e) {
        log.warn("вид чата окну настроек не передан:", e && e.message);
      }
    }
    function onMessage(e) {
      if (!frame || e.source !== frame.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== "object") return;
      if (d.cpxPanel === "close") close();
      else if (d.cpxPanel === "section" && typeof d.id === "string") shown = CPX.safe.ident(d.id) || shown;
      else if (d.cpxPanel === "hello") {
        sendLook();
        if (shown) showIn(shown);
      }
    }

    function relabel() {
      if (btn) btn.setAttribute("aria-label", CPX.t("panel.title"));
      if (frame) frame.title = CPX.t("panel.title");
      if (win && win.el) win.el.setAttribute("aria-label", CPX.t("panel.title"));
    }

    CPX.boot.add(
      "settings-panel",
      () => {
        if (window.top !== window) return;
        window.addEventListener("message", CPX.guard("panel:msg", onMessage));
        if (CPX.world !== "kick") {
          CPX.dom.on('[data-a-target="user-menu-toggle"]', (n) => CPX.safely("panel:mount", () => mount(n)));
          watchGear();
        }
        CPX.settings.on("general.lang", () => setTimeout(() => CPX.safely("panel:lang", relabel), 0));
      },
      94,
    );

    CPX.diag.add("settingsPanel", () => ({ button: !!document.getElementById(ROOT_ID), open: !!win }));

    return {
      open,
      close,
      toggle,
      isOpen: () => !!win,
      sendLook,

      button(tpl) {
        btn = makeButton(tpl || null);
        btn.setAttribute("aria-expanded", String(!!win));
        return btn;
      },
    };
  })();
}
