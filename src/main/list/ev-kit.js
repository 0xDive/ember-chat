export default function mainListEvKit(CPX) {
  const K = CPX.listKit;
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  K.EV_SKIP = { skip: true };

  const pl =
    (ru) =>
    ({ n }) =>
      K.num(n) + " " + CPX.i18n.plural(n, ru);
  const pe =
    (one, many) =>
    ({ n }) =>
      K.num(n) + " " + (n === 1 ? one : many);
  CPX.i18n.add({
    ru: {
      "evc.subs": pl(["подписка", "подписки", "подписок"]),
      "evc.giftSubs": pl(["подписку", "подписки", "подписок"]),
      "evc.months": pl(["месяц", "месяца", "месяцев"]),
      "evc.years": pl(["год", "года", "лет"]),
      "evc.viewers": pl(["зритель", "зрителя", "зрителей"]),
      "evc.viewersTo": pl(["зрителю", "зрителям", "зрителям"]),
      "evc.streams": pl(["стрим", "стрима", "стримов"]),
      "evc.points": pl(["балл", "балла", "баллов"]),
      "evc.mins": pl(["минута", "минуты", "минут"]),
      "evc.hours": pl(["час", "часа", "часов"]),
      "evc.days": pl(["день", "дня", "дней"]),
      "evc.weeks": pl(["неделя", "недели", "недель"]),
      "evc.secs": pl(["секунда", "секунды", "секунд"]),
      "evc.and": "{a} и {b}",
      "ev.anon": "Аноним",
      "ev.sharedFrom": "Из общего чата: {channel}",
      "ev.goalTip": "Цель подписок: {cur} из {target}",
      "ev.stack": "(×{n})",
    },
    en: {
      "evc.subs": pe("sub", "subs"),
      "evc.giftSubs": pe("sub", "subs"),
      "evc.months": pe("month", "months"),
      "evc.years": pe("year", "years"),
      "evc.viewers": pe("viewer", "viewers"),
      "evc.viewersTo": pe("viewer", "viewers"),
      "evc.streams": pe("stream", "streams"),
      "evc.points": pe("point", "points"),
      "evc.mins": pe("minute", "minutes"),
      "evc.hours": pe("hour", "hours"),
      "evc.days": pe("day", "days"),
      "evc.weeks": pe("week", "weeks"),
      "evc.secs": pe("second", "seconds"),
      "evc.and": "{a} and {b}",
      "ev.anon": "Anonymous",
      "ev.sharedFrom": "From shared chat: {channel}",
      "ev.goalTip": "Sub goal: {cur} of {target}",
      "ev.stack": "(×{n})",
    },
  });
  K.evCount = (n, kind) => CPX.t("evc." + kind, { n: Math.max(0, Math.round(Number(n) || 0)) });

  K.evModTime = function (months) {
    const m = Math.max(0, Math.round(Number(months) || 0));
    const y = Math.floor(m / 12);
    const r = m % 12;
    if (!y) return K.evCount(r, "months");
    if (!r) return K.evCount(y, "years");
    return CPX.t("evc.and", { a: K.evCount(y, "years"), b: K.evCount(r, "months") });
  };

  K.evFollowAge = function (mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    if (m >= 43200 && m % 43200 === 0) return K.evCount(m / 43200, "months");
    if (m >= 10080 && m % 10080 === 0) return K.evCount(m / 10080, "weeks");
    if (m >= 1440 && m % 1440 === 0) return K.evCount(m / 1440, "days");
    if (m >= 60 && m % 60 === 0) return K.evCount(m / 60, "hours");
    return K.evCount(m, "mins");
  };

  K.evTier = function (plan) {
    const p = String(plan || "");
    if (p === "1000") return 1;
    if (p === "2000") return 2;
    if (p === "3000") return 3;
    return 0;
  };

  K.evT = function (key, vars) {
    const tpl = String(CPX.t(key));
    const f = document.createDocumentFragment();
    for (const part of tpl.split(/(\{\w+\})/)) {
      if (!part) continue;
      const m = /^\{(\w+)\}$/.exec(part);
      if (m && vars && vars[m[1]] != null) {
        const v = vars[m[1]];
        f.appendChild(v instanceof Node ? v : document.createTextNode(String(v)));
      } else f.appendChild(document.createTextNode(part));
    }
    return f;
  };

  K.evNick = function (u) {
    u = u || {};
    const login = String(u.login || "").toLowerCase();
    let name = String(u.name || u.login || "");
    if (login && CPX.settings.get("chat.loginOnly") && name.toLowerCase() !== login) name = login;
    const n = K.span("cpx-evn" + (LOGIN_RE.test(login) ? " cpx-nlink" : ""), name);
    if (LOGIN_RE.test(login)) n.dataset.cpxLogin = login;
    const color = CPX.safe.hex(u.color || "") || (K.knownColor ? K.knownColor(login) : "");
    if (color) n.style.color = K.nameColor(color) || color;
    const id = String(u.id || "");
    if (login || id)
      CPX.safely("ev:dress", () =>
        CPX.paints.dress(
          n,
          { id: /^\d{1,20}$/.test(id) ? id : "", login },
          (CPX.chat.state && CPX.chat.state.channelId) || "",
        ),
      );
    return n;
  };
  K.evAnon = () => K.span("cpx-evn cpx-evn--anon", CPX.t("ev.anon"));

  K.evUser = (u) =>
    u
      ? K.evNick({
          login: u.username || u.login || u.userLogin,
          name: u.displayName || u.userDisplayName || u.username,
          id: u.userID || u.id,
          color: u.color,
        })
      : K.evAnon();

  K.evInner = function (msg, opt) {
    if (!msg || typeof msg !== "object" || !msg.messageBody || !String(msg.messageBody).trim()) return null;
    if (msg.deleted || msg.hidden) return null;
    const ctx = K.makeCtx(msg, opt);
    ctx._refLine = true;
    const el = K.buildMessage(ctx, { inline: true });
    return { ctx, el };
  };

  K.evGoal = function (g) {
    if (!g || typeof g !== "object") return null;
    const cur = Number(g.currentContributions) || 0;
    const target = Number(g.targetContributions) || 0;
    if (target <= 0) return null;
    const bar = K.span("cpx-ev__goalbar", "");
    const fill = K.span("cpx-ev__goalfill", "");
    fill.style.width = Math.max(0, Math.min(100, (cur / target) * 100)).toFixed(1) + "%";
    bar.appendChild(fill);
    const el = K.span("cpx-ev__goal", "");
    el.append(bar, K.span("cpx-ev__goalnum", K.num(cur) + " / " + K.num(target)));
    el.dataset.cpxTip =
      String(g.description || "").trim() || CPX.t("ev.goalTip", { cur: K.num(cur), target: K.num(target) });
    return el;
  };

  K.evPoints = function (size, bits) {
    if (bits) return CPX.glyph("evBits", size || 14) || K.span("", "");
    const pc = K.pointsCtx ? K.pointsCtx() : null;
    const ic = pc && pc.pointIcon;
    const url = ic && CPX.safe.imgUrl(ic.url || ic.url1x || "");
    if (url) {
      const img = document.createElement("img");
      img.className = "cpx-points__img";
      img.alt = "";
      K.imgSet(img, { 1: ic.url || ic.url1x, 2: ic.url2x, 4: ic.url4x });
      return img;
    }
    return K.icon("points", size || 14, "cpx-ico--points");
  };

  function sharedMark(roomId) {
    const st = CPX.chat.state;
    if (!roomId || !st || String(roomId) === st.channelId) return null;
    const sh = K.shared(String(roomId));
    if (!sh) return null;
    const box = K.span("cpx-ev__src", "");
    const src = CPX.safe.imgUrl(sh.profileImageURL || "");
    if (src) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = src;
      box.appendChild(img);
    }
    box.dataset.cpxTip = CPX.t("ev.sharedFrom", { channel: sh.displayName || sh.login || "" });
    return box;
  }

  K.evSharedId = (ev) => String((ev && ((ev.sharedChat && ev.sharedChat.sourceRoomID) || ev.sourceRoomID)) || "");

  const EVENT_CATS = new Set(["sub", "streak", "bits", "social", "stv"]);

  K.ev = function (o) {
    const row = K.div(
      "cpx-ev cpx-ev--" +
        o.cat +
        (EVENT_CATS.has(o.cat) ? " cpx-ev--event" : "") +
        (o.on ? " cpx-ev--on" : "") +
        (o.cls ? " " + o.cls : ""),
    );
    const pill = K.div("cpx-ev__pill");
    let icon = o.icon;
    if (typeof icon === "string") icon = CPX.glyph(icon, 14);
    if (icon) {
      const ico = K.span("cpx-ev__ico", "");
      ico.appendChild(icon);
      pill.appendChild(ico);
      pill.classList.add("cpx-ev__pill--ico");
    }
    const body = K.div("cpx-ev__body");
    const text = K.div("cpx-ev__text");
    const src = sharedMark(o.shared);
    if (src) text.appendChild(src);
    if (o.text != null) text.appendChild(o.text instanceof Node ? o.text : document.createTextNode(String(o.text)));
    if (o.tail) {
      for (const t of [].concat(o.tail)) if (t) text.append(" ", t);
    }
    body.appendChild(text);
    if (o.sub)
      body.appendChild(K.div("cpx-ev__sub", [o.sub instanceof Node ? o.sub : document.createTextNode(String(o.sub))]));
    if (o.inner && o.inner.el) body.appendChild(K.div("cpx-ev__msg", [o.inner.el]));
    if (o.extra) body.appendChild(o.extra);
    pill.appendChild(body);
    row.appendChild(pill);
    return { el: row, ctx: (o.inner && o.inner.ctx) || null, pill, body, text };
  };

  K.evShell = function (cat) {
    const r = K.ev({ cat, cls: "cpx-ev--tw" });
    r.text.remove();
    const holder = K.div("cpx-ev__tw");
    r.body.appendChild(holder);
    return { el: r.el, holder };
  };

  const stacks = new Map();
  const STACK_MS = 5000;
  K.evStack = function (key) {
    const now = Date.now();

    for (const [k, s] of stacks) if (now - s.at > STACK_MS) stacks.delete(k);
    const s = stacks.get(key);
    if (!s) return null;
    return {
      plain: !!s.plain,
      add() {
        s.n++;
        s.at = now;
        if (!s.tag) {
          s.tag = K.span("cpx-ev__stack", "");
          s.text.append(" ", s.tag);
        }
        s.tag.textContent = CPX.t("ev.stack", { n: s.n });
      },
    };
  };
  K.evStackPut = function (key, built, plain) {
    if (key && built && built.el)
      stacks.set(key, { el: built.el, text: built.text, n: 1, at: Date.now(), tag: null, plain: !!plain });
  };

  K.evStackUpgrade = function (key, built) {
    const s = key ? stacks.get(key) : null;
    if (!s || !s.plain || Date.now() - s.at > STACK_MS || !built || !built.el) return false;
    s.el.className = built.el.className;
    s.el.replaceChildren(...built.el.childNodes);
    Object.assign(s, { text: built.text, n: 1, at: Date.now(), tag: null, plain: false });
    return true;
  };

  const bombs = [];
  const BOMB_MS = 60000;
  CPX.i18n.add({
    ru: { "ev.bombShow": ({ n }) => "Получатели (" + n + ")", "ev.bombHide": "Скрыть" },
    en: { "ev.bombShow": ({ n }) => "Recipients (" + n + ")", "ev.bombHide": "Hide" },
  });
  K.evBomb = function (built, gifter, count) {
    const list = K.div("cpx-ev__bomblist");
    list.hidden = true;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "cpx-ev__bombbtn";
    toggle.hidden = true;
    const b = {
      gifter,
      channel: (CPX.chat.state && CPX.chat.state.channelId) || "",
      left: Math.max(1, Number(count) || 1),
      until: Date.now() + BOMB_MS,
      list,
      toggle,
      n: 0,
    };
    const label = () => (toggle.textContent = list.hidden ? CPX.t("ev.bombShow", { n: b.n }) : CPX.t("ev.bombHide"));
    toggle.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      list.hidden = !list.hidden;
      label();
    });
    b.label = label;
    built.body.append(toggle, list);
    bombs.push(b);
    while (bombs.length > 20) bombs.shift();
    return b;
  };

  K.evBombTake = function (gifter, recipient) {
    const now = Date.now();
    const ch = (CPX.chat.state && CPX.chat.state.channelId) || "";
    for (const b of bombs) {
      if (b.left <= 0 || b.until < now || b.gifter !== gifter || b.channel !== ch) continue;
      b.left--;
      b.n++;
      if (b.n > 1) b.list.append(", ");
      b.list.appendChild(recipient);
      b.toggle.hidden = false;
      b.label();
      return true;
    }
    return false;
  };

  function applyAlign() {
    document.documentElement.classList.toggle("cpx-ev-center", CPX.settings.get("chat.eventsCenter") !== false);
  }
  CPX.boot.add(
    "list:events",
    () => {
      applyAlign();
      CPX.settings.on("chat.eventsCenter", applyAlign);
      CPX.settings.ready.then(applyAlign);
    },
    42,
  );
}
