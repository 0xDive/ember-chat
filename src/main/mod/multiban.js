export default function installMultiban(CPX) {
  const log = CPX.log("sb-mb");
  const ID_RE = /^\d{1,20}$/;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  const PAUSE_MIN_MS = 1000;
  const PAUSE_MAX_MS = 3000;
  const LIST_TTL_MS = 15000;
  const MAX_LABEL = 34;
  const MENU_INLINE = 8;
  const LONG_LIST = 8;
  const QUIET = new Set(["TARGET_ALREADY_BANNED", "TARGET_IS_MOD", "TARGET_IS_BROADCASTER", "TARGET_IS_SELF"]);
  const REASON_MAX = 500;

  CPX.i18n.add({
    ru: {
      "sbm.all": "Забанить везде, где модератор",
      "sbm.one": "Забанить у {ch}",
      "sbm.none": "Нет других каналов, где вы модератор",
      "sbm.manage": "Каналы для массового бана…",
      "sbm.title": "Забанить на нескольких каналах",
      "sbm.ask": "Забанить {name}?",
      "sbm.reason": "Причина: {r}",
      "sbm.go": ({ n }) => "Забанить на " + n + " " + CPX.i18n.plural(n, ["канале", "каналах", "каналах"]),
      "sbm.noneSel": "Ни один канал не выбран",
      "sbm.own": "Ваш канал",
      "sbm.xTitle": "Каналы для массового бана",
      "sbm.xHint": "Снимите отметку, чтобы исключить канал из массового бана.",
      "sbm.xNoTicket": "В списке доступны только известные этому браузеру каналы.",
      "sbm.xEmpty": "Пока не знаем ни одного канала, где вы модератор.",
      "sbm.xRefresh": "Обновить список",
      "sbm.xNoLogin": "Войдите в Twitch, чтобы увидеть свои каналы.",
      "sbm.reasonField": "Причина (необязательно)",
      "sbm.reasonTitle": "Массовый бан",
      "sbm.reasonAsk": "Забанить {name} везде, где вы модератор?",
      "sbm.reasonGo": "Забанить везде",
      "sbm.cancel": "Отмена",
      "sbm.oneTitle": "Бан на канале",
      "sbm.oneAsk": "Забанить {name} у {ch}?",
      "sbm.oneGo": "Забанить",
      "sbm.oneDone": "{name} забанен у {ch}",
      "sbm.oneFail": "{name} не забанен у {ch} ({code})",
      "sbm.pick": "Забанить на одном канале…",
      "sbm.pickTitle": "Бан на одном канале",
      "sbm.pickAsk": "Где забанить {name}?",
      "sbm.find": "Найти канал",
      "sbm.notFound": "Ничего не нашлось",
      "sbm.markAll": "Отметить все",
      "sbm.unmarkAll": "Снять все",
      "sbm.markFound": "Отметить найденные",
      "sbm.unmarkFound": "Снять найденные",
      "sbm.selected": "Выбрано {n} из {total}",
      "sbm.xOnAll": "Включить все",
      "sbm.xOffAll": "Выключить все",
      "sbm.xOnFound": "Включить найденные",
      "sbm.xOffFound": "Выключить найденные",
      "sbm.xCount": "В массовом бане: {n} из {total}",
    },
    en: {
      "sbm.all": "Ban everywhere you moderate",
      "sbm.one": "Ban in {ch}",
      "sbm.none": "No other channels where you're a moderator",
      "sbm.manage": "Channels for multi-bans…",
      "sbm.title": "Ban on several channels",
      "sbm.ask": "Ban {name}?",
      "sbm.reason": "Reason: {r}",
      "sbm.go": ({ n }) => "Ban on " + n + (n === 1 ? " channel" : " channels"),
      "sbm.noneSel": "No channel selected",
      "sbm.own": "Your channel",
      "sbm.xTitle": "Channels for multi-bans",
      "sbm.xHint": "Uncheck a channel to exclude it from multi-channel bans.",
      "sbm.xNoTicket": "Only channels known to this browser are listed.",
      "sbm.xEmpty": "We don't know any channel where you're a moderator yet.",
      "sbm.xRefresh": "Refresh list",
      "sbm.xNoLogin": "Log in to Twitch to see your channels.",
      "sbm.reasonField": "Reason (optional)",
      "sbm.reasonTitle": "Multi-channel ban",
      "sbm.reasonAsk": "Ban {name} everywhere you moderate?",
      "sbm.reasonGo": "Ban everywhere",
      "sbm.cancel": "Cancel",
      "sbm.oneTitle": "Ban in a channel",
      "sbm.oneAsk": "Ban {name} in {ch}?",
      "sbm.oneGo": "Ban",
      "sbm.oneDone": "{name} is banned in {ch}",
      "sbm.oneFail": "{name} was not banned in {ch} ({code})",
      "sbm.pick": "Ban in one channel…",
      "sbm.pickTitle": "Ban in one channel",
      "sbm.pickAsk": "Where to ban {name}?",
      "sbm.find": "Find a channel",
      "sbm.notFound": "Nothing found",
      "sbm.markAll": "Check all",
      "sbm.unmarkAll": "Uncheck all",
      "sbm.markFound": "Check found",
      "sbm.unmarkFound": "Uncheck found",
      "sbm.selected": "{n} of {total} selected",
      "sbm.xOnAll": "Turn all on",
      "sbm.xOffAll": "Turn all off",
      "sbm.xOnFound": "Turn found on",
      "sbm.xOffFound": "Turn found off",
      "sbm.xCount": "In multi-bans: {n} of {total}",
    },
  });
  const t = CPX.t;
  const me = () => CPX.twitch.me();
  const myId = () => {
    const m = me();
    return m && ID_RE.test(String(m.id || "")) ? String(m.id) : "";
  };

  let cache = null;
  let loading = null;
  const USERS_Q = "query CpxSbUsers($ids: [ID!]) { users(ids: $ids) { id login displayName } }";

  async function resolveNames(list) {
    const missing = list.filter((c) => !c.login).map((c) => c.id);
    const parts = [];
    for (let i = 0; i < missing.length && parts.length < 5; i += 100) parts.push(missing.slice(i, i + 100));
    await Promise.all(parts.map((ids) => resolvePart(list, ids)));
  }
  async function resolvePart(list, ids) {
    try {
      const d = await CPX.gql.query(USERS_Q, { ids }, { timeout: 12000 });
      const got = [];
      for (const u of (d && d.users) || []) {
        if (!u || !ID_RE.test(String(u.id || ""))) continue;
        const login = String(u.login || "").toLowerCase();
        if (!LOGIN_RE.test(login)) continue;
        const c = list.find((x) => x.id === String(u.id));
        if (!c) continue;
        c.login = login;
        c.name = String(u.displayName || login).slice(0, 40);
        got.push({ id: c.id, login, name: c.name });
      }
      if (got.length) CPX.bg.call("sb.mod.names", { items: got }).catch(() => {});
    } catch (e) {
      log.debug("имена каналов не получены:", e && e.message);
    }
  }

  function channels(force) {
    const acc = myId();
    if (!acc) return Promise.resolve([]);
    if (!force && cache && cache.acc === acc && Date.now() - cache.at < LIST_TTL_MS) return Promise.resolve(cache.list);
    if (loading && loading.acc === acc) return loading.p;
    const p = (async () => {
      let r = null;
      try {
        r = await CPX.bg.call("sb.mod.list", { acc });
      } catch (_) {
        r = null;
      }
      const list = (r && Array.isArray(r.channels) ? r.channels : [])
        .filter((c) => c && ID_RE.test(String(c.id)))
        .map((c) => ({
          id: String(c.id),
          login: String(c.login || ""),
          name: String(c.name || c.login || ""),
          own: false,
        }));

      const st = CPX.chat.state;
      if (st && st.channelId !== acc && st.roles && st.roles.mod && !list.some((c) => c.id === st.channelId))
        list.push({ id: st.channelId, login: st.login, name: st.displayName || st.login, own: false });
      await resolveNames(list);
      list.sort((a, b) =>
        (a.name || a.login || a.id).localeCompare(b.name || b.login || b.id, undefined, { sensitivity: "base" }),
      );
      const m = me();
      if (m && m.login)
        list.push({ id: acc, login: String(m.login), name: String(m.displayName || m.login), own: true });
      cache = { acc, at: Date.now(), list, ticket: !!(r && r.ticket) };
      return list;
    })().finally(() => {
      if (loading && loading.p === p) loading = null;
    });
    loading = { acc, p };
    return p;
  }
  const cached = () => (cache && cache.acc === myId() ? cache.list : []);

  function excluded() {
    const v = CPX.settings.get("sharedbans.mbExcluded");
    return new Set(Array.isArray(v) ? v.map(String) : []);
  }
  const saveExcluded = (set) => CPX.settings.set("sharedbans.mbExcluded", [...set].slice(-500)).catch(() => {});
  let noteTimer = 0;
  function noteHere() {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      const st = CPX.chat.state;
      const acc = myId();
      if (!st || !acc || !st.me || String(st.me.id) !== acc || st.channelId === acc) return;
      const mod = !!(st.roles && st.roles.mod);
      CPX.bg
        .call("sb.mod.note", { acc, id: st.channelId, login: st.login, name: st.displayName || st.login, mod })
        .catch(() => {});
      if (cache && cache.acc === acc && mod !== cache.list.some((c) => c.id === st.channelId)) channels(true);
    }, 5000);
  }

  const queue = [];
  let running = false;
  const logins = new CPX.LRU(200);
  const stats = { queued: 0, done: 0, failed: 0 };

  function loginOf(target) {
    const uid = String(target.userId);
    if (!logins.has(uid)) {
      const p = CPX.gql
        .query("query CpxSbLogin($id: ID!) { user(id: $id) { login } }", { id: uid }, { timeout: 12000 })
        .then((d) => {
          const l = d && d.user && String(d.user.login || "").toLowerCase();
          return LOGIN_RE.test(l || "") ? l : "";
        })
        .catch(() => "")
        .then((l) => {
          if (!l && logins.get(uid) === p) logins.delete(uid);
          return l;
        });
      logins.set(uid, p);
    }
    return logins.get(uid);
  }

  const BAN_DOC =
    "mutation CpxSbBan($input: BanUserFromChatRoomInput!) { banUserFromChatRoom(input: $input) { ban { bannedUser { id login } isPermanent } error { code } } }";
  async function sendBan(it) {
    const acc = myId();

    if (!acc || acc !== it.acc) return;
    const login = (await loginOf(it.target)) || String(it.target.login || "");
    const reason = String(it.target.reason || "");
    let ok = false;
    let code = "";
    let message = "";
    if (CPX.mod && typeof CPX.mod.ban === "function") {
      const r = await CPX.mod.ban(it.ch.id, login ? { id: it.target.userId, login } : { id: it.target.userId }, {
        reason,
      });
      ok = !!(r && r.ok);
      code = (r && r.code) || "";
      message = (r && r.message) || "";
    } else {
      try {
        const input = { channelID: it.ch.id, bannedUserLogin: login, expiresIn: null };
        if (reason) input.reason = reason;
        await CPX.gql.mutate(BAN_DOC, { input }, { timeout: 15000 });
        ok = true;
      } catch (e) {
        code = (e && (e.mutationCode || e.code)) || "network";
      }
    }
    if (ok) {
      stats.done++;
      return { ok: true };
    }
    stats.failed++;

    if (QUIET.has(code)) log.debug("массовый бан:", it.target.login || it.target.userId, "у", it.ch.login, "—", code);
    else log.warn("массовый бан:", it.target.login || it.target.userId, "у", it.ch.login, "отклонён:", code);
    if (code === "FORBIDDEN") {
      CPX.bg.call("sb.mod.note", { acc, id: it.ch.id, mod: false, forbid: true }).catch(() => {});
      if (cache) cache.at = 0;
    }
    return { ok: false, code: code || "?", message };
  }

  function drain() {
    const it = queue.shift();
    if (!it) {
      running = false;
      return;
    }
    CPX.safely("sb:mb", () =>
      sendBan(it)
        .catch((e) => CPX.report("sb:mb", e))
        .finally(() => {
          if (!queue.length) {
            running = false;
            return;
          }
          setTimeout(drain, PAUSE_MIN_MS + Math.floor(Math.random() * (PAUSE_MAX_MS - PAUSE_MIN_MS + 1)));
        }),
    );
  }

  function all(target, chans) {
    const acc = myId();
    const uid = String((target && target.userId) || "");
    if (!acc || !ID_RE.test(uid) || uid === acc) return 0;
    const ex = excluded();
    const rooms = [];
    for (const ch of chans || []) {
      if (!ch || ex.has(ch.id) || ch.id === uid) continue;
      if (queue.some((q) => q.ch.id === ch.id && q.target.userId === uid)) continue;
      queue.push({ ch, target: Object.assign({}, target, { userId: uid }), acc });
      rooms.push(ch.id);
    }
    stats.queued += rooms.length;
    if (!rooms.length) return 0;
    if (!running) {
      running = true;
      drain();
    }
    return rooms.length;
  }

  function one(ch, target, askFor) {
    const acc = myId();
    const uid = String((target && target.userId) || "");
    if (!acc || !ID_RE.test(uid) || uid === acc || !ch) return;
    const vars = { name: String(target.displayName || target.login || uid), ch: short(ch) };
    const go = (reason) =>
      sendBan({ ch, target: Object.assign({}, target, { userId: uid }, reason ? { reason } : {}), acc })
        .then((r) => {
          if (!r) return;
          if (r.ok) CPX.ui.toast.ok(t("sbm.oneDone", vars));
          else CPX.ui.toast.error(r.message || t("sbm.oneFail", Object.assign({ code: r.code }, vars)));
        })
        .catch((e) => CPX.report("sb:mb:one", e));
    const ask = !!askFor && !target.reason && CPX.settings.get("card.banReason") !== false;
    if (!ask) return go("");
    askReason(target, ch).then(
      (r) =>
        r !== null &&
        go(
          String(r || "")
            .trim()
            .slice(0, REASON_MAX),
        ),
    );
  }

  const short = (ch) => {
    const s = ch.name || ch.login || ch.id;
    return s.length > MAX_LABEL ? s.slice(0, MAX_LABEL - 1) + "…" : s;
  };

  function menu(o) {
    o = o || {};
    const target = o.target || {};
    const build = (list) => {
      const ex = excluded();
      const chans = list.filter((ch) => !ex.has(ch.id) && ch.id !== String(target.userId));
      const items = [];
      if (!chans.length) items.push({ label: t("sbm.none"), disabled: true });
      else {
        if (chans.length > 1) {
          items.push({
            label: t("sbm.all"),
            hint: String(chans.length),
            icon: "ban",
            danger: true,
            onClick: () => setTimeout(() => banEverywhere(target, chans, !!o.askReason), 0),
          });
          items.push({ type: "separator" });
        }

        if (chans.length > MENU_INLINE)
          items.push({
            label: t("sbm.pick"),
            icon: "search",
            onClick: () => setTimeout(() => pickOne(target, chans, !!o.askReason), 0),
          });
        else
          for (const ch of chans)
            items.push({
              label: t("sbm.one", { ch: short(ch) }),
              onClick: () => setTimeout(() => one(ch, target, !!o.askReason), 0),
            });
      }
      items.push(
        { type: "separator" },
        {
          label: t("sbm.manage"),
          icon: "sliders",
          onClick: () => setTimeout(() => openExclusions({ event: o.event, parent: o.owner }), 0),
        },
      );
      return CPX.ui.menu({
        items,
        event: o.event,
        anchor: o.anchor,
        at: o.at,
        owner: o.owner,
        minWidth: 230,
        label: t("sbm.title"),
      });
    };

    const c = cached();
    if (c.length || (cache && cache.acc === myId())) {
      if (!cache || Date.now() - cache.at > LIST_TTL_MS) channels(true);
      return build(c);
    }

    return channels().then((list) => (o.owner && o.owner.isOpen === false ? null : build(list)));
  }

  function banEverywhere(target, chans, askFor) {
    const ask = !!askFor && !target.reason && CPX.settings.get("sharedbans.mbAskReason") !== false;
    const withReason = (r) =>
      ask
        ? Object.assign({}, target, {
            reason: String(r || "")
              .trim()
              .slice(0, REASON_MAX),
          })
        : target;
    if (CPX.settings.get("sharedbans.mbConfirm") !== false) {
      return confirm(target, chans, { ask }).then((res) => res && all(withReason(res.reason), res.chans));
    }
    if (ask) return askReason(target).then((r) => r !== null && all(withReason(r), chans));
    all(target, chans);
  }

  const norm = (q) =>
    String(q || "")
      .trim()
      .toLowerCase()
      .replace(/^[@#]/, "");
  const matches = (ch, q) =>
    !q ||
    String(ch.name || "")
      .toLowerCase()
      .includes(q) ||
    String(ch.login || "").includes(q);

  const chHint = (ch) =>
    ch.own ? t("sbm.own") : ch.login && ch.name && ch.name.toLowerCase() !== ch.login ? ch.login : "";

  function filterBar(o) {
    const ui = CPX.ui;
    let q = "";
    const on = ui.button({ label: o.on, size: "sm", kind: "ghost", onClick: () => o.onSet(true) });
    const off = ui.button({ label: o.off, size: "sm", kind: "ghost", onClick: () => o.onSet(false) });
    const set = (v) => {
      q = norm(v);
      on.setLabel(q ? o.onF : o.on);
      off.setLabel(q ? o.offF : o.off);
      o.onQuery(q);
    };
    const field = ui.input({
      icon: "search",
      placeholder: t("sbm.find"),
      clearable: true,
      className: "cpx-sbm__find",
      onInput: set,
      onEsc: () => {
        field.value = "";
        set("");
      },
    });
    const count = CPX.el("span", { class: "cpx-sbm__count" });
    return {
      el: CPX.el("div", { class: "cpx-sbm__tools" }, [
        field,
        CPX.el("div", { class: "cpx-sbm__bar" }, [count, CPX.el("span", { class: "cpx-sbm__btns" }, [on, off])]),
      ]),
      query: () => q,
      setCount: (text) => (count.textContent = text),
    };
  }

  function pickOne(target, chans, askFor) {
    const ui = CPX.ui;
    const name = String(target.displayName || target.login || target.userId || "");
    let h = null;
    let shown = chans;
    const choose = (ch) => {
      if (!ch || !h) return;
      h.close(null);
      setTimeout(() => one(ch, target, askFor), 0);
    };
    const list = ui.list({
      render: (ch) => [
        CPX.el("span", { class: "cpx-sbm-pick__name", text: ch.name || ch.login || ch.id }),
        chHint(ch) ? CPX.el("span", { class: "cpx-sbm-pick__hint", text: chHint(ch) }) : null,
      ],
      onPick: (ch) => choose(ch),
      key: (ch) => ch.id,
      emptyIcon: "search",
      className: "cpx-sbm-pick__list",
      label: t("sbm.pickTitle"),
    });
    const filter = (v) => {
      const q = norm(v);
      shown = chans.filter((ch) => matches(ch, q));
      if (shown.length) list.setItems(shown);
      else list.setEmpty(t("sbm.notFound"));

      list.setSelected(q && shown.length ? shown[0].id : null);
    };
    const field = ui.input({
      icon: "search",
      placeholder: t("sbm.find"),
      clearable: true,
      className: "cpx-sbm__find",
      onInput: filter,
      onEnter: (v) => norm(v) && choose(shown[0]),
      onEsc: () => {
        field.value = "";
        filter("");
      },
    });

    field.input.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" || e.isComposing) return;
      const row = list.querySelector('.cpx-list__row[tabindex="0"]') || list.querySelector(".cpx-list__row");
      if (!row) return;
      e.preventDefault();
      row.focus();
    });
    filter("");
    h = ui.modal({
      title: t("sbm.pickTitle"),
      width: 380,
      danger: true,
      className: "cpx-sbm-modal cpx-sbm-pick",
      body: CPX.el("div", { class: "cpx-sbm" }, [
        CPX.el("div", { class: "cpx-sbm__ask", text: t("sbm.pickAsk", { name }) }),
        field,
        list,
      ]),
      buttons: [],
    });

    setTimeout(() => {
      if (h.el.isConnected) field.input.focus();
    }, 0);
    return h;
  }

  function reasonField(onEnter) {
    return CPX.ui.input({ label: t("sbm.reasonField"), maxLength: REASON_MAX, className: "cpx-sbm__rfield", onEnter });
  }

  function askReason(target, ch) {
    const name = String(target.displayName || target.login || target.userId || "");
    let field = null;
    let h = null;
    field = reasonField(() => h && h.close("go"));
    h = CPX.ui.modal({
      title: t(ch ? "sbm.oneTitle" : "sbm.reasonTitle"),
      width: 380,
      danger: true,
      className: "cpx-sbm-modal cpx-sbm-reason",
      body: CPX.el("div", { class: "cpx-sbm" }, [
        CPX.el("div", {
          class: "cpx-sbm__ask",
          text: ch ? t("sbm.oneAsk", { name, ch: short(ch) }) : t("sbm.reasonAsk", { name }),
        }),
        field,
      ]),
      buttons: [
        { label: t(ch ? "sbm.oneGo" : "sbm.reasonGo"), kind: "danger", icon: "ban", value: "go", full: true },
        { label: t("sbm.cancel"), kind: "ghost", value: null, full: true },
      ],
    });

    setTimeout(() => {
      const inp = field.querySelector("input");
      if (inp && h.el.isConnected) inp.focus();
    }, 0);
    return h.result.then((v) => (v === "go" ? field.value : null));
  }

  function confirm(target, chans, opt) {
    const ask = !!(opt && opt.ask);
    const ui = CPX.ui;
    const sel = new Set(chans.map((c) => c.id));
    const name = String(target.displayName || target.login || target.userId || "");
    const rows = chans.map((ch) => {
      const tg = ui.toggle({
        look: "check",
        checked: true,
        label: ch.name || ch.login || ch.id,
        onChange: (v) => {
          if (v) sel.add(ch.id);
          else sel.delete(ch.id);
          upd();
        },
      });
      tg.classList.add("cpx-sbm__row");
      if (ch.own) {
        tg.classList.add("cpx-sbm__row--own");
        tg.dataset.cpxTip = t("sbm.own");
      }
      tg._ch = ch;
      return tg;
    });

    const empty = CPX.el("div", { class: "cpx-sbm__empty", text: t("sbm.notFound") });
    empty.hidden = true;
    const bar =
      chans.length > LONG_LIST
        ? filterBar({
            on: t("sbm.markAll"),
            off: t("sbm.unmarkAll"),
            onF: t("sbm.markFound"),
            offF: t("sbm.unmarkFound"),
            onQuery: (q) => {
              let n = 0;
              for (const r of rows) if (!(r.hidden = !matches(r._ch, q))) n++;
              empty.hidden = n > 0;
            },
            onSet: (v) => {
              for (const r of rows) {
                if (r.hidden) continue;
                r.checked = v;
                if (v) sel.add(r._ch.id);
                else sel.delete(r._ch.id);
              }
              upd();
            },
          })
        : null;

    let btn = null;
    const field = ask ? reasonField(() => btn && !btn.disabled && btn.click()) : null;
    const body = CPX.el("div", { class: "cpx-sbm" }, [
      CPX.el("div", { class: "cpx-sbm__ask", text: t("sbm.ask", { name }) }),
      bar && bar.el,
      CPX.el("div", { class: "cpx-sbm__boxw cpx-mz cpx-k2 cpx-t-well" }, [
        CPX.el("div", { class: "cpx-sbm__box" }, rows.concat(empty)),
      ]),
      target.reason ? CPX.el("div", { class: "cpx-sbm__reason", text: t("sbm.reason", { r: target.reason }) }) : field,
    ]);
    const h = ui.modal({
      title: t("sbm.title"),
      width: 420,
      danger: true,
      className: "cpx-sbm-modal",
      body,
      buttons: [
        {
          label: t("sbm.go", { n: chans.length }),
          kind: "danger",
          icon: "ban",
          value: true,
          full: true,
          autofocus: true,
          onClick: () => (sel.size ? true : false),
        },
      ],
    });

    btn = h.el.querySelector(".cpx-modal__foot button");
    function upd() {
      if (!btn) return;
      const n = sel.size;
      if (btn.setLabel) btn.setLabel(n ? t("sbm.go", { n }) : t("sbm.noneSel"));
      if (btn.setDisabled) btn.setDisabled(!n);
      btn.classList.toggle("cpx-sbm__go--off", !n);
      if (bar) bar.setCount(t("sbm.selected", { n, total: chans.length }));
    }
    upd();
    return h.result.then((v) =>
      v === true && sel.size
        ? {
            chans: chans.filter((c) => sel.has(c.id)),
            full: sel.size === chans.length,
            reason: field ? field.value : null,
          }
        : null,
    );
  }

  function openExclusions(o) {
    o = o || {};
    const ui = CPX.ui;
    const listBox = CPX.el("div", { class: "cpx-sbm-x__list" });
    const note = CPX.el("p", { class: "cpx-sbm-x__note cpx-mz cpx-k1" });
    note.hidden = true;
    const refresh = ui.button({
      label: t("sbm.xRefresh"),
      icon: "refresh",
      size: "sm",
      kind: "ghost",
      onClick: () => load(true),
    });

    let rows = [];
    const empty = CPX.el("div", { class: "cpx-sbm-x__empty", text: t("sbm.notFound") });
    const filter = (q) => {
      let n = 0;
      for (const r of rows) if (!(r.hidden = !matches(r._ch, q))) n++;
      empty.hidden = n > 0;
    };
    const bar = filterBar({
      on: t("sbm.xOnAll"),
      off: t("sbm.xOffAll"),
      onF: t("sbm.xOnFound"),
      offF: t("sbm.xOffFound"),
      onQuery: filter,
      onSet: (v) => {
        const cur = excluded();
        for (const r of rows) {
          if (r.hidden) continue;
          r.checked = v;
          if (v) cur.delete(r._ch.id);
          else cur.add(r._ch.id);
        }
        saveExcluded(cur);
        count();
      },
    });
    const count = () => bar.setCount(t("sbm.xCount", { n: rows.filter((r) => r.checked).length, total: rows.length }));
    bar.el.hidden = true;
    const body = CPX.el("div", { class: "cpx-sbm-x" }, [
      CPX.el("p", { class: "cpx-sbm-x__hint", text: t("sbm.xHint") }),
      note,
      bar.el,
      CPX.el("div", { class: "cpx-sbm-x__listw cpx-mz cpx-k2 cpx-t-well" }, [listBox]),
      CPX.el("div", { class: "cpx-sbm-x__foot" }, [refresh]),
    ]);
    const parent = o.parent && o.parent._w ? o.parent : undefined;
    const win = ui.window({ kind: "cpx-sb-mbx", title: t("sbm.xTitle"), width: 380, body, event: o.event, parent });
    function render(list) {
      listBox.textContent = "";
      rows = [];
      bar.el.hidden = true;
      if (!myId()) {
        listBox.appendChild(CPX.el("div", { class: "cpx-sbm-x__empty", text: t("sbm.xNoLogin") }));
        return;
      }
      note.hidden = !!(cache && cache.ticket);

      note.textContent = t("sbm.xNoTicket");
      if (!list.length) return listBox.appendChild(CPX.el("div", { class: "cpx-sbm-x__empty", text: t("sbm.xEmpty") }));
      const ex = excluded();
      for (const ch of list) {
        const tg = ui.toggle({
          checked: !ex.has(ch.id),
          label: ch.name || ch.login || ch.id,
          hint: chHint(ch),
          onChange: (v) => {
            const cur = excluded();
            if (v) cur.delete(ch.id);
            else cur.add(ch.id);
            saveExcluded(cur);
            count();
          },
        });
        tg._ch = ch;
        rows.push(tg);
        listBox.appendChild(tg);
      }
      listBox.appendChild(empty);
      bar.el.hidden = rows.length <= LONG_LIST;
      filter(bar.query());
      count();
    }
    function load(force) {
      listBox.textContent = "";
      listBox.appendChild(ui.skeleton({ lines: 3 }));
      return channels(force).then(render, () => render([]));
    }
    load(false);
    return win;
  }

  CPX.boot.add(
    "moderation:channels",
    () => {
      CPX.chat.on("attach", noteHere);
      CPX.chat.on("change", noteHere);
      CPX.bg.on("auth.stable", () => {
        cache = null;
      });
      if (CPX.chat.state) noteHere();
      CPX.card.on("banContext", (h, event) => {
        const u = h?.user;
        if (!u || !ID_RE.test(String(u.id || "")) || myId() === String(u.id)) return false;
        menu({
          target: { userId: String(u.id), login: u.login, displayName: u.displayName, reason: "" },
          askReason: true,
          event,
          owner: h.win,
        });
        return true;
      });
    },
    89,
  );
  CPX.diag.add("sharedbansMultiban", () => ({
    channels: cached().length,
    ticket: !!(cache && cache.ticket),
    queue: queue.length,
    running,
    stats: Object.assign({}, stats),
  }));
}
