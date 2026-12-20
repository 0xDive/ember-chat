export default function mainQuickLinks(CPX) {
  CPX.channelInfo = CPX.channelInfo || {};

  CPX.channelInfo.links = (() => {
    const MAX = 10;
    const TITLE_MAX = 30;
    const URL_MAX = 500;
    const PH_RE = /\{(login|id|name)\}|%username%/g;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const PANEL = ".about-section__panel";
    const CONTENT = ".about-section__panel--content";
    const SECTION = "#live-channel-about-panel";

    CPX.i18n.add({
      ru: {
        "ql.edit": "Изменить быстрые ссылки",
        "ql.add1st": "Быстрые ссылки",
        "ql.title": "Быстрые ссылки",
        "ql.links": "Ссылки в блоке «О себе»",
        "ql.ph.title": "Подпись",
        "ql.ph.url": "https://example.com/{login}",
        "ql.add": "Добавить",
        "ql.full": "Не больше 10 ссылок",
        "ql.reset": "По умолчанию",
        "ql.resetDone": "Ссылки возвращены к стандартным",
        "ql.undo": "Вернуть",
        "ql.up": "Выше",
        "ql.down": "Ниже",
        "ql.remove": "Убрать ссылку",
        "ql.empty": "Ссылок нет — добавьте свою или верните стандартные.",
        "ql.hint":
          "Подстановки: {login} — логин канала, {id} — номер канала, {name} — имя на экране. Только адреса https://, до 10 ссылок, подпись — до 30 знаков. Ссылки общие для всех каналов.",
        "ql.saveErr": "Не сохранилось — расширение перезагружается? Попробуйте ещё раз",
        "ql.err.title": "Впишите подпись",
        "ql.err.empty": "Впишите адрес",
        "ql.err.long": "Слишком длинный адрес — до 500 знаков",
        "ql.err.https": "Адрес должен начинаться с https://",
        "ql.err.chars": "В адресе не должно быть пробелов, кавычек и угловых скобок",
        "ql.err.bad": "Это не похоже на адрес сайта",
        "ql.err.ph": "Неизвестная подстановка — есть только {login}, {id} и {name}",
      },
      en: {
        "ql.edit": "Edit quick links",
        "ql.add1st": "Quick links",
        "ql.title": "Quick links",
        "ql.links": "Links in the “About” panel",
        "ql.ph.title": "Label",
        "ql.ph.url": "https://example.com/{login}",
        "ql.add": "Add",
        "ql.full": "Up to 10 links",
        "ql.reset": "Defaults",
        "ql.resetDone": "Links reset to defaults",
        "ql.undo": "Undo",
        "ql.up": "Move up",
        "ql.down": "Move down",
        "ql.remove": "Remove link",
        "ql.empty": "No links — add your own or restore the defaults.",
        "ql.hint":
          "Placeholders: {login} — channel login, {id} — channel ID, {name} — display name. https:// addresses only, up to 10 links, labels up to 30 characters. The links are shared by all channels.",
        "ql.saveErr": "Not saved — is the extension reloading? Try again",
        "ql.err.title": "Enter a label",
        "ql.err.empty": "Enter an address",
        "ql.err.long": "The address is too long — 500 characters max",
        "ql.err.https": "The address must start with https://",
        "ql.err.chars": "No spaces, quotes or angle brackets in the address",
        "ql.err.bad": "This doesn't look like a website address",
        "ql.err.ph": "Unknown placeholder — only {login}, {id} and {name} are supported",
      },
    });

    const st = { nodes: 0, where: "", login: "", id: "", shown: 0, total: 0 };
    let ver = 0;
    let syncTimer = 0;
    let win = null;
    const hostMo = new WeakMap();

    const on = () => CPX.settings.get("channel.quickLinksOn") !== false;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    function urlProblem(tpl) {
      tpl = String(tpl == null ? "" : tpl).trim();
      if (!tpl) return "empty";
      if (tpl.length > URL_MAX) return "long";
      if (!/^https:\/\//i.test(tpl)) return "https";
      if (/[\s"'`<>\\\u0000-\u001f\u007f]/.test(tpl)) return "chars";
      const bare = tpl.replace(PH_RE, "x");
      if (/\{[^}]*\}|%username%/i.test(bare)) return "ph";
      let u;
      try {
        u = new URL(bare);
      } catch (_) {
        return "bad";
      }
      if (u.protocol !== "https:" || !u.hostname || !u.hostname.includes(".") || u.username || u.password) return "bad";
      return "";
    }

    function list() {
      const raw = CPX.settings.get("channel.quickLinks");
      const out = [];
      for (const it of Array.isArray(raw) ? raw : []) {
        if (out.length >= MAX) break;
        if (!it || typeof it !== "object") continue;
        const title = String(it.title == null ? "" : it.title)
          .trim()
          .slice(0, TITLE_MAX);
        const url = String(it.url == null ? "" : it.url).trim();
        if (title && !urlProblem(url)) out.push({ title, url });
      }
      return out;
    }

    function build(tpl, ch) {
      let miss = false;
      const s = tpl.replace(PH_RE, (m, k) => {
        const v = k === "id" ? ch.id : k === "name" ? ch.name || ch.login : ch.login;
        if (!v) miss = true;
        return encodeURIComponent(v || "");
      });
      if (miss) return null;
      try {
        const u = new URL(s);
        return u.protocol === "https:" ? u.href : null;
      } catch (_) {
        return null;
      }
    }

    function channelOf(el) {
      const ch = { login: "", id: "", name: "" };
      let f = CPX.react.fiber(el);
      for (let i = 0; f && i < 30; i++, f = f.return) {
        const p = f.memoizedProps;
        if (!p || typeof p !== "object" || typeof p.channelLogin !== "string") continue;
        const l = p.channelLogin.toLowerCase();
        if (!ch.login) ch.login = l;
        if (l !== ch.login) continue;
        const id = String(p.channelID || p.channelId || "");
        if (!ch.id && /^\d{1,20}$/.test(id)) ch.id = id;
        if (!ch.name && typeof p.displayName === "string" && p.displayName) ch.name = p.displayName.slice(0, 50);
        if (ch.id && ch.name) break;
      }
      if (!ch.login && CPX.route.kind === "channel") ch.login = CPX.route.login;
      if (!LOGIN_RE.test(ch.login)) ch.login = "";
      return ch;
    }

    function placeOf(panel) {
      const content = panel.querySelector(CONTENT);
      if (content) {
        const s = getComputedStyle(content);
        const row = s.display.includes("flex") && s.flexDirection.startsWith("row");

        const kids = [...content.children].filter((k) => !k.classList.contains("cpx-own"));
        if (!row || kids.length === 1) return { host: content, where: "content" };
        return { host: panel, where: "panel" };
      }
      return { host: panel, where: panel.matches(SECTION) ? "section" : "panel" };
    }

    function keepLast(node, host) {
      const had = hostMo.get(node);
      if (had && had.host === host) return;
      if (had) had.mo.disconnect();
      const mo = new MutationObserver(() => {
        if (!node.isConnected || node.parentElement !== host) {
          mo.disconnect();
          hostMo.delete(node);
          return;
        }
        if (host.lastElementChild !== node) host.appendChild(node);
      });
      mo.observe(host, { childList: true });
      hostMo.set(node, { host, mo });
    }

    function removeNode(node) {
      const had = hostMo.get(node);
      if (had) had.mo.disconnect();
      hostMo.delete(node);
      node.remove();
    }

    function showTip(el, text) {
      CPX.safely("qlinks:tip", () => CPX.ui && CPX.ui.tip && CPX.ui.tip.show(el, text, { side: "top", delay: 250 }));
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }

    const icon = (name, size) => (CPX.ui && CPX.ui.icon ? CPX.ui.icon(name, size) : null);

    function fill(node, ch) {
      node.textContent = "";
      const items = list();
      const box = CPX.el("div", { class: "cpx-ql__links" });
      let shown = 0;
      for (const it of items) {
        const href = build(it.url, ch);
        if (!href) continue;
        box.appendChild(
          CPX.el("a", { class: "cpx-ql__a cpx-k1", href, target: "_blank", rel: "noopener noreferrer" }, [
            CPX.el("span", { class: "cpx-ql__t", text: it.title }),
            icon("external", 12),
          ]),
        );
        shown++;
      }
      const edit = CPX.el(
        "button",
        {
          type: "button",
          class: "cpx-ql__edit cpx-k1" + (shown ? "" : " cpx-ql__edit--text"),
          "aria-label": CPX.t("ql.edit"),
        },
        [icon("pencil", 14), shown ? null : CPX.el("span", { text: CPX.t("ql.add1st") })],
      );
      edit.addEventListener("click", (e) => {
        e.preventDefault();
        hideTip();
        openEditor({ event: e, anchor: edit });
      });
      edit.addEventListener("mouseenter", () => showTip(edit, CPX.t("ql.edit")));
      edit.addEventListener("mouseleave", hideTip);
      edit.addEventListener("blur", hideTip);
      if (shown) node.appendChild(box);
      node.appendChild(edit);
      st.shown = shown;
      st.total = items.length;
    }

    function ensure(panel) {
      let node = panel.querySelector(".cpx-ql");
      if (!on()) {
        if (node) removeNode(node);
        return;
      }
      const ch = channelOf(panel);
      if (!ch.login) {
        if (node) removeNode(node);
        return;
      }
      const pl = placeOf(panel);
      if (!node) node = CPX.el("div", { class: "cpx-own cpx-ql" });
      node.classList.toggle("cpx-ql--panel", pl.where !== "content");
      if (node.parentElement !== pl.host || pl.host.lastElementChild !== node) pl.host.appendChild(node);
      keepLast(node, pl.host);
      const key = [ver, CPX.i18n.lang, ch.login, ch.id, ch.name].join("|");
      if (node.dataset.key !== key) {
        fill(node, ch);
        node.dataset.key = key;
      }
      st.where = pl.where;
      st.login = ch.login;
      st.id = ch.id;
    }

    function sync() {
      let panels = [...document.querySelectorAll(PANEL)];
      if (!panels.length) panels = [...document.querySelectorAll(SECTION)];
      for (const p of panels) CPX.safely("qlinks:ensure", () => ensure(p));

      for (const n of document.querySelectorAll(".cpx-ql")) if (!panels.some((p) => p.contains(n))) removeNode(n);
      st.nodes = document.querySelectorAll(".cpx-ql").length;
      if (!st.nodes) Object.assign(st, { where: "", login: "", id: "", shown: 0, total: 0 });
    }

    function scheduleSync(ms) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(CPX.guard("qlinks:sync", sync), ms || 0);
    }

    function openEditor(o) {
      o = o || {};
      const ui = CPX.ui;
      if (!ui) return null;
      if (win && win.isOpen) {
        win.focus();
        return win;
      }
      const t = CPX.t;
      let rows = [];
      let dirty = false;
      let views = [];
      const body = CPX.el("div", { class: "cpx-qled" });
      const listBox = CPX.el("div", { class: "cpx-qled__list" });
      const status = CPX.el("div", { class: "cpx-qled__err", role: "alert" });
      status.hidden = true;
      const say = (text) => {
        status.textContent = text || "";
        status.hidden = !text;
      };

      const clean = () =>
        rows
          .filter((r) => r.title.trim() && !urlProblem(r.url))
          .slice(0, MAX)
          .map((r) => ({ title: r.title.trim().slice(0, TITLE_MAX), url: r.url.trim() }));
      function commit() {
        dirty = false;
        const next = clean();
        if (same(next, list())) return Promise.resolve();
        return CPX.settings.set("channel.quickLinks", next).then(
          () => say(""),
          () => say(t("ql.saveErr")),
        );
      }

      let addBtn = null;
      function rowView(r, i) {
        const checkTitle = () => {
          const bad = !r.title.trim();
          title.setError(bad ? t("ql.err.title") : null);
          return !bad;
        };
        const checkUrl = () => {
          const p = urlProblem(r.url);
          url.setError(p ? t("ql.err." + p) : null);
          return !p;
        };
        const enter = () => {
          checkTitle();
          checkUrl();
          commit();
        };
        const title = ui.input({
          value: r.title,
          placeholder: t("ql.ph.title"),
          maxLength: TITLE_MAX,
          onInput: (v) => {
            r.title = v;
            dirty = true;
          },
          onEnter: enter,
        });
        const url = ui.input({
          value: r.url,
          mono: true,
          placeholder: t("ql.ph.url"),
          maxLength: URL_MAX,
          onInput: (v) => {
            r.url = v;
            dirty = true;
          },
          onEnter: enter,
        });

        title.input.addEventListener("change", () => {
          checkTitle();
          commit();
        });
        url.input.addEventListener("change", () => {
          checkUrl();
          commit();
        });
        const mv = (d, which) => () => {
          const j = i + d;
          if (j < 0 || j >= rows.length) return;
          [rows[i], rows[j]] = [rows[j], rows[i]];
          commit();
          renderList();
          const v = views[j];
          const b = v && (v[which].disabled ? v[which === "up" ? "down" : "up"] : v[which]);
          if (b && !b.disabled) b.focus();
        };

        const up = ui.iconButton({
          icon: "chevronUp",
          size: "sm",
          label: t("ql.up"),
          tip: false,
          disabled: i === 0,
          onClick: mv(-1, "up"),
        });
        const down = ui.iconButton({
          icon: "chevronDown",
          size: "sm",
          label: t("ql.down"),
          tip: false,
          disabled: i === rows.length - 1,
          onClick: mv(1, "down"),
        });
        const del = ui.iconButton({
          icon: "close",
          size: "sm",
          kind: "danger",
          label: t("ql.remove"),
          tip: false,
          onClick: () => {
            rows.splice(i, 1);
            commit();
            renderList();
            const v = views[Math.min(i, views.length - 1)];
            const f = v ? v.del : addBtn;
            if (f) f.focus();
          },
        });
        const el = CPX.el("div", { class: "cpx-qled__row" }, [
          title,
          url,
          CPX.el("div", { class: "cpx-qled__btns" }, [up, down, del]),
        ]);
        return { el, title, up, down, del };
      }

      function renderList() {
        listBox.textContent = "";
        views = rows.map((r, i) => rowView(r, i));
        for (const v of views) listBox.appendChild(v.el);
        if (!views.length) listBox.appendChild(CPX.el("div", { class: "cpx-qled__hint", text: t("ql.empty") }));
        if (addBtn) {
          const full = rows.length >= MAX;
          addBtn.setDisabled(full);
          if (full) addBtn.dataset.cpxTip = t("ql.full");
          else delete addBtn.dataset.cpxTip;
        }
      }

      function render() {
        body.textContent = "";
        addBtn = ui.button({
          label: t("ql.add"),
          icon: "plus",
          kind: "primary",
          size: "sm",
          onClick: () => {
            if (rows.length >= MAX) return;
            rows.push({ title: "", url: "https://" });
            renderList();
            const v = views[views.length - 1];
            if (v) v.title.focus();
          },
        });
        const reset = ui.button({
          label: t("ql.reset"),
          kind: "ghost",
          size: "sm",
          onClick: () => {
            const before = list();
            const def = CPX.settingsDefs.get("channel.quickLinks").def.map((x) => ({ title: x.title, url: x.url }));
            say("");
            if (same(before, def) && same(clean(), def) && rows.length === def.length) return;
            rows = def.map((x) => Object.assign({}, x));
            commit();
            renderList();
            if (typeof ui.toast !== "function") return;
            ui.toast({
              text: t("ql.resetDone"),
              kind: "info",
              timeout: 10000,
              action: {
                label: t("ql.undo"),
                onClick: () => {
                  CPX.settings.set("channel.quickLinks", before).catch(() => say(t("ql.saveErr")));
                  if (win && win.isOpen) {
                    rows = before.map((x) => Object.assign({}, x));
                    renderList();
                  }
                },
              },
            });
          },
        });
        renderList();
        body.appendChild(
          CPX.el("section", { class: "cpx-qled__sec" }, [
            CPX.el("div", { class: "cpx-qled__h", text: t("ql.links") }),
            listBox,
            status,
            CPX.el("div", { class: "cpx-qled__bar" }, [addBtn, reset]),
            CPX.el("div", { class: "cpx-qled__hint", text: t("ql.hint") }),
          ]),
        );
      }

      win = ui.window({
        kind: "cpx-qlinks-editor",
        title: t("ql.title"),
        body,
        width: 540,
        event: o.event,
        trigger: o.anchor,
        anchor: o.event ? undefined : o.anchor,
        label: t("ql.title"),
        onClose: () => {
          if (dirty) commit();
          win = null;
        },
      });

      CPX.settings.ready.then(() => {
        if (!win) return;
        rows = list().map((x) => Object.assign({}, x));
        render();
      });
      return win;
    }

    CPX.boot.add(
      "qlinks",
      () => {
        if (window.top !== window) return;
        if (CPX.ui && CPX.ui.addIcon) CPX.ui.addIcon("pencil", ["M12.9 4.1l3 3-8.3 8.3-3.7.7.7-3.7z", "M11.2 5.8l3 3"]);
        const later = () => scheduleSync(0);
        CPX.dom.on(PANEL, later);
        CPX.dom.on(SECTION, later);
        CPX.dom.on(".social-media-link", later);
        CPX.settings.on("channel.quickLinksOn", later);
        CPX.settings.on("channel.quickLinks", () => {
          ver++;
          later();
        });
        CPX.settings.on("general.lang", () => scheduleSync(50));

        CPX.route.on(() => {
          scheduleSync(300);
          setTimeout(later, 1500);
        });
        later();
      },
      73,
    );

    const api = {
      openEditor,
      diag: () => ({
        on: on(),
        nodes: st.nodes,
        where: st.where,
        login: st.login,
        id: st.id,
        shown: st.shown,
        total: st.total,
        editor: !!(win && win.isOpen),
      }),
    };
    return api;
  })();

  CPX.diag.add("channelInfo", () => ({
    chatters: CPX.channelInfo.chatters.diag(),
    links: CPX.channelInfo.links.diag(),
  }));
}
