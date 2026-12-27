export default function mainModButtons(CPX) {
  const M = CPX.mod;
  const SVG_NS = "http://www.w3.org/2000/svg";

  CPX.i18n.add({
    ru: {
      "mod.sword.off": "Щелчок — режим модератора Twitch. Правый щелчок — включить кнопки модерации у сообщений",
      "mod.sword.on": "Щелчок — режим модератора Twitch. Правый щелчок — выключить кнопки модерации у сообщений",
      "mod.tip.ban": "Забанить",
      "mod.tip.unban": "Снять бан / мут",
      "mod.tip.mute": "Мут: выбрать срок · Shift+щелчок — прошлый срок ({last}) · правый щелчок — 10 минут",
      "mod.tip.busy": "Выполняется…",
      "mod.wt": "Команда /wt («наблюдать») в браузере пока не работает",
      "mod.chatNotReady": "Чат Twitch ещё не готов — повторите через пару секунд",
      "mod.badDur": "Срок «{d}» не подходит: от 1 секунды до 2 недель (600, 15m, 2h, 1d, 1w)",
      "mod.unbanNow": "Снять бан",
      "mod.tip.slide": "Потяните вправо: удалить → мут → бан. Влево — разбан или размут. Отмена — вернуть назад или Esc",
      "mod.tip.slideDel": "Потяните вправо — удалить сообщение. Отмена — вернуть назад или Esc",
      "mod.tip.del": "Удалить сообщение",
      "mod.tip.unrestrict": "Снять ограничения",
    },
    en: {
      "mod.sword.off": "Click — Twitch Mod View. Right-click — turn on moderation buttons on messages",
      "mod.sword.on": "Click — Twitch Mod View. Right-click — turn off moderation buttons on messages",
      "mod.tip.ban": "Ban",
      "mod.tip.unban": "Unban / remove timeout",
      "mod.tip.mute": "Timeout: pick a duration · Shift+click — last duration ({last}) · right-click — 10 minutes",
      "mod.tip.busy": "Working…",
      "mod.wt": "The /wt (“watch”) command doesn't work in the browser yet",
      "mod.chatNotReady": "Twitch chat isn't ready yet — try again in a moment",
      "mod.badDur": "Duration “{d}” won't work: 1 second to 2 weeks (600, 15m, 2h, 1d, 1w)",
      "mod.unbanNow": "Unban",
      "mod.tip.slide": "Drag right: delete → timeout → ban. Left — unban or remove timeout. Cancel — drag back or Esc",
      "mod.tip.slideDel": "Drag right to delete the message. Cancel — drag back or Esc",
      "mod.tip.del": "Delete message",
      "mod.tip.unrestrict": "Remove restrictions",
    },
  });

  const R = 5.76;
  function svg(parts, cls) {
    const s = document.createElementNS(SVG_NS, "svg");
    s.setAttribute("viewBox", "0 0 16 16");
    s.setAttribute("width", "16");
    s.setAttribute("height", "16");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "cpx-mod-g" + (cls ? " " + cls : ""));
    for (const [tag, attrs] of parts) {
      const p = document.createElementNS(SVG_NS, tag);
      for (const k in attrs) p.setAttribute(k, attrs[k]);
      s.appendChild(p);
    }
    return s;
  }
  const off = R * 0.68;
  const TPL = {
    ban: svg([
      ["circle", { cx: 8, cy: 8, r: R }],
      [
        "path",
        {
          d:
            "M" +
            (8 - off).toFixed(2) +
            " " +
            (8 - off).toFixed(2) +
            "L" +
            (8 + off).toFixed(2) +
            " " +
            (8 + off).toFixed(2),
        },
      ],
    ]),

    clock: svg(
      [
        ["circle", { cx: 8, cy: 8, r: R }],
        ["path", { d: "M8 8V" + (8 - R * 0.55).toFixed(2) + "M8 8H" + (8 + R * 0.45).toFixed(2) }],
      ],
      "cpx-mod-g--round",
    ),

    eyeOff: svg(
      [
        [
          "path",
          {
            d: "M1.8 8C3.3 5.4 5.4 4.1 8 4.1S12.7 5.4 14.2 8C12.7 10.6 10.6 11.9 8 11.9S3.3 10.6 1.8 8ZM8 6.1A1.9 1.9 0 1 1 8 9.9A1.9 1.9 0 1 1 8 6.1M2.9 13.1L13.1 2.9",
          },
        ],
      ],
      "cpx-mod-g--round",
    ),

    trash: svg(
      [
        [
          "path",
          {
            d: "M2.4 4.16H13.6M6.4 4.16V2.4H9.6V4.16M3.84 4.64L4.64 13.44H11.36L12.16 4.64M6.4 5.92L6.72 12.16M8 5.92V12.16M9.6 5.92L9.28 12.16",
          },
        ],
      ],
      "cpx-mod-g--round",
    ),
  };
  const glyph = (name) => TPL[name].cloneNode(true);

  let tipKey = "";
  let tips = null;
  function T() {
    const key = CPX.i18n.lang + "|" + M.lastTimeout();
    if (key !== tipKey) {
      tipKey = key;
      tips = {
        ban: CPX.t("mod.tip.ban"),
        unban: CPX.t("mod.tip.unban"),
        mute: CPX.t("mod.tip.mute", { last: M.durationWords(M.lastTimeout()) }),
        busy: CPX.t("mod.tip.busy"),
        slide: CPX.t("mod.tip.slide"),
        slideDel: CPX.t("mod.tip.slideDel"),
        del: CPX.t("mod.tip.del"),
        unrestrict: CPX.t("mod.tip.unrestrict"),
      };
    }
    return tips;
  }

  function button(kind, cls, tip) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cpx-mod-b " + cls;
    b.dataset.cpxMod = kind;
    b.dataset.cpxTip = tip;
    b.setAttribute("aria-label", tip);
    b.tabIndex = -1;
    return b;
  }
  function textIcon(l1, l2) {
    const t = document.createElement("span");
    t.className = "cpx-mod-b__t";
    const a = document.createElement("span");
    a.textContent = l1;
    const b = document.createElement("span");
    b.textContent = l2;
    t.append(a, b);
    return t;
  }
  function actionButton(a, i) {
    const b = button("act", "cpx-mod-b--act", a.pattern);
    b.dataset.cpxModI = String(i);
    const icon = a.icon;
    if (icon && /^https:/.test(icon)) {
      const img = document.createElement("img");
      img.className = "cpx-mod-b__img";
      img.alt = "";
      img.src = icon;
      b.appendChild(img);
    } else if (icon && icon !== "trash" && icon !== "ban" && CPX.ui && typeof CPX.ui.icon === "function") {
      b.appendChild(CPX.ui.icon(icon, 16, "line"));
    } else if (icon === "trash" || (!icon && a.type === "delete")) {
      b.appendChild(glyph("trash"));
    } else if (icon === "ban" || (!icon && a.type === "ban")) {
      b.appendChild(glyph("ban"));
    } else {
      b.appendChild(textIcon(a.line1, a.line2));
    }
    return b;
  }
  function banButton(banned, busy) {
    const t = T();
    const b = button("ban", banned ? "cpx-mod-b--unban" : "cpx-mod-b--ban", busy ? t.busy : banned ? t.unban : t.ban);

    if (!busy && !banned) delete b.dataset.cpxTip;
    if (busy) b.classList.add("cpx-mod-b--busy");
    b.appendChild(glyph("ban"));
    return b;
  }

  function delButton() {
    const b = button("del", "cpx-mod-b--act cpx-mod-b--soft", T().del);
    b.appendChild(glyph("trash"));
    return b;
  }
  function muteButton(busy, old) {
    const t = T();
    const b = old || button("mute", "cpx-mod-b--mute", t.mute);
    b.classList.toggle("cpx-mod-b--busy", !!busy);

    if (!old) b.appendChild(glyph("clock"));
    else if (busy) b.dataset.cpxTip = t.busy;
    return b;
  }

  const heldOf = (ctx) => (ctx && ctx.msg && ctx.msg._cpxHeld) || null;
  const liftable = (ctx) => {
    const h = heldOf(ctx);
    return !!h && h.kind === "restricted" && !h.lifted;
  };
  function unrestrictButton(busy) {
    const t = T();
    const b = button("unrestrict", "cpx-mod-b--unrestrict", busy ? t.busy : t.unrestrict);
    if (busy) b.classList.add("cpx-mod-b--busy");
    b.appendChild(glyph("eyeOff"));
    return b;
  }

  function eligible(ctx, st) {
    const u = ctx.user;
    if (!u || !u.login || ctx.flags.self) return false;
    const me = st.me;
    if (me && (u.id ? u.id === me.id : u.login === me.login)) return false;
    const b = ctx.badges || {};
    if (b.broadcaster || (u.id && u.id === st.channelId)) return false;
    const r = M.roles();
    if ((b.moderator || b.lead_moderator) && !r.broadcaster && !r.staff) return false;
    return true;
  }

  function delOnly(ctx, st) {
    const u = ctx.user;
    if (!u || !u.login || !ctx.id || /^cpx-/.test(ctx.id) || ctx.flags.deleted) return false;
    if (ctx.sourceRoomId && ctx.sourceRoomId !== st.channelId) return false;
    const r = M.roles();
    if (!r.mod && !r.broadcaster) return false;
    const me = st.me;
    if (ctx.flags.self || (me && (u.id ? u.id === me.id : u.login === me.login))) return true;
    const b = ctx.badges || {};
    if (b.broadcaster || (u.id && u.id === st.channelId)) return false;
    return !!b.moderator && !b.lead_moderator && M.can("delMod") === true;
  }

  function decorate(ctx) {
    const box = ctx.el && ctx.el.mod;
    if (!box) return;
    const line = ctx.el.line;
    if (box.firstChild) {
      for (const h of box.querySelectorAll(".cpx-sl")) CPX.modSlider.release(h);
      box.textContent = "";
    }
    if (line && line.classList.contains("cpx-mod-dim")) line.classList.remove("cpx-mod-dim");
    const st = CPX.chat.state;
    if (!st || !M.modeOn(st.channelId)) return;
    if (!eligible(ctx, st)) {
      if (!delOnly(ctx, st)) return;

      const mode = M.mode();
      box.classList.toggle("cpx-mod--sl", mode === "slider");
      if (mode === "slider") {
        if (M.sliderCfg().del) box.appendChild(CPX.modSlider.handle({ soft: true }));
      } else box.appendChild(delButton());
      return;
    }
    const cid = st.channelId;
    const banned = M.isBanned(cid, ctx.user);
    const busy = M.isPending(cid, ctx.user.login);
    const foreign = !!(ctx.sourceRoomId && ctx.sourceRoomId !== cid);
    const deleted = !!ctx.flags.deleted;
    const mode = M.mode();
    box.classList.toggle("cpx-mod--sl", mode === "slider");
    if (mode === "slider") {
      box.appendChild(CPX.modSlider.handle({ banned: banned === true, busy }));
      if (deleted && line) {
        line.classList.add("cpx-mod-dim");
        if (banned === null) M.want(cid, ctx.user);
      }
      return;
    }
    const classic = mode === "classic";
    const frag = document.createDocumentFragment();
    const acts = M.actions();
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (!classic && M.liveReplaced(a)) continue;

      if (a.type === "delete" && (!ctx.id || /^cpx-/.test(ctx.id) || foreign || deleted)) continue;
      frag.appendChild(actionButton(a, i));
    }
    if (liftable(ctx) && banned !== true) frag.appendChild(unrestrictButton(busy));
    if (!classic) {
      frag.appendChild(banButton(banned === true, busy));

      const keep = typeof M.flyAnchor === "function" ? M.flyAnchor(ctx) : null;
      frag.appendChild(muteButton(busy, keep));
    }
    box.appendChild(frag);
    if (deleted && line) {
      line.classList.add("cpx-mod-dim");
      if (banned === null && !classic) M.want(cid, ctx.user);
    }
  }
  CPX.line.addDecorator({ name: "mod", order: 10, fn: decorate });

  function subst(pattern, ctx) {
    const st = CPX.chat.state || {};
    const me = st.me || CPX.twitch.me() || {};
    const u = ctx.user || {};
    const input = CPX.input && typeof CPX.input.getText === "function" ? () => CPX.input.getText() || "" : () => "";
    const map = {
      "user.name": u.login,
      user: u.login,
      "user.id": u.id,
      "msg.id": ctx.id,
      "msg-id": ctx.id,
      "msg.text": (ctx.msg && ctx.msg.messageBody) || "",
      "channel.name": st.login,
      "channel.id": st.channelId,
      "my.name": me.login,
      "my.id": me.id,
      "stream.title": "",
      "stream.game": "",
    };
    return pattern.replace(/\{([a-z.-]+)\}/gi, (m, k) => {
      if (k === "input.text") return input();
      return k in map ? String(map[k] == null ? "" : map[k]) : m;
    });
  }

  function toastResult(r) {
    if (!r || r.ok) return;
    const ui = CPX.ui;
    if (!ui || typeof ui.toast !== "function") return;
    const o = { text: r.message || CPX.t("mod.err.empty"), kind: r.info ? "info" : "error" };

    if (r.code === "permanent" && r.login) {
      const cid = r.channelId;
      const who = { id: r.userId, login: r.login };
      o.timeout = 15000;
      o.action = { label: CPX.t("mod.unbanNow"), onClick: () => after(M.unban(cid, who)) };
    }
    ui.toast(o);
  }
  function after(p) {
    return Promise.resolve(p).then(toastResult, (e) => CPX.report("mod:action", e));
  }

  function runAction(ctx, a) {
    const st = CPX.chat.state;
    if (!st || !a) return;
    const text = subst(a.pattern, ctx).trim();
    const m = /^[/.]([a-z_]+)(?:\s+([\s\S]*))?$/i.exec(text);
    const cmd = m ? m[1].toLowerCase() : "";
    const args = m && m[2] ? m[2].trim().split(/\s+/) : [];
    const cid = st.channelId;
    switch (cmd) {
      case "ban":
        return banAfter(cid, { login: args[0] || "" }, () =>
          M.ban(cid, { login: args[0] || "" }, { reason: args.slice(1).join(" ") }),
        );
      case "timeout": {
        let secs = 600;
        if (args[1] != null) {
          secs = M.parseDuration(args[1]);
          if (!secs) return toastResult({ ok: false, message: CPX.t("mod.badDur", { d: args[1] }) });
        }
        return after(M.timeout(cid, { login: args[0] || "" }, secs, { reason: args.slice(2).join(" ") }));
      }
      case "unban":
      case "untimeout":
        return banAfter(cid, { login: args[0] || "" }, () => M.unban(cid, { login: args[0] || "" }));
      case "delete":
        return after(M.del(ctx.sourceRoomId || cid, args[0] || "", { login: ctx.user && ctx.user.displayName }));
      case "wt":
        return toastResult({ ok: false, info: true, message: CPX.t("mod.wt") });
      default:
        if (!M.sendChat(text)) toastResult({ ok: false, message: CPX.t("mod.chatNotReady") });
    }
  }

  const COOLDOWN = 900;
  const recent = new Map();
  const rkey = (cid, login) => cid + "|" + String(login || "").toLowerCase();
  function cooling(cid, login) {
    const at = recent.get(rkey(cid, login));
    return !!at && Date.now() - at < COOLDOWN;
  }
  function banAfter(cid, who, fn) {
    if (cooling(cid, who.login)) return;
    return after(
      Promise.resolve(fn()).then((r) => {
        recent.set(rkey(cid, who.login), Date.now());
        if (recent.size > 200) recent.delete(recent.keys().next().value);
        return r;
      }),
    );
  }

  function toggleBan(ctx) {
    const st = CPX.chat.state;
    if (!st || !ctx.user) return;
    const cid = st.channelId;
    if (M.isPending(cid, ctx.user.login)) return;
    const who = { id: ctx.user.id, login: ctx.user.login };
    return banAfter(cid, who, () => (M.isBanned(cid, who) === true ? M.unban(cid, who) : M.ban(cid, who)));
  }

  function unrestrictCtx(ctx) {
    const st = CPX.chat.state;
    if (!st || !ctx.user || M.isPending(st.channelId, ctx.user.login)) return;
    const who = { id: ctx.user.id, login: ctx.user.login };
    return banAfter(st.channelId, who, () =>
      M.unrestrict(st.channelId, who).then((r) => {
        if (r && r.ok && r.via !== "chat" && CPX.listKit.heldLift) CPX.listKit.heldLift(who.id || who.login);
        return r;
      }),
    );
  }

  function timeoutCtx(ctx, secs) {
    const st = CPX.chat.state;
    if (!st || !ctx.user || M.isPending(st.channelId, ctx.user.login)) return;
    return after(M.timeout(st.channelId, { id: ctx.user.id, login: ctx.user.login }, secs));
  }
  M.timeoutCtx = timeoutCtx;
  M.deleteCtx = (ctx) => {
    const st = CPX.chat.state;
    if (!st || !ctx) return;
    return after(M.del(ctx.sourceRoomId || st.channelId, ctx.id, { login: ctx.user && ctx.user.displayName }));
  };

  let tapHide = null;
  const slider = {
    ctx: (line) => line._cpxCtx || null,
    plan(ctx) {
      const st = CPX.chat.state;
      if (!st || M.mode() !== "slider" || !M.modeOn(st.channelId)) return null;
      if (!eligible(ctx, st)) {
        if (!delOnly(ctx, st) || !M.sliderCfg().del) return null;
        return { right: [{ kind: "del" }], left: [], cid: st.channelId, soft: true };
      }
      const cid = st.channelId;
      if (M.isPending(cid, ctx.user.login)) return null;
      const c = M.sliderCfg();

      const foreign = !!(ctx.sourceRoomId && ctx.sourceRoomId !== cid);
      const banned = M.isBanned(cid, ctx.user);
      const unr = liftable(ctx) && banned !== true;
      const p = CPX.modSlider.plan({
        stops: c.stops,
        del: c.del && !!ctx.id && !/^cpx-/.test(ctx.id) && !foreign && !ctx.flags.deleted,
        ban: c.ban,
        unban: !unr && banned !== false,
        timeout: banned === true && M.banInfo(cid, ctx.user)?.permanent === false,
        unrestrict: unr,
      });
      p.cid = cid;
      return p;
    },
    apply(ctx, step, p) {
      const st = CPX.chat.state;
      if (!st || st.channelId !== p.cid || !ctx.user) return;
      const who = { id: ctx.user.id, login: ctx.user.login };
      if (step.kind === "del") M.deleteCtx(ctx);
      else if (p.soft) return;
      else if (step.kind === "to") timeoutCtx(ctx, step.secs);
      else if (M.isPending(p.cid, who.login)) return;
      else if (step.kind === "ban") banAfter(p.cid, who, () => M.ban(p.cid, who));
      else if (step.kind === "unban") banAfter(p.cid, who, () => M.unban(p.cid, who));
      else if (step.kind === "unrestrict") unrestrictCtx(ctx);
    },
    hold: () => M.holdList(),
    step: () => M.sliderCfg().step,
    start: () => CPX.ui.tip.hide(),

    tap(h, type) {
      const a = h.firstElementChild || h;
      if (tapHide) tapHide();
      CPX.ui.tip.show(a, h.classList.contains("cpx-sl--soft") ? T().slideDel : T().slide);

      const mouse = type === "mouse";
      const t = setTimeout(() => tapHide && tapHide(), 2500);
      const hide = () => {
        clearTimeout(t);
        if (mouse) h.removeEventListener("pointerleave", hide);
        if (tapHide === hide) tapHide = null;
        CPX.ui.tip.hide(a);
      };
      tapHide = hide;
      if (mouse) h.addEventListener("pointerleave", hide);
    },
  };

  const holds = new Set();
  let holdOurs = false;
  let holdPrev = null;
  let ptrDown = false;
  const afterUp = [];
  function holdBegin() {
    if (holdOurs) return;
    const K = CPX.listKit;
    const s = typeof CPX.list.state === "function" ? CPX.list.state() : null;
    if (!K || typeof K.pause !== "function" || !s || !s.embedded) return;
    if (s.paused && s.paused !== "hover") return;
    holdPrev = s.paused || null;
    const root = CPX.list.root();
    if (root) root.classList.add("cpx-mod-holding");
    K.pause("mod");
    holdOurs = true;
  }
  function holdEnd() {
    if (!holdOurs) return;
    holdOurs = false;
    const root = CPX.list.root();
    if (root) root.classList.remove("cpx-mod-holding");
    const K = CPX.listKit;
    const s = CPX.list.state();

    if (!s || s.paused !== "mod" || !K) return;
    K.resume(false);

    if (holdPrev === "hover" && root && root.matches(":hover")) K.pause("hover");
  }

  M.holdList = function () {
    const tok = {};
    holds.add(tok);
    holdBegin();
    let done = false;
    const fin = () => {
      if (!holds.delete(tok)) return;
      if (!holds.size) holdEnd();
    };
    return function release() {
      if (done) return;
      done = true;
      if (!ptrDown) return fin();
      afterUp.push(fin);
      setTimeout(fin, 4000);
    };
  };
  function ptrUp() {
    ptrDown = false;
    const fns = afterUp.splice(0);
    if (fns.length) setTimeout(() => fns.forEach((f) => f()), 300);
  }
  window.addEventListener("pointerdown", () => (ptrDown = true), true);
  window.addEventListener("pointerup", ptrUp, true);
  window.addEventListener("pointercancel", ptrUp, true);
  window.addEventListener("blur", () => ptrDown && ptrUp());

  const ctxOf = (el) => {
    const m = el && el.closest(".cpx-msg");
    return m ? m._cpxCtx || null : null;
  };
  const modBtn = (e) => (e.target instanceof Element ? e.target.closest(".cpx-mod-b") : null);
  const SLOP = 6;
  const PRESS_MS = 1500;

  let press = null;
  const pressFresh = () => !!press && performance.now() - press.t < PRESS_MS;
  function onPointerDown(e) {
    const b = modBtn(e);
    if (!b) {
      press = null;
      return;
    }
    const line = b.closest(".cpx-msg");
    press = {
      ctx: line ? line._cpxCtx || null : null,
      line,
      kind: b.dataset.cpxMod,
      i: b.dataset.cpxModI,
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
    };
  }

  function sameButton(p) {
    const box = p.ctx && p.ctx.el && p.ctx.el.mod;
    if (!box) return null;
    for (const b of box.querySelectorAll(".cpx-mod-b"))
      if (b.dataset.cpxMod === p.kind && b.dataset.cpxModI === p.i) return b;
    return null;
  }

  function target(e) {
    const b = modBtn(e);
    const p = press;
    press = null;

    if (!p)
      return b && e.type === "click" && e.detail === 0
        ? { ctx: ctxOf(b), kind: b.dataset.cpxMod, i: b.dataset.cpxModI, b }
        : null;
    if (!p.ctx || !p.line || !p.line.isConnected || p.line._cpxCtx !== p.ctx) return null;
    if (b && ctxOf(b) === p.ctx && b.dataset.cpxMod === p.kind && b.dataset.cpxModI === p.i)
      return { ctx: p.ctx, kind: p.kind, i: p.i, b };

    if (performance.now() - p.t > PRESS_MS || Math.abs(e.clientX - p.x) > SLOP || Math.abs(e.clientY - p.y) > SLOP)
      return null;
    const nb = sameButton(p);
    return nb ? { ctx: p.ctx, kind: p.kind, i: p.i, b: nb } : null;
  }

  function onClick(e) {
    const b = modBtn(e);

    if (!b && !(pressFresh() && e.detail > 0)) return;
    e.stopPropagation();
    e.preventDefault();
    if (e.detail > 1) {
      press = null;
      return;
    }
    const tg = target(e);
    if (!tg || !tg.ctx) return;
    if (tg.kind === "ban") toggleBan(tg.ctx);
    else if (tg.kind === "mute") {
      if (e.shiftKey) timeoutCtx(tg.ctx, M.lastTimeout());
      else if (typeof M.openFlyout === "function") M.openFlyout(tg.ctx, tg.b);
      else timeoutCtx(tg.ctx, 600);
    } else if (tg.kind === "act") runAction(tg.ctx, M.actions()[Number(tg.i)]);
    else if (tg.kind === "del") M.deleteCtx(tg.ctx);
    else if (tg.kind === "unrestrict") unrestrictCtx(tg.ctx);
  }
  function onContext(e) {
    const b = modBtn(e);
    if (!b && !pressFresh()) return;

    e.stopPropagation();
    e.preventDefault();
    const tg = target(e);
    if (!tg || tg.kind !== "mute" || !tg.ctx) return;
    timeoutCtx(tg.ctx, 600);
  }
  function onDown(e) {
    if (modBtn(e)) e.preventDefault();
  }
  function onOver(e) {
    const b = modBtn(e);
    if (
      b &&
      b.dataset.cpxMod === "mute" &&
      !b.classList.contains("cpx-mod-b--busy") &&
      !b.classList.contains("cpx-mod-b--open")
    )
      b.dataset.cpxTip = T().mute;
  }
  function attachRoot(root) {
    if (!root || root._cpxMod) return;
    root._cpxMod = true;
    root.addEventListener("pointerdown", onPointerDown, true);
    root.addEventListener("click", onClick, true);
    root.addEventListener("contextmenu", onContext, true);
    root.addEventListener("mousedown", onDown, true);
    root.addEventListener("mouseover", onOver, true);
    CPX.modSlider.attach(root, slider);
  }
  CPX.list.on("root", attachRoot);

  CPX.modButtons = { attachRoot };

  let sword = null;
  function paintSword() {
    if (!sword) return;
    const on = M.modeOn();
    sword.setActive(on);
    sword.el.classList.toggle("cpx-mod-sword--on", on);
    sword.setTitle(CPX.t(on ? "mod.sword.on" : "mod.sword.off"));
  }
  const listOn = () => {
    const s = typeof CPX.list.state === "function" ? CPX.list.state() : null;
    return !!(s && s.on);
  };
  const swordShown = () => M.canModerate() && listOn();

  function openModView(newTab) {
    const a = document.querySelector('div[data-test-selector="chat-input-buttons-container"] a[href*="/moderator/"]');
    const st = CPX.chat.state;
    const login = (st && st.login) || CPX.route.login || "";
    const href = a ? a.getAttribute("href") : /^[a-z0-9_]{1,25}$/.test(login) ? "/moderator/" + login : "";
    if (!href) return;
    if (newTab) window.open(new URL(href, location.origin).href, "_blank", "noopener");
    else if (a) a.click();
    else location.assign(href);
  }

  CPX.boot.add(
    "mod:buttons",
    () => {
      attachRoot(typeof CPX.list.root === "function" ? CPX.list.root() : null);

      sword = CPX.ui.inputButton({
        id: "cpx-mod",
        order: 10,
        icon: "sword",
        title: CPX.t("mod.sword.off"),
        visible: swordShown,
        onClick: (e) => openModView(!!(e && (e.ctrlKey || e.metaKey || e.shiftKey))),
      });
      sword.el.classList.add("cpx-mod-sword");
      sword.el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        M.setMode(!M.modeOn());
        paintSword();
      });

      sword.el.addEventListener("auxclick", (e) => {
        if (e.button !== 1) return;
        e.preventDefault();
        CPX.safely("mod:modview", () => openModView(true));
      });
      sword.el.addEventListener("mousedown", (e) => e.button === 1 && e.preventDefault());
      const sync = () => {
        sword.update();
        paintSword();

        document.documentElement.toggleAttribute("data-cpx-sword", swordShown());
      };
      M.on("mode", sync);
      M.on("roles", sync);
      for (const n of ["attach", "change", "detach"]) CPX.chat.on(n, sync);
      CPX.list.on("attach", sync);
      CPX.list.on("detach", sync);
      CPX.settings.on("general.lang", () => {
        tipKey = "";
        paintSword();
        CPX.line.refresh({});
      });
      sync();
    },
    85,
  );

  CPX.diag.add("modButtons", () => {
    let lines = 0;
    let buttons = 0;
    let handles = 0;
    const root = typeof CPX.list.root === "function" ? CPX.list.root() : null;
    if (root) {
      lines = root.querySelectorAll(".cpx-mod:not(:empty)").length;
      buttons = root.querySelectorAll(".cpx-mod-b").length;
      handles = root.querySelectorAll(".cpx-sl").length;
    }
    return {
      sword: !!(sword && sword.el.isConnected),
      mode: M.mode(),
      lines,
      buttons,
      handles,
      holds: holds.size,
      holding: holdOurs,
    };
  });
}
