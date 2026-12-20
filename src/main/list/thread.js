export default function mainListThread(CPX) {
  const K = CPX.listKit;
  const log = K.log;
  const MSG_MAX = 3000;
  const THREAD_MAX = 300;
  const THREAD_LEN = 200;

  CPX.i18n.add({
    ru: {
      "thread.title": "Ветка ответов",
      "thread.titleN": "Ветка ответов ({n})",
      "thread.reply": "Ответить в ветку",
      "thread.open": "Открыть ветку ответов",
      "thread.gone": "первое сообщение ветки уже не в памяти",
    },
    en: {
      "thread.title": "Reply thread",
      "thread.titleN": "Reply thread ({n})",
      "thread.reply": "Reply to thread",
      "thread.open": "Open the reply thread",
      "thread.gone": "the thread's first message is no longer in memory",
    },
  });

  const M = { channel: "", msgs: new CPX.LRU(MSG_MAX), threads: new CPX.LRU(THREAD_MAX), open: new Set() };

  const rootOf = (m) => {
    const r = m && m.reply;
    return r ? String(r.threadParentMsgId || r.parentMsgId || "") : "";
  };
  const tsOf = (m) => Number(m && m.timestamp) || 0;

  function reset(ch) {
    M.channel = ch || "";
    M.msgs = new CPX.LRU(MSG_MAX);
    M.threads = new CPX.LRU(THREAD_MAX);
  }

  function remember(m) {
    if (!m || typeof m !== "object" || !m.id) return;
    const T = K.T();
    if (m.type !== T.Message) return;
    const id = String(m.id);
    M.msgs.set(id, m);
    const root = rootOf(m);
    if (!root || root === id) return;
    let list = M.threads.get(root);
    if (!list) M.threads.set(root, (list = []));
    if (list.some((x) => String(x.id) === id)) return;
    list.push(m);
    if (list.length > THREAD_LEN) list.shift();
    for (const w of M.open) if (w.root === root) CPX.safely("thread:live", () => w.add(m));
  }

  function collect(root) {
    const byId = new Map();
    const add = (m) => m && m.id && !byId.has(String(m.id)) && byId.set(String(m.id), m);
    for (const m of M.threads.get(root) || []) add(m);
    let first = M.msgs.get(root) || null;
    CPX.list.each((ctx) => {
      const m = ctx.msg;
      if (!m || !m.id) return;
      if (String(m.id) === root) first = first || m;
      else if (rootOf(m) === root) add(m);
    });
    const replies = [...byId.values()].filter((m) => String(m.id) !== root).sort((a, b) => tsOf(a) - tsOf(b));
    return { first, replies };
  }

  function lineOf(m, root) {
    const ctx = K.makeCtx(m);
    const line = K.buildMessage(ctx, { noHighlight: true, noCards: true });
    const r = m.reply;
    if (r && String(r.parentMsgId || "") === root) {
      const head = line.querySelector(".cpx-reply");
      if (head) head.remove();
      const pill = line.querySelector(".cpx-pill--reply");
      if (pill) pill.remove();
    }
    return line;
  }

  function ghostOf(replies, root) {
    const direct = replies.find((m) => m.reply && String(m.reply.parentMsgId || "") === root) || replies[0];
    const r = (direct && direct.reply) || {};
    const who =
      r.threadParentDisplayName ||
      (String(r.parentMsgId || "") === root ? r.parentDisplayName : "") ||
      r.threadParentUserLogin ||
      "";
    const text = String(r.parentMsgId || "") === root ? String(r.parentMessageBody || "") : "";
    const line = K.div("cpx-msg cpx-thread__ghost");
    const inner = K.div("cpx-msg__in");
    const main = K.span("cpx-msg__main");
    if (who) {
      const name = K.span("cpx-thread__who", "@" + who);
      name.dataset.cpxLogin = String(r.threadParentUserLogin || r.parentUserLogin || who).toLowerCase();
      main.append(name, K.span("cpx-colon", ": "));
    }
    main.appendChild(K.span("cpx-body", text || CPX.t("thread.gone")));
    inner.appendChild(main);
    line.appendChild(inner);
    return line;
  }

  CPX.list.openThread = function (ctx, e) {
    const m = ctx && ctx.msg;
    const root = rootOf(m) || (m && m.id ? String(m.id) : "");
    if (!root) return false;
    const chat = CPX.chat.state || {};
    const { first, replies } = collect(root);
    const slotName = "cpx-thread-" + CPX.uid();
    const slot = document.createElement("slot");
    slot.name = slotName;

    const light = CPX.el("div", { class: "cpx-own cpx-spamlist cpx-threadlist", slot: slotName });
    const list = CPX.el("div", { class: "cpx-spamlist__list" });
    light.appendChild(list);
    let firstCtx = null;

    const ctxs = new Set();
    const listDel = new Map();
    CPX.list.each(
      (c) => c.flags && c.flags.deleted && c.id && listDel.set(String(c.id), c._mod || { action: "delete" }),
    );
    const track = (line) => {
      const c = line && line._cpxCtx;
      if (!c) return;
      ctxs.add(c);
      const was = c.id && listDel.get(String(c.id));
      if (was) CPX.safely("thread:deleted", () => K.markDeletedCtx(c, was));
    };
    const offMod = CPX.list.on("moderated", (e) => {
      for (const c of ctxs)
        if ((e.id && String(c.id) === e.id) || (e.login && c.user && c.user.login === e.login))
          CPX.safely("thread:deleted", () => K.markDeletedCtx(c, e.info));
    });
    if (first) {
      const line = CPX.safely("thread:first", () => lineOf(first, root));
      if (line) {
        line.classList.add("cpx-thread__first");
        firstCtx = line._cpxCtx || null;
        list.appendChild(line);
        track(line);
      }
    } else list.appendChild(ghostOf(replies, root));
    const shown = new Set();
    let lastCtx = null;
    const append = (r) => {
      const id = String(r.id);
      if (shown.has(id)) return false;
      shown.add(id);
      const line = CPX.safely("thread:line", () => lineOf(r, root));
      if (!line) return false;
      lastCtx = line._cpxCtx || lastCtx;
      list.appendChild(line);
      track(line);
      return true;
    };
    for (const r of replies) append(r);

    const title = () => (shown.size ? CPX.t("thread.titleN", { n: shown.size }) : CPX.t("thread.title"));
    const replyBtn = CPX.ui.button({
      label: CPX.t("thread.reply"),
      icon: "reply",
      size: "sm",
      onClick: () => {
        const target = firstCtx || lastCtx;
        if (target && CPX.list.reply(target)) win.close();
      },
    });
    const canReply = () => !!(CPX.chat.state && CPX.chat.state.loggedIn && (firstCtx || lastCtx));
    replyBtn.disabled = !canReply();
    const win = CPX.ui.window({
      kind: "thread",
      title: title(),
      body: CPX.el("div", { class: "cpx-threadwin" }, [
        slot,
        CPX.el("div", { class: "cpx-threadwin__foot" }, [replyBtn]),
      ]),
      width: 440,
      className: "cpx-threadwin-win",
      event: e,
      onClose: () => {
        M.open.delete(w);
        offMod();
        ctxs.clear();
        light.remove();
      },
    });
    const w = {
      root,
      add(r) {
        const atEnd = light.scrollHeight - light.scrollTop - light.clientHeight < 24;
        if (!append(r)) return;
        win.setTitle(title());
        replyBtn.disabled = !canReply();
        if (atEnd) light.scrollTop = light.scrollHeight;
        win.fit();
      },
    };
    M.open.add(w);

    for (const t of ["mouseover", "mouseout", "pointerdown"]) light.addEventListener(t, (ev) => ev.stopPropagation());

    if (CPX.modButtons) CPX.modButtons.attachRoot(light);
    light.addEventListener("click", (ev) => {
      const t =
        ev.target instanceof Element
          ? ev.target.closest(
              ".cpx-user[data-cpx-login], .cpx-mention[data-cpx-login], .cpx-reply__who[data-cpx-login], .cpx-thread__who[data-cpx-login]",
            )
          : null;
      if (!t) return;
      ev.preventDefault();
      const login = t.dataset.cpxLogin;
      const line = t.closest(".cpx-msg");
      const lc = line && line._cpxCtx;
      const author = t.classList.contains("cpx-user") && lc && lc.user && lc.user.login === login;
      CPX.card.open({
        login,
        id: author ? lc.user.id : "",
        displayName: author ? lc.user.displayName : "",
        channelId: chat.channelId,
        channelLogin: chat.login,
        event: ev,
        parent: win,
      });
    });
    const host = win.el.getRootNode().host;
    if (host) host.appendChild(light);
    requestAnimationFrame(() => {
      light.scrollTop = light.scrollHeight;
      win.fit();
    });
    log.debug("ветка ответов:", root, "сообщений", shown.size + (first ? 1 : 0));
    return true;
  };

  CPX.boot.add(
    "list:thread",
    () => {
      if (CPX.ui && CPX.ui.addIcon)
        CPX.ui.addIcon("reply", ["M8 5.2L3.6 9.4 8 13.6", "M4.2 9.4h6.6a5 5 0 0 1 5 5v1.2"]);
      CPX.chat.onMessage((m) => CPX.safely("thread:remember", () => remember(m)));

      const sync = () => {
        const ch = (CPX.chat.state && CPX.chat.state.channelId) || "";
        if (!ch || ch === M.channel) return;
        if (M.channel) reset(ch);
        else M.channel = ch;
      };
      CPX.chat.on("attach", sync);
      CPX.chat.on("change", sync);
      sync();
    },
    45,
  );

  CPX.diag.add("listThread", () => ({
    channel: M.channel,
    msgs: M.msgs.map.size,
    threads: M.threads.map.size,
    open: M.open.size,
  }));
}
