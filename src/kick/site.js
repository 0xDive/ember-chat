export default function kickSite(CPX) {
  CPX.siteBox = (() => {
    const log = CPX.log("kick-chat");
    const owners = new Map();
    const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,40}$/i;

    function owner(slug) {
      let p = owners.get(slug);
      if (p) return p;
      p = fetch("/api/v2/channels/" + encodeURIComponent(slug), {
        credentials: "omit",
        headers: { Accept: "application/json" },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const id = j && (j.user_id || (j.user && j.user.id));
          if (!/^\d{1,20}$/.test(String(id || ""))) return null;
          const room = j.chatroom && j.chatroom.id;
          return {
            id: String(id),
            name: String((j.user && j.user.username) || slug).slice(0, 40),
            slug,
            room: /^\d{1,20}$/.test(String(room || "")) ? String(room) : "",
          };
        })
        .catch((e) => {
          log.warn("канал Kick не узнали:", slug, e && e.message);
          return null;
        })
        .then((r) => {
          if (!r && owners.get(slug) === p) owners.delete(slug);
          return r;
        });
      owners.set(slug, p);
      return p;
    }

    return {
      name: "kick",
      prefix: "kick:",
      BOX: "#chatroom-messages",
      ROOT: "#channel-chatroom",
      frames: false,
      key(el) {
        const f = CPX.react.up(el, (x) => x.memoizedProps && typeof x.memoizedProps.channelSlug === "string", 12);
        const s = f && f.memoizedProps.channelSlug;
        return s && SLUG_RE.test(s) ? s.toLowerCase() : "";
      },
      resolve: (slug) => owner(slug),
    };
  })();

  CPX.siteRows = (() => {
    const ROW = "[data-index]";
    const INNER = "div[style*='chatroom-font-size']";
    const NAME = "button[data-prevent-expand='true']";
    const TEXT = "span.font-normal";
    const EMOTE_RE = /\[emote:(\d{1,20}):([^\]]{0,100})\]/g;
    const TYPES = new Set(["message", "reply"]);

    function message(row) {
      const inner = row.querySelector(INNER);
      const p = inner && CPX.react.props(inner);
      const kids = p && (Array.isArray(p.children) ? p.children : [p.children]);
      if (!kids) return null;
      for (const c of kids) {
        const m = c && c.props && c.props.message;
        if (m && typeof m === "object" && m.id && m.sender && typeof m.content === "string") return m;
      }
      return null;
    }

    function kickEmote(id, name) {
      const u = "https://files.kick.com/emotes/" + id + "/fullsize";
      return {
        kind: "emote",
        provider: "kick",
        id,
        name,
        urls: { 1: u, 2: u, 4: u },
        w: 0,
        h: 0,
        zeroWidth: false,
        animated: false,
        scope: "kick",
      };
    }

    const URL_RE = /^https?:\/\/[^\s<>"]{1,2000}$/i;
    CPX.tokens.addResolver(1, (word) => (URL_RE.test(word) ? { kind: "link", url: word, text: word } : null));

    return {
      ROW,
      list: (el) => el.firstElementChild,
      read(row) {
        const m = message(row);
        if (!m || !TYPES.has(m.type || "message") || !m.sender || !/^\d{1,20}$/.test(String(m.sender.id))) return null;
        const s = m.sender;
        return {
          id: String(m.id),
          key: m.content,
          content: m.content,
          room: m.chatroom_id ? String(m.chatroom_id) : "",
          user: { id: "kick:" + s.id, name: String(s.username || ""), color: (s.identity && s.identity.color) || "" },
        };
      },
      textOf(row, m) {
        for (const s of row.querySelectorAll(TEXT)) {
          if (s.classList.contains("cpx-own")) continue;
          const p = CPX.react.props(s);
          const c = p && p.children;
          const q = c && c.props ? c.props : p;
          if (q && q.id === m.id) return s;
        }
        return null;
      },
      nameOf(row, m) {
        const all = row.querySelectorAll(NAME);
        for (const b of all) if (b.title === m.user.name) return b;
        return all[0] || null;
      },
      tokens(m, ctx) {
        const content = m.content;
        const out = [];
        let last = 0;
        EMOTE_RE.lastIndex = 0;
        for (let x; (x = EMOTE_RE.exec(content));) {
          if (x.index > last) CPX.tokens.words(content.slice(last, x.index), ctx, out);
          out.push(kickEmote(x[1], x[2]));
          last = EMOTE_RE.lastIndex;
        }
        if (last < content.length) CPX.tokens.words(content.slice(last), ctx, out);
        return out;
      },
      native: (t) => t.provider === "kick",
      builtin: {
        link(tk) {
          let href = "";
          try {
            const u = new URL(tk.url);
            href = u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
          } catch (_) {}
          if (!href) return document.createTextNode(tk.text || tk.url || "");
          const a = document.createElement("a");
          a.className = "underline cpx-klink";
          a.href = href;
          a.target = "_blank";
          a.rel = "noopener noreferrer nofollow";
          a.textContent = tk.text || tk.url;
          return a;
        },
      },
      copyClass: (text) => text.className.replace(/\bfont-normal\b/, "").trim(),

      scroller: (el) => el,
      check(m, box) {
        if (box.room && m.room && m.room !== box.room) CPX.siteChat.resolve(box.el);
      },
    };
  })();
}
