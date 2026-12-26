export default function mainListLine(CPX) {
  const K = CPX.listKit;
  const SPACE = () => ({ kind: "text", text: " ", space: true });

  K.makeCtx = function (msg, opt) {
    opt = opt || {};
    const P = K.P();
    const st = CPX.chat.state;
    const me = K.me();
    const u = msg.user || null;
    const src = String(msg.sourceRoomID || (msg.sharedChat && msg.sharedChat.sourceRoomID) || "");
    const channelId = src || (st && st.channelId) || "";
    const sh = src && st && src !== st.channelId ? K.shared(src) : null;

    const channelLogin = sh || (src && st && src !== st.channelId) ? (sh && sh.login) || "" : (st && st.login) || "";
    let mention = false;
    for (const p of msg.messageParts || []) {
      if (!p) continue;
      if (
        p.type === P.CurrentUserHighlight ||
        (p.type === P.Mention && p.content && p.content.currentUserMentionRelation === 1)
      )
        mention = true;
    }
    const user =
      u && (u.userID || u.userLogin)
        ? {
            id: String(u.userID || ""),
            login: String(u.userLogin || "").toLowerCase(),
            displayName: String(u.userDisplayName || u.displayName || u.userLogin || ""),
            color: CPX.safe.hex(u.color || "") || "",
          }
        : null;
    const self = !!(me && user && ((user.id && user.id === me.id) || (!user.id && user.login === me.login)));

    if (!mention && !self && me && K.mentionsMe) mention = K.mentionsMe(msg, me);

    if (!mention && !self && K.wordHit) mention = !!K.wordHit(msg);
    if (mention && K.mentionMuted && K.mentionMuted(msg)) mention = false;
    return {
      msg,
      type: msg.type,
      id: String(msg.id || ""),
      channelId: String(channelId),
      channelLogin,
      sourceRoomId: src,
      user,
      badges: msg.badges || {},
      action: msg.messageType === 1,
      flags: {
        mention: mention && !self,
        firstMsg: !!msg.isFirstMsg,
        highlighted: !!opt.highlighted,
        reply: !!msg.reply,
        deleted: !!msg.deleted,
        historical: !!msg.isHistorical,
        self,
      },
      el: {},
      data: {},
    };
  };

  const words = (text, ctx, out) => CPX.tokens.words(text, ctx, out);

  function twEmoteUrls(id) {
    const theme = K.theme() === 0 ? "light" : "dark";
    const base = "https://static-cdn.jtvnw.net/emoticons/v2/" + encodeURIComponent(id) + "/default/" + theme + "/";
    return { 1: base + "1.0", 2: base + "2.0", 4: base + "3.0" };
  }
  K.twEmoteUrls = twEmoteUrls;

  const CHEER_TIERS = [100000, 10000, 5000, 1000, 100, 1];
  function cheerUrls(e) {
    const imgs = e.images || {};
    const set =
      imgs.themed === false && imgs.sources
        ? imgs.sources
        : imgs[K.theme() === 0 ? "light" : "dark"] || imgs.dark || imgs.sources;
    if (set && (set["1x"] || set["2x"]))
      return { 1: set["1x"] || set["2x"], 2: set["2x"] || set["1x"], 4: set["4x"] || set["3x"] || set["2x"] };
    const tier = CHEER_TIERS.find((t) => (e.cheerAmount || 0) >= t) || 1;
    const theme = K.theme() === 0 ? "light" : "dark";
    const b =
      "https://d3aqoihi2n8ty8.cloudfront.net/actions/" +
      encodeURIComponent(String(e.alt || "cheer").toLowerCase()) +
      "/" +
      theme +
      "/animated/" +
      tier +
      "/";
    return { 1: b + "1.gif", 2: b + "2.gif", 4: b + "4.gif" };
  }

  K.tokenize = function (ctx) {
    const P = K.P();
    const msg = ctx.msg;
    let parts = msg.messageParts;
    if (!Array.isArray(parts) || !parts.length)
      parts = msg.messageBody ? [{ type: P.Text, content: String(msg.messageBody) }] : [];
    const out = [];
    let prevNonText = false;
    for (const part of parts) {
      if (!part) continue;
      const t = part.type;
      const c = part.content;
      if (t !== P.Text && prevNonText) out.push(SPACE());
      prevNonText = t !== P.Text;
      if (t === P.Text) {
        words(c == null ? "" : c, ctx, out);
      } else if (t === P.Emote) {
        const e = c || {};
        if (e.cheerAmount) {
          out.push({
            kind: "cheer",
            prefix: String(e.alt || "Cheer"),
            amount: Number(e.cheerAmount) || 0,
            color: CPX.safe.hex(e.cheerColor || "") || "",
            urls: cheerUrls(e),
          });
        } else if (!e.emoteID || /^__(FFZ|BTTV)__/.test(String(e.emoteID))) {
          words(e.alt || "", ctx, out);
        } else {
          const id = String(e.emoteID);
          out.push({
            kind: "emote",
            provider: "twitch",
            id,
            name: String(e.alt || ""),
            urls: twEmoteUrls(id),
            zeroWidth: false,
            animated: false,
            scope: "twitch",
          });
        }
      } else if (t === P.Mention) {
        const r = String((c && c.recipient) || "").replace(/^@/, "");
        out.push({
          kind: "mention",
          login: r.toLowerCase(),
          text: "@" + r,
          relation: (c && c.currentUserMentionRelation) || 0,
        });
      } else if (t === P.CurrentUserHighlight) {
        out.push({ kind: "mention", login: String(c || "").toLowerCase(), text: String(c || ""), relation: 1 });
      } else if (t === P.Link || t === P.ClipLink || t === P.VideoLink) {
        out.push({
          kind: "link",
          url: String((c && c.url) || ""),
          text: String((c && (c.displayText || c.url)) || ""),
        });
      } else if (t === P.ModeratedText) {
        out.push({
          kind: "text",
          text: String((c && c.content) != null ? c.content : c || ""),
          moderated: true,
          censored: !!(part.isCensored || (c && c.isCensored)),
        });
      } else if (t === P.FlaggedSegment) {
        const orig = String(part.originalText || "");
        out.push({ kind: "flagged", text: orig, len: Number(part.length) || orig.length || 4 });
      } else if (t === P.Gif) {
        const title = String((c && c.title) || "GIF");
        out.push({ kind: "gif", id: String((c && c.id) || ""), url: String((c && c.url) || ""), title, text: title });
      } else if (typeof c === "string") {
        words(c, ctx, out);
      }
    }

    if (ctx._giant) {
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i].space) continue;
        if (out[i].kind === "emote" && out[i].provider === "twitch") out[i].giant = true;
        break;
      }
    }
    return CPX.tokens.transform(out, ctx);
  };

  function safeHref(url) {
    try {
      const u = new URL(url, "https://www.twitch.tv/");
      return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
    } catch (_) {
      return "";
    }
  }

  function imgSet(img, urls) {
    const u1 = CPX.safe.imgUrl(urls && urls[1]);
    const u2 = CPX.safe.imgUrl(urls && urls[2]);
    const u4 = CPX.safe.imgUrl(urls && urls[4]);
    if (!u1 && !u2) return false;
    img.src = u1 || u2;
    const ss = [];
    if (u1) ss.push(u1 + " 1x");
    if (u2) ss.push(u2 + " 2x");
    if (u4) ss.push(u4 + " 4x");
    img.srcset = ss.join(", ");
    return true;
  }
  K.imgSet = imgSet;

  const GIF_PREFS_MS = 2000;
  let gifPrefs = { show: true, animate: true };
  let gifPrefsAt = 0;
  const isCtx = (v) => v && typeof v === "object" && "Provider" in v && "Consumer" in v;
  K.gifPrefs = function () {
    const now = Date.now();
    if (now - gifPrefsAt < GIF_PREFS_MS) return gifPrefs;
    gifPrefsAt = now;
    const want = [
      ["show", K.find("gifsEnabledCtx", "GifsEnabledSettingContext", isCtx)],
      ["animate", K.find("gifAnimationsCtx", "GifAnimationsSettingContext", isCtx)],
    ].filter((x) => x[1]);
    const next = { show: true, animate: true };
    const list = CPX.chat.list && CPX.chat.list();
    let f = list && list._reactInternals;
    for (let n = 0; f && want.length && n < 1500; n++, f = f.return) {
      const t = f.type;
      if (!t) continue;
      for (let i = want.length - 1; i >= 0; i--) {
        const ctx = want[i][1];
        if (t !== ctx && t !== ctx.Provider && t._context !== ctx) continue;
        const v = f.memoizedProps && f.memoizedProps.value;
        if (v && typeof v.value === "boolean") next[want[i][0]] = v.value;
        want.splice(i, 1);
      }
    }
    gifPrefs = next;
    return gifPrefs;
  };
  function gifUrl(url) {
    try {
      const u = new URL(String(url || ""));
      return u.protocol === "https:" && /(^|\.)giphy\.com$/i.test(u.hostname) ? u.href : "";
    } catch (_) {
      return "";
    }
  }

  const BUILTIN = {
    gif(tk) {
      const title = tk.title || "GIF";
      const url = gifUrl(tk.url);
      const pref = K.gifPrefs();
      if (!url || !pref.show) return K.span("cpx-gif__title", title);
      const box = K.span("cpx-gif");
      box.dataset.cpxTip = title;
      const pic = document.createElement("picture");
      if (pref.animate) {
        const webp = document.createElement("source");
        webp.srcset = url.replace(/\.gif(?=[?&#]|$)/i, ".webp");
        webp.type = "image/webp";
        pic.appendChild(webp);
      }
      const img = document.createElement("img");
      img.className = "cpx-gif__img";
      img.alt = title;
      img.decoding = "async";
      img.src = pref.animate ? url : url.replace(/\.gif(?=[?&#]|$)/i, "_s.gif");
      img.addEventListener("error", () => box.replaceChildren(K.span("cpx-gif__title", title)), { once: true });
      pic.appendChild(img);
      box.appendChild(pic);
      return box;
    },
    emote(tk) {
      const box = document.createElement("span");
      box.className =
        "cpx-emote" + (tk.provider === "twitch" ? " cpx-emote--tw" : "") + (tk.giant ? " cpx-emote--giant" : "");
      const img = document.createElement("img");
      img.className = "cpx-emote__img";
      img.alt = tk.name || "";
      img.decoding = "async";
      if (!imgSet(img, tk.giant ? { 1: tk.urls && tk.urls[4] } : tk.urls)) return null;
      if (tk.provider !== "twitch" && tk.w && tk.h) {
        img.width = tk.w;
        img.height = tk.h;
      }
      box.dataset.cpxTip = tk.name || "";
      if (tk.provider === "twitch") {
        box.dataset.cpxEmote = tk.id;
        box.dataset.cpxEmoteName = tk.name || "";
      }
      box.appendChild(img);
      return box;
    },
    cheer(tk) {
      const wrap = K.span("cpx-cheer");
      const box = K.span("cpx-emote");
      const img = document.createElement("img");
      img.className = "cpx-emote__img";
      img.alt = tk.prefix + " " + tk.amount;
      img.decoding = "async";
      if (imgSet(img, tk.urls)) box.appendChild(img);
      const amt = document.createElement("strong");
      amt.className = "cpx-cheer__amount";
      amt.textContent = String(tk.amount);
      if (tk.color) amt.style.color = tk.color;
      wrap.append(box, amt);
      wrap.dataset.cpxTip = tk.prefix + " " + tk.amount;
      return wrap;
    },
    mention(tk) {
      const n = K.span("cpx-mention", tk.text);
      n.dataset.cpxLogin = tk.login || "";
      return n;
    },
    link(tk) {
      const href = safeHref(tk.url);
      if (!href) return document.createTextNode(tk.text || tk.url || "");
      const a = document.createElement("a");
      a.className = "cpx-link";
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = tk.text || tk.url;
      return a;
    },
    flagged(tk) {
      const n = K.span("cpx-flagged", "*".repeat(Math.min(64, tk.len || 4)));
      n.dataset.cpxReveal = "1";
      n._cpxText = tk.text;
      return n;
    },
    text(tk) {
      if (tk.censored) {
        const a = K.span("cpx-censored", "<" + K.twStr("hidden", "ChatLine", CPX.t("list.hidden")) + ">");
        a.dataset.cpxReveal = "1";
        a._cpxText = tk.text;
        return a;
      }
      if (tk.moderated) return K.span("cpx-moderated", tk.text);
      return document.createTextNode(tk.text);
    },
  };
  K.builtinRender = BUILTIN;

  K.renderTokens = (toks, ctx) => CPX.tokens.render(toks, ctx, BUILTIN);

  K.renderBadges = function (ctx) {
    const box = ctx.el.badges;
    if (!box) return;
    box.textContent = "";
    const b = ctx.badges;
    if (!b || typeof b !== "object") return;
    const src =
      ctx.sourceRoomId && CPX.chat.state && ctx.sourceRoomId !== CPX.chat.state.channelId ? ctx.sourceRoomId : "";
    for (const set of Object.keys(b)) {
      const info = K.badge(set, b[set], src, ctx._badgeSets);
      if (!info) continue;
      const img = document.createElement("img");
      img.className = "cpx-badge cpx-badge--tw";
      img.alt = info.title || set;
      img.decoding = "async";
      if (!imgSet(img, { 1: info.image1x, 2: info.image2x, 4: info.image4x })) continue;
      img.dataset.cpxTip = info.title || set;
      img.dataset.cpxBadge = set + "/" + b[set];

      img.addEventListener("error", () => {
        const back = img._cpxBack;
        img._cpxBack = null;
        if (back) back();
        else img.remove();
      });
      box.appendChild(img);
    }
  };

  K.renderName = function (ctx) {
    const n = ctx.el.name;
    if (!n || !ctx.user) return;
    n.className = "cpx-name";
    n.removeAttribute("title");
    n.removeAttribute("style");
    n.textContent = "";
    if (ctx._hidden && (!ctx._reveal || CPX.settings.get("chat.hideBlocked"))) {
      n.appendChild(K.span("cpx-name__hidden", K.twStr("User Hidden", "ChatLine", CPX.t("list.userHidden"))));
      return;
    }
    const personal = CPX.people?.find(ctx.user);
    const color = personal?.color || K.nameColor(ctx.user.color);
    if (personal?.alias) n.title = ctx.user.displayName + " (@" + ctx.user.login + ")";
    const u = ctx.msg.user || {};

    const intl = !!(u.isIntl && ctx.user.login && ctx.user.login !== String(ctx.user.displayName || "").toLowerCase());
    const loginOnly = intl && CPX.settings.get("chat.loginOnly");
    const main = K.span(
      "cpx-name__dn",
      personal?.alias || (loginOnly ? ctx.user.login : ctx.user.displayName || ctx.user.login),
    );
    n.appendChild(main);
    if (!personal?.alias && intl && !loginOnly) n.appendChild(K.span("cpx-name__intl", " (" + ctx.user.login + ")"));
    if (color) n.style.color = color;
    ctx.data.nameColor = color;
  };

  function attribution(ctx) {
    const m = ctx._mod || {};
    const mod = m.login;
    if (m.action === "ban" && mod)
      return K.twStr("(Banned by {modLogin})", "ChatLine", CPX.t("list.bannedBy", { mod }), { modLogin: mod });
    if (m.action === "timeout" && mod && m.duration)
      return K.twStr(
        "({duration}s Timeout by {modLogin})",
        "ChatLine",
        CPX.t("list.timeoutSecBy", { mod, n: m.duration }),
        { duration: m.duration, modLogin: mod },
      );
    if (m.action === "timeout" && mod)
      return K.twStr("(Timeout by {modLogin})", "ChatLine", CPX.t("list.timeoutBy", { mod }), { modLogin: mod });
    if (m.action === "delete" && mod)
      return K.twStr("(Deleted by {modLogin})", "ChatLine", CPX.t("list.deletedBy", { mod }), { modLogin: mod });
    return K.twStr("(Deleted)", "ChatLine", CPX.t("list.deleted"));
  }

  function delTag(ctx) {
    const m = ctx._mod || {};
    if (m.login) return attribution(ctx);
    if (m.action === "ban") return CPX.t("list.delBan");
    if (m.action === "timeout")
      return m.duration
        ? CPX.t("list.delTimeoutFor", { d: CPX.modSlider.short(m.duration) })
        : CPX.t("list.delTimeout");
    return K.twStr("(Deleted)", "ChatLine", CPX.t("list.deleted"));
  }

  function deletedBody(ctx, body) {
    const line = ctx.el.line;
    if (CPX.settings.get("chat.deletedDim")) {
      if (ctx._hidden && !ctx._reveal) return false;
      if (line) line.classList.add("cpx-del");
      body.append(content(ctx), K.span("cpx-del-tag", delTag(ctx)));
      return true;
    }
    if (!K.isMod()) {
      body.appendChild(
        K.span("cpx-del-notice", K.twStr("message deleted by a moderator.", "ChatLine", CPX.t("list.deletedNotice"))),
      );
      return true;
    }
    const disp = K.room().deletedMessageDisplay;
    if (disp === "BRIEF") {
      if (line) line.classList.add("cpx-gone");
      return true;
    }
    if (disp === "DETAILED") {
      const d = K.span("cpx-del-detailed");
      d.appendChild(content(ctx));
      body.append(d, K.span("cpx-del-by", attribution(ctx)));
      return true;
    }
    if (ctx._reveal) return false;
    const a = K.span("cpx-del-link", "<" + K.twStr("message deleted", "ChatLine", CPX.t("list.deletedLink")) + ">");
    a.dataset.cpxRevealLine = "1";
    body.appendChild(a);
    return true;
  }

  function content(ctx) {
    return K.refHidden(ctx) ? K.refStub() : K.renderTokens(K.tokenize(ctx), ctx);
  }

  K.renderBody = function (ctx) {
    const body = ctx.el.body;
    if (!body) return;
    body.textContent = "";
    if (ctx.el.line) ctx.el.line.classList.remove("cpx-gone", "cpx-del");

    body.className = "cpx-body" + (ctx.action ? " cpx-body--me" : "");

    if (ctx._hidden && CPX.settings.get("chat.hideBlocked") === true) {
      ctx._reveal = false;
      ctx.el.line?.classList.add("cpx-gone");
      return;
    }
    if (ctx._hidden && !ctx._reveal) {
      const a = K.span(
        "cpx-del-link",
        "<" + K.twStr("message hidden from blocked user", "ChatLine", CPX.t("list.hiddenBlocked")) + ">",
      );
      a.dataset.cpxRevealLine = "1";
      body.appendChild(a);
      return;
    }
    if (ctx.flags.deleted && deletedBody(ctx, body)) return;
    body.appendChild(content(ctx));
  };

  function replyHeader(ctx) {
    const r = ctx.msg.reply;
    if (!r || !r.parentDisplayName) return null;
    const me = K.me();
    const toMe = !!(me && r.parentUid && String(r.parentUid) === me.id);
    const pref = K.room().repliesAppearancePreference;
    const own = toMe || ctx.flags.self;
    if (pref && String(pref).toLowerCase() !== "expanded" && !own) {
      const pill = K.span("cpx-pill cpx-pill--reply");
      pill.append(K.icon("reply", 14), K.span("cpx-pill__text", r.parentDisplayName));
      pill.dataset.cpxTip = CPX.t("list.replyingTo", {
        user: "@" + r.parentDisplayName,
        text: String(r.parentMessageBody || ""),
      });
      return { pill };
    }
    let text = String(r.parentMessageBody || "");
    const tp = r.threadParentDisplayName;
    if (tp && text.toLowerCase().startsWith("@" + String(tp).toLowerCase() + " ")) text = text.slice(tp.length + 2);

    const who = K.span("cpx-reply__who", "@" + r.parentDisplayName);
    who.dir = "auto";
    who.dataset.cpxLogin = String(r.parentUserLogin || r.parentDisplayName || "").toLowerCase();
    if (r.parentUid) who.dataset.cpxUid = String(r.parentUid);
    let what;
    if (r.parentDeleted) {
      what = K.span(
        "cpx-reply__del",
        K.twStr("message deleted by a moderator.", "ReplyLine", CPX.t("list.replyDeleted")),
      );
    } else {
      what = K.span("", text);
      what.dir = "auto";
    }
    const line = K.div("cpx-reply__line");
    const f = K.tw("Replying to {username}: {message}", { username: who, message: what }, "ReplyLine");
    if (f && f.childNodes.length) line.appendChild(f);
    else line.append(CPX.t("list.replyPrefix"), who, ": ", what);
    line.title = r.parentDeleted ? what.textContent : text;
    const head = K.div("cpx-reply", [K.icon("reply", 17), K.div("cpx-reply__text", [line])]);
    head.dataset.cpxReplyTo = String(r.parentMsgId || "");
    return { head };
  }

  function highlightKind(ctx) {
    if (ctx.flags.deleted) return "";
    const st = CPX.chat.state;
    if (ctx.sourceRoomId && st && ctx.sourceRoomId !== st.channelId) return "";
    return ctx.msg.isFirstMsg ? "first" : "";
  }

  function applyHlColors() {
    const v = CPX.safe.hex(CPX.settings.get("chat.firstMsgColor"));
    const c = CPX.color.parse(v) || CPX.color.parse("#c466ff64");
    const a = v.length === 9 ? c.a : 0.235;
    const root = document.documentElement;
    root.classList.toggle("cpx-first-off", CPX.settings.get("chat.firstMsg") === false);
    root.style.setProperty("--cpx-first-bg", "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + +a.toFixed(3) + ")");
  }
  CPX.boot.add(
    "list:highlights",
    () => {
      applyHlColors();
      CPX.settings.on("chat.firstMsg", applyHlColors);
      CPX.settings.on("chat.firstMsgColor", applyHlColors);
      watchBlockedUsers(CPX);
    },
    41,
  );

  function sharedAvatar(ctx) {
    const st = CPX.chat.state;
    if (!ctx.sourceRoomId || !st) return null;
    const other = ctx.sourceRoomId !== st.channelId;

    if (!other && !K.isMod()) return null;
    const sh = K.shared(ctx.sourceRoomId);
    if (!sh) return null;
    const src = CPX.safe.imgUrl(sh.profileImageURL || "");
    const box = K.span("cpx-shared");
    if (src) {
      const img = document.createElement("img");
      img.className = "cpx-shared__av";
      img.src = src;
      img.alt = sh.displayName || sh.login || "";
      box.appendChild(img);
    }
    box.dataset.cpxTip = K.twStr(
      "Sent from {sourceChannelName}'s channel",
      "ChatLine",
      CPX.t("list.sentFrom", { channel: sh.displayName || sh.login }),
      { sourceChannelName: sh.displayName || sh.login },
    );
    return box;
  }

  K.buildMessage = function (ctx, opt) {
    opt = opt || {};
    if (opt.noCards) ctx._noCards = true;
    const line = K.div(
      "cpx-msg" +
        (opt.inline ? " cpx-msg--inline" : "") +
        (ctx.flags.self ? " cpx-msg--self" : "") +
        (ctx.flags.historical ? " cpx-msg--hist" : "") +
        (ctx.flags.mention ? " cpx-msg--mention" : ""),
    );
    line._cpxCtx = ctx;
    const hl = !opt.inline && !opt.noHighlight ? highlightKind(ctx) : "";
    if (hl) line.classList.add("cpx-msg--" + hl);
    if (opt.giant) ctx._giant = true;
    if (ctx.id) line.dataset.id = ctx.id;
    if (ctx.user) line.dataset.user = ctx.user.login;
    const inner = K.div("cpx-msg__in");
    line.appendChild(inner);

    const rh = ctx.msg.reply ? replyHeader(ctx) : null;
    const shared = sharedAvatar(ctx);
    if (rh && rh.head) {
      if (shared) rh.head.classList.add("cpx-reply--shared");
      inner.appendChild(rh.head);
    }

    const main = K.span("cpx-msg__main");
    const ts = K.span("cpx-ts", K.time(ctx.msg.timestamp));
    const mod = K.span("cpx-mod");
    const user = K.span("cpx-user");
    const badges = K.span("cpx-badges");
    const name = K.span("cpx-name");
    user.append(badges, name);
    const colon = K.span("cpx-colon", ctx.action ? " " : ": ");
    colon.setAttribute("aria-hidden", "true");
    const body = K.span("cpx-body");
    body.dir = "auto";
    main.append(ts, mod, user, colon);
    if (rh && rh.pill) main.appendChild(rh.pill);
    main.appendChild(body);
    inner.appendChild(shared ? K.div("cpx-msg__row", [shared, main]) : main);

    ctx.el = { line, mod, badges, name, colon, body, ts, user };
    if (ctx.user) {
      user.dataset.cpxLogin = ctx.user.login;
      K.renderName(ctx);
    } else {
      user.remove();
      colon.remove();
    }
    K.renderBadges(ctx);
    K.renderBody(ctx);
    CPX.line.decorate(ctx);
    return line;
  };

  K.refreshMessage = function (ctx, body) {
    if (!ctx || !ctx.el || !ctx.el.line) return;
    if (ctx.user) K.renderName(ctx);
    K.renderBadges(ctx);
    if (body) K.renderBody(ctx);
    CPX.line.decorate(ctx);
  };
}

export function watchBlockedUsers(CPX) {
  CPX.settings.on("chat.hideBlocked", () => {
    if (CPX.settings.get("chat.hideBlocked")) {
      CPX.list.each((ctx) => {
        if (!ctx._hidden && ctx.msg && CPX.listKit.blockedMsg(ctx.msg)) ctx._hidden = true;
      });
    }
    CPX.line.refresh({ test: (ctx) => !!ctx._hidden, body: true });
  });
}
