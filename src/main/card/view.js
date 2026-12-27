import { setCardImage } from "./image.js";
export default function mainCardView(CPX) {
  const C = CPX.card;
  const log = C.log;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  const ID_RE = /^\d{1,20}$/;

  CPX.i18n.add({
    ru: {
      "card.label": "Карточка {name}",
      "card.created": "Создан {date}",
      "card.following": "Отслеживает с {date}",
      "card.notFollowing": "Не отслеживает канал",
      "card.followUnknown": "Нет информации",
      "card.followUnknownTip": "Кто отслеживает канал, Twitch показывает только модераторам и стримеру",
      "card.subTier": "Уровень {tier} — {months}",
      "card.subPrime": "Prime — {months}",
      "card.subGift": "Уровень {tier} (подарок) — {months}",
      "card.subWas": "Подписка была — {months}",
      "card.notSub": "Не подписан",
      "card.followers": "Фолловеров {n}",
      "card.none": "—",
      "card.months": ({ n }) => n + " " + CPX.i18n.plural(n, ["месяц", "месяца", "месяцев"]),
      "card.age.d": "{n} д.",
      "card.age.y": "{n} г.",
      "card.age.m": "{n} мес.",
      "card.missing": "Пользователь не найден — переименован или удалён",
      "card.missingOpen": "Открыть карточку Twitch",
      "card.more": "Ещё действия",
      "card.openTwitch": "Открыть карточку Twitch",
      "card.notifyOff": "Не уведомлять",
      "card.notifyOn": "Уведомлять снова",
      "card.notifyOffDone": "{name}: без звука и подсветки упоминаний",
      "card.notifyOnDone": "{name}: упоминания снова со звуком и подсветкой",
      "card.block": "Заблокировать",
      "card.unblock": "Разблокировать",
      "card.blockTitle": "Заблокировать {name}",
      "card.blockText":
        "Блокировка {name} имеет побочные последствия — например, отписку от канала.\n\nЗаблокировать {name}?",
      "card.modAdd": "Выдать модератора",
      "card.modRemove": "Снять модератора",
      "card.vipAdd": "Выдать VIP",
      "card.vipRemove": "Снять VIP",
      "card.roleConfirm.mod": "Сделать {name} модератором канала {channel}?",
      "card.roleConfirm.unmod": "Снять {name} с модераторов канала {channel}?",
      "card.roleConfirm.vip": "Выдать {name} VIP на канале {channel}?",
      "card.roleConfirm.unvip": "Снять VIP с {name} на канале {channel}?",
      "card.copy": "Скопировать {what}",
      "card.copied": "Скопировано: {what}",
      "card.noChat": "Чат канала не открыт — команда не отправлена",
      "card.mod": "Модерация",
      "card.warn": "Предупреждение",
      "card.warn.reason": "Причина",
      "card.warn.hint":
        "Причину увидят получатель и модераторы. До подтверждения на Twitch получатель не сможет писать в чат",
      "card.warn.send": "Предупредить",
      "card.bans": "баны",
      "card.timeouts": "муты",
      "card.ban": "Бан",
      "card.unban": "Снять бан",
      "card.banReason": "Причина (необязательно)",
      "card.banGo": "Забанить",
      "card.banCancel": "Отмена",
      "card.bannedWhy": "{name} забанен: «{r}»",
      "card.unbanTip": "Снять бан или мут",
      "card.timeoutAria": "Мут на {what}",
      "card.banned": "{name} забанен",
      "card.timedOut": "{name} — мут на {what}",
      "card.unbanned": "С {name} снят бан",
      "card.bstatBan": "Забанен здесь",
      "card.bstatTo": "В муте до {until}",
      "card.bstatNoReason": "без причины",
      "card.bstatQ": "«{r}»",
      "card.undo": "Отменить",
      "card.role.broadcaster": "Ведущий канала",
      "card.role.lead_moderator": "Ведущий модератор канала",
      "card.role.moderator": "Модератор канала",
      "card.role.vip": "VIP канала",
      "card.badgesAll": "Все значки",
      "card.badgesHide": "Свернуть значки",
      "card.avatarOpen": "Открыть канал",
      "card.avatarLink": "Открыть аватарку в браузере",
      "card.avatarCopy": "Скопировать ссылку на аватарку",
      "card.channelTab": "Открыть канал во вкладке",
      "card.stvProfile": "Открыть профиль 7TV",
      "card.live": "В эфире",
    },
    en: {
      "card.label": "{name}'s card",
      "card.created": "Created {date}",
      "card.following": "Following since {date}",
      "card.notFollowing": "Not following the channel",
      "card.followUnknown": "No information",
      "card.followUnknownTip": "Twitch shows who follows the channel only to moderators and the streamer",
      "card.subTier": "Tier {tier} — {months}",
      "card.subPrime": "Prime — {months}",
      "card.subGift": "Tier {tier} (gift) — {months}",
      "card.subWas": "Subscribed before — {months}",
      "card.notSub": "Not subscribed",
      "card.followers": "{n} followers",
      "card.none": "—",
      "card.months": ({ n }) => n + (n === 1 ? " month" : " months"),
      "card.age.d": "{n}d",
      "card.age.y": "{n}y",
      "card.age.m": "{n}mo",
      "card.missing": "User not found — renamed or deleted",
      "card.missingOpen": "Open Twitch card",
      "card.more": "More actions",
      "card.openTwitch": "Open Twitch card",
      "card.notifyOff": "Don't notify",
      "card.notifyOn": "Notify again",
      "card.notifyOffDone": "{name}: no sound or highlight for mentions",
      "card.notifyOnDone": "{name}: mentions have sound and highlight again",
      "card.block": "Block",
      "card.unblock": "Unblock",
      "card.blockTitle": "Block {name}",
      "card.blockText": "Blocking {name} has side effects — for example, unfollowing the channel.\n\nBlock {name}?",
      "card.modAdd": "Make moderator",
      "card.modRemove": "Remove moderator",
      "card.vipAdd": "Give VIP",
      "card.vipRemove": "Remove VIP",
      "card.roleConfirm.mod": "Make {name} a moderator of {channel}?",
      "card.roleConfirm.unmod": "Remove {name} from the moderators of {channel}?",
      "card.roleConfirm.vip": "Give {name} VIP in {channel}?",
      "card.roleConfirm.unvip": "Remove VIP from {name} in {channel}?",
      "card.copy": "Copy {what}",
      "card.copied": "Copied: {what}",
      "card.noChat": "The channel chat is not open — the command was not sent",
      "card.mod": "Moderation",
      "card.warn": "Warn user",
      "card.warn.reason": "Reason",
      "card.warn.hint":
        "The recipient and moderators will see the reason. The recipient can’t chat until they acknowledge the warning on Twitch.",
      "card.warn.send": "Warn",
      "card.bans": "bans",
      "card.timeouts": "timeouts",
      "card.ban": "Ban",
      "card.unban": "Unban",
      "card.banReason": "Reason (optional)",
      "card.banGo": "Ban",
      "card.banCancel": "Cancel",
      "card.bannedWhy": "{name} is banned: “{r}”",
      "card.unbanTip": "Remove ban or timeout",
      "card.timeoutAria": "Timeout for {what}",
      "card.banned": "{name} is banned",
      "card.timedOut": "{name} — timeout for {what}",
      "card.unbanned": "{name} is unbanned",
      "card.bstatBan": "Banned here",
      "card.bstatTo": "Timed out until {until}",
      "card.bstatNoReason": "without a reason",
      "card.bstatQ": "“{r}”",
      "card.undo": "Undo",
      "card.role.broadcaster": "Broadcaster",
      "card.role.lead_moderator": "Lead Moderator",
      "card.role.moderator": "Moderator",
      "card.role.vip": "VIP",
      "card.badgesAll": "All badges",
      "card.badgesHide": "Collapse badges",
      "card.avatarOpen": "Open channel",
      "card.avatarLink": "Open avatar in browser",
      "card.avatarCopy": "Copy avatar link",
      "card.channelTab": "Open channel in a tab",
      "card.stvProfile": "Open 7TV profile",
      "card.live": "Live",
    },
  });

  const el = CPX.el;
  const cls = (...a) => a.filter(Boolean).join(" ");
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (ms) => {
    const d = new Date(ms);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };

  function diff(from, to) {
    const a = new Date(from);
    const b = new Date(to);
    let y = b.getFullYear() - a.getFullYear();
    let m = b.getMonth() - a.getMonth();
    let d = b.getDate() - a.getDate();
    if (d < 0) {
      m--;
      d += new Date(b.getFullYear(), b.getMonth(), 0).getDate();
    }
    if (m < 0) {
      y--;
      m += 12;
    }
    return { y: Math.max(0, y), m: Math.max(0, m), d: Math.max(0, d) };
  }

  function shortAge(ms) {
    const x = diff(ms, Date.now());
    if (!x.y && !x.m) return CPX.t("card.age.d", { n: x.d });
    return [x.y && CPX.t("card.age.y", { n: x.y }), x.m && CPX.t("card.age.m", { n: x.m })].filter(Boolean).join(" ");
  }
  let nf = null;
  const num = (n) => {
    try {
      if (!nf || nf.lang !== CPX.i18n.lang)
        nf = { lang: CPX.i18n.lang, f: new Intl.NumberFormat(CPX.i18n.lang === "ru" ? "ru-RU" : "en-US") };
      return nf.f.format(n);
    } catch (_) {
      return String(n);
    }
  };
  function copy(text) {
    const done = () => CPX.ui.toast.ok(CPX.t("card.copied", { what: text }));
    try {
      navigator.clipboard.writeText(String(text)).then(done, () => fallbackCopy(text) && done());
    } catch (_) {
      if (fallbackCopy(text)) done();
    }
  }
  function fallbackCopy(text) {
    const ta = el("textarea", { style: { position: "fixed", left: "-9999px", top: "0" } });
    ta.value = String(text);
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    ta.remove();
    return ok;
  }
  function openUrl(url) {
    try {
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (_) {}
  }

  function sendCommand(text) {
    const ctl = CPX.chat.controller();
    const api = ctl && ctl.props && ctl.props.chatConnectionAPI;
    if (!api || typeof api.sendMessage !== "function") return false;
    try {
      api.sendMessage(String(text));
      return true;
    } catch (e) {
      CPX.report("card:command", e);
      return false;
    }
  }

  const imgSet = (img, urls) => setCardImage(img, urls, CPX.safe.imgUrl);
  let iconsReady = false;
  function ensureIcons() {
    if (iconsReady) return;
    iconsReady = true;
    CPX.ui.addIcon(
      "cardHeart",
      "M10 16.2s-6.2-3.8-6.2-8.2A3.3 3.3 0 0 1 10 6.2a3.3 3.3 0 0 1 6.2 1.8c0 4.4-6.2 8.2-6.2 8.2z",
    );
    CPX.ui.addIcon("cardStar", "M10 3.4l2 4.3 4.6.6-3.4 3.2.9 4.6L10 13.8l-4.1 2.3.9-4.6-3.4-3.2 4.6-.6z");
  }

  const ROLE_ORDER = ["broadcaster", "lead_moderator", "moderator", "vip"];
  const ROLE_SETS = new Set(["broadcaster", "lead_moderator", "moderator"]);

  C._openImpl = function (o) {
    const login = String(o.login || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    if (!LOGIN_RE.test(login)) return null;
    const st = CPX.chat.state || {};
    const channelId = String(o.channelId || st.channelId || "");
    const channelLogin = String(o.channelLogin || (channelId === st.channelId ? st.login : "") || "").toLowerCase();

    for (const x of C._handles) {
      if (x.isOpen && !x.win.pinned && x.login === login && x.channelId === channelId) {
        x.win.focus();
        return x;
      }
    }
    ensureIcons();
    const K = CPX.listKit;
    const me = K.me();
    const self = !!(me && (me.login === login || (o.id && me.id === String(o.id))));
    const uid = CPX.uid();
    const ev = new CPX.Emitter();
    const S = {
      login,
      id: ID_RE.test(String(o.id || "")) ? String(o.id) : "",
      displayName: String(o.displayName || login),
      profile: null,
      role: null,
      closed: false,
      badgesOpen: false,
      timers: [],
      offs: [],
    };
    const later = (fn, ms) => S.timers.push(setTimeout(CPX.guard("card:timer", fn), ms));

    const bnTw = el("img", { class: "cpx-card__bnimg", alt: "", decoding: "async", draggable: "false" });
    const pinBox = el("span", { class: "cpx-card__corner cpx-card__corner--r" });
    const banner = el("div", { class: "cpx-card__banner cpx-mz cpx-k2 cpx-t-raised" }, [bnTw, pinBox]);

    const avLetter = el("span", {
      class: "cpx-card__avletter",
      text: (S.displayName || login).slice(0, 1).toUpperCase(),
    });
    const avImg = el("img", { class: "cpx-card__avimg", alt: "", decoding: "async", draggable: "false", hidden: true });
    const avCircle = el("button", { class: "cpx-card__av", type: "button", "aria-label": CPX.t("card.avatarOpen") }, [
      avLetter,
      avImg,
    ]);
    const avBox = el("div", { class: "cpx-card__avbox" }, [avCircle]);

    const roleImg = el("img", {
      class: "cpx-card__role",
      alt: "",
      decoding: "async",
      draggable: "false",
      hidden: true,
    });
    const nameSlot = el("slot", { name: "cpx-card-" + uid + "-name" });
    const name2 = el("div", { class: "cpx-card__name2", hidden: true });
    const nrow = el("div", { class: "cpx-card__nrow" }, [
      roleImg,
      el("span", { class: "cpx-card__nslot" }, [nameSlot]),
    ]);
    const kebab = CPX.ui.iconButton({
      icon: "kebab",
      label: CPX.t("card.more"),
      tip: false,
      className: "cpx-card__kebab",
      onClick: (e) => showMenu(e),
    });
    const names = el("div", { class: "cpx-card__names" }, [nrow, name2]);
    const head = el("div", { class: "cpx-card__head" }, [avBox, names, kebab]);

    const badgesRow = el("div", { class: "cpx-card__badges cpx-card__badges--loading" });
    const badgesWrap = el("div", { class: "cpx-card-cc cpx-card-cc--open" }, [
      el("div", { class: "cpx-card-cc__in" }, [badgesRow]),
    ]);
    for (let i = 0; i < 4; i++) badgesRow.appendChild(el("span", { class: "cpx-card__btile cpx-card__shim" }));

    function infoRow(icon) {
      const text = el("span", { class: "cpx-card__itext" });
      const sk = el("span", { class: "cpx-card__isk cpx-card__shim" });
      const row = el("div", { class: "cpx-card__irow cpx-card__irow--loading" }, [CPX.ui.icon(icon, 15), sk, text]);
      return {
        row,
        set(main, extra, tip) {
          row.classList.remove("cpx-card__irow--loading");
          row.title = tip || "";
          text.textContent = "";
          text.classList.toggle("cpx-card__itext--none", !main);
          text.appendChild(document.createTextNode(main || CPX.t("card.none")));
          if (extra) text.appendChild(el("span", { class: "cpx-card__iextra", text: " · " + extra }));
        },
      };
    }
    const iCreated = infoRow("calendar");
    const iFollow = infoRow("cardHeart");
    const iSub = infoRow("cardStar");
    const iFollowers = infoRow("user");
    const info = el("div", { class: "cpx-card__info" }, [iCreated.row, iFollow.row, iSub.row, iFollowers.row]);

    const otherRoles = C.roleRow(S, info, channelId);

    const missing = el("div", { class: "cpx-card-cc" }, [
      el("div", { class: "cpx-card-cc__in" }, [
        el("div", { class: "cpx-card__missing cpx-mz cpx-k1 cpx-t-well" }, [
          el("span", { text: CPX.t("card.missing") }),
          CPX.ui.button({
            label: CPX.t("card.missingOpen"),
            kind: "ghost",
            size: "sm",
            icon: "external",
            onClick: () => openNative(),
          }),
        ]),
      ]),
    ]);

    const cBans = el("span", { class: "cpx-card__cnum cpx-card__cnum--ban" });
    const cTo = el("span", { class: "cpx-card__cnum cpx-card__cnum--to" });
    const counts = el("span", { class: "cpx-card__counts", hidden: true }, [
      el("span", {}, [CPX.t("card.bans") + " ", cBans]),
      el("span", {}, [CPX.t("card.timeouts") + " ", cTo]),
    ]);

    const banBtn = CPX.ui.button({
      label: CPX.t("card.ban"),
      kind: "danger-soft",
      full: true,
      className: "cpx-card__mbtn",
      onClick: () => (CPX.settings.get("card.banReason") !== false ? askBan() : act("ban")),
    });
    const unbanBtn = CPX.ui.button({
      label: CPX.t("card.unban"),
      kind: "ok",
      full: true,
      className: "cpx-card__mbtn",
      tip: CPX.t("card.unbanTip"),
      onClick: () => act("unban"),
    });
    banBtn.addEventListener("contextmenu", (e) => {
      if (C._banContext(h, e)) e.preventDefault();
    });
    const ladder = el("div", { class: "cpx-card__ladder" });

    const bstat = el("div", { class: "cpx-card__bstat cpx-mz cpx-k1", hidden: true });
    const modRow = el("div", { class: "cpx-card__mrow" }, [banBtn, unbanBtn]);
    const warning = C.warning(S, channelId, channelLogin, canModHere);
    const modPanel = el("div", { class: "cpx-card__mod cpx-mz cpx-k2 cpx-t-well" }, [
      el("div", { class: "cpx-card__mhead" }, [
        el("span", { class: "cpx-card__mtitle", text: CPX.t("card.mod") }),
        counts,
      ]),
      bstat,
      modRow,
      ladder,
    ]);
    const modWrap = el("div", { class: "cpx-card-cc" }, [el("div", { class: "cpx-card-cc__in" }, [modPanel])]);

    const left = el("div", { class: "cpx-card__left" }, [banner, head, badgesWrap, info, missing, modWrap]);

    const expander = el(
      "button",
      {
        class: "cpx-card__expand",
        type: "button",
        "aria-label": CPX.t("card.showFeed"),
        "data-cpx-tip": CPX.t("card.showFeed"),
      },
      [CPX.ui.icon("chevronRight", 14)],
    );
    const feedSlot = el("slot", { name: "cpx-card-" + uid + "-feed" });
    const fhead = el("div", { class: "cpx-card__fhead" }, [
      el("span", { class: "cpx-card__ftitle", text: CPX.t("card.feedTitle") }),
      el("span", { class: "cpx-card__fchan", text: channelLogin ? "#" + channelLogin : "" }),
    ]);

    const fbody = el("div", { class: "cpx-card__fbody cpx-mz cpx-k2 cpx-t-well" }, [
      el("div", { class: "cpx-card__fslot" }, [feedSlot]),
    ]);
    const right = el("div", { class: "cpx-card__right" }, [
      expander,
      el("div", { class: "cpx-card__fwrap" }, [fhead, fbody]),
    ]);

    const card = el("div", { class: cls("cpx-card", "cpx-card--loading", self && "cpx-card--self") }, [left, right]);

    const win = CPX.ui.window({
      kind: "card",
      header: false,
      bare: true,
      dragAnywhere: true,
      className: "cpx-card-win",
      body: card,
      event: o.event,
      at: o.at,
      anchor: o.anchor,
      parent: o.parent,
      overModal: o.overModal,
      label: CPX.t("card.label", { name: S.displayName }),
      onClose: () => destroy(),
    });
    const pinBtn = win.pinButton();
    pinBtn.classList.add("cpx-card__pin", "cpx-ibtn--bare");

    const closeBtn = CPX.ui.iconButton({
      icon: "close",
      label: CPX.t("ui.close"),
      tip: false,
      className: "cpx-card__x cpx-ibtn--bare",
      onClick: () => win.close(),
    });
    pinBox.append(pinBtn, closeBtn);

    const shadowRoot = win.el.getRootNode();
    const host = shadowRoot && shadowRoot.host;
    const nameEl = el("span", { class: "cpx-cname" });
    const lightName = el("span", { class: "cpx-own cpx-clight cpx-clight--name", slot: "cpx-card-" + uid + "-name" }, [
      nameEl,
    ]);
    const lightFeed = el("div", { class: "cpx-own cpx-clight cpx-clight--feed", slot: "cpx-card-" + uid + "-feed" });
    for (const n of [lightName, lightFeed]) {
      n.addEventListener("mouseover", (e) => e.stopPropagation());
      n.addEventListener("mouseout", (e) => e.stopPropagation());
    }

    for (const n of [lightFeed, lightName, name2]) n.addEventListener("pointerdown", (e) => e.stopPropagation());
    if (host) host.append(lightName, lightFeed);

    const h = {
      login,
      channelId,
      channelLogin,
      win,
      get user() {
        return S.id ? { id: S.id, login: S.login, displayName: S.displayName } : null;
      },
      get isOpen() {
        return !S.closed;
      },
      get self() {
        return self;
      },
      on: (n, fn) => ev.on(n, fn),
      close: () => win.close(),
      _ev: ev,
      _S: S,
    };
    C._handles.add(h);

    function setNames() {
      const dn = S.displayName || S.login;
      const same = dn.toLowerCase() === S.login;
      const person = CPX.people.find(S);
      nameEl.textContent = person?.alias || (same ? dn : S.login);
      nameEl.style.color = person?.color || "";
      name2.hidden = same && !person?.alias;
      name2.textContent = person?.alias ? "@" + S.login : same ? "" : dn;
      fitName();
    }

    function fitName() {
      requestAnimationFrame(() => {
        if (S.closed || !names.isConnected) return;
        const avail = names.clientWidth - (roleImg.hidden ? 0 : 27);
        if (avail <= 0) return;
        let size = 25;
        nameEl.style.fontSize = size + "px";
        while (size > 13 && nameEl.scrollWidth > avail) nameEl.style.fontSize = --size + "px";
        let s2 = 15;
        name2.style.fontSize = s2 + "px";
        while (!name2.hidden && s2 > 10 && name2.scrollWidth > names.clientWidth) name2.style.fontSize = --s2 + "px";
      });
    }

    const roleOver = {};
    const overridden = (set) => (set === "lead_moderator" ? roleOver.moderator === false : roleOver[set] === false);
    function setRole() {
      const disp = (S.profile && S.profile.display) || [];
      const sets = new Map(disp.map((b) => [b.set, b]));

      const liveBadges = lastLiveBadges();
      for (const s in liveBadges) if (!sets.has(s)) sets.set(s, { set: s, version: liveBadges[s] });
      for (const s of [...sets.keys()]) if (overridden(s)) sets.delete(s);
      for (const s of ["moderator", "vip"])
        if (roleOver[s] === true && !sets.has(s)) sets.set(s, { set: s, version: "1" });
      const isMod = roleOver.moderator !== undefined ? roleOver.moderator : !!(S.profile && S.profile.isModerator);
      let role = null;
      for (const r of ROLE_ORDER)
        if (sets.has(r)) {
          role = r;
          break;
        }
      if (!role && channelLogin && S.login === channelLogin) role = "broadcaster";
      if (!role && isMod) role = "moderator";
      S.role = role;
      S.vip = sets.has("vip");
      S.mod = role === "moderator" || role === "lead_moderator" || isMod;
      let b = role && sets.get(role);
      if (role && (!b || !b.u)) {
        const tw = K.badge(role, (b && b.version) || "1");
        b = tw ? { u: { 1: tw.image1x, 2: tw.image2x, 4: tw.image4x }, title: tw.title } : null;
      }
      if (role && b && b.u && imgSet(roleImg, b.u)) {
        roleImg.hidden = false;
        roleImg.dataset.cpxTip = CPX.t("card.role." + role);
      } else roleImg.hidden = true;
      fitName();
    }
    function lastLiveBadges() {
      const list = C._live.list(channelId, S.id, S.login);
      for (let i = list.length - 1; i >= 0; i--)
        if (list[i].kind === "msg" && list[i].m && list[i].m.badges) return list[i].m.badges;
      return {};
    }

    function badgeTile(b) {
      const img = el("img", { class: "cpx-card__btile", alt: b.title || "", decoding: "async", draggable: "false" });
      if (!imgSet(img, b.u)) return null;

      img._cpxBadge = b;
      if (b.color) {
        img.style.backgroundColor = b.color;
        img.classList.add("cpx-card__btile--colored");
      }
      return img;
    }
    function collectBadges() {
      const out = [];
      const seen = new Set();
      const add = (b, key) => {
        if (!b || seen.has(key)) return;
        seen.add(key);
        out.push(b);
      };
      const p = S.profile;
      const twBadge = (s, v) => {
        const tw = K.badge(s, v);
        return tw
          ? { set: s, version: String(v), title: tw.title || s, u: { 1: tw.image1x, 2: tw.image2x, 4: tw.image4x } }
          : null;
      };
      for (const b of (p && p.display) || []) if (!overridden(b.set)) add(b, "tw:" + b.set + "/" + b.version);
      for (const b of (p && p.earned) || []) if (!overridden(b.set)) add(b, "tw:" + b.set + "/" + b.version);
      const lb = lastLiveBadges();
      for (const s in lb) if (!overridden(s)) add(twBadge(s, lb[s]), "tw:" + s + "/" + lb[s]);
      for (const s of ["moderator", "vip"])
        if (roleOver[s] === true && !out.some((b) => b.set === s)) add(twBadge(s, "1"), "tw:" + s + "/1");

      const c = S.id ? CPX.cosm.user(S.id, channelId) : null;
      if (c) {
        const on = (k) => CPX.settings.get(k) === true;
        const rank = (k) => (/^ffz/.test(k) ? 0 : /^bttv/.test(k) ? 1 : 3);
        const setting = (k) =>
          /^ffzap/.test(k)
            ? "emotes.badges.ffzap"
            : /^ffz/.test(k)
              ? "emotes.badges.ffz"
              : /^bttv/.test(k)
                ? "emotes.badges.bttv"
                : "";
        const xs = (c.x || []).filter((k) => on(setting(k))).sort((a, b) => rank(a) - rank(b));
        const tail = [];
        for (const k of xs) {
          const d = CPX.cosm.xdef(k);
          if (!d || !d.u) continue;
          const b = { set: "x", title: d.title || "", u: d.u, color: CPX.safe.hex(d.color || "").slice(0, 7) };
          if (rank(k) === 3) tail.push([b, k]);
          else add(b, k);
        }
        if (c.b && CPX.settings.get("emotes.badges.stv") !== false) {
          const d = CPX.cosm.badge7(c.b);
          if (d && d.u) add({ set: "7tv", title: d.title || "", u: d.u }, "7tv:" + c.b);
        }
        for (const [b, k] of tail) add(b, k);
      }
      return out;
    }
    function layoutBadges() {
      if (S.closed) return;
      const all = collectBadges().filter((b) => !ROLE_SETS.has(b.set) || S.badgesOpen);
      badgesRow.textContent = "";
      badgesRow.classList.remove("cpx-card__badges--loading");
      badgesRow.classList.toggle("cpx-card__badges--open", S.badgesOpen);
      const tiles = all.map(badgeTile).filter(Boolean);
      toggleCC(badgesWrap, tiles.length > 0);
      if (!tiles.length) return;
      if (S.badgesOpen) {
        for (const t of tiles) badgesRow.appendChild(t);
        const x = CPX.ui.iconButton({
          icon: "close",
          label: CPX.t("card.badgesHide"),
          tip: false,
          size: "sm",
          className: "cpx-card__bx",
          onClick: () => ((S.badgesOpen = false), layoutBadges()),
        });
        badgesRow.appendChild(x);
        return;
      }

      const width = badgesRow.clientWidth || 368;
      const fit = Math.floor((width + 4) / 22);
      if (tiles.length <= fit) {
        for (const t of tiles) badgesRow.appendChild(t);
        return;
      }
      const chip = el("button", {
        class: "cpx-card__bchip cpx-mz cpx-mzb cpx-k1 cpx-t-raised",
        type: "button",
        text: String(tiles.length),
        "data-cpx-tip": CPX.t("card.badgesAll"),
      });
      chip.addEventListener("click", () => ((S.badgesOpen = true), layoutBadges()));

      const chipTiles = Math.ceil((10 + 7 * String(tiles.length).length + 4) / 22);
      for (const t of tiles.slice(0, Math.max(0, fit - chipTiles))) badgesRow.appendChild(t);
      badgesRow.appendChild(chip);
    }

    let hoverPop = null;
    function hoverable(box, sel, build) {
      box.addEventListener("mouseover", (e) => {
        const t = e.target instanceof Element ? e.target.closest(sel) : null;
        if (!t || (hoverPop?.open && hoverPop._for === t)) return;
        const content = build(t);
        if (!content) return;
        if (hoverPop) hoverPop.close();
        CPX.ui.tip.hide();
        hoverPop = CPX.ui.popover({
          anchor: t,
          content,
          side: "top",
          arrow: true,
          owner: win,
          kind: "card-hover",
          focus: false,
          closeOnEsc: false,
          className: "cpx-card__bpop",
        });
        hoverPop._for = t;
      });
      box.addEventListener("mouseout", (e) => {
        if (!hoverPop) return;
        const to = e.relatedTarget;
        if (to && hoverPop._for && hoverPop._for.contains(to)) return;
        hoverPop.close();
        hoverPop = null;
      });
    }
    hoverable(badgesRow, ".cpx-card__btile", (t) => {
      const b = t._cpxBadge;
      if (!b) return null;
      const big = el("img", { class: "cpx-card__bbig", alt: "", decoding: "async" });
      imgSet(big, b.u);
      if (b.color) big.style.backgroundColor = b.color;
      const kids = [big, el("div", { class: "cpx-card__btitle", text: b.title || "" })];
      if (b.description && b.description !== b.title)
        kids.push(el("div", { class: "cpx-card__bdesc", text: b.description }));
      return el("div", { class: "cpx-card__bprev" }, kids);
    });

    function setInfo(p) {
      const u = p.user;
      if (u.createdAt) iCreated.set(CPX.t("card.created", { date: ymd(u.createdAt) }), shortAge(u.createdAt));
      else iCreated.set("");
      const r = p.rel;
      if (r && r.followedAt) iFollow.set(CPX.t("card.following", { date: ymd(r.followedAt) }), shortAge(r.followedAt));
      else if (r && (p.canModLogs || self || (me && me.id && me.id === channelId)))
        iFollow.set(CPX.t("card.notFollowing"));
      else if (r) iFollow.set(CPX.t("card.followUnknown"), "", CPX.t("card.followUnknownTip"));
      else iFollow.set("");
      if (r && r.tier) {
        const months = CPX.t("card.months", { n: Math.max(1, r.months) });
        const tier = String(Math.max(1, Math.round(Number(r.tier) / 1000) || 1));
        iSub.set(
          r.prime
            ? CPX.t("card.subPrime", { months })
            : r.gift
              ? CPX.t("card.subGift", { tier, months })
              : CPX.t("card.subTier", { tier, months }),
        );
      } else if (r && r.months > 0) iSub.set(CPX.t("card.subWas", { months: CPX.t("card.months", { n: r.months }) }));
      else if (r) iSub.set(CPX.t("card.notSub"));
      else iSub.set("");
    }

    const AV_RANK = { stv: 2, tw: 1 };
    let avRank = 0;
    function offerAvatar(kind, url) {
      const src = CPX.safe.imgUrl(url);
      if (!src || AV_RANK[kind] <= avRank || S.closed) return;
      const probe = new Image();
      probe.decoding = "async";
      const show = (final) => {
        if (S.closed || AV_RANK[kind] <= avRank) return;
        avRank = AV_RANK[kind];
        avImg.src = final;
        avImg.hidden = false;
        avCircle.classList.add("cpx-card__av--img");
        S.avatarUrl = url;
      };
      if (kind === "stv" && CPX.imgRoute && CPX.imgRoute.preload(src, (f) => f && show(f))) return;
      probeImg(probe, src, show);
    }

    function probeImg(probe, src, cb) {
      probe.onload = () => probe.naturalWidth > 0 && cb(src);
      probe.src = src;
    }

    function offerBanner(url) {
      const src = CPX.safe.imgUrl(url);
      if (!src) return;
      const img = bnTw;
      const probe = new Image();
      probe.decoding = "async";
      probeImg(probe, src, (final) => {
        if (S.closed) return;
        img.src = final;
        img.classList.add("cpx-on");
        banner.classList.add("cpx-card__banner--img");
      });
    }

    function canModHere() {
      if (self || S.missing) return false;
      const cur = CPX.chat.state;
      if (!cur || cur.channelId !== channelId) return false;
      if (CPX.mod && typeof CPX.mod.canModerate === "function") return CPX.mod.canModerate();
      const r = cur.roles || {};
      return !!(r.mod || r.broadcaster);
    }
    function ladderPairs() {
      if (CPX.mod && typeof CPX.mod.timeouts === "function") return CPX.mod.timeouts();
      const v = CPX.settings.get("mod.timeouts");
      return Array.isArray(v) && v.length
        ? v
        : [
            ["s", 1],
            ["s", 30],
            ["m", 1],
            ["m", 5],
            ["m", 30],
            ["h", 1],
            ["d", 1],
            ["w", 1],
          ];
    }
    const UNIT = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
    const UNIT_RU = { s: "с", m: "м", h: "ч", d: "д", w: "н" };
    const fmtShort = (sec) => (CPX.mod && CPX.mod.formatDuration ? CPX.mod.formatDuration(sec) : fmtOwn(sec));
    function fmtOwn(sec) {
      for (const u of ["w", "d", "h", "m"])
        if (sec >= UNIT[u] && sec % UNIT[u] === 0) return sec / UNIT[u] + (CPX.i18n.lang === "ru" ? UNIT_RU[u] : u);
      return sec + (CPX.i18n.lang === "ru" ? "с" : "s");
    }
    const fmtWords = (sec) => (CPX.mod && CPX.mod.durationWords ? CPX.mod.durationWords(sec) : fmtOwn(sec));
    function buildLadder() {
      ladder.textContent = "";
      for (const p of ladderPairs()) {
        const sec = (UNIT[String(p[0])] || 1) * (Number(p[1]) || 0);
        if (!sec) continue;
        ladder.appendChild(
          CPX.ui.button({
            label: fmtShort(sec),
            kind: "secondary",
            size: "sm",
            className: "cpx-card__lbtn",
            ariaLabel: CPX.t("card.timeoutAria", { what: fmtWords(sec) }),
            onClick: () => act("timeout", sec),
          }),
        );
      }
    }

    const BAN_Q =
      "query CpxCardBanStatus($channelID: ID!, $userID: ID!) { chatRoomBanStatus(channelID: $channelID, userID: $userID) { " +
      "createdAt expiresAt isPermanent reason moderator { id login displayName } } }";
    let banSeq = 0;
    let banT = 0;

    function fmtWhen(ms, withTime) {
      const d = new Date(ms);
      const z = (n) => String(n).padStart(2, "0");
      let s = z(d.getDate()) + "." + z(d.getMonth() + 1);
      if (!withTime || d.getFullYear() !== new Date().getFullYear()) s += "." + d.getFullYear();
      return withTime ? s + " " + z(d.getHours()) + ":" + z(d.getMinutes()) : s;
    }
    function renderBan(b) {
      clearTimeout(banT);

      const until = b && !b.isPermanent ? CPX.clock.toLocal(Date.parse(b.expiresAt || "") || 0) : 0;
      if (!b || (!b.isPermanent && until <= Date.now())) {
        bstat.hidden = true;
        bstat.textContent = "";
        return;
      }
      const reason = String(b.reason || "").trim();
      const m = b.moderator || null;
      const mod = m ? String(m.displayName || m.login || "") : "";
      let text = b.isPermanent ? CPX.t("card.bstatBan") : CPX.t("card.bstatTo", { until: fmtWhen(until, true) });
      text += reason ? ": " + CPX.t("card.bstatQ", { r: reason }) : " " + CPX.t("card.bstatNoReason");
      if (mod) text += " · " + mod;
      const at = Date.parse(b.createdAt || "") || 0;
      if (b.isPermanent && at) text += " · " + fmtWhen(at, false);
      bstat.textContent = text;
      bstat.classList.toggle("cpx-card__bstat--to", !b.isPermanent);
      bstat.hidden = false;

      if (until && until - Date.now() < 86400000)
        banT = setTimeout(() => !S.closed && renderBan(null), until - Date.now() + 500);
    }
    async function loadBan() {
      if (!canModHere() || !S.id || !ID_RE.test(String(channelId || ""))) return renderBan(null);
      const my = ++banSeq;
      let b;
      try {
        const d = await CPX.gql.query(BAN_Q, { channelID: channelId, userID: S.id }, { timeout: 12000 });
        b = (d && d.chatRoomBanStatus) || null;
      } catch (e) {
        log.debug("карточка: статус бана не получен", e && e.message);
        return;
      }
      if (S.closed || my !== banSeq) return;
      renderBan(b);
    }
    S.offs.push(() => clearTimeout(banT));

    function syncModPanel() {
      const on = canModHere();
      warning.check();
      toggleCC(modWrap, on);
      if (on && !ladder.childElementCount) buildLadder();
      if (on && S.id && !S.banAsked) {
        S.banAsked = true;
        loadBan();
      } else if (!on) {
        S.banAsked = false;
        renderBan(null);
      }
      if (on && S.id && !S.countsAsked && S.profile && S.profile.canModLogs) {
        S.countsAsked = true;
        C._data
          .modCounts(channelId, S.id)
          .then((c) => {
            if (S.closed || !c) return;
            const f = (x) => (x.more ? "99+" : String(x.n));
            cBans.textContent = f(c.bans);
            cTo.textContent = f(c.timeouts);
            counts.hidden = false;
          })
          .catch(() => {});
      }
    }
    const who = () => (S.id ? { login: S.login, id: S.id } : { login: S.login });

    const twDur = (sec) => {
      let out = "";
      for (const [u, k] of [
        ["d", 86400],
        ["h", 3600],
        ["m", 60],
        ["s", 1],
      ])
        if (sec >= k) ((out += Math.floor(sec / k) + u), (sec %= k));
      return out || "1s";
    };
    async function modCall(kind, sec, reason) {
      if (CPX.mod && typeof CPX.mod[kind] === "function") {
        if (kind === "ban") return CPX.mod.ban(channelId, who(), { reason });
        return kind === "timeout" ? CPX.mod.timeout(channelId, who(), sec) : CPX.mod[kind](channelId, who());
      }

      try {
        if (kind === "unban") {
          const d = await CPX.gql.mutate(
            "mutation CpxCardUnban($input: UnbanUserFromChatRoomInput!) { unbanUserFromChatRoom(input: $input) { ban { bannedUser { id login } } error { code } } }",
            { input: { channelID: channelId, bannedUserLogin: S.login } },
          );
          const err = d && d.unbanUserFromChatRoom && d.unbanUserFromChatRoom.error;
          return err ? { ok: false, message: CPX.t("gql.err.mutation", { msg: err.code }) } : { ok: true };
        }
        const d = await CPX.gql.mutate(
          "mutation CpxCardBan($input: BanUserFromChatRoomInput!) { banUserFromChatRoom(input: $input) { ban { bannedUser { id login } expiresAt isPermanent } error { code } } }",
          {
            input: Object.assign(
              { channelID: channelId, bannedUserLogin: S.login, expiresIn: kind === "timeout" ? twDur(sec) : null },
              reason ? { reason } : {},
            ),
          },
        );
        const err = d && d.banUserFromChatRoom && d.banUserFromChatRoom.error;
        return err ? { ok: false, message: CPX.t("gql.err.mutation", { msg: err.code }) } : { ok: true };
      } catch (e) {
        return { ok: false, message: CPX.gql.describe(e) };
      }
    }

    let banPop = null;
    function askBan() {
      if (banPop && banPop.open) return banPop.close();
      const go = () => {
        const reason = String(field.value || "")
          .trim()
          .slice(0, 500);
        if (banPop) banPop.close();
        act("ban", 0, reason);
      };
      const field = CPX.ui.input({
        label: CPX.t("card.banReason"),
        maxLength: 500,
        className: "cpx-card__breason",
        onEnter: go,
      });
      const row = el("div", { class: "cpx-card__bask-row" }, [
        CPX.ui.button({ label: CPX.t("card.banGo"), kind: "danger", icon: "ban", full: true, onClick: go }),
        CPX.ui.button({
          label: CPX.t("card.banCancel"),
          kind: "ghost",
          full: true,
          onClick: () => banPop && banPop.close(),
        }),
      ]);

      banPop = CPX.ui.popover({
        anchor: banBtn,
        trigger: banBtn,
        owner: win,
        kind: "card-ban",
        side: "bottom",
        width: 260,
        focus: true,
        label: CPX.t("card.ban"),
        content: el("div", { class: "cpx-card__bask" }, [field, row]),
        onClose: () => (banPop = null),
      });
    }
    async function act(kind, sec, reason) {
      const r = await modCall(kind, sec, reason);
      const name = S.displayName || S.login;
      if (!r || !r.ok) {
        if (r && r.info) {
          CPX.ui.toast(r.message);
          setTimeout(() => !S.closed && loadBan(), 700);
        } else CPX.ui.toast.error((r && r.message) || CPX.t("gql.err.network"));
        return;
      }

      if (r.via === "chat") {
        CPX.ui.toast(CPX.t("card.sentToChat"));
        return;
      }
      setTimeout(() => !S.closed && loadBan(), 700);
      if (kind === "unban") CPX.ui.toast.ok(CPX.t("card.unbanned", { name }));
      else
        CPX.ui.toast({
          text:
            kind === "ban"
              ? reason
                ? CPX.t("card.bannedWhy", { name, r: reason.length > 80 ? reason.slice(0, 79) + "…" : reason })
                : CPX.t("card.banned", { name })
              : CPX.t("card.timedOut", { name, what: fmtWords(sec) }),
          kind: "ok",
          action: { label: CPX.t("card.undo"), onClick: () => act("unban") },
        });
    }

    function roleAction(kind) {
      const name = S.displayName || S.login;
      const text = CPX.t("card.roleConfirm." + kind, { name, channel: channelLogin || "" });
      CPX.ui
        .confirm({
          title: text,
          text: "",
          ok: CPX.t("card." + { mod: "modAdd", unmod: "modRemove", vip: "vipAdd", unvip: "vipRemove" }[kind]),
          danger: kind === "unmod" || kind === "unvip",
        })
        .then(async (yes) => {
          if (!yes) return;
          let r;
          if (CPX.input && typeof CPX.input[kind] === "function") r = await CPX.input[kind](who(), { channelId });
          else r = { ok: sendCommand("/" + kind + " " + S.login), message: CPX.t("card.noChat") };
          if (r && r.ok) {
            if (r.message) CPX.ui.toast.ok(r.message);

            C._data.forget(S.login, channelId);
            roleOver[kind === "vip" || kind === "unvip" ? "vip" : "moderator"] = kind === "vip" || kind === "mod";
            if (S.closed) return;
            setRole();
            if (CPX.input && typeof CPX.input[kind] === "function") otherRoles.changed(kind);
            if (S.profile || S.id) layoutBadges();
          } else CPX.ui.toast.error((r && r.message) || CPX.t("card.noChat"));
        });
    }
    function blockAction(blocked) {
      const name = S.displayName || S.login;

      const run = () => {
        if (!sendCommand((blocked ? "/unblock " : "/block ") + S.login))
          return CPX.ui.toast.error(CPX.t("card.noChat"));
        S.blocked = !blocked;
        CPX.ui.toast(CPX.t("card.sentToChat"));
      };
      if (blocked) return run();
      CPX.ui
        .confirm({
          title: CPX.t("card.blockTitle", { name }),
          text: CPX.t("card.blockText", { name }),
          ok: CPX.t("card.block"),
          danger: true,
        })
        .then((yes) => yes && run());
    }
    function openNative() {
      const ok =
        CPX.list &&
        CPX.list.openTwitchCard &&
        CPX.list.openTwitchCard(S.login, { messageId: o.messageId || "", anchor: avCircle });
      if (!ok && channelLogin) openUrl("https://www.twitch.tv/popout/" + channelLogin + "/viewercard/" + S.login);
      if (!win.pinned) win.close();
    }
    async function showMenu(e) {
      const loggedIn = !!(CPX.chat.state && CPX.chat.state.loggedIn);
      const items = [{ label: CPX.t("card.openTwitch"), icon: "external", onClick: openNative }];
      if (loggedIn && !self) {
        if (S.blocked === undefined && S.id) S.blocked = await C._data.blocked(S.id).catch(() => null);
        items.push(
          { type: "separator" },
          {
            label: CPX.t(S.blocked ? "card.unblock" : "card.block"),
            icon: "ban",
            danger: !S.blocked,
            onClick: () => blockAction(!!S.blocked),
          },
        );
      }

      if (S.id) items.push({ label: CPX.people.title(), icon: "pencil", onClick: () => CPX.people.edit(S) });
      if (!self && CPX.mentions && (S.id || S.login)) {
        const mu = { id: S.id, login: S.login };
        const muted = CPX.mentions.muted(mu);
        items.push({
          label: CPX.t(muted ? "card.notifyOn" : "card.notifyOff"),
          icon: muted ? "bell" : "bellOff",
          onClick: () => {
            CPX.mentions.setMuted(mu, !muted);
            CPX.ui.toast(CPX.t(muted ? "card.notifyOnDone" : "card.notifyOffDone", { name: S.displayName || S.login }));
          },
        });
      }
      const perms = CPX.input && typeof CPX.input.perms === "function" ? CPX.input.perms() : { known: false };
      const warn = warning.item();
      if (warn) items.push({ type: "separator" }, warn);
      const here = CPX.chat.state && CPX.chat.state.channelId === channelId;
      if (
        here &&
        !self &&
        S.login !== channelLogin &&
        (perms.addMod || perms.removeMod || perms.addVip || perms.removeVip)
      ) {
        items.push({ type: "separator" });
        if (S.mod ? perms.removeMod : perms.addMod)
          items.push({
            label: CPX.t(S.mod ? "card.modRemove" : "card.modAdd"),
            icon: "sword",
            onClick: () => roleAction(S.mod ? "unmod" : "mod"),
          });
        if (S.vip ? perms.removeVip : perms.addVip)
          items.push({
            label: CPX.t(S.vip ? "card.vipRemove" : "card.vipAdd"),
            icon: "shield",
            onClick: () => roleAction(S.vip ? "unvip" : "vip"),
          });
      }
      items.push({ type: "separator" });
      if (S.id) items.push({ label: CPX.t("card.copy", { what: S.id }), icon: "copy", onClick: () => copy(S.id) });

      for (const n of name2.hidden ? [nameEl.textContent] : [nameEl.textContent, name2.textContent])
        if (n) items.push({ label: CPX.t("card.copy", { what: n }), icon: "copy", onClick: () => copy(n) });
      if (S.closed) return;
      CPX.ui.menu({
        items,
        anchor: kebab,
        side: "bottom",
        align: "end",
        owner: win,
        trigger: kebab,
        minWidth: 210,
        label: CPX.t("card.more"),
      });
    }

    avCircle.addEventListener("click", () => openUrl("https://www.twitch.tv/" + S.login));
    avCircle.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const items = [];
      if (S.avatarUrl) {
        items.push({ label: CPX.t("card.avatarLink"), icon: "external", onClick: () => openUrl(S.avatarUrl) });
        items.push({ label: CPX.t("card.avatarCopy"), icon: "copy", onClick: () => copy(S.avatarUrl) });
        items.push({ type: "separator" });
      }
      items.push({
        label: CPX.t("card.channelTab"),
        icon: "external",
        onClick: () => openUrl("https://www.twitch.tv/" + S.login),
      });
      if (S.stv)
        items.push({
          label: CPX.t("card.stvProfile"),
          icon: "external",
          onClick: () => openUrl("https://7tv.app/users/" + encodeURIComponent(S.stv)),
        });
      CPX.ui.menu({ items, event: e, owner: win });
    });

    function toggleCC(wrap, open) {
      wrap.classList.toggle("cpx-card-cc--open", !!open);
    }

    const feed = C._feed
      ? C._feed.create(h, lightFeed, { self, channelId, channelLogin, messageId: o.messageId || "" })
      : null;
    h._feed = feed;
    function setExpanded(v) {
      S.expanded = !!v;
      card.classList.toggle("cpx-card--open", S.expanded);
      fitFeed();
      if (S.expanded && feed) feed.shown();
      later(() => win.fit(), 260);
    }

    const NARROW_W = 404 + 360 + 2 + 32;
    const narrow = () => {
      card.classList.toggle("cpx-card--narrow", (document.documentElement.clientWidth || window.innerWidth) < NARROW_W);
      fitFeed();
    };

    const FEED_MIN = 118;
    const FEED_FLOOR = 86;
    const FEED_MAX = 260;
    const CARD_SHARE = 0.78;
    let fitRaf = 0;
    function fitFeed() {
      if (!card.classList.contains("cpx-card--narrow") || !S.expanded || !feed)
        return card.style.removeProperty("--cw-b");
      const want = fhead.offsetHeight + 18 + feed.natural();
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const soft = Math.floor(vh * CARD_SHARE) - left.offsetHeight;
      const hard = vh - 16 - left.offsetHeight;
      const px = Math.max(FEED_FLOOR, Math.min(want, FEED_MAX, Math.max(soft, FEED_MIN), hard));
      card.style.setProperty("--cw-b", Math.round(px) + "px");
    }
    const fitFeedSoon = () => {
      if (!fitRaf) fitRaf = requestAnimationFrame(() => ((fitRaf = 0), !S.closed && fitFeed()));
    };
    if (feed) S.offs.push(feed.onSize(fitFeedSoon));

    const leftRo = new ResizeObserver(fitFeedSoon);
    leftRo.observe(left);
    S.offs.push(() => (leftRo.disconnect(), cancelAnimationFrame(fitRaf)));
    narrow();
    const onResize = CPX.throttle(() => !S.closed && narrow(), 200);
    window.addEventListener("resize", onResize);
    S.offs.push(() => window.removeEventListener("resize", onResize));
    expander.addEventListener("click", () => setExpanded(true));

    if (feed) S.offs.push(feed.onLive(() => !S.expanded && setExpanded(true)));
    setExpanded(!!(feed && feed.hasLive()));

    win.el.addEventListener("keydown", (e) => {
      if ((e.key === "PageUp" || e.key === "PageDown") && feed && S.expanded) {
        feed.page(e.key === "PageUp" ? -1 : 1);
        e.preventDefault();
      }
    });

    function applyUser(u) {
      const hadId = S.id;
      S.id = u.id || S.id;
      if (u.login && u.login !== S.login) {
        S.login = u.login;
      }
      S.displayName = u.displayName || S.displayName;
      avLetter.textContent = (S.displayName || S.login).slice(0, 1).toUpperCase();
      setNames();
      if (u.avatar) offerAvatar("tw", u.avatar);
      if (u.banner) offerBanner(u.banner);
      if (!hadId && S.id) {
        ev.emit("user", h.user);
        if (feed) feed.setUser(h.user);
      }
    }
    async function load() {
      let p = null;
      try {
        p = await C._data.profile({ login: S.login, id: S.id, channelId, channelLogin });
      } catch (e) {
        log.debug("карточка: ViewerCard не ответил", e && e.message);
      }
      if (S.closed) return;
      card.classList.remove("cpx-card--loading");
      if (!p) {
        otherRoles.profileReady();

        for (const r of [iCreated, iFollow, iSub, iFollowers]) r.set("");
        layoutBadges();
        syncModPanel();

        if (S.id && feed) {
          feed.setUser(h.user);
          feed.setModLog(false);
        }
        return;
      }
      if (p.missing) {
        S.missing = true;
        otherRoles.profileReady();
        card.classList.add("cpx-card--missing");
        toggleCC(missing, true);
        syncModPanel();
        for (const r of [iCreated, iFollow, iSub, iFollowers]) r.set("");
        toggleCC(badgesWrap, false);
        if (feed) feed.setUser(null);
        return;
      }
      S.profile = p;
      if (feed) feed.setColor(p.user.color);
      applyUser(p.user);
      otherRoles.profileReady();
      avCircle.classList.toggle("cpx-card__av--live", p.live);
      if (p.live) avCircle.dataset.cpxTip = CPX.t("card.live");
      setInfo(p);
      setRole();
      layoutBadges();
      syncModPanel();
      if (feed) feed.setModLog(!!p.canModLogs);

      if (!self && CPX.chat.state && CPX.chat.state.loggedIn)
        C._data.blocked(p.user.id).then(
          (v) => S.blocked === undefined && (S.blocked = v),
          () => {},
        );
      C._data
        .followers(p.user.id)
        .then((n) => !S.closed && iFollowers.set(n == null ? "" : CPX.t("card.followers", { n: num(n) })))
        .catch(() => !S.closed && iFollowers.set(""));

      C._data.stvAvatar(p.user.id).then((a) => {
        if (!a || S.closed) return;
        const m = /\/user\/([A-Za-z0-9]+)\//.exec(a);
        if (m) S.stv = m[1];
        if (CPX.settings.get("emotes.stv") !== false) offerAvatar("stv", a);
      });
    }

    setNames();
    setRole();
    syncModPanel();
    if (S.id) {
      layoutBadges();
      if (feed) feed.setUser(h.user);
    }
    otherRoles.refresh();
    load();

    S.offs.push(
      CPX.cosm.on("change", (ids) => {
        if (S.id && Array.isArray(ids) && !ids.includes(S.id)) return;
        if (S.profile) layoutBadges();
      }),
    );
    const offChat = CPX.chat.on("change", () => !S.closed && syncModPanel());
    S.offs.push(offChat, CPX.settings.on("chat.people", setNames));
    if (CPX.mod && typeof CPX.mod.on === "function") {
      S.offs.push(CPX.mod.on("mode", () => !S.closed && syncModPanel()));

      S.offs.push(
        CPX.mod.on("ban", (e) => {
          if (S.closed || !e || String(e.channelId) !== String(channelId)) return;
          if ((S.id && String(e.userId) === S.id) || (e.login && String(e.login).toLowerCase() === S.login))
            setTimeout(() => !S.closed && loadBan(), 500);
        }),
      );
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => !S.closed && fitName());
    CPX.ui.ready.then(() => !S.closed && (fitName(), S.profile && layoutBadges()));

    function destroy() {
      if (S.closed) return;
      S.closed = true;
      C._handles.delete(h);
      for (const t of S.timers) (clearTimeout(t), clearInterval(t));
      for (const off of S.offs) CPX.safely("card:off", () => typeof off === "function" && off());
      if (hoverPop) hoverPop.close();
      if (feed) feed.destroy();

      setTimeout(() => {
        lightName.remove();
        lightFeed.remove();
      }, 220);
      ev.emit("close", h);
      CPX.safely("card:close", () => C.ev.emit("close", h));
    }

    CPX.safely("card:open", () => C.ev.emit("open", h));
    return h;
  };

  CPX.i18n.add({
    ru: {
      "card.showFeed": "Показать сообщения",
      "card.feedTitle": "Сообщения в чате",
      "card.sentToChat": "Команда отправлена в чат Twitch — ответ появится там",
    },
    en: {
      "card.showFeed": "Show messages",
      "card.feedTitle": "Chat messages",
      "card.sentToChat": "Command sent to the Twitch chat — the reply will appear there",
    },
  });

  CPX.diag.add("card", () => ({ enabled: C.enabled(), open: C._handles.size }));
}
