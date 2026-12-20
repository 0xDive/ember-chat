export default function mainListMentions(CPX) {
  (() => {
    const K = CPX.listKit;
    const users = new CPX.LRU(5000);

    const waiting = new Set();
    const WAITING_MAX = 500;
    const NAME_CHARS = "[\\p{L}\\p{N}_]";

    function learn(u) {
      const login = u && String(u.userLogin || u.login || "").toLowerCase();
      if (!login) return;
      const id = String(u.userID || u.id || "");
      const color = CPX.safe.hex(u.color || "") || "";
      const prev = users.map.get(login);
      if (prev && prev.id === id && prev.color === color) return;
      users.set(login, { id: id || (prev && prev.id) || "", color: color || (prev && prev.color) || "" });
      if (waiting.has(login)) {
        waiting.delete(login);
        CPX.line.refresh({ login });
      }
    }

    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let reKey = "";
    let re = null;
    function meRegex(me) {
      const names = [
        ...new Set(
          [me.login, me.displayName]
            .map((x) =>
              String(x || "")
                .trim()
                .toLowerCase(),
            )
            .filter(Boolean),
        ),
      ];
      const key = names.join("\n");
      if (key !== reKey) {
        reKey = key;
        re = names.length
          ? new RegExp("(?:^|[^\\p{L}\\p{N}_])@?(?:" + names.map(esc).join("|") + ")(?!" + NAME_CHARS + ")", "iu")
          : null;
      }
      return re;
    }

    function plainText(msg) {
      const P = K.P();
      const parts = msg.messageParts;
      if (!Array.isArray(parts) || !parts.length) return String(msg.messageBody || "");
      let out = "";
      for (const p of parts) {
        if (!p) continue;
        const c = p.content;
        if (p.type === P.Text) out += c == null ? "" : String(c);
        else if (p.type === P.Mention) out += " @" + String((c && c.recipient) || "") + " ";
        else if (p.type === P.ModeratedText) out += String((c && c.content) != null ? c.content : c || "");
        else out += " ";
      }
      return out;
    }

    K.knownColor = (login) => {
      const u = users.map.get(String(login || "").toLowerCase());
      return (u && u.color) || "";
    };

    K.mentionsMe = function (msg, me) {
      if (!msg || !me) return false;
      const r = msg.reply;
      if (r && me.id && String(r.parentUid || "") === me.id) return true;
      const rx = meRegex(me);
      return !!(rx && rx.test(plainText(msg)));
    };

    let wordsSrc = null;
    let wordsRe = null;
    let wordsReG = null;
    let wordsBy = new Map();
    let wordsSound = false;
    function wordsRegex() {
      const list = CPX.settings.get("chat.highlightWords");
      if (list === wordsSrc) return wordsRe;
      wordsSrc = list;
      wordsBy = new Map();
      for (const x of Array.isArray(list) ? list : []) {
        const w = x && typeof x.w === "string" ? x.w.replace(/\s+/g, " ").trim().toLowerCase() : "";
        if (w && w.length <= 100 && !wordsBy.has(w)) wordsBy.set(w, x.s === true);
      }
      wordsSound = [...wordsBy.values()].some(Boolean);

      const ws = [...wordsBy.keys()].sort((a, b) => b.length - a.length);
      wordsReG = null;
      wordsRe = ws.length
        ? new RegExp("(?:^|[^\\p{L}\\p{N}_])(" + ws.map(esc).join("|") + ")(?!" + NAME_CHARS + ")", "iu")
        : null;
      if (wordsRe) wordsReG = new RegExp(wordsRe.source, "giu");
      return wordsRe;
    }

    K.wordHit = function (msg, needSound) {
      const rx = msg && wordsRegex();
      if (!rx) return null;
      const text = plainText(msg);
      if (!needSound) {
        const m = rx.exec(text);
        return m ? { w: m[1], sound: wordsBy.get(m[1].toLowerCase()) === true } : null;
      }
      for (const m of text.matchAll(wordsReG))
        if (wordsBy.get(m[1].toLowerCase()) === true) return { w: m[1], sound: true };
      return null;
    };

    const PING_GAP = 1500;
    let lastPing = -Infinity;
    let sndKey = "";
    let sndP = null;
    const wantSound = () => CPX.settings.get("chat.mentionSound") === true || (wordsRegex(), wordsSound);

    function twitchMention(msg) {
      const P = K.P();
      for (const p of msg.messageParts || []) {
        if (
          p &&
          (p.type === P.CurrentUserHighlight ||
            (p.type === P.Mention && p.content && p.content.currentUserMentionRelation === 1))
        )
          return true;
      }
      return false;
    }
    function customSound() {
      const key = String(CPX.settings.get("chat.mentionSoundFile") || "");
      if (!key) return Promise.resolve(null);
      if (key !== sndKey || !sndP) {
        sndKey = key;
        sndP = CPX.bg
          .call("sound.get", null, { timeout: 10000 })
          .then((r) => (r && r.b64 ? CPX.sound.decode(CPX.sound.fromB64(r.b64)) : null))
          .catch(() => null);
      }
      return sndP;
    }

    function volume() {
      const v = Number(CPX.settings.get("chat.mentionVolume"));
      const f = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : 1;
      return f * f;
    }
    function ping() {
      const vol = volume();
      if (!vol) return;
      if (!CPX.settings.get("chat.mentionSoundFile")) return CPX.sound.glass(vol);
      customSound().then((b) => (b ? CPX.sound.play(b, vol) : CPX.sound.glass(vol)));
    }

    function channelMuted() {
      const ch = String((CPX.chat.state && CPX.chat.state.login) || "").toLowerCase();
      const list = CPX.settings.get("chat.mentionMuteChannels");
      return !!ch && Array.isArray(list) && list.some((x) => String(x || "").toLowerCase() === ch);
    }

    let ignKey = null;
    let ignIds = new Set();
    let ignLogins = new Set();
    let ignWrite = null;
    const ignList = () => ignWrite || CPX.settings.get("chat.mentionIgnoreUsers");
    function ignSets() {
      const list = ignList();
      if (list !== ignKey) {
        ignKey = list;
        ignIds = new Set();
        ignLogins = new Set();
        for (const x of Array.isArray(list) ? list : []) {
          if (x && x.id) ignIds.add(String(x.id));
          if (x && x.login) ignLogins.add(String(x.login).toLowerCase());
        }
      }
      return ignIds.size || ignLogins.size;
    }

    function mutedUser(u) {
      if (!u || !ignSets()) return false;
      const id = String(u.userID || u.id || "");
      if (id && ignIds.has(id)) return true;
      const login = String(u.userLogin || u.login || "").toLowerCase();
      return !!login && ignLogins.has(login);
    }
    K.mentionMuted = (msg) => !!(msg && mutedUser(msg.user));
    K.onLiveMsg = function (rec) {
      const msg = rec && rec.msg;
      if (!msg || rec.hidden || rec.pendingDelete || msg.deleted || msg.isHistorical || !wantSound()) return;
      if (K.mentionMuted(msg) || channelMuted()) return;
      const me = K.me();
      const u = msg.user;
      if (me && u && ((u.userID && String(u.userID) === me.id) || String(u.userLogin || "").toLowerCase() === me.login))
        return;
      let sound = false;
      if (me && CPX.settings.get("chat.mentionSound") === true) sound = twitchMention(msg) || K.mentionsMe(msg, me);
      if (!sound && wordsSound) sound = !!K.wordHit(msg, true);
      if (!sound) return;
      const now = performance.now();
      if (now - lastPing < PING_GAP) return;
      lastPing = now;
      ping();
    };

    function remark(ctx) {
      const line = ctx && ctx.msg && ctx.el && ctx.el.line;
      if (!line || ctx.flags.self) return false;
      const me = K.me();
      const on =
        !K.mentionMuted(ctx.msg) &&
        (twitchMention(ctx.msg) || (!!me && K.mentionsMe(ctx.msg, me)) || !!K.wordHit(ctx.msg));
      if (on !== !!ctx.flags.mention) {
        ctx.flags.mention = on;
        line.classList.toggle("cpx-msg--mention", on);
      }
      return false;
    }

    function decorate(ctx) {
      if (ctx.msg && ctx.msg.user) learn(ctx.msg.user);
      const body = ctx.el && ctx.el.body;
      const line = ctx.el && ctx.el.line;
      const nodes = body && line ? line.querySelectorAll(".cpx-body .cpx-mention, .cpx-reply__who") : [];
      if (!nodes.length) {
        ctx.data.mentions = null;
        return;
      }
      const me = K.me();
      const myLogin = me ? String(me.login || "").toLowerCase() : "";
      const ids = new Set();
      const logins = new Set();
      for (const n of nodes) {
        const login = String(n.dataset.cpxLogin || "").toLowerCase();
        if (!login) continue;
        const u = users.map.get(login);
        let id = (u && u.id) || n.dataset.cpxUid || (login === myLogin && me && me.id) || "";

        if (!(u && u.color) && !waiting.has(login)) {
          if (waiting.size >= WAITING_MAX) waiting.delete(waiting.values().next().value);
          waiting.add(login);
        }

        delete n.dataset.cpxColor0;
        n.style.color = (u && u.color && K.nameColor(u.color)) || "";
        CPX.paints.dress(n, { id, login }, ctx.channelId);
        if (id) ids.add(id);
        logins.add(login);
      }
      ctx.data.mentions = { ids, logins };
    }

    function applyColor() {
      const on = CPX.settings.get("chat.mentionHighlight") !== false;
      const c = CPX.color.parse(CPX.settings.get("chat.mentionColor")) || CPX.color.parse("#7f3f49");
      const v = on && c ? "rgba(" + c.r + ", " + c.g + ", " + c.b + ", 0.5)" : "transparent";
      document.documentElement.style.setProperty("--cpx-mention-bg", v);
    }

    CPX.line.addDecorator({ name: "mentions", order: 35, fn: decorate });

    CPX.boot.add(
      "list:mentions",
      () => {
        CPX.chat.onMessage((msg) => {
          if (msg && msg.user && msg.user.userLogin) learn(msg.user);
        });
        applyColor();
        CPX.settings.on("chat.mentionHighlight", applyColor);
        CPX.settings.on("chat.mentionColor", applyColor);

        CPX.settings.on("chat.highlightWords", () => CPX.line.refresh({ test: remark }));
        CPX.settings.on("chat.mentionIgnoreUsers", () => {
          ignWrite = null;
          CPX.line.refresh({ test: remark });
        });

        const unlock = () => wantSound() && CPX.sound.unlock();
        document.addEventListener("pointerdown", unlock, { capture: true, passive: true });
        document.addEventListener("keydown", unlock, { capture: true, passive: true });
      },
      46,
    );

    CPX.mentions = {
      muted: (u) => mutedUser(u),

      setMuted(u, on) {
        const id = String((u && u.id) || "");
        const login = String((u && u.login) || "").toLowerCase();
        if (!id && !login) return;
        const list = (Array.isArray(ignList()) ? ignList() : []).filter(
          (x) => x && !((id && String(x.id || "") === id) || (login && String(x.login || "").toLowerCase() === login)),
        );
        if (on) list.push({ id, login });
        ignWrite = list;
        CPX.line.refresh({ test: remark });
        CPX.settings.set("chat.mentionIgnoreUsers", list);
      },
      volume,
    };

    CPX.diag.add("mentions", () => ({
      users: users.size,
      waiting: waiting.size,
      re: !!re,
      words: wordsBy.size,
      wordsSound,
      lastPing: Number.isFinite(lastPing) ? Math.round(lastPing) : 0,
      ignored: ignSets(),
      muteHere: channelMuted(),
    }));
  })();

  CPX.listKit.refHidden = () => false;
  CPX.listKit.refQuote = () => null;
}
