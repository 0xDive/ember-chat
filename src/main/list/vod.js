export default function mainListVod(CPX) {
  const K = CPX.listKit;
  const R = CPX.react;

  const rows = document.getElementsByClassName("cpx-vod");
  const contexts = new WeakMap();
  const owners = new Map();
  const on = () => CPX.settings.get("chat.ownList") !== false;

  function ownerOf(li, c) {
    const vid = String(c.videoId || "");
    const known = vid && owners.get(vid);
    if (known) return known;
    const f = R.up(
      li,
      (x) =>
        x.memoizedProps &&
        x.memoizedProps.data &&
        x.memoizedProps.data.video &&
        typeof x.memoizedProps.currentVideoTime === "number",
      60,
    );
    const o = f && f.memoizedProps.data.video.owner;
    const out =
      o && o.id
        ? { id: String(o.id), login: String(o.login || "").toLowerCase() }
        : { id: String(c.channelId || ""), login: "" };
    if (vid && o && o.id) {
      if (owners.size > 50) owners.clear();
      owners.set(vid, out);
    }
    return out;
  }

  function bodyOf(tokens) {
    const P = K.P();
    let s = "";
    for (const t of tokens) {
      const c = t && t.content;
      if (!t) continue;
      if (t.type === P.Text) s += c == null ? "" : String(c);
      else if (t.type === P.Emote) s += String((c && c.alt) || "");
      else if (t.type === P.Mention) s += "@" + String((c && c.recipient) || "");
      else if (t.type === P.Link) s += String((c && c.url) || "");
    }
    return s;
  }

  function adopt(li) {
    const old = contexts.get(li);
    if (!on()) {
      if (old) drop(old);
      return;
    }
    if (old || !li.isConnected) return;
    const f = R.up(li, (x) => x.memoizedProps && x.memoizedProps.messageContext, 6);
    const p = f && f.memoizedProps;
    const mc = p && p.messageContext;
    const c = mc && mc.comment;
    const a = (mc && mc.author) || {};
    const tw = li.querySelector(".video-chat__message-author");
    const box = tw && tw.parentElement;
    if (!c || !c.message || !box) return;
    const ctx = render(c, a, ownerOf(li, c), p.badgeSets);
    if (!ctx) return;
    const wrap = ctx._vodWrap;
    box.before(wrap);
    box.setAttribute("data-cpx-vod-tw", "");
    contexts.set(li, ctx);
    li.classList.add("cpx-vod");
    li.classList.toggle("cpx-vod--mention", !!ctx.flags.mention);
    ctx._vodLi = li;
    ctx._vodBox = box;
    sizes.observe(li);
  }

  function render(c, a, own, badgeSets) {
    const tokens = Array.isArray(c.message.tokens) ? c.message.tokens : [];
    const login = String(a.name || "").toLowerCase();
    const dn = String(a.displayName || a.name || "");
    const msg = {
      type: K.T().Message,
      id: String(c.id || ""),
      messageBody: bodyOf(tokens),
      messageParts: tokens,
      messageType: c.message.isAction ? 1 : 0,
      user: {
        userID: String(a.id || c.commenter || ""),
        userLogin: login,
        userDisplayName: dn,
        displayName: dn,
        color: c.message.userColor || "",
        isIntl: !!login && dn.toLowerCase() !== login,
      },
      badges: c.userBadges && typeof c.userBadges === "object" ? c.userBadges : {},
      timestamp: Date.parse(c.createdAt) || 0,
      sourceRoomID: own.id,
    };
    const ctx = K.makeCtx(msg, {});
    ctx.channelLogin = own.login || ctx.channelLogin;
    ctx._badgeSets = badgeSets || null;
    ctx._vod = true;
    const line = CPX.safely("vod:line", () => K.buildMessage(ctx, { inline: true, noHighlight: true, noCards: true }));
    if (!line) return;
    const wrap = document.createElement("div");
    wrap.className = "cpx-own cpx-vod__msg";
    wrap.appendChild(line);
    ctx._vodWrap = wrap;
    return ctx;
  }

  const NAME = '[data-a-target="chat-message-username"]';
  const overlays = new Map();
  const watched = new WeakSet();
  let stopFeed = null;
  let feedSlug = "";
  function clearBubble(box) {
    const ctx = overlays.get(box);
    if (!ctx) return;
    overlays.delete(box);
    ctx._bubbleObserver.disconnect();
    ctx._vodWrap.remove();
    box.removeAttribute("data-cpx-vod-tw");
  }

  function bubble(name) {
    const box = name.parentElement?.parentElement;
    if (!box?.isConnected || box.tagName !== "SPAN" || name.closest(".vod-message, .cpx-own")) return;
    const p = R.upProps(name, (v) => v?.message?.comment?.message && v.message.author, 10);
    const clip = p && R.upProps(name, (v) => v?.clip?.broadcaster && v.playheadRef, 18)?.clip;
    const c = p?.message.comment;
    const b = clip?.broadcaster;
    const prev = overlays.get(box);
    if (prev && prev.msg.id === String(c?.id) && prev._vodWrap.isConnected && clip?.slug === feedSlug) return;
    clearBubble(box);
    if (!b || clip.slug !== feedSlug || !c?.id || !Array.isArray(c.message.tokens) || !c.message.tokens.length) return;
    if (c.channelId && String(c.channelId) !== String(b.id)) return;
    const ctx = render(c, p.message.author, { id: String(b.id), login: b.login }, p.badgeSets);
    if (!ctx) return;
    ctx._vodWrap.classList.add("cpx-clip-bubble");
    box.before(ctx._vodWrap);
    box.setAttribute("data-cpx-vod-tw", "");
    overlays.set(box, ctx);
    readable(ctx);

    ctx._bubbleObserver = new MutationObserver(() => {
      const current = box.querySelector(NAME);
      if (current) CPX.safely("clip:bubble", () => bubble(current));
      else clearBubble(box);
    });
    ctx._bubbleObserver.observe(box, { subtree: true, childList: true, characterData: true });
    if (!watched.has(box)) {
      watched.add(box);
      CPX.dom.gone(box, () => {
        watched.delete(box);
        clearBubble(box);
      });
    }
  }

  function readable(ctx) {
    const n = ctx.el.name;
    if (n.classList.contains("cpx-painted") || !ctx.user?.color) return;
    n.style.color = CPX.color.readable(ctx.user.color, "#27272b", 4.5);
  }

  function syncFeed() {
    const slug = on() && CPX.clipView?.slugOf(location.href);
    if (slug === feedSlug && stopFeed) return;
    stopFeed?.();
    stopFeed = null;
    for (const box of overlays.keys()) clearBubble(box);
    feedSlug = slug;
    if (!slug) return;
    stopFeed = CPX.dom.on(NAME, bubble);
  }

  function drop(ctx) {
    contexts.delete(ctx._vodLi);
    sizes.unobserve(ctx._vodLi);
    ctx._vodWrap.remove();
    ctx._vodBox.removeAttribute("data-cpx-vod-tw");
    ctx._vodLi.classList.remove("cpx-vod", "cpx-vod--mention");
  }

  function refresh(test, body) {
    for (const [box, ctx] of overlays) {
      if (box.isConnected && test(ctx))
        CPX.safely("clip:refresh", () => {
          K.refreshMessage(ctx, body);
          readable(ctx);
        });
    }
    if (!rows.length) return;
    for (const li of Array.from(rows)) {
      const ctx = contexts.get(li);
      if (ctx && test(ctx)) CPX.safely("vod:refresh", () => K.refreshMessage(ctx, body));
    }
  }

  const sizes = new ResizeObserver((entries) => {
    let sc = null;
    for (const { target } of entries) {
      if (!target.isConnected || !contexts.has(target)) sizes.unobserve(target);
      else if (!sc) sc = target.closest(".video-chat__message-list-wrapper");
    }
    if (!sc || !sc.clientHeight || document.querySelector(".video-chat__sync-button")) return;
    const bottom = sc.scrollHeight - sc.clientHeight;
    if (sc.scrollTop < bottom - 1) sc.scrollTop = bottom;
  });

  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null;
    const u = t && t.closest(".cpx-vod__msg .cpx-user[data-cpx-login], .cpx-vod__msg .cpx-mention[data-cpx-login]");
    if (!u || !CPX.card || typeof CPX.card.open !== "function") return;
    const line = u.closest(".cpx-msg");
    const ctx = line && line._cpxCtx;
    if (!ctx) return;
    e.preventDefault();
    e.stopPropagation();
    const login = u.dataset.cpxLogin;
    const isAuthor = u.classList.contains("cpx-user") && ctx.user && ctx.user.login === login;
    CPX.card.open({
      login,
      id: isAuthor ? ctx.user.id : "",
      displayName: isAuthor ? ctx.user.displayName : "",
      channelId: ctx.channelId,
      channelLogin: ctx.channelLogin,
      event: e,
    });
  }

  CPX.boot.add(
    "list:vod",
    () => {
      CPX.dom.on(".vod-message", adopt);
      CPX.route.on(syncFeed);
      syncFeed();
      document.addEventListener("click", onClick, true);
      CPX.settings.on("chat.ownList", (v) => {
        syncFeed();

        const items = v === false ? Array.from(rows) : document.querySelectorAll(".vod-message");
        for (const li of items) CPX.safely("vod:toggle", () => adopt(li));
      });

      CPX.emotes.on("change", (id) => refresh((ctx) => !id || ctx.channelId === String(id), true));
      CPX.cosm.on("change", (ids) =>
        refresh((ctx) => !Array.isArray(ids) || (!!ctx.user && ids.includes(ctx.user.id)), true),
      );

      const noTime = () =>
        document.documentElement.classList.toggle("cpx-vod-notime", CPX.settings.get("chat.vodNoTime") === true);
      noTime();
      CPX.settings.on("chat.vodNoTime", noTime);
    },
    49,
  );

  CPX.diag.add("listVod", () => ({ lines: rows.length, bubbles: overlays.size, owners: owners.size }));
}
