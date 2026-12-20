export default function mainCardRoles(CPX) {
  const { el, t } = CPX;
  const KEY = "card.otherRoles";
  CPX.i18n.add({
    ru: {
      "other.title": "Другие роли",
      "other.mods": "Модератор",
      "other.current": "Этот канал",
      "other.more": "Показать ещё",
      "other.retry": "Повторить",
      "other.loading": "Загрузка…",
      "other.limit": "Слишком много запросов. Попробуйте позже",
      "other.error": "Не удалось загрузить каналы",
      "other.empty": "Активных ролей не найдено",
      "other.stop": "Сервис повторил страницу. Показаны загруженные каналы",
    },
    en: {
      "other.title": "Other roles",
      "other.mods": "Moderator",
      "other.current": "This channel",
      "other.more": "Show more",
      "other.retry": "Retry",
      "other.loading": "Loading…",
      "other.limit": "Too many requests. Try again later",
      "other.error": "Couldn’t load channels",
      "other.empty": "No active roles found",
      "other.stop": "The service repeated a page. Showing the channels loaded so far",
    },
  });
  const request = (params) => CPX.bg.call("card.roles", params, { timeout: 40000 }).catch(() => null);

  function section(type, n, id, channelId, visible) {
    const title = type === "moderators" ? t("other.mods") : "VIP";
    const head = el("strong", { text: title + " · " + n });
    const list = el("div", { class: "cpx-roles__list" });
    const state = el("div", { role: "status", class: "cpx-roles__state" });
    const more = CPX.ui.button({ label: t("other.more"), size: "sm", kind: "ghost", onClick: () => load() });
    const root = el("section", { class: "cpx-roles__section" }, [head, list, state, more]);
    const ids = new Set(),
      cursors = new Set();
    let cursor = "",
      busy = false;

    async function load() {
      if (busy || !visible()) return;
      busy = true;
      more.hidden = true;
      state.textContent = t("other.loading");
      const page = await request({ type, id, cursor });
      busy = false;
      if (!visible()) return;
      if (!page || page.error) {
        state.textContent = t(page?.error === "limit" ? "other.limit" : "other.error");
        more.setLabel(t("other.retry"));
        more.hidden = false;
        return;
      }
      if (!page.total && !ids.size) {
        root.hidden = true;
        if (!root.parentElement.querySelector("section:not([hidden])")) {
          root.parentElement.appendChild(el("div", { text: t("other.empty") }));
        }
        return;
      }
      head.textContent = title + " · " + page.total;
      for (const row of page.rows) {
        if (ids.has(row.id)) continue;
        ids.add(row.id);
        const line = el("div", { text: "#" + row.login });
        if (row.id === channelId) line.appendChild(el("span", { class: "cpx-roles__here", text: t("other.current") }));
        list.appendChild(line);
      }
      const repeat = page.cursor && cursors.has(page.cursor);
      cursor = page.cursor;
      if (cursor) cursors.add(cursor);
      more.hidden = !cursor || !!repeat;
      more.setLabel(t("other.more"));
      state.textContent = repeat ? t("other.stop") : !ids.size && !cursor ? t("other.empty") : "";
    }
    return { root, load };
  }

  function role(has) {
    if (has("broadcaster")) return "broadcaster";
    if (has("moderator") || has("lead_moderator")) return "moderators";
    return has("vip") ? "vips" : "";
  }

  CPX.card.roleRow = (S, info, channelId) => {
    const viewer = () => [CPX.chat.state?.me?.id || "", CPX.twitch.me()?.id || ""].join("/");
    const original = viewer();
    const room = CPX.chat.state?.channelId;
    const target = S.id;
    let version = 0,
      dialog = null,
      row = null,
      stale = false;
    let pending = true,
      timer = 0,
      counts = null,
      queried = "",
      latest = null,
      offLive = null;

    function hide() {
      row?.remove();
      row = null;
      dialog?.close();
      dialog = null;
    }
    function clear() {
      version++;
      clearTimeout(timer);
      offLive?.();
      offLive = null;
      counts = latest = null;
      queried = "";
      hide();
    }
    function invalidate() {
      stale = true;
      clear();
    }
    function sameContext() {
      return original === viewer() && (!room || CPX.chat.state?.channelId === room);
    }
    function check() {
      if (!sameContext()) invalidate();
    }
    function current() {
      return (
        !S.closed &&
        !stale &&
        !S.missing &&
        queried &&
        queried === S.id &&
        (!target || target === queried) &&
        (!S.profile || S.profile.user.id === queried) &&
        info.isConnected &&
        CPX.settings.get(KEY) &&
        sameContext()
      );
    }

    function localMessage(e) {
      return (
        e.kind === "msg" &&
        e.room === channelId &&
        e.ch === channelId &&
        e.uid &&
        e.uid === S.id &&
        e.login === S.login &&
        (!e.m.sourceRoomID || String(e.m.sourceRoomID) === channelId) &&
        (!e.m.sharedChat || String(e.m.sharedChat.sourceRoomID) === channelId)
      );
    }
    function observe(e) {
      if (!localMessage(e) || (latest && e.t < latest.t)) return;
      latest = { t: e.t, role: role((k) => !!e.m.badges?.[k]), live: true };
      render();
    }
    function localRole() {
      if (!channelId || (room && room !== channelId) || channelId === S.id) return "";
      if (latest?.live) return latest.role;
      const worn = role((k) => S.profile?.display?.some((b) => b.set === k));
      return worn || (S.profile?.isModerator === true ? "moderators" : latest?.role);
    }
    function render() {
      if (!counts || !current()) return;
      const n = counts,
        id = queried;
      if (n.moderators + n.vips === 1 && (pending || localRole() === (n.moderators ? "moderators" : "vips"))) {
        hide();
        return;
      }
      if (row) return;
      const icon = n.moderators >= n.vips ? "sword" : "roleGem";
      const label = t("other.title") + " " + (n.moderators + n.vips);
      const button = el(
        "button",
        { type: "button", class: "cpx-card__irow cpx-card__roles", "aria-haspopup": "dialog" },
        [CPX.ui.icon(icon, 15, "line"), el("span", { class: "cpx-card__itext", text: label })],
      );
      button.addEventListener("click", () => {
        if (!current() || dialog || row !== button || !button.isConnected) return;
        const visible = () => current() && row === button && button.isConnected && dialog === box && box.el.isConnected;
        const groups = ["moderators", "vips"]
          .filter((key) => n[key])
          .map((key) => section(key, n[key], id, channelId, visible));
        const box = CPX.ui.modal({
          title: t("other.title") + " · " + S.displayName,
          className: "cpx-roles",
          width: 350,
          buttons: [],
          body: groups.map((g) => g.root),
          onClose() {
            if (dialog === box) dialog = null;
          },
        });
        dialog = box;
        for (const group of groups) group.load();
      });
      row = button;
      info.appendChild(button);
    }

    async function refresh() {
      if (stale || S.closed || !CPX.settings.get(KEY) || !info.isConnected) return;
      if (!sameContext() || S.missing || (target && S.id !== target)) return invalidate();

      const id = S.id;
      if (!/^[1-9]\d{0,19}$/.test(id)) return;
      if (queried) return render();
      queried = id;
      const start = version;
      offLive = CPX.card._live.on("add", observe);
      const n = await request({ type: "count", id });
      if (start !== version || !current()) return;
      const total = n && !n.error ? n.moderators + n.vips : 0;
      if (total !== 1) {
        offLive();
        offLive = null;
      }
      if (!total) return;
      counts = n;
      if (total === 1) {
        if (!latest) {
          const last = CPX.card._live.list(channelId, id, S.login).findLast(localMessage);
          if (last) latest = { t: last.t, role: role((k) => !!last.m.badges?.[k]), live: false };
        }

        if (pending)
          timer = setTimeout(() => {
            if (start !== version) return;
            pending = false;
            render();
          }, 1200);
      }
      render();
    }

    function profileReady() {
      pending = false;
      clearTimeout(timer);
      refresh();
    }
    function changed(kind) {
      const type = kind === "vip" || kind === "unvip" ? "vips" : "moderators";
      if (kind.startsWith("un") && type !== localRole()) return;
      latest = { t: CPX.clock.now(), role: kind.startsWith("un") ? "" : type, live: true };
      render();
    }
    S.offs.push(
      clear,
      CPX.route.on(invalidate),
      CPX.chat.on("change", check),

      CPX.settings.on(KEY, () => {
        clear();
        refresh();
      }),
    );
    return { refresh, profileReady, changed };
  };
}
