export default function mainListActions(CPX) {
  const K = CPX.listKit;
  const E = K.E;

  const ctxOf = (el) => {
    const m = el && el.closest(".cpx-msg");
    return m ? m._cpxCtx || null : null;
  };

  CPX.list.openTwitchCard = function (login, opt) {
    opt = opt || {};
    const api = K.cardApi();
    if (!api || typeof api.onShowViewerCard !== "function" || !login) return false;
    const anchor =
      opt.anchor ||
      (opt.event && opt.event.currentTarget && opt.event.currentTarget.getBoundingClientRect
        ? opt.event.currentTarget
        : null) ||
      (opt.event && opt.event.target);
    const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    const sh = opt.sourceRoomID && K.shared(opt.sourceRoomID);
    api.onShowViewerCard(
      String(login).toLowerCase(),
      "chat_message",
      opt.messageId || "",
      r ? r.bottom : 0,
      undefined,
      undefined,
      opt.sourceRoomID || undefined,
      sh ? sh.login : undefined,
    );
    return true;
  };

  function nameClick(e, ctx, login, anchor) {
    for (const h of CPX.list._nameClick) if (h(ctx, e) === true) return true;
    return CPX.list.openTwitchCard(login, { messageId: ctx && ctx.id, sourceRoomID: ctx && ctx.sourceRoomId, anchor });
  }

  function emoteCard(el) {
    const api = K.cardApi();
    if (!api || typeof api.onShowEmoteCard !== "function") return false;
    const ctx = ctxOf(el);
    const st = CPX.chat.state || {};
    const r = el.getBoundingClientRect();
    api.onShowEmoteCard({
      channelID: st.channelId || "",
      channelLogin: st.login || "",
      emoteID: el.dataset.cpxEmote,
      emoteCode: el.dataset.cpxEmoteName || "",
      sourceID: (ctx && ctx.id) || "",
      emoteSourceType: "chat",
      referrerID: (ctx && ctx.user && ctx.user.id) || "",
      initialTopOffset: r.bottom,
      initialBottomOffset: r.top,
    });
    return true;
  }

  function canReply(ctx) {
    if (!ctx || !ctx.user || !ctx.id || /^cpx-/.test(ctx.id) || ctx.data.noReply) return false;
    const st = CPX.chat.state;
    if (!st || !st.loggedIn) return false;
    const r = ctx.msg && ctx.msg.reply;

    if (ctx.flags.self && !r && ctx.msg.nonce && !ctx.data.idOk) return false;
    if (ctx.flags.deleted && !r) return false;
    return !!K.inputTray();
  }

  function trayIcon() {
    const path = K.reactEl("path", {
      d: "M8 6V3L2.5 8.5 8 14v-3.2c3.9 0 6.6 1.2 8.5 4.2-.8-4.2-3.2-8-8.5-9z",
      fill: "currentColor",
    });
    return K.reactEl(
      "svg",
      { width: 20, height: 20, viewBox: "0 0 20 20", "aria-hidden": "true", children: path },
      "i",
    );
  }

  function trayClose() {
    const label = CPX.t("ui.close");
    const path = K.reactEl("path", {
      d: "M8.5 10 4 5.5 5.5 4 10 8.5 14.5 4 16 5.5 11.5 10l4.5 4.5-1.5 1.5-4.5-4.5L5.5 16 4 14.5 8.5 10z",
      fill: "currentColor",
    });
    const svg = K.reactEl("svg", {
      width: 20,
      height: 20,
      viewBox: "0 0 20 20",
      "aria-hidden": "true",
      children: path,
    });
    const onClick = () => {
      const inst = K.inputTray();
      if (inst) inst.props.setTray(null);
      const input = document.querySelector('[data-a-target="chat-input"]');
      if (input) input.focus();
    };
    return K.reactEl(
      "button",
      { type: "button", className: "cpx-reply-tray__close", "aria-label": label, title: label, onClick, children: svg },
      "x",
    );
  }

  function trayBody(ctx, text) {
    const el = K.reactEl("div", { className: "cpx-reply-tray__body" }, "b");
    el.ref = (box) => {
      if (!box || box.firstChild) return;
      const line = CPX.safely("list:replyTray", () => {
        const c = K.makeCtx(ctx.msg);
        const l = K.buildMessage(c, { noHighlight: true, noCards: true });
        for (const x of l.querySelectorAll(".cpx-reply, .cpx-pill--reply, .cpx-ts, .cpx-mod")) x.remove();
        l.classList.add("cpx-reply-tray__msg");
        return l;
      });
      if (line) box.appendChild(line);
      else box.textContent = text;
    };
    return el;
  }

  CPX.list.reply = function (ctx) {
    const inst = K.inputTray();
    if (!inst || !ctx || !ctx.user) return false;
    const m = ctx.msg || {};
    const r = m.reply;
    const text = String(m.messageBody || "");
    const who = ctx.user.displayName || ctx.user.login;
    const title = K.twStr("Replying to @{username}:", "ChatLine", CPX.t("list.replyingToShort", { user: who }), {
      username: who,
    });
    const header = K.reactEl("div", {
      className: "cpx-reply-tray__head",
      children: [
        trayIcon(),
        K.reactEl("span", { className: "cpx-reply-tray__title", children: title }, "t"),
        trayClose(),
      ],
    });
    const body = trayBody(ctx, text);
    const reply = {
      parentMsgId: ctx.id,
      parentMessageBody: text,
      parentUid: ctx.user.id,
      parentUserLogin: ctx.user.login,
      parentDisplayName: ctx.user.displayName,
    };
    if (r && (r.threadParentMsgId || r.parentMsgId)) {
      reply.threadParentMsgId = r.threadParentMsgId || r.parentMsgId;
      reply.threadParentUserLogin = r.threadParentUserLogin || r.parentUserLogin;
      reply.threadParentDeleted = !!r.threadParentDeleted;
    }
    inst.props.setTray({
      type: "reply",
      header,
      body,
      inputValueOverride: "",
      sendButtonOverride: "reply",
      disableBits: true,
      disablePaidPinnedChat: true,
      disableChat: !!ctx.flags.deleted,
      sendMessageHandler: { type: "reply", additionalMetadata: { reply } },
    });
    const input = document.querySelector('[data-a-target="chat-input"]');
    if (input) setTimeout(() => input.focus(), 0);
    return true;
  };

  let bar = null;
  let barCtx = null;
  let barAt = 0;
  const ARRIVE_MS = 220;

  const extra = [];
  CPX.list.addHoverButton = function (o) {
    if (!o || !o.id || typeof o.show !== "function" || typeof o.click !== "function") return () => {};
    extra.push(o);
    extra.sort((a, b) => (a.order || 0) - (b.order || 0));
    if (bar) bar.remove();
    bar = null;
    return () => {
      const i = extra.indexOf(o);
      if (i >= 0) extra.splice(i, 1);
      if (bar) bar.remove();
      bar = null;
    };
  };
  function hoverBar() {
    if (bar) return bar;
    bar = K.div("cpx-icons");
    for (const x of extra) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cpx-icon-btn cpx-icons__x";
      b.dataset.cpxHb = x.id;
      b.appendChild(K.icon(x.icon || x.id, 14));
      bar.appendChild(b);
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cpx-icon-btn cpx-icons__reply";
    btn.appendChild(K.icon("reply", 14));
    bar.appendChild(btn);
    return bar;
  }

  const sharedTip = () => !!(CPX.tip && typeof CPX.tip.register === "function");
  CPX.boot.add(
    "listTip",
    () => {
      if (sharedTip())
        CPX.tip.register("[data-cpx-tip]", (el) => (el.dataset.cpxTip ? { title: el.dataset.cpxTip } : null));
    },
    41,
  );

  let lastT = null;
  let movedAt = 0;
  let stillEl = null;
  function setStill(el) {
    if (el === stillEl) return;
    if (stillEl) stillEl.classList.remove("cpx-still");
    stillEl = el || null;
    if (stillEl) stillEl.classList.add("cpx-still");
  }
  function onRest(e) {
    if (performance.now() - movedAt < 120) return;
    const t = e.target instanceof Element ? e.target : null;
    setStill(t && t.closest(".cpx-chat__lines > *"));

    if (bar && bar.parentNode && !(t && t.closest(".cpx-msg") && t.closest(".cpx-msg").contains(bar))) {
      bar.remove();
      barCtx = null;
    }
    if (tipFor && !(t && tipFor.contains(t))) hideTip();
  }
  function onMove(e) {
    movedAt = performance.now();
    setStill(null);
    if (e.target === lastT) return;
    lastT = e.target;
    onOver(e);
  }

  function onOver(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const tipEl = !sharedTip() && t.closest("[data-cpx-tip]");
    if (tipEl && E.root && E.root.contains(tipEl)) showTip(tipEl);
    else hideTip();

    const line = t.closest(".cpx-msg");
    if (
      !line ||
      line.classList.contains("cpx-msg--inline") ||
      (bar && bar.parentNode && line.contains(bar) && barCtx === line._cpxCtx)
    )
      return;
    const ctx = line._cpxCtx;
    const replyOk = CPX.settings.get("chat.replyButton") !== false && canReply(ctx);
    const shown = ctx ? extra.filter((x) => CPX.safely("list:hoverBtn", () => x.show(ctx)) === true) : [];
    if (!replyOk && !shown.length) {
      if (bar) bar.remove();
      barCtx = null;
      return;
    }
    const b = hoverBar();
    for (const xb of b.querySelectorAll(".cpx-icons__x")) {
      const x = extra.find((e) => e.id === xb.dataset.cpxHb);
      const on = !!x && shown.includes(x);
      xb.hidden = !on;
      if (on) {
        const lab = typeof x.label === "function" ? CPX.safely("list:hoverBtn", () => x.label(ctx)) : "";
        if (lab) {
          xb.setAttribute("aria-label", lab);
          xb.dataset.cpxTip = lab;
        }
      }
    }
    const btn = b.querySelector(".cpx-icons__reply");
    btn.hidden = !replyOk;
    const label = replyOk
      ? K.twStr("Click to reply to @{username}", "ChatLine", CPX.t("list.replyTo", { user: ctx.user.displayName }), {
          username: ctx.user.displayName,
        })
      : "";
    btn.setAttribute("aria-label", label);
    barCtx = ctx;
    barAt = performance.now();
    const inner = line.querySelector(".cpx-msg__in");
    if (inner) inner.appendChild(b);
  }

  let tip = null;
  let tipFor = null;
  let tipTimer = 0;
  function showTip(el) {
    if (el === tipFor) return;
    tipFor = el;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => {
      if (tipFor !== el || !el.isConnected) return;
      const text = el.dataset.cpxTip;
      if (!text) return;
      if (!tip) {
        tip = K.div("cpx-own cpx-tip cpx-mz cpx-k1 cpx-t-tip");
        tip.setAttribute("role", "tooltip");
        tip._text = K.span("cpx-tip__text", "");
        const tail = document.createElement("i");
        tail.className = "cpx-mz-tail";
        tip.append(tip._text, tail);
      }
      const was = tip.classList.contains("cpx-tip--on") && !tip.classList.contains("cpx-mz-out");
      tip._text.textContent = text;
      if (!tip.isConnected) document.body.appendChild(tip);
      tip.style.left = "0px";
      tip.style.top = "-9999px";
      tip.classList.add("cpx-tip--on");
      const r = el.getBoundingClientRect();
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      let x = Math.round(r.left + r.width / 2 - w / 2);
      x = Math.max(4, Math.min(window.innerWidth - w - 4, x));
      let y = Math.round(r.top - h - 9);
      tip.dataset.side = "top";
      if (y < 4) {
        y = Math.round(r.bottom + 9);
        tip.dataset.side = "bottom";
      }
      tip.style.left = x + "px";
      tip.style.top = y + "px";
      tip.style.setProperty(
        "--cpx-tail-x",
        Math.round(Math.max(6, Math.min(w - 18, r.left + r.width / 2 - x - 6))) + "px",
      );
      if (!was) CPX.mz.in(tip);
    }, 80);
  }
  function hideTip() {
    clearTimeout(tipTimer);
    tipFor = null;
    if (tip && tip.classList.contains("cpx-tip--on")) {
      const t = tip;
      CPX.mz.out(t, () => tipFor === null && t.classList.remove("cpx-tip--on"));
    }
  }

  function onClick(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const rv = t.closest("[data-cpx-reveal]");
    if (rv) {
      if (rv._cpxText != null) {
        rv.textContent = rv._cpxText;
        rv.classList.add("cpx-revealed");
      }
      rv.removeAttribute("data-cpx-reveal");
      rv.removeAttribute("data-cpx-tip");
      return;
    }
    const rl = t.closest("[data-cpx-reveal-line]");
    if (rl) {
      const ctx = ctxOf(rl);
      if (ctx) {
        ctx._reveal = true;
        K.refreshMessage(ctx, true);
      }
      e.preventDefault();
      return;
    }
    const xb = t.closest(".cpx-icons__x");
    if (xb) {
      e.stopPropagation();
      if (performance.now() - barAt < ARRIVE_MS) return;
      const x = extra.find((o) => o.id === xb.dataset.cpxHb);
      if (x && barCtx) CPX.safely("list:hoverBtn", () => x.click(barCtx, xb));
      return;
    }
    if (t.closest(".cpx-icons__reply")) {
      e.stopPropagation();

      if (performance.now() - barAt < ARRIVE_MS) return;
      if (barCtx) CPX.list.reply(barCtx);
      return;
    }

    const rh = !t.closest(".cpx-reply__who") && t.closest(".cpx-reply[data-cpx-reply-to], .cpx-pill--reply");
    if (rh && CPX.list.openThread) {
      const ctx = ctxOf(rh);
      if (ctx && CPX.safely("list:thread", () => CPX.list.openThread(ctx, e))) {
        e.preventDefault();
        return;
      }
    }

    const user = t.closest(".cpx-user, .cpx-nlink, .cpx-mention, .cpx-reply__who");
    if (user && /^[a-z0-9_]{1,25}$/.test(user.dataset.cpxLogin || "")) {
      const ctx = ctxOf(user);
      const login = user.dataset.cpxLogin;
      const shown = (user.textContent || "").replace(/^@/, "").trim();
      const pseudo =
        ctx && ctx.user && ctx.user.login === login
          ? ctx
          : { user: { id: "", login, displayName: shown || login }, id: "", flags: {}, data: {}, el: {}, msg: null };
      nameClick(e, pseudo, login, user);
      e.preventDefault();
      return;
    }
    const em = t.closest("[data-cpx-emote]");
    if (em) {
      emoteCard(em);
      return;
    }
  }

  function onTwClick(e) {
    if (!CPX.list._nameClick.length) return;
    const t = e.target;
    if (!(t instanceof Element) || !t.closest(".cpx-tw")) return;

    const el = t.closest('.chatter-name, .chat-line__username, [data-a-target="chat-message-username"]');
    if (!el) return;
    const action = t.closest('button, a, [role="button"], [role="link"], input, select, textarea');
    if (action && action !== el && el.contains(action)) return;
    const holder = el.closest("[data-a-user]") || el.querySelector("[data-a-user]");

    let login = holder && holder.getAttribute("data-a-user");
    if (!login) {
      const f = CPX.react.up(
        el,
        (n) => n.memoizedProps && typeof (n.memoizedProps.login || n.memoizedProps.userLogin) === "string",
        12,
      );
      if (f) login = f.memoizedProps.login || f.memoizedProps.userLogin;
    }
    login = String(login || el.textContent || "")
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(login)) return;
    const pseudo = {
      user: { id: "", login, displayName: el.textContent || login },
      id: "",
      flags: {},
      data: {},
      el: {},
      msg: null,
    };
    for (const h of CPX.list._nameClick) {
      if (h(pseudo, e) === true) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
    }
  }

  function onContext(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const em = t.closest(".cpx-em, img.chat-line__message--emote, img.chat-image");
    if (em && E.root && E.root.contains(em)) {
      const tok = em.__cpxEmote;
      const img = em.tagName === "IMG" ? em : em.querySelector("img.cpx-em-img");
      const name = String((tok && tok.name) || (img && img.alt) || "").trim();
      if (
        name &&
        !/\s/.test(name) &&
        CPX.input &&
        typeof CPX.input.insert === "function" &&
        CPX.input.insert(name, { word: true })
      ) {
        e.preventDefault();
        return;
      }
    }

    const nm = t.closest(".cpx-user[data-cpx-login], .cpx-mention[data-cpx-login], .cpx-reply__who[data-cpx-login]");
    if (
      nm &&
      E.root &&
      E.root.contains(nm) &&
      CPX.settings.get("chat.nameRightClick") !== "off" &&
      nameAction(nm, ctxOf(nm))
    ) {
      e.preventDefault();
      return;
    }
    if (!CPX.list._ctxMenu.length) return;
    const ctx = ctxOf(t);
    if (!ctx) return;
    const where = t.closest(".cpx-user") ? "name" : "line";
    for (const h of CPX.list._ctxMenu) {
      if (h(ctx, e, where) === true) {
        e.preventDefault();
        return;
      }
    }
  }

  function nameAction(el, ctx) {
    const author = el.classList.contains("cpx-user");
    if (author && CPX.settings.get("chat.nameRightClick") === "reply" && canReply(ctx) && CPX.list.reply(ctx))
      return true;
    const login = String((author && ctx && ctx.user ? ctx.user.login : el.dataset.cpxLogin) || "").toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(login)) return false;
    const dn = author && ctx && ctx.user ? String(ctx.user.displayName || "") : "";
    const name = dn && dn.toLowerCase() === login ? dn : login;
    return !!(CPX.input && typeof CPX.input.insert === "function" && CPX.input.insert("@" + name, { word: true }));
  }

  CPX.i18n.add({
    ru: { "list.copy": "Копировать сообщение", "list.copied": "Скопировано" },
    en: { "list.copy": "Copy message", "list.copied": "Copied" },
  });
  const copyText = (ctx) => {
    const m = ctx && ctx.msg;
    if (!m || ctx.flags.deleted || ctx._hidden) return "";
    return String(m.messageBody || "").trim();
  };
  function writeClip(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function")
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => legacyCopy(text),
      );
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    ta.remove();
    return ok;
  }
  CPX.boot.add(
    "list:copy",
    () =>
      CPX.list.addHoverButton({
        id: "copy",
        order: 90,
        icon: "copy",
        show: (ctx) => CPX.settings.get("chat.copyButton") !== false && !!copyText(ctx),
        label: () => CPX.t("list.copy"),
        click: (ctx, btn) => {
          const text = copyText(ctx);
          if (!text) return;
          writeClip(text).then((ok) => {
            if (!ok || !btn.isConnected) return;
            const svg = btn.querySelector("svg");
            if (svg) svg.replaceWith(K.icon("check", 14));
            btn.dataset.cpxTip = CPX.t("list.copied");
            setTimeout(() => {
              const s = btn.querySelector("svg");
              if (s) s.replaceWith(K.icon("copy", 14));
              btn.dataset.cpxTip = CPX.t("list.copy");
            }, 1200);
          });
        },
      }),
    45,
  );

  CPX.list.on("root", (root) => {
    root.addEventListener("click", onClick);
    root.addEventListener("click", onTwClick, true);
    root.addEventListener("contextmenu", onContext);
    root.addEventListener("mouseover", onRest);
    root.addEventListener("mousemove", onMove, { passive: true });
    root.addEventListener("mouseleave", () => {
      hideTip();
      if (bar) bar.remove();
      barCtx = null;
      lastT = null;
      setStill(null);
    });
    root.addEventListener("scroll", hideTip, true);
  });
}
