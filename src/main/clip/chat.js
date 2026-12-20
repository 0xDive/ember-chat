export default function mainClipChat(CPX) {
  CPX.clipChat = (() => {
    const K = CPX.listKit;
    const el = CPX.el;
    const t = CPX.t;
    const log = CPX.log("clips");
    const CHAT_PRE = 30;
    const CHAT_MAX = 150;
    const CHAT_PAGES = 25;
    const TICK_MS = 120;
    const QC =
      "query CpxClipChat($id: ID!, $off: Int) { video(id: $id) { id comments(contentOffsetSeconds: $off) { " +
      "edges { node { id contentOffsetSeconds createdAt commenter { id login displayName } " +
      "message { userColor userBadges { setID version } fragments { text emote { emoteID } mention { login } } } } } pageInfo { hasNextPage } } } }";
    const IMG =
      "title image1x: imageURL(size: NORMAL) image2x: imageURL(size: DOUBLE) image4x: imageURL(size: QUADRUPLE)";
    const QG = "query CpxClipBadgesG { badges { setID version " + IMG + " } }";
    const QB = "query CpxClipBadgesC($id: ID!) { user(id: $id) { id broadcastBadges { setID version " + IMG + " } } }";
    const URL_RE = /^https?:\/\/\S+$/i;
    const MENTION_RE = /^@([A-Za-z0-9_]{2,25})(.*)$/;

    CPX.i18n.add({
      ru: { "cv.chat": "Повтор чата" },
      en: { "cv.chat": "Chat replay" },
    });

    let globals = null;
    function globalBadges() {
      if (!globals)
        globals = CPX.gql.query(QG, {}, { timeout: 15000 }).then(
          (d) => (d && d.badges) || [],
          () => ((globals = null), []),
        );
      return globals;
    }
    function badgeSets(list) {
      const m = new Map();
      for (const b of list) if (b && b.setID) m.set(b.setID + "/" + b.version, b);
      return {
        getBadge(set, v) {
          const b = m.get(set + "/" + v);
          return b ? { title: b.title || set, image1x: b.image1x, image2x: b.image2x, image4x: b.image4x } : null;
        },
      };
    }

    function textParts(P, text, out) {
      let buf = "";
      const flush = () => {
        if (buf) out.push({ type: P.Text, content: buf });
        buf = "";
      };
      for (const w of String(text).split(/(\s+)/)) {
        if (!w) continue;
        const m = MENTION_RE.exec(w);
        if (m) {
          flush();
          out.push({ type: P.Mention, content: { recipient: m[1], currentUserMentionRelation: 0 } });
          if (m[2]) buf += m[2];
        } else if (URL_RE.test(w)) {
          flush();
          out.push({ type: P.Link, content: { url: w, displayText: w } });
        } else buf += w;
      }
      flush();
    }
    function msgOf(n, ch) {
      const P = K.P();
      const m = n.message || {};
      const parts = [];
      let body = "";
      for (const f of Array.isArray(m.fragments) ? m.fragments : []) {
        if (!f) continue;
        const text = String(f.text || "");
        body += text;
        if (f.emote && f.emote.emoteID)
          parts.push({ type: P.Emote, content: { emoteID: String(f.emote.emoteID), alt: text } });
        else if (f.mention && f.mention.login)
          parts.push({
            type: P.Mention,
            content: { recipient: String(f.mention.login), currentUserMentionRelation: 0 },
          });
        else textParts(P, text, parts);
      }
      const u = n.commenter || {};
      const login = String(u.login || "").toLowerCase();
      const dn = String(u.displayName || u.login || "");
      const badges = {};
      for (const b of Array.isArray(m.userBadges) ? m.userBadges : [])
        if (b && b.setID) badges[b.setID] = String(b.version || "1");
      return {
        type: K.T().Message,
        id: String(n.id || ""),
        messageBody: body,
        messageParts: parts,
        messageType: 0,
        user: {
          userID: String(u.id || ""),
          userLogin: login,
          userDisplayName: dn,
          displayName: dn,
          color: m.userColor || "",
          isIntl: !!login && dn.toLowerCase() !== login,
        },
        badges,
        timestamp: Date.parse(n.createdAt) || 0,
        sourceRoomID: ch.id,
      };
    }

    function create(c, winRoot, modal) {
      const vid = c && c.video && /^\d+$/.test(String(c.video.id)) ? String(c.video.id) : "";
      const b = (c && c.broadcaster) || {};
      if (!vid || c.videoOffsetSeconds == null || !b.id) return null;
      const host = winRoot && winRoot.getRootNode && winRoot.getRootNode().host;
      if (!host) return null;
      const ch = { id: String(b.id), login: String(b.login || "").toLowerCase() };
      const start = Number(c.videoOffsetSeconds) || 0;
      const end = start + (Number(c.durationSeconds) || 60) + 1;
      const S = {
        items: [],
        next: 0,
        video: null,
        closed: false,
        raf: 0,
        last: 0,
        lastT: -1,
        stick: true,
        sets: null,
        lines: new Set(),
        offs: [],
      };

      const name = "cpx-clipchat-" + Math.random().toString(36).slice(2, 10);
      const node = el("section", { class: "cv__chat cv__chat--wait", "aria-label": t("cv.chat") }, [
        el("div", { class: "cv__chathead", text: t("cv.chat") }),
        el("div", { class: "cv__chatwell cpx-mz cpx-k2 cpx-t-well" }, [
          el("div", { class: "cv__chatslot" }, [el("slot", { name })]),
        ]),
      ]);

      const list = el("div", { class: "cpx-cfeed__list" });
      const scroll = el("div", { class: "cpx-cfeed__scroll", tabindex: "-1" }, [
        el("div", { class: "cpx-cfeed__top" }),
        list,
      ]);
      const light = el("div", { class: "cpx-own cpx-clight cpx-clight--feed cpx-clipchat", slot: name }, [scroll]);
      for (const ev of ["mouseover", "mouseout", "pointerdown"]) light.addEventListener(ev, (e) => e.stopPropagation());
      host.append(light);

      let touchedAt = 0;
      const touched = () => (touchedAt = performance.now());
      for (const ev of ["wheel", "touchmove", "keydown", "pointerdown"])
        scroll.addEventListener(ev, touched, { passive: true });
      scroll.addEventListener(
        "scroll",
        () => {
          if (performance.now() - touchedAt < 1200)
            S.stick = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 8;
        },
        { passive: true },
      );
      const toBottom = () => S.stick && (scroll.scrollTop = scroll.scrollHeight);
      const ro = new ResizeObserver(toBottom);
      ro.observe(list);
      ro.observe(scroll);

      light.addEventListener("click", (e) => {
        const tg = e.target instanceof Element ? e.target : null;
        const u = tg && tg.closest(".cpx-user[data-cpx-login], .cpx-mention[data-cpx-login]");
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
          channelId: ch.id,
          channelLogin: ch.login,
          event: e,
          overModal: modal,
        });
      });

      function lineOf(it) {
        const ctx = K.makeCtx(msgOf(it.n, ch), {});
        ctx.channelLogin = ch.login || ctx.channelLogin;
        ctx._badgeSets = S.sets;
        const line = CPX.safely("clipchat:line", () => K.buildMessage(ctx, { noHighlight: true, noCards: true }));
        if (!line) return null;
        K.feedName(ctx);
        S.lines.add(ctx);
        return line;
      }
      function trim() {
        while (list.childElementCount > CHAT_MAX) {
          const f = list.firstElementChild;
          if (f._cpxCtx) S.lines.delete(f._cpxCtx);
          f.remove();
        }
      }
      function add(from, to) {
        const frag = document.createDocumentFragment();
        for (let i = Math.max(from, to - CHAT_MAX); i < to; i++) {
          const ln = lineOf(S.items[i]);
          if (ln) frag.appendChild(ln);
        }
        list.appendChild(frag);
        trim();
        toBottom();
      }

      function sync() {
        if (S.closed || !S.items.length) return;
        const T = S.video ? S.video.currentTime || 0 : 0;
        const back = T < S.lastT - 0.4;
        let k = back ? 0 : S.next;
        while (k < S.items.length && S.items[k].t <= T) k++;
        if (back || k - S.next > CHAT_MAX) {
          list.textContent = "";
          S.lines.clear();
          add(0, k);
          S.stick = true;
        } else if (k > S.next) add(S.next, k);
        S.next = k;
        S.lastT = T;
      }
      function loop() {
        S.raf = 0;
        if (S.closed) return;
        const now = performance.now();
        if (now - S.last >= TICK_MS) {
          S.last = now;
          sync();
        }
        if (S.video && !S.video.paused) S.raf = requestAnimationFrame(loop);
      }
      const kick = () => {
        sync();
        if (!S.raf && S.video && !S.video.paused) S.raf = requestAnimationFrame(loop);
      };

      S.offs.push(
        CPX.emotes.on("change", (id) => {
          if (id && String(id) !== ch.id) return;
          for (const ctx of S.lines) CPX.safely("clipchat:refresh", () => K.refreshMessage(ctx, true));
        }),
        CPX.cosm.on("change", (ids) => {
          for (const ctx of S.lines)
            if (!Array.isArray(ids) || (ctx.user && ids.includes(ctx.user.id)))
              CPX.safely("clipchat:refresh", () => K.refreshMessage(ctx, true));
        }),
      );
      CPX.emotes.channel(ch.id, ch.login);

      function place(nodes) {
        const bySec = new Map();
        for (const n of nodes) {
          const s = Number(n.contentOffsetSeconds);
          if (!bySec.has(s)) bySec.set(s, []);
          bySec.get(s).push(n);
        }
        const out = [];
        for (const [s, arr] of [...bySec.entries()].sort((a, b) => a[0] - b[0]))
          arr.forEach((n, i) => out.push({ t: s - start + i / arr.length, n }));
        return out;
      }
      (async () => {
        const from = Math.max(0, start - CHAT_PRE);
        const seen = new Set();
        const got = [];
        let pages = 0;
        const [g, cb] = await Promise.all([
          globalBadges(),
          CPX.gql.query(QB, { id: ch.id }, { timeout: 15000 }).then(
            (d) => (d && d.user && d.user.broadcastBadges) || [],
            () => [],
          ),
        ]);
        S.sets = badgeSets([...g, ...cb]);
        try {
          let off = from;
          for (; pages < CHAT_PAGES && !S.closed; pages++) {
            const d = await CPX.gql.query(QC, { id: vid, off }, { timeout: 15000 });
            const conn = d && d.video && d.video.comments;
            const edges = (conn && conn.edges) || [];
            if (!edges.length) break;
            let top = -1;
            for (const e of edges) {
              const n = e && e.node;
              if (!n) continue;
              const o = Number(n.contentOffsetSeconds) || 0;
              if (o > top) top = o;
              if (seen.has(n.id)) continue;
              seen.add(n.id);
              if (o >= from && o <= end) got.push(n);
            }

            if (got.length && !S.closed) {
              S.items = place(got);
              node.classList.remove("cv__chat--wait");
              kick();
            }
            if (top > end || !conn.pageInfo || !conn.pageInfo.hasNextPage) break;

            off = top > off ? top : off + 1;
          }
        } catch (e) {
          log.debug("повтор чата клипа не загрузился:", e && e.message);
        }
        if (S.closed) return;
        if (!got.length) node.classList.add("cv__chat--none");
        log.debug("повтор чата клипа:", got.length, "сообщений,", pages + 1, "стр.");
      })();

      return {
        node,
        attach(v) {
          S.video = v;
          for (const ev of ["play", "seeked", "timeupdate"]) v.addEventListener(ev, kick);
          kick();
        },
        destroy() {
          S.closed = true;
          if (S.raf) cancelAnimationFrame(S.raf);
          ro.disconnect();
          for (const off of S.offs) if (typeof off === "function") off();
          light.remove();
          S.lines.clear();
        },
      };
    }

    return { create };
  })();
}
