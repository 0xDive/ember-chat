export default function mainCardFeed(CPX) {
  CPX.card._feed = (() => {
    const C = CPX.card;
    const log = C.log;
    const K = CPX.listKit;

    CPX.i18n.add({
      ru: {
        "card.feed.empty": "Нет недавних сообщений",
        "card.feed.today": "Сегодня",
        "card.feed.yesterday": "Вчера",
        "card.feed.timeout": "{name} получил мут на {what}",
        "card.feed.ban": "{name} забанен",
        "card.feed.unban": "С {name} снят бан",
        "card.feed.untimeout": "С {name} снят мут",
        "card.feed.by": "модератор {mod}",
        "card.feed.automod": "задержано AutoMod",
        "card.feed.automod.DENIED": "отклонено",
        "card.feed.automod.EXPIRED": "не рассмотрено",
        "card.feed.automod.PENDING": "ждёт решения",
        "card.feed.automod.ALLOWED": "пропущено",
        "card.feed.caughtCat": "{what} ({cat})",
        "card.feed.w.s": ({ n }) => n + " " + CPX.i18n.plural(n, ["секунду", "секунды", "секунд"]),
        "card.feed.w.m": ({ n }) => n + " " + CPX.i18n.plural(n, ["минуту", "минуты", "минут"]),
        "card.feed.w.h": ({ n }) => n + " " + CPX.i18n.plural(n, ["час", "часа", "часов"]),
        "card.feed.w.d": ({ n }) => n + " " + CPX.i18n.plural(n, ["день", "дня", "дней"]),
        "card.feed.w.w": ({ n }) => n + " " + CPX.i18n.plural(n, ["неделю", "недели", "недель"]),
      },
      en: {
        "card.feed.empty": "No recent messages",
        "card.feed.today": "Today",
        "card.feed.yesterday": "Yesterday",
        "card.feed.timeout": "{name} was timed out for {what}",
        "card.feed.ban": "{name} was banned",
        "card.feed.unban": "{name} was unbanned",
        "card.feed.untimeout": "{name}'s timeout was removed",
        "card.feed.by": "by {mod}",
        "card.feed.automod": "caught by AutoMod",
        "card.feed.automod.DENIED": "denied",
        "card.feed.automod.EXPIRED": "expired",
        "card.feed.automod.PENDING": "pending",
        "card.feed.automod.ALLOWED": "allowed",
        "card.feed.caughtCat": "{what} ({cat})",
        "card.feed.w.s": ({ n }) => n + (n === 1 ? " second" : " seconds"),
        "card.feed.w.m": ({ n }) => n + (n === 1 ? " minute" : " minutes"),
        "card.feed.w.h": ({ n }) => n + (n === 1 ? " hour" : " hours"),
        "card.feed.w.d": ({ n }) => n + (n === 1 ? " day" : " days"),
        "card.feed.w.w": ({ n }) => n + (n === 1 ? " week" : " weeks"),
      },
    });

    const el = CPX.el;
    const MAX_ITEMS = 5000;
    const FILL_MAX_STEPS = 10;
    const MODLOG_EMPTY_MAX = 20;
    const MODLOG_RETRY_MS = 60000;
    const FRESH_EDGE_MS = 2 * 60000;
    const TAIL_REFRESH_MS = 30000;
    const NATURAL_EMPTY = 64;
    const store = new CPX.LRU(40);
    const UNIT = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

    function words(sec) {
      sec = Math.round(Number(sec) || 0);
      for (const u of ["w", "d", "h", "m"])
        if (sec >= UNIT[u] && sec % UNIT[u] === 0) return CPX.t("card.feed.w." + u, { n: sec / UNIT[u] });
      return CPX.t("card.feed.w.s", { n: sec });
    }

    const dayKey = (t) => {
      const d = new Date(t);
      return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    };
    function dayLabel(t) {
      const now = new Date(CPX.clock.now());
      const k = dayKey(t);
      if (k === dayKey(now)) return CPX.t("card.feed.today");
      if (k === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)))
        return CPX.t("card.feed.yesterday");
      const d = new Date(t);
      const o =
        d.getFullYear() === now.getFullYear()
          ? { day: "numeric", month: "long" }
          : { day: "numeric", month: "long", year: "numeric" };
      try {
        return new Intl.DateTimeFormat(CPX.i18n.lang === "ru" ? "ru-RU" : "en-US", o).format(d).replace(/\s*г\.$/, "");
      } catch (_) {
        return d.toDateString();
      }
    }

    function unescapeTag(v) {
      return String(v || "").replace(/\\(.)/g, (m, c) =>
        c === "s" ? " " : c === ":" ? ";" : c === "\\" ? "\\" : c === "r" ? "\r" : c === "n" ? "\n" : c,
      );
    }

    function parseIrc(raw) {
      let s = String(raw || "").replace(/[\r\n]+$/, "");
      const tags = Object.create(null);
      if (s[0] === "@") {
        const sp = s.indexOf(" ");
        if (sp < 0) return null;
        for (const kv of s.slice(1, sp).split(";")) {
          const eq = kv.indexOf("=");
          if (eq > 0) tags[kv.slice(0, eq)] = unescapeTag(kv.slice(eq + 1));
          else if (kv) tags[kv] = "";
        }
        s = s.slice(sp + 1);
      }
      let prefix = "";
      if (s[0] === ":") {
        const sp = s.indexOf(" ");
        if (sp < 0) return null;
        prefix = s.slice(1, sp);
        s = s.slice(sp + 1);
      }
      let trailing = null;
      const ti = s.indexOf(" :");
      if (ti >= 0) {
        trailing = s.slice(ti + 2);
        s = s.slice(0, ti);
      }
      const parts = s.split(" ").filter(Boolean);
      const command = parts.shift() || "";
      return { tags, prefix, command: command.toUpperCase(), params: parts, trailing };
    }

    const URL_RE = /^(?:https?:\/\/)[^\s]+$/i;

    const BARE_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,12})(?::\d{1,5})?(?:[/?#]\S*)?$/i;
    const TLDS = new Set(
      "com net org ru su ua by kz uz kg am ge az md tv gg io me co to fm ly be gl im cc la ai app dev xyz info biz pro live stream online site store shop club link news tech team games us uk ca au de fr es it pl nl eu cz se no fi dk at ch lt lv ee tr il jp kr cn in br mx ar".split(
        " ",
      ),
    );
    const MENTION_RE = /^@([A-Za-z0-9_]{1,25})([.,!?:;]*)$/;

    function textParts(P, text, out) {
      let buf = "";
      const flush = () => {
        if (buf) out.push({ type: P.Text, content: buf });
        buf = "";
      };
      let bare = null;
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
        } else if (w.length <= 400 && (bare = BARE_RE.exec(w)) && TLDS.has(bare[1].toLowerCase())) {
          flush();
          out.push({ type: P.Link, content: { url: "https://" + w, displayText: w } });
        } else buf += w;
      }
      flush();
    }

    function partsFromIrc(text, emotesTag, off) {
      const P = K.P();
      const chars = Array.from(text);
      const ranges = [];
      const shift = Math.max(0, off | 0);
      for (const grp of String(emotesTag || "").split("/")) {
        const [id, pos] = grp.split(":");
        if (!id || !pos || !/^[\w-]+$/.test(id)) continue;
        for (const p of pos.split(",")) {
          const [a, b] = p.split("-").map((v) => Number(v) - shift);
          if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= a && b < chars.length)
            ranges.push({ a, b, id });
        }
      }
      ranges.sort((x, y) => x.a - y.a);
      const out = [];
      let at = 0;
      for (const r of ranges) {
        if (r.a < at) continue;
        if (r.a > at) textParts(P, chars.slice(at, r.a).join(""), out);
        out.push({ type: P.Emote, content: { emoteID: r.id, alt: chars.slice(r.a, r.b + 1).join("") } });
        at = r.b + 1;
      }
      if (at < chars.length) textParts(P, chars.slice(at).join(""), out);
      return out;
    }
    function badgesOf(tag) {
      const out = {};
      for (const b of String(tag || "").split(",")) {
        const [set, ver] = b.split("/");
        if (set && ver != null && /^[\w-]+$/.test(set)) out[set] = ver;
      }
      return out;
    }
    const ID_RE = /^\d{1,20}$/;
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;

    const intl = (dn, login) => !!(dn && login && String(dn).toLowerCase() !== login);

    function msgFromIrc(x, t) {
      const tg = x.tags;
      let text = x.trailing || "";
      let action = false;
      const am = /^\u0001ACTION (.*)\u0001?$/.exec(text);
      if (am) {
        action = true;
        text = am[1].replace(/\u0001$/, "");
      }
      const login = String(x.prefix.split("!")[0] || tg.login || "").toLowerCase();
      let reply = null;
      let off = 0;
      if (tg["reply-parent-msg-id"]) {
        reply = {
          parentMsgId: tg["reply-parent-msg-id"],
          parentDisplayName: tg["reply-parent-display-name"] || tg["reply-parent-user-login"] || "",
          parentMessageBody: tg["reply-parent-msg-body"] || "",
          parentUid: tg["reply-parent-user-id"] || "",
          parentUserLogin: tg["reply-parent-user-login"] || "",
          threadParentMsgId: tg["reply-thread-parent-msg-id"] || "",
          threadParentUserLogin: tg["reply-thread-parent-user-login"] || "",
        };

        const lead = "@" + (reply.parentDisplayName || reply.parentUserLogin) + " ";
        if (text.toLowerCase().startsWith(lead.toLowerCase())) {
          off = Array.from(text.slice(0, lead.length)).length;
          text = text.slice(lead.length);
        }
      }
      return {
        type: K.T().Message,
        id: tg.id || "",
        user: {
          userID: ID_RE.test(tg["user-id"] || "") ? tg["user-id"] : "",
          userLogin: LOGIN_RE.test(login) ? login : "",
          userDisplayName: tg["display-name"] || login,
          color: tg.color || "",
          isIntl: intl(tg["display-name"], login),
        },
        badges: badgesOf(tg.badges),
        messageParts: partsFromIrc(text, tg.emotes, off),
        messageBody: text,
        messageType: action ? 1 : 0,
        timestamp: t,
        isHistorical: true,
        reply,
      };
    }

    function descFromRaw(raw, who) {
      const x = parseIrc(raw);
      if (!x) return null;
      const t = parseInt(x.tags["tmi-sent-ts"], 10);
      if (!(t > 0)) return null;
      if (x.command === "PRIVMSG") {
        const m = msgFromIrc(x, t);
        if (who.id && m.user.userID && m.user.userID !== who.id) return null;
        return { kind: "msg", t, msg: m, src: "arch" };
      }
      if (x.command === "CLEARCHAT") {
        if (x.tags["target-user-id"] && who.id && x.tags["target-user-id"] !== who.id) return null;
        const dur = parseInt(x.tags["ban-duration"], 10);
        return {
          kind: "pun",
          t,
          action: dur > 0 ? "timeout" : "ban",
          duration: dur > 0 ? dur : 0,
          mod: "",
          name: who.displayName || who.login,
          src: "arch",
        };
      }
      if (x.command === "USERNOTICE") {
        const sys = x.tags["system-msg"] || "";
        const m = x.trailing ? msgFromIrc(Object.assign({}, x, { prefix: (x.tags.login || "") + "!" }), t) : null;
        return { kind: "notice", t, id: x.tags.id || "", text: sys, msg: m, src: "arch" };
      }
      return null;
    }

    const CATS = {
      ru: {
        AGGRESSIVE: "агрессия",
        BULLYING: "издевательства",
        DISABILITY: "оскорбление людей с инвалидностью",
        IDENTITY: "личные данные",
        MISOGYNY: "женоненавистничество",
        PROFANITY: "брань",
        RACE_ETHNICITY_OR_RELIGION: "расизм или религиозная вражда",
        SEXUAL: "сексуальный подтекст",
        SEX_BASED_TERMS: "выражения о поле",
        SWEARING: "мат",
      },
    };
    const catName = (c) =>
      (CPX.i18n.lang === "ru" && CATS.ru[String(c).toUpperCase()]) ||
      String(c || "")
        .toLowerCase()
        .replace(/_/g, " ");

    function partsFromFragments(content) {
      const P = K.P();
      const out = [];
      const frags = content && Array.isArray(content.fragments) ? content.fragments : null;
      if (!frags) {
        textParts(P, String((content && content.text) || ""), out);
        return out;
      }
      for (const f of frags) {
        if (!f) continue;
        const c = f.content;
        if (c && c.__typename === "Emote" && c.id)
          out.push({ type: P.Emote, content: { emoteID: String(c.id), alt: String(c.token || f.text || "") } });
        else textParts(P, String(f.text || ""), out);
      }
      return out;
    }
    function msgFromModLog(n, t) {
      const s = n.sender || {};
      const badges = {};
      for (const b of Array.isArray(s.displayBadges) ? s.displayBadges : [])
        if (b && b.setID) badges[b.setID] = String(b.version || "1");
      const parts = partsFromFragments(n.content);
      return {
        type: K.T().Message,
        id: String(n.id || ""),
        user: {
          userID: String(s.id || ""),
          userLogin: String(s.login || "").toLowerCase(),
          userDisplayName: String(s.displayName || s.login || ""),
          color: s.chatColor || "",
          isIntl: intl(s.displayName, String(s.login || "").toLowerCase()),
        },
        badges,
        messageParts: parts,
        messageBody: String((n.content && n.content.text) || ""),
        messageType: 0,
        timestamp: t,
        isHistorical: true,
      };
    }

    const MODES = {
      slow: "медленный",
      subscribers: "только подписчики",
      subscriber: "только подписчики",
      "subscribers-only": "только подписчики",
      "emote only": "только эмоуты",
      "emote-only": "только эмоуты",
      followers: "только фолловеры",
      "followers-only": "только фолловеры",
      "unique chat": "без повторов",
      "unique-chat": "без повторов",
      r9k: "без повторов",
      shield: "щит",
    };
    const chatMode = (m) => MODES[String(m).trim().toLowerCase()] || m;

    function localizeAction(text) {
      if (CPX.i18n.lang !== "ru" || !text) return text;
      const BARE = {
        "timed out": "Мут",
        banned: "Забанен",
        unbanned: "Разбанен",
        "untimed out": "Мут снят",
        "message deleted": "Сообщение удалено",
        warned: "Предупреждён",
        modded: "Выдан мод",
        unmodded: "Мод снят",
        "vip added": "Выдан VIP",
        "vip removed": "VIP снят",
        "message approved": "Сообщение пропущено",
        "message denied": "Сообщение отклонено",
        restricted: "Ограничен",
        unrestricted: "Ограничение снято",
        monitored: "Под наблюдением",
        unmonitored: "Наблюдение снято",
      };
      const bare = BARE[text.trim().toLowerCase()];
      if (bare) return bare;
      const RULES = [
        [/^(\S+) timed out (\S+) for (\d+) seconds?/i, (m) => m[1] + " выдал мут " + m[2] + " на " + words(m[3])],
        [/^(\S+) untimed out (\S+)/i, (m) => m[1] + " снял мут с " + m[2]],
        [/^(\S+) unbanned (\S+)/i, (m) => m[1] + " разбанил " + m[2]],
        [/^(\S+) banned (\S+)/i, (m) => m[1] + " забанил " + m[2]],
        [/^(\S+) deleted a message from (\S+)/i, (m) => m[1] + " удалил сообщение " + m[2]],
        [/^(\S+) warned (\S+)/i, (m) => m[1] + " предупредил " + m[2]],
        [/^(\S+) added (\S+) as a moderator/i, (m) => m[1] + " выдал мод " + m[2]],
        [/^(\S+) removed (\S+) as a moderator/i, (m) => m[1] + " снял мод с " + m[2]],
        [/^(\S+) modded (\S+)/i, (m) => m[1] + " выдал мод " + m[2]],
        [/^(\S+) unmodded (\S+)/i, (m) => m[1] + " снял мод с " + m[2]],
        [/^(\S+) gave VIP status to (\S+)/i, (m) => m[1] + " выдал VIP " + m[2]],
        [/^(\S+) removed VIP status from (\S+)/i, (m) => m[1] + " снял VIP с " + m[2]],
        [/^(\S+) added (\S+) as a VIP/i, (m) => m[1] + " выдал VIP " + m[2]],
        [/^(\S+) removed (\S+) as a VIP/i, (m) => m[1] + " снял VIP с " + m[2]],
        [/^(\S+) allowed a message from (\S+)/i, (m) => m[1] + " пропустил сообщение " + m[2]],
        [/^(\S+) denied a message from (\S+)/i, (m) => m[1] + " отклонил сообщение " + m[2]],
        [/^(\S+) restricted (\S+)/i, (m) => m[1] + " ограничил " + m[2]],
        [/^(\S+) unrestricted (\S+)/i, (m) => m[1] + " снял ограничение с " + m[2]],
        [/^(\S+) monitored (\S+)/i, (m) => m[1] + " взял под наблюдение " + m[2]],
        [/^(\S+) unmonitored (\S+)/i, (m) => m[1] + " снял наблюдение с " + m[2]],
        [/^(\S+) raided (\S+)/i, (m) => m[1] + " отправил рейд на " + m[2]],
        [/^(\S+) cleared the chat/i, (m) => m[1] + " очистил чат"],
        [/^(\S+) turned on ([\w\- ]+?) mode/i, (m) => m[1] + " включил режим «" + chatMode(m[2]) + "»"],
        [/^(\S+) turned off ([\w\- ]+?) mode/i, (m) => m[1] + " выключил режим «" + chatMode(m[2]) + "»"],
        [/^(\S+) (?:enabled|activated) Shield Mode/i, (m) => m[1] + " включил режим щита"],
      ];
      let out = text;
      for (const [re, fn] of RULES) {
        const m = re.exec(out);
        if (m) {
          out = fn(m) + out.slice(m[0].length);
          break;
        }
      }
      return out.replace(/\.?\s*Reason:/i, ". Причина:");
    }
    function descFromModLog(n) {
      const tn = n && n.__typename;
      if (tn === "ViewerCardModLogsChatMessage") {
        const t = Date.parse(n.sentAt || "");
        if (!(t > 0)) return null;
        return { kind: "msg", t, msg: msgFromModLog(n, t), deleted: !!n.isDeleted, src: "modlog" };
      }
      if (tn === "ViewerCardModLogsCaughtMessage") {
        const t = Date.parse(n.sentAt || "");
        if (!(t > 0)) return null;
        const status = String(n.status || "").toUpperCase();
        const m = msgFromModLog(n, t);

        if (status === "ALLOWED") return { kind: "msg", t, msg: m, allowed: true, src: "modlog" };
        const what =
          CPX.t("card.feed.automod") +
          (CPX.t("card.feed.automod." + status) !== "card.feed.automod." + status
            ? ", " + CPX.t("card.feed.automod." + status)
            : "");
        return {
          kind: "msg",
          t,
          msg: m,
          caught: n.category ? CPX.t("card.feed.caughtCat", { what, cat: catName(n.category) }) : what,
          src: "modlog",
        };
      }
      if (tn === "ViewerCardModLogsModActionsMessage") {
        const t = Date.parse(n.timestamp || "");
        if (!(t > 0)) return null;
        const raw = String((n.content && n.content.fallbackString) || "").trim();
        if (!raw) return null;

        const a = /^\S+ timed out \S+ for (\d+)/i.exec(raw)
          ? "timeout"
          : /^\S+ untimed out/i.test(raw)
            ? "untimeout"
            : /^\S+ unbanned/i.test(raw)
              ? "unban"
              : /^\S+ banned/i.test(raw)
                ? "ban"
                : /^timed out$/i.test(raw)
                  ? "timeout"
                  : /^banned$/i.test(raw)
                    ? "ban"
                    : "";
        return { kind: a ? "pun" : "sys", t, action: a, text: localizeAction(raw), src: "modlog" };
      }
      return null;
    }

    function keysOf(d) {
      const k = [];
      if (d.kind === "msg" || d.kind === "notice") {
        const id = String(d.mid || (d.msg && d.msg.id) || d.id || "").replace(/^automod_/, "");
        if (id) k.push("id|" + id);
        if (d.caught && d.msg) k.push("am|" + d.msg.user.userLogin + "|" + dayKey(d.t) + "|" + d.msg.messageBody);
      } else if (d.kind === "pun") k.push("pun|" + Math.floor(d.t / 1000));
      else if (d.kind === "sys") k.push("sys|" + d.t + "|" + String(d.text || "").slice(0, 48));
      return k.filter((x) => x && !/\|$/.test(x));
    }

    function atKey(d) {
      const u = d.kind === "msg" && !d.caught && d.msg && d.msg.user;
      const who = u ? u.userID || u.userLogin : "";
      return who ? who + "|" + d.t : "";
    }
    const SEEN = { allowed: false };
    const punGroup = (a) => (a === "ban" || a === "timeout" ? "pun" : "lift");

    function create(h, root, opts) {
      const channelId = String(opts.channelId || "");
      const channelLogin = String(opts.channelLogin || "");
      const liveEv = new CPX.Emitter();
      const F = {
        user: { id: h.user ? h.user.id : "", login: h.login, displayName: (h.user && h.user.displayName) || h.login },
        items: [],
        keys: new Set(),
        at: new Map(),
        seps: new Map(),
        oldestReal: 0,
        newestReal: 0,
        modlog: null,
        ml: { cursor: "", empty: 0, down: 0, gotAny: false },
        older: { busy: false, done: false, soft: false, delay: 3000, steps: 0, timer: 0, fails: 0 },
        color: "",
        liveColor: "",
        started: false,
        closed: false,
        trace: [],
        firstFill: true,
        tailAt: 0,
        offs: [],
        timers: [],
      };
      const storeKey = () => channelId + "|" + (F.user.id || F.user.login);

      const list = el("div", { class: "cpx-cfeed__list cpx-ts-on" });
      const top = el("div", { class: "cpx-cfeed__top" });
      const empty = el("div", { class: "cpx-cfeed__empty", text: CPX.t("card.feed.empty"), hidden: true });
      const skel = el("div", { class: "cpx-cfeed__skel" }, [el("span"), el("span"), el("span")]);
      const scroll = el("div", { class: "cpx-cfeed__scroll", tabindex: "-1" }, [top, list]);
      root.append(scroll, empty, skel);

      const isHim = (u) =>
        !!u && ((F.user.id && u.userID === F.user.id) || (!!u.userLogin && u.userLogin === F.user.login));

      function fillColor(m) {
        const u = m && m.user;
        if (!u || u.color || !isHim(u)) return;
        const c = F.liveColor || F.color;
        if (c) u.color = c;
      }
      function noteLiveColor(m) {
        const c = CPX.safe.hex((m && m.user && m.user.color) || "");
        if (c) F.liveColor = c;
      }
      function nodeOf(d) {
        if (d.src !== "live" && d.msg) fillColor(d.msg);
        if (d.kind === "msg") {
          const ctx = K.makeCtx(d.msg, {});
          if (d.src !== "live") ctx.flags.historical = true;
          if (d.del || d.deleted) {
            ctx.flags.deleted = true;
            ctx._mod = d.del || { action: "delete" };
          }
          d.ctx = ctx;
          const line = CPX.safely("card:line", () => K.buildMessage(ctx, { noHighlight: true, noCards: true }));
          if (!line) return null;
          K.feedName(ctx);
          if (d.caught) {
            line.classList.add("cpx-cfeed__caught");
            if (ctx.el.body) ctx.el.body.appendChild(el("span", { class: "cpx-cfeed__am", text: " — " + d.caught }));
          }
          return line;
        }
        if (d.kind === "notice") {
          const box = el("div", { class: "cpx-cfeed__notice" }, [
            el("div", { class: "cpx-cfeed__ntext" }, [
              el("span", { class: "cpx-ts", text: K.time(d.t) }),
              el("span", { text: d.text || "" }),
            ]),
          ]);
          if (d.msg) {
            const ctx = K.makeCtx(d.msg, {});
            ctx.flags.historical = true;
            const line = CPX.safely("card:line", () =>
              K.buildMessage(ctx, { inline: true, noHighlight: true, noCards: true }),
            );
            if (line) {
              K.feedName(ctx);
              box.appendChild(line);
            }
          }
          return box;
        }

        let text = d.text;
        if (!text) {
          const name = d.name || F.user.displayName || F.user.login;
          text =
            d.action === "timeout"
              ? CPX.t("card.feed.timeout", { name, what: words(d.duration) })
              : CPX.t("card.feed." + (d.action || "ban"), { name });
          if (d.mod) text += " · " + CPX.t("card.feed.by", { mod: d.mod });
        }
        return el(
          "div",
          {
            class: "cpx-cfeed__sys" + (d.kind === "pun" && punGroup(d.action) === "pun" ? " cpx-cfeed__sys--pun" : ""),
          },
          [el("span", { class: "cpx-ts", text: K.time(d.t) }), el("span", { text })],
        );
      }

      function atBottom() {
        return scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 6;
      }

      let stick = true;
      const sizeEv = new CPX.Emitter();
      const ro = new ResizeObserver(() => {
        if (!F.closed && stick) scroll.scrollTop = scroll.scrollHeight;
        if (!F.closed) sizeEv.emit("size");
      });
      ro.observe(scroll);
      ro.observe(list);
      ro.observe(top);
      function anchor() {
        const st = scroll.scrollTop;
        for (const n of list.children) {
          if (n.offsetTop + n.offsetHeight > st) return { n, off: n.offsetTop - st };
        }
        return null;
      }
      function isDup(d, keys) {
        for (const k of keys) if (F.keys.has(k)) return true;
        if (d.kind === "pun") {
          const g = punGroup(d.action);
          for (const x of F.items)
            if (x.kind === "pun" && punGroup(x.action) === g && Math.abs(x.t - d.t) <= 1000) {
              if (d.mod && !x.mod && !x.text) {
                x.mod = d.mod;
                rerender(x);
              }
              if (d.text && !x.text && x.src !== "modlog") {
                x.text = d.text;
                rerender(x);
              }
              return true;
            }
        }
        return false;
      }
      function rerender(d) {
        const n = nodeOf(d);
        if (n && d.node && d.node.parentNode) {
          d.node.replaceWith(n);
          d.node = n;
        }
      }
      function bsearch(t) {
        let lo = 0;
        let hi = F.items.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (F.items[mid].t <= t) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      }

      function add(descs, mode) {
        if (F.closed || !descs.length) return 0;
        const wasBottom = stick || atBottom();
        const anc = wasBottom ? null : anchor();
        const days = new Set();
        let added = 0;
        for (const d of descs) {
          if (!d || !(d.t > 0)) continue;

          if (!F.oldestReal || d.t < F.oldestReal) F.oldestReal = d.t;
          if (d.t > F.newestReal) F.newestReal = d.t;
          const keys = keysOf(d);
          const ak = atKey(d);
          if (isDup(d, keys)) {
            if (ak && !d.allowed) {
              const tw = F.at.get(ak);
              if (tw && tw.allowed) drop(tw);
              F.at.set(ak, SEEN);
            }
            continue;
          }

          const twin = ak ? F.at.get(ak) : null;
          if (twin) {
            if (!twin.allowed || d.allowed) {
              for (const k of keys) F.keys.add(k);
              continue;
            }
            drop(twin);
          }
          if (F.items.length >= MAX_ITEMS) break;
          for (const k of keys) F.keys.add(k);
          if (ak) F.at.set(ak, d);
          const node = nodeOf(d);
          if (!node) continue;
          d.node = node;
          d.day = dayKey(d.t);
          const i = bsearch(d.t);
          const next = F.items[i];
          F.items.splice(i, 0, d);

          let ref = next ? next.node : null;
          if (next && next.day !== d.day) {
            const sp = F.seps.get(next.day);
            if (sp && sp.nextSibling === next.node) ref = sp;
          }
          list.insertBefore(node, ref);
          days.add(d.day);
          added++;
        }
        if (added) {
          placeSeparators(days);
          empty.hidden = true;
          skel.hidden = true;
          if (wasBottom || (F.firstFill && mode !== "live")) scroll.scrollTop = scroll.scrollHeight;
          else if (anc && anc.n.isConnected) scroll.scrollTop = anc.n.offsetTop - anc.off;
        }
        return added;
      }

      function placeSeparators(days) {
        for (const day of days) {
          const i = F.items.findIndex((x) => x.day === day);
          if (i < 0) continue;
          let sep = F.seps.get(day);
          if (!sep) {
            sep = el("div", { class: "cpx-cfeed__day" }, [el("span", { text: dayLabel(F.items[i].t) })]);
            F.seps.set(day, sep);
          } else sep.firstChild.textContent = dayLabel(F.items[i].t);
          if (sep.nextSibling !== F.items[i].node) list.insertBefore(sep, F.items[i].node);
        }
      }

      const mine = (e) => e.ch === channelId && ((F.user.id && e.uid === F.user.id) || e.login === F.user.login);
      function liveDesc(e) {
        if (e.kind === "msg") return { kind: "msg", t: e.t, msg: e.m, mid: e.id, del: e.del, src: "live", live: e };
        return {
          kind: "pun",
          t: e.t,
          action: e.action,
          duration: e.duration,
          mod: e.mod,
          name: F.user.displayName,
          src: "live",
          live: e,
        };
      }
      const liveNow = C._live.list(channelId, F.user.id, F.user.login).map(liveDesc);

      const inRing = new Set(liveNow.map((d) => d.mid || (d.msg && d.msg.id)).filter(Boolean));
      CPX.safely("card:list", () =>
        CPX.list.each((ctx) => {
          const u = ctx.user;
          if (!u || !ctx.msg || ctx.channelId !== channelId || (ctx.id && inRing.has(ctx.id))) return;
          if (!((F.user.id && u.id === F.user.id) || u.login === F.user.login)) return;
          const t = Number(ctx.msg.timestamp) > 1e12 ? Number(ctx.msg.timestamp) : 0;
          if (!t) return;

          liveNow.push({
            kind: "msg",
            t,
            msg: ctx.msg,
            mid: ctx.id && !/^cpx-/.test(ctx.id) ? String(ctx.id) : "",
            del: ctx.flags && ctx.flags.deleted ? ctx._mod || { action: "delete" } : null,
            src: "live",
          });
        }),
      );
      liveNow.sort((a, b) => a.t - b.t);
      for (const d of liveNow) if (d.msg) noteLiveColor(d.msg);
      F.offs.push(
        C._live.on("add", (e) => {
          if (F.closed || !mine(e)) return;
          if (e.m) noteLiveColor(e.m);
          if (add([liveDesc(e)], "live")) liveEv.emit("live");
        }),
        C._live.on("update", (e) => {
          if (F.closed || !mine(e)) return;
          const d = F.items.find((x) => x.live === e);
          if (!d) return;
          if (d.kind === "msg") d.del = e.del;
          else d.mod = e.mod;
          rerender(d);
        }),

        C._live.on("id", (e) => {
          if (F.closed || !mine(e)) return;
          const d = F.items.find((x) => x.live === e);
          if (!d) return;
          const k = "id|" + e.id;
          if (F.keys.has(k)) return drop(d);
          d.mid = e.id;
          F.keys.add(k);
        }),
      );

      function drop(d) {
        const i = F.items.indexOf(d);
        if (i < 0) return;
        F.items.splice(i, 1);
        if (d.node) d.node.remove();
        const ak = atKey(d);
        if (ak && F.at.get(ak) === d) F.at.delete(ak);
        const sep = F.seps.get(d.day);
        if (sep && !F.items.some((x) => x.day === d.day)) {
          sep.remove();
          F.seps.delete(d.day);
        } else placeSeparators([d.day]);
      }

      function note(what, before, status, n) {
        F.trace.push({
          at: Date.now(),
          what,
          before: before ? new Date(before).toISOString() : "",
          status,
          n: n || 0,
          items: F.items.length,
        });
        if (F.trace.length > 30) F.trace.shift();
      }
      function pending(v) {
        top.classList.toggle("cpx-cfeed__top--busy", !!v);
      }

      function finishOlder(soft) {
        F.older.done = true;
        F.older.soft = F.older.soft || !!soft;
        pending(false);
        skel.hidden = true;
        empty.hidden = F.items.length > 0;
        saveStore();
      }

      const AUTO_RETRY_MAX = 6;
      function retryOlder() {
        F.older.busy = false;
        pending(false);
        clearTimeout(F.older.timer);
        if (++F.older.fails <= AUTO_RETRY_MAX) {
          F.older.timer = setTimeout(() => requestOlder(), F.older.delay);
          F.older.delay = Math.min(60000, F.older.delay * 2);
        }
        if (!F.items.length) {
          skel.hidden = true;
          empty.hidden = false;
        }
      }
      async function modlogPage() {
        const page = await C._data.modLog(channelId, F.user.id, F.ml.cursor, 100);
        F.ml.cursor = page.next || F.ml.cursor;
        const descs = [];
        for (const e of page.edges) {
          const d = CPX.safely("card:modlog", () => descFromModLog(e && e.node));
          if (d) descs.push(d);
        }
        return { descs, more: page.more && !!page.next, raw: page.edges.length };
      }
      async function requestOlder(force) {
        if (F.closed || F.older.busy || F.older.done || !F.started) return;
        clearTimeout(F.older.timer);
        F.older.busy = true;
        pending(true);
        const before = F.oldestReal || CPX.clock.now();
        try {
          const useMl = F.modlog && F.ml.down <= Date.now() && !F.ml.dead;
          if (useMl) {
            let r;
            try {
              r = await modlogPage();
            } catch (e) {
              log.debug("мод-лог отказал:", e && e.message);
              F.ml.down = Date.now() + MODLOG_RETRY_MS;
              F.older.busy = false;
              return requestOlder(force);
            }
            if (F.closed) return;
            const n = add(r.descs, "older");
            note("modlog", 0, r.more ? "more" : "end", r.raw);
            if (r.descs.length) F.ml.gotAny = true;
            F.older.delay = 3000;
            F.older.fails = 0;
            if (!r.more) {
              if (!F.ml.gotAny) {
                F.ml.dead = true;
                F.older.busy = false;
                return requestOlder(force);
              }
              F.older.busy = false;
              return finishOlder();
            }

            if (!n) {
              if (++F.ml.empty <= MODLOG_EMPTY_MAX) {
                F.older.busy = false;
                return requestOlder(force);
              }
              F.ml.empty = 0;
              F.older.steps = FILL_MAX_STEPS;
            } else F.ml.empty = 0;
          } else {
            const r = await CPX.bg.call(
              "card.logs",
              { mode: "older", channel: channelLogin, userId: F.user.id, before },
              { timeout: 40000 },
            );
            note("older", before, r && r.status, r && r.lines && r.lines.length);
            if (F.closed) return;

            const subst = F.modlog && !F.ml.dead;
            if (!r || r.status === "unavailable" || (subst && r.status !== "ok")) return retryOlder();
            if (r.status !== "ok") {
              F.older.busy = false;
              return finishOlder(!!r.partial);
            }
            F.older.delay = 3000;
            F.older.fails = 0;
            const descs = [];
            for (const raw of r.lines || []) {
              const d = CPX.safely("card:raw", () => descFromRaw(raw, F.user));
              if (d) descs.push(d);
            }
            const n = add(descs, "older");

            if (!n && F.oldestReal >= before) {
              if (subst) return retryOlder();
              F.older.busy = false;
              return finishOlder();
            }
          }
        } catch (e) {
          log.debug("лента: сбой страницы", e && e.message);
          F.older.busy = false;
          return retryOlder();
        }
        F.older.busy = false;
        pending(false);
        F.firstFill = false;
        if (!F.items.length) empty.hidden = !F.older.done;
        saveStore();
        fillIfNoScroll();
      }

      function fillIfNoScroll() {
        requestAnimationFrame(() => {
          if (F.closed || F.older.done || F.older.busy) return;
          if (scroll.scrollHeight <= scroll.clientHeight + 24 && F.older.steps < FILL_MAX_STEPS) {
            F.older.steps++;
            requestOlder();
          }
        });
      }

      async function requestTail() {
        if (F.closed || !F.started || !F.user.id) return;
        F.tailAt = Date.now();
        try {
          if (F.modlog && F.ml.down <= Date.now() && !F.ml.dead) {
            const page = await C._data.modLog(channelId, F.user.id, "", 100);
            if (F.closed) return;
            const descs = page.edges
              .map((e) => CPX.safely("card:modlog", () => descFromModLog(e && e.node)))
              .filter(Boolean);
            if (!F.ml.cursor) F.ml.cursor = page.next;
            if (descs.length) F.ml.gotAny = true;
            add(descs, "tail");
            return;
          }
          const r = await CPX.bg.call(
            "card.logs",
            { mode: "tail", channel: channelLogin, userId: F.user.id },
            { timeout: 40000 },
          );
          note("tail", 0, r && r.status, r && r.lines && r.lines.length);
          if (F.closed || !r || r.status !== "ok") return;
          add(
            (r.lines || []).map((raw) => CPX.safely("card:raw", () => descFromRaw(raw, F.user))).filter(Boolean),
            "tail",
          );
        } catch (e) {
          log.debug("лента: хвост не пришёл", e && e.message);
        }
      }

      function start() {
        if (F.started || F.closed) return;
        if (!F.user.id || !/^[a-z0-9_]{1,25}$/.test(channelLogin) || !/^\d+$/.test(channelId)) {
          finishOlder();
          return;
        }
        F.started = true;

        const cached = store.get(storeKey());
        if (cached) {
          add(
            cached.descs.map((d) => Object.assign({}, d, { node: null, ctx: null })),
            "cache",
          );
          if (cached.ml) Object.assign(F.ml, cached.ml);
          if (cached.done) F.older.done = true;
          if (cached.oldest && (!F.oldestReal || cached.oldest < F.oldestReal)) F.oldestReal = cached.oldest;
        }

        if (F.modlog && !cached) requestOlder(true);
        else {
          requestTail().then(() => {
            F.firstFill = F.firstFill && !F.items.length;
            if (!F.older.done) requestOlder(true);
            else finishOlder();
          });
        }
      }
      function saveStore() {
        const descs = [];
        for (const d of F.items)
          if (d.src !== "live")
            descs.push({
              kind: d.kind,
              t: d.t,
              msg: d.msg,
              text: d.text,
              id: d.id,
              action: d.action,
              duration: d.duration,
              mod: d.mod,
              name: d.name,
              deleted: d.deleted,
              caught: d.caught,
              allowed: d.allowed,
              src: d.src,
            });
        const liveMin = F.items.find((d) => d.src !== "live");
        store.set(storeKey(), {
          descs: descs.slice(-2000),
          ml: { cursor: F.ml.cursor, gotAny: F.ml.gotAny, dead: F.ml.dead },
          done: F.older.done && !F.older.soft,
          oldest: liveMin ? liveMin.t : 0,
        });
      }

      const onScroll = CPX.throttle(() => {
        if (scroll.scrollTop < 150) requestOlder();
        if (atBottom()) F.firstFill = false;
      }, 250);
      scroll.addEventListener("scroll", onScroll, { passive: true });

      scroll.addEventListener("scroll", () => (stick = atBottom()), { passive: true });

      scroll.addEventListener("wheel", (e) => e.deltaY < 0 && scroll.scrollTop <= 0 && onScroll(), { passive: true });

      F.timers.push(
        setInterval(
          CPX.guard("card:tail", () => {
            if (F.closed || !F.started || !atBottom() || Date.now() - F.tailAt < TAIL_REFRESH_MS) return;

            if (F.newestReal && CPX.clock.now() - F.newestReal < FRESH_EDGE_MS) return;
            requestTail();
          }),
          10000,
        ),
      );

      root.addEventListener("click", (e) => {
        const t = e.target;
        if (!(t instanceof Element)) return;
        const rv = t.closest("[data-cpx-reveal]");
        if (rv) {
          if (rv._cpxText != null) {
            rv.textContent = rv._cpxText;
            rv.classList.add("cpx-revealed");
          }
          rv.removeAttribute("data-cpx-reveal");
          return;
        }
        const rl = t.closest("[data-cpx-reveal-line]");
        if (rl) {
          const line = rl.closest(".cpx-msg");
          const ctx = line && line._cpxCtx;
          if (ctx) {
            ctx._reveal = true;
            K.refreshMessage(ctx, true);
          }
          return;
        }
        const u = t.closest(".cpx-user[data-cpx-login], .cpx-mention[data-cpx-login]");
        if (u) {
          e.preventDefault();
          const login = u.dataset.cpxLogin;
          const line = u.closest(".cpx-msg");
          const ctx = line && line._cpxCtx;
          const isAuthor = u.classList.contains("cpx-user") && ctx && ctx.user && ctx.user.login === login;

          C.open({
            login,
            id: isAuthor ? ctx.user.id : "",
            displayName: isAuthor ? ctx.user.displayName : "",
            channelId,
            channelLogin,
            event: e,
            parent: h.win,
          });
        }
      });

      F.offs.push(
        CPX.cosm.on("change", (ids) => {
          if (!F.user.id || !Array.isArray(ids) || !ids.includes(F.user.id)) return;
          for (const d of F.items)
            if (d.ctx && d.ctx.el && d.ctx.el.line) CPX.safely("card:refresh", () => K.refreshMessage(d.ctx));
        }),
      );

      add(liveNow, "live");
      if (!liveNow.length) {
        skel.hidden = false;
        empty.hidden = true;
      } else skel.hidden = true;

      return {
        hasLive: () => liveNow.some((d) => d.kind === "msg"),
        onLive: (fn) => liveEv.on("live", fn),
        setUser(u) {
          if (!u) {
            F.user.id = "";
            finishOlder();
            return;
          }
          F.user.id = u.id || F.user.id;
          F.user.login = u.login || F.user.login;
          F.user.displayName = u.displayName || F.user.displayName;
          if (F.modlog !== null) start();
        },
        setColor(c) {
          F.color = CPX.safe.hex(c || "") || "";
        },
        setModLog(v) {
          F.modlog = !!v;
          if (F.user.id) start();
        },
        shown() {
          requestAnimationFrame(() => {
            if (F.firstFill || atBottom()) scroll.scrollTop = scroll.scrollHeight;
            fillIfNoScroll();
          });
        },
        page(dir) {
          scroll.scrollBy({ top: dir * scroll.clientHeight * 0.9, behavior: "smooth" });
        },

        natural() {
          const cs = getComputedStyle(scroll);
          const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
          const rows = top.offsetHeight + list.offsetHeight + pad;
          return list.childElementCount ? rows : Math.max(rows, NATURAL_EMPTY);
        },
        onSize: (fn) => sizeEv.on("size", fn),
        destroy() {
          F.closed = true;
          ro.disconnect();
          clearTimeout(F.older.timer);
          for (const t of F.timers) clearInterval(t);
          for (const off of F.offs) CPX.safely("card:feed:off", off);
          if (F.started) saveStore();
        },
        _F: F,
      };
    }

    return {
      create,
      _parseIrc: parseIrc,
      _descFromRaw: descFromRaw,
      _descFromModLog: descFromModLog,
      _localizeAction: localizeAction,
    };
  })();
}
