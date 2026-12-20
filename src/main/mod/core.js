export default function mainModCore(CPX) {
  CPX.mod = (() => {
    const log = CPX.log("mod");
    const ev = new CPX.Emitter();

    CPX.i18n.add({
      ru: {
        "mod.u.s": "с",
        "mod.u.m": "м",
        "mod.u.h": "ч",
        "mod.u.d": "д",
        "mod.u.w": "н",
        "mod.w.s": ({ n }) => n + " " + CPX.i18n.plural(n, ["секунду", "секунды", "секунд"]),
        "mod.w.m": ({ n }) => n + " " + CPX.i18n.plural(n, ["минуту", "минуты", "минут"]),
        "mod.w.h": ({ n }) => n + " " + CPX.i18n.plural(n, ["час", "часа", "часов"]),
        "mod.w.d": ({ n }) => n + " " + CPX.i18n.plural(n, ["день", "дня", "дней"]),
        "mod.w.w": ({ n }) => n + " " + CPX.i18n.plural(n, ["неделю", "недели", "недель"]),
        "mod.err.noChat": "Чат канала не открыт",
        "mod.err.noUser": "Не указан пользователь",
        "mod.err.noLogin": "Войдите в Twitch, чтобы модерировать",
        "mod.err.noMsg": "У сообщения нет номера — удалить нельзя",
        "mod.err.duration": "Срок мута — от 1 секунды до 2 недель",
        "mod.err.empty": "Twitch не подтвердил действие — проверьте и попробуйте ещё раз",
        "mod.err.unrestrict.INVALID_UPDATE": "Ограничений у {login} уже нет",
        "mod.err.automod.graphql": "Twitch не принял решение — сообщение уже рассмотрено или время вышло",
        "mod.err.ban.FORBIDDEN": "Нет прав банить {login}",
        "mod.err.timeout.FORBIDDEN": "Нет прав выдавать мут {login}",
        "mod.err.unban.FORBIDDEN": "Нет прав снимать бан с {login}",
        "mod.err.del.FORBIDDEN": "Нет прав удалять сообщения",
        "mod.err.ban.TARGET_IS_MOD": "Модератора {login} может забанить только владелец канала",
        "mod.err.timeout.TARGET_IS_MOD": "Мут модератору {login} может дать только владелец канала",
        "mod.err.ban.TARGET_IS_BROADCASTER": "Владельца канала забанить нельзя",
        "mod.err.timeout.TARGET_IS_BROADCASTER": "Владельцу канала мут дать нельзя",
        "mod.err.TARGET_IS_SELF": "Себя — нельзя",
        "mod.err.ban.TARGET_ALREADY_BANNED": "{login} уже забанен",
        "mod.err.timeout.TARGET_ALREADY_BANNED": "{login} уже забанен — мут не нужен",
        "mod.err.unban.TARGET_NOT_BANNED": "{login} сейчас не забанен и не в муте",
        "mod.err.TARGET_NOT_FOUND": "Нет такого пользователя: {login}",
        "mod.err.TARGET_IS_ANONYMOUS": "Анонимного пользователя наказать нельзя",
        "mod.err.TARGET_IS_ADMIN": "{login} — сотрудник Twitch, наказать нельзя",
        "mod.err.TARGET_IS_GLOBAL_MOD": "{login} — глобальный модератор Twitch, наказать нельзя",
        "mod.err.TARGET_IS_STAFF": "{login} — сотрудник Twitch, наказать нельзя",
        "mod.err.DURATION_INVALID": "Twitch не принял срок: можно от {min} до {max} с",
        "mod.err.REASON_FAILS_MODERATION": "Причина не прошла проверку Twitch",
        "mod.err.RATE_EXCEEDED": "Слишком часто — подождите немного и повторите",
        "mod.err.CONFLICT_OPERATION": "Пересеклось с другим действием модератора — повторите",
        "mod.err.del.TARGET_IS_BROADCASTER": "Сообщение владельца канала удалить нельзя",
        "mod.err.del.TARGET_IS_MODERATOR": "Сообщение модератора {login} удалить нельзя",
        "mod.err.del.other": "Twitch не удалил сообщение ({code})",
        "mod.err.code": "Twitch не выполнил действие ({code})",
        "mod.err.permanent": "Просили мут, а Twitch выдал {login} бан НАВСЕГДА — снимите его, если это ошибка",
      },
      en: {
        "mod.u.s": "s",
        "mod.u.m": "m",
        "mod.u.h": "h",
        "mod.u.d": "d",
        "mod.u.w": "w",
        "mod.w.s": ({ n }) => n + (n === 1 ? " second" : " seconds"),
        "mod.w.m": ({ n }) => n + (n === 1 ? " minute" : " minutes"),
        "mod.w.h": ({ n }) => n + (n === 1 ? " hour" : " hours"),
        "mod.w.d": ({ n }) => n + (n === 1 ? " day" : " days"),
        "mod.w.w": ({ n }) => n + (n === 1 ? " week" : " weeks"),
        "mod.err.noChat": "Channel chat is not open",
        "mod.err.noUser": "No user given",
        "mod.err.noLogin": "Log in to Twitch to moderate",
        "mod.err.noMsg": "This message has no id — can't delete it",
        "mod.err.duration": "A timeout is from 1 second to 2 weeks",
        "mod.err.empty": "Twitch did not confirm the action — check and try again",
        "mod.err.unrestrict.INVALID_UPDATE": "{login} has no restrictions",
        "mod.err.automod.graphql": "Twitch didn't accept the decision — the message was already handled or timed out",
        "mod.err.ban.FORBIDDEN": "You don't have permission to ban {login}",
        "mod.err.timeout.FORBIDDEN": "You don't have permission to time out {login}",
        "mod.err.unban.FORBIDDEN": "You don't have permission to unban {login}",
        "mod.err.del.FORBIDDEN": "You don't have permission to delete messages",
        "mod.err.ban.TARGET_IS_MOD": "Only the channel owner can ban moderator {login}",
        "mod.err.timeout.TARGET_IS_MOD": "Only the channel owner can time out moderator {login}",
        "mod.err.ban.TARGET_IS_BROADCASTER": "You can't ban the channel owner",
        "mod.err.timeout.TARGET_IS_BROADCASTER": "You can't time out the channel owner",
        "mod.err.TARGET_IS_SELF": "You can't do that to yourself",
        "mod.err.ban.TARGET_ALREADY_BANNED": "{login} is already banned",
        "mod.err.timeout.TARGET_ALREADY_BANNED": "{login} is already banned — no timeout needed",
        "mod.err.unban.TARGET_NOT_BANNED": "{login} is not banned or timed out right now",
        "mod.err.TARGET_NOT_FOUND": "No such user: {login}",
        "mod.err.TARGET_IS_ANONYMOUS": "Anonymous users can't be punished",
        "mod.err.TARGET_IS_ADMIN": "{login} is Twitch staff and can't be punished",
        "mod.err.TARGET_IS_GLOBAL_MOD": "{login} is a Twitch global moderator and can't be punished",
        "mod.err.TARGET_IS_STAFF": "{login} is Twitch staff and can't be punished",
        "mod.err.DURATION_INVALID": "Twitch rejected the duration: allowed {min}–{max} s",
        "mod.err.REASON_FAILS_MODERATION": "The reason didn't pass Twitch's check",
        "mod.err.RATE_EXCEEDED": "Too fast — wait a moment and try again",
        "mod.err.CONFLICT_OPERATION": "Clashed with another moderator's action — try again",
        "mod.err.del.TARGET_IS_BROADCASTER": "The channel owner's messages can't be deleted",
        "mod.err.del.TARGET_IS_MODERATOR": "Moderator {login}'s messages can't be deleted",
        "mod.err.del.other": "Twitch did not delete the message ({code})",
        "mod.err.code": "Twitch did not perform the action ({code})",
        "mod.err.permanent":
          "A timeout was requested, but Twitch banned {login} PERMANENTLY — unban if that's a mistake",
      },
    });

    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
    const ID_RE = /^\d{1,20}$/;
    const MAX_SEC = 1209600;
    const UNIT_SEC = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
    const RU_UNIT = { с: "s", м: "m", ч: "h", д: "d", н: "w" };
    const stats = { bans: 0, unbans: 0, dels: 0, fails: 0, events: 0, fetched: 0, stale: 0, viaChat: 0 };

    const curId = () => {
      const st = CPX.chat.state;
      return (st && st.channelId) || "";
    };

    function parseDuration(text) {
      const m = /^\s*(\d{1,7})\s*([a-zа-яё]?)\s*$/i.exec(String(text == null ? "" : text));
      if (!m) return 0;
      let u = m[2].toLowerCase();
      if (RU_UNIT[u]) u = RU_UNIT[u];
      const k = u ? UNIT_SEC[u] : 1;
      if (!k) return 0;
      const n = Number(m[1]) * k;
      return n >= 1 && n <= MAX_SEC ? n : 0;
    }

    function twitchDuration(sec) {
      let n = Math.round(Number(sec) || 0);
      let out = "";
      for (const u of ["d", "h", "m", "s"]) {
        const k = UNIT_SEC[u];
        if (n >= k) ((out += Math.floor(n / k) + u), (n %= k));
      }
      return out || "1s";
    }

    const unitLabel = (u) => CPX.t("mod.u." + u);

    function formatDuration(sec) {
      sec = Math.round(Number(sec) || 0);
      for (const u of ["w", "d", "h", "m"])
        if (sec >= UNIT_SEC[u] && sec % UNIT_SEC[u] === 0) return sec / UNIT_SEC[u] + unitLabel(u);
      return sec + unitLabel("s");
    }

    function durationWords(sec) {
      sec = Math.round(Number(sec) || 0);
      for (const u of ["w", "d", "h", "m"])
        if (sec >= UNIT_SEC[u] && sec % UNIT_SEC[u] === 0) return CPX.t("mod.w." + u, { n: sec / UNIT_SEC[u] });
      return CPX.t("mod.w.s", { n: sec });
    }

    function validPair(p) {
      if (!Array.isArray(p) || p.length < 2) return null;
      const u = String(p[0]).toLowerCase();
      const n = Number(p[1]);
      if (!UNIT_SEC[u] || !Number.isInteger(n) || n < 1 || n > 99) return null;
      if ((u === "d" && n > 14) || (u === "w" && n > 2)) return null;
      return [u, n];
    }
    function timeouts() {
      const raw = CPX.settings.get("mod.timeouts");
      const def = CPX.settingsDefs.get("mod.timeouts").def;
      const out = [];
      for (let i = 0; i < 8; i++) out.push(validPair(Array.isArray(raw) ? raw[i] : null) || def[i].slice());
      return out;
    }

    const ICONS = [
      "trash",
      "eye",
      "warning",
      "shield",
      "pin",
      "message",
      "user",
      "clock",
      "ban",
      "check",
      "checkCircle",
      "info",
      "link",
      "copy",
      "smile",
      "refresh",
      "history",
      "sword",
      "sliders",
      "calendar",
    ];
    const QRC = { visible: "eye", trashcan: "trash", ban: "ban", unban: "ban", mod: "shield", vip: "user", pin: "pin" };

    function parseAction(pattern) {
      const tm = /^[./]timeout.* (\d+)([mhdw]?)/.exec(pattern);
      if (tm) {
        const sec = Number(tm[1]) * (UNIT_SEC[tm[2]] || 1);
        let l1;
        let l2;
        if (sec < 60) ((l1 = String(sec)), (l2 = "s"));
        else if (sec < 3600) ((l1 = String(Math.floor(sec / 60))), (l2 = "m"));
        else if (sec < 86400) ((l1 = String(Math.floor(sec / 3600))), (l2 = "h"));
        else if (sec < 604800) ((l1 = String(Math.floor(sec / 86400))), (l2 = "d"));
        else ((l1 = sec > 2 * 604800 ? ">2" : String(Math.floor(sec / 604800))), (l2 = "w"));
        return { type: "timeout", line1: l1, line2: l2 };
      }
      if (pattern.startsWith("/ban ")) return { type: "ban", line1: "", line2: "" };
      if (pattern.startsWith("/delete ")) return { type: "delete", line1: "", line2: "" };
      const x = pattern.replace(/[!/.]/g, "");
      return { type: "custom", line1: x.slice(0, 2), line2: x.slice(2, 4) };
    }
    function normIcon(icon) {
      icon = String(icon || "").trim();
      if (!icon) return "";
      const q = /^qrc:\/*buttons\/([a-z]+)\.(?:png|svg)$/i.exec(icon);
      if (q) return QRC[q[1].toLowerCase()] || "";
      if (ICONS.includes(icon)) return icon;
      return CPX.safe.imgUrl(icon) || "";
    }
    function normAction(a) {
      if (!a || typeof a !== "object") return null;
      const pattern = String(a.pattern == null ? "" : a.pattern)
        .replace(/[\r\n]+/g, " ")
        .trim()
        .slice(0, 500);
      if (!pattern) return null;
      return Object.assign({ pattern, icon: normIcon(a.icon) }, parseAction(pattern));
    }

    const LIVE_RE = /^[./](?:ban\s+\{user\.name\}|timeout\s+\{user\.name\}\s+600s?)$/i;
    const liveReplaced = (a) => !!a && (a.type === "ban" || a.type === "timeout") && LIVE_RE.test(a.pattern);
    let actCache = { raw: undefined, list: [] };
    function actions() {
      const raw = CPX.settings.get("mod.actions");
      if (raw !== actCache.raw) {
        const list = [];
        for (const a of Array.isArray(raw) ? raw : []) {
          const n = normAction(a);
          if (n) list.push(n);
          if (list.length >= 30) break;
        }
        actCache = { raw, list };
      }
      return actCache.list;
    }
    const classic = () => !!CPX.settings.get("mod.classic");
    const MODES = ["slider", "buttons", "classic"];
    function mode() {
      if (classic()) return "classic";
      const m = CPX.settings.get("mod.mode");
      return MODES.includes(m) ? m : "slider";
    }
    function sliderCfg() {
      const S = CPX.settings;
      const MS = CPX.modSlider;
      return {
        stops: MS.stops(S.get("mod.slider")),
        del: S.get("mod.sliderDel") !== false,
        ban: S.get("mod.sliderBan") !== false,
        step: MS.STEP[S.get("mod.sliderStep")] || MS.STEP.m,
      };
    }
    const lastTimeout = () => CPX.safe.num(CPX.settings.get("mod.lastTimeout"), 1, MAX_SEC, 600) | 0;

    function roles() {
      const st = CPX.chat.state;
      const r = (st && st.roles) || {};
      return r;
    }
    const canModerate = () => {
      const r = roles();
      return !!(CPX.chat.state && (r.mod || r.broadcaster));
    };

    const modeLocal = new Map();
    let modeCache = { raw: undefined, list: [] };

    function modeList() {
      const v = CPX.settings.get("mod.off");
      if (v !== modeCache.raw) modeCache = { raw: v, list: Array.isArray(v) ? v.map(String) : [] };
      return modeCache.list;
    }
    function modeOn(channelId) {
      const cid = String(channelId || curId());
      if (!cid || !canModerate()) return false;
      if (modeLocal.has(cid)) return modeLocal.get(cid);
      return !modeList().includes(cid);
    }
    function setMode(on, channelId) {
      const cid = String(channelId || curId());
      if (!cid) return false;
      on = !!on && canModerate();
      modeLocal.set(cid, on);
      const list = modeList().filter((x) => x !== cid);
      if (!on) list.push(cid);
      while (list.length > 300) list.shift();
      CPX.settings.set("mod.off", list).catch((e) => log.warn("режим модератора не сохранён:", e && e.message));
      ev.emit("mode", { channelId: cid, on });
      CPX.line.refresh({});
      return on;
    }

    CPX.settings.on("mod.off", () => {
      modeLocal.clear();
      ev.emit("mode", { channelId: curId(), on: modeOn() });
      CPX.line.refresh({});
    });
    for (const k of ["mod.actions", "mod.classic", "mod.mode"]) CPX.settings.on(k, () => CPX.line.refresh({}));

    const hasRights = (s) => !!(s && s.roles && (s.roles.mod || s.roles.broadcaster));
    CPX.chat.on("change", (st, prev) => {
      if (hasRights(prev) === hasRights(st)) return;
      ev.emit("mode", { channelId: st.channelId, on: modeOn() });
      CPX.line.refresh({});
    });

    const MAX_BANS = 3000;
    const MAX_CLEAR = 5000;
    const chans = new Map();
    const timed = new Set();
    const ids = new CPX.LRU(20000);
    let ver = 0;
    const norm = (s) =>
      String(s == null ? "" : s)
        .replace(/^@/, "")
        .trim()
        .toLowerCase();

    function chan(cid, create) {
      let c = chans.get(cid);
      if (!c && create) {
        c = { bans: new Map(), byLogin: new Map(), clear: new Map() };
        chans.set(cid, c);

        if (chans.size > 12) {
          for (const [k, old] of chans) {
            if (k !== curId()) {
              for (const e of old.bans.values()) timed.delete(e);
              chans.delete(k);
              break;
            }
          }
        }
      }
      return c || null;
    }

    function who(x) {
      if (x && typeof x === "object")
        return { id: ID_RE.test(String(x.id || "")) ? String(x.id) : "", login: norm(x.login || x.userLogin || "") };
      const s = norm(x);
      return ID_RE.test(s) ? { id: s, login: "" } : { id: "", login: s };
    }
    function fill(w) {
      if (!w.id && w.login) w.id = ids.get(w.login) || "";
      return w;
    }
    function find(c, w) {
      if (!c) return null;
      return (w.id && c.bans.get(w.id)) || (w.login && c.byLogin.get(w.login)) || null;
    }
    function drop(c, e) {
      timed.delete(e);
      if (e.id && c.bans.get(e.id) === e) c.bans.delete(e.id);
      if (c.bans.get("@" + e.login) === e) c.bans.delete("@" + e.login);
      if (e.login && c.byLogin.get(e.login) === e) c.byLogin.delete(e.login);
    }

    function markClear(c, e) {
      const v = ++ver;
      for (const k of [e.id, e.login && "@" + e.login]) {
        if (!k) continue;
        c.clear.delete(k);
        c.clear.set(k, v);
      }
      while (c.clear.size > MAX_CLEAR) c.clear.delete(c.clear.keys().next().value);
    }
    function changed(cid, e, banned) {
      stats.events++;
      ev.emit("ban", { channelId: cid, userId: e.id, login: e.login, banned });
      if (cid === curId()) {
        if (e.id) CPX.line.refresh({ userId: e.id });
        if (e.login) CPX.line.refresh({ login: e.login });
      }
    }
    function setBanned(cid, w, until) {
      if (!cid) return;
      w = fill(who(w));
      if (!w.id && !w.login) return;
      const c = chan(cid, true);
      const old = find(c, w);
      if (old) drop(c, old);
      const e = {
        cid,
        id: w.id || (old && old.id) || "",
        login: w.login || (old && old.login) || "",
        until: until > 0 ? until : 0,
        v: ++ver,
      };
      c.bans.set(e.id || "@" + e.login, e);
      if (e.login) c.byLogin.set(e.login, e);
      c.clear.delete(e.id);
      c.clear.delete("@" + e.login);
      while (c.bans.size > MAX_BANS) drop(c, c.bans.values().next().value);
      if (e.until) {
        timed.add(e);
        armExpiry(e.until);
      }
      changed(cid, e, true);
    }
    function setUnbanned(cid, w) {
      if (!cid) return;
      w = fill(who(w));
      if (!w.id && !w.login) return;
      const c = chan(cid, true);
      const old = find(c, w);
      if (old) drop(c, old);
      const e = { id: w.id || (old && old.id) || "", login: w.login || (old && old.login) || "" };
      markClear(c, e);
      changed(cid, e, false);
    }
    function isBanned(channelId, x) {
      const cid = String(channelId || curId());
      const c = chans.get(cid);
      if (!c) return null;
      const w = fill(who(x));
      const e = find(c, w);
      if (e) {
        if (e.until && e.until <= Date.now()) {
          drop(c, e);
          markClear(c, e);
          queueMicrotask(() => changed(cid, e, false));
          return false;
        }
        return true;
      }
      if ((w.id && c.clear.has(w.id)) || (w.login && c.clear.has("@" + w.login))) return false;
      return null;
    }
    function banInfo(channelId, x) {
      if (isBanned(channelId, x) !== true) return null;
      const e = find(chans.get(String(channelId || curId())), fill(who(x)));
      return e ? { id: e.id, login: e.login, until: e.until, permanent: !e.until } : null;
    }

    function touchedSince(cid, w, v0) {
      const c = chans.get(cid);
      if (!c) return false;
      const e = find(c, w);
      if (e && e.v > v0) return true;
      return (w.id && c.clear.get(w.id) > v0) || (w.login && c.clear.get("@" + w.login) > v0) || false;
    }

    let expTimer = 0;
    let expAt = Infinity;
    function armExpiry(until) {
      if (until) {
        if (until >= expAt) return;
      } else {
        until = Infinity;
        for (const e of timed) if (e.until < until) until = e.until;
      }
      clearTimeout(expTimer);
      expTimer = 0;
      expAt = until;
      if (until === Infinity) return;
      expTimer = setTimeout(onExpiry, Math.min(Math.max(until - Date.now() + 300, 300), 2147483000));
    }
    const onExpiry = CPX.guard("mod:expiry", () => {
      expTimer = 0;
      expAt = Infinity;
      const now = Date.now() + 250;
      for (const e of [...timed]) {
        if (e.until > now) continue;
        timed.delete(e);
        const c = chans.get(e.cid);
        if (!c) continue;
        drop(c, e);
        markClear(c, e);
        changed(e.cid, e, false);
      }
      armExpiry(0);
    });

    const MOD_FALLBACK = { Ban: 0, Timeout: 1, Delete: 2 };
    function types() {
      const K = CPX.listKit;
      const T = K && typeof K.T === "function" ? K.T() : null;
      if (T) return T;
      const C = CPX.chat.T;
      return { Message: C.MESSAGE, Moderation: C.MODERATION, ModerationAction: C.MODERATION_ACTION };
    }
    const modTypes = () => (CPX.listKit && typeof CPX.listKit.MOD === "function" ? CPX.listKit.MOD() : MOD_FALLBACK);
    const msgChannel = (m) => String((m && (m.sourceRoomID || (m.sharedChat && m.sharedChat.sourceRoomID))) || curId());

    function onMessage(m) {
      if (!m || typeof m !== "object") return;
      const T = types();
      const t = m.type;
      if (t === T.Message) {
        const u = m.user;
        if (u && u.userID && u.userLogin) ids.set(String(u.userLogin).toLowerCase(), String(u.userID));
        return;
      }
      if (t === T.Moderation) {
        const MT = modTypes();
        const login = norm(m.userLogin);
        if (!LOGIN_RE.test(login)) return;
        if (m.moderationType === MT.Ban) setBanned(msgChannel(m), { login }, 0);
        else if (m.moderationType === MT.Timeout) {
          const d = Number(m.duration) || 0;
          setBanned(msgChannel(m), { login }, d > 0 ? Date.now() + d * 1000 : 0);
        }
        return;
      }
      if (t === T.ModerationAction) {
        if (m.level && m.level !== "User") return;
        const a = String(m.moderationActionType || "").toLowerCase();
        const login = norm(m.targetUserLogin);
        if (!LOGIN_RE.test(login)) return;
        const cid = msgChannel(m);
        if (a === "ban") setBanned(cid, { login }, 0);
        else if (a === "timeout") {
          const args = Array.isArray(m.args) ? m.args : [];
          const d = Number(m.duration) || Number(args[1]) || 0;
          setBanned(cid, { login }, d > 0 ? Date.now() + d * 1000 : 0);
        } else if (a === "unban" || a === "untimeout") setUnbanned(cid, { login });
      }
    }
    CPX.chat.onMessage(CPX.guard("mod:event", onMessage));
    CPX.chat.on("attach", () => armExpiry());

    const DOC = {
      ban:
        "mutation CpxBanUserFromChatRoom($input: BanUserFromChatRoomInput!) { banUserFromChatRoom(input: $input) { " +
        "ban { bannedUser { id login displayName } createdAt expiresAt isPermanent } " +
        "error { code minTimeoutDurationSeconds maxTimeoutDurationSeconds } } }",
      unban:
        "mutation CpxUnbanUserFromChatRoom($input: UnbanUserFromChatRoomInput!) { unbanUserFromChatRoom(input: $input) { " +
        "ban { bannedUser { id login displayName } } error { code } } }",
      del:
        "mutation CpxDeleteChatMessage($input: DeleteChatMessageInput!) { deleteChatMessage(input: $input) { " +
        "responseCode message { id sender { id login displayName } } } }",
      status:
        "query CpxChatRoomBanStatus($channelID: ID!, $userID: ID!) { chatRoomBanStatus(channelID: $channelID, userID: $userID) { " +
        "bannedUser { id login } createdAt expiresAt isPermanent } }",
      login: "query CpxUserLogin($id: ID!) { user(id: $id) { login } }",
      unrestrict:
        "mutation CpxUpdateLowTrustUserTreatment($input: UpdateLowTrustUserTreatmentInput!) { updateLowTrustUserTreatment(input: $input) { error } }",
      allow:
        "mutation CpxAllowRejectedChatMessage($input: AllowRejectedChatMessageInput!) { allowRejectedChatMessage(input: $input) { message { id } } }",
      deny: "mutation CpxDenyRejectedChatMessage($input: DenyRejectedChatMessageInput!) { denyRejectedChatMessage(input: $input) { message { id } } }",
      user: "query CpxUserId($login: String!) { user(login: $login) { id login } }",
    };

    function errText(kind, code, vars, e) {
      for (const key of ["mod.err." + kind + "." + code, "mod.err." + code]) {
        const s = CPX.t(key, vars);
        if (s !== key) return s;
      }
      if (e && e.mutationCode) return CPX.t("mod.err.code", { code: e.mutationCode });
      return e ? CPX.gql.describe(e) : CPX.t("mod.err.code", { code });
    }
    const fail = (kind, code, vars, extra) =>
      Object.assign({ ok: false, code, message: errText(kind, code, vars || {}) }, extra || {});

    async function target(x) {
      const w = fill(who(x));
      if (!w.login && w.id) {
        const d = await CPX.gql.query(DOC.login, { id: w.id }, { timeout: 12000 });
        w.login = d && d.user && d.user.login ? String(d.user.login).toLowerCase() : "";
      }
      return w;
    }
    function loggedIn() {
      return !!CPX.twitch.me();
    }

    const ran = (data, field) => !!(data && typeof data === "object" && field in data);
    const schemaTrouble = (e, data, field) =>
      !!e && !ran(data, field) && (e.code === "graphql" || e.code === "parse" || e.code === "no-apollo");

    async function mutateStrict(text, variables, ms) {
      const E = (code, message, extra) => Object.assign(new Error(message), { cpxGql: true, code, errors: [] }, extra);
      const list = (a) =>
        (Array.isArray(a) ? a : [])
          .map((x) => ({ message: String((x && x.message) || x || "").slice(0, 500) }))
          .filter((x) => x.message);
      const doc = CPX.gql.parse(text);
      const client = CPX.twitch.apollo();
      if (!client) throw E("no-apollo", "GraphQL: Apollo страницы Twitch не найден");
      let timer = 0;
      let res;
      try {
        res = await Promise.race([
          client.mutate({
            mutation: doc,
            variables: JSON.parse(JSON.stringify(variables)),
            fetchPolicy: "no-cache",
            errorPolicy: "all",
          }),
          new Promise(
            (_, rej) =>
              (timer = setTimeout(
                () => rej(E("timeout", "GraphQL: нет ответа Twitch за " + Math.round(ms / 1000) + " с")),
                ms,
              )),
          ),
        ]);
      } catch (e) {
        if (e && e.cpxGql) throw e;
        const ne = e && e.networkError;
        const errors = list(e && e.graphQLErrors).concat(list(ne && ne.result && ne.result.errors));
        throw errors.length
          ? E("graphql", errors[0].message, { errors })
          : E("network", String((ne && ne.message) || (e && e.message) || "сеть"));
      } finally {
        clearTimeout(timer);
      }
      const data = (res && res.data) || null;
      const errors = list(res && res.errors);
      if (errors.length) throw E("graphql", errors[0].message, { errors, data });
      return data;
    }

    async function runMutation(text, variables, strict) {
      try {
        const data = strict
          ? await mutateStrict(text, variables, 15000)
          : await CPX.gql.mutate(text, variables, { timeout: 15000 });
        return { data, err: null };
      } catch (e) {
        return { data: (e && e.data) || null, err: e || new Error("?") };
      }
    }

    const failCode = (r, err) =>
      (r && r.error && r.error.code && String(r.error.code)) || (err && (err.mutationCode || err.code)) || "empty";

    function sendChat(text) {
      const ctl = CPX.chat.controller();
      const api = ctl && ctl.props && ctl.props.chatConnectionAPI;
      if (!api || typeof api.sendMessage !== "function") return false;
      try {
        api.sendMessage(String(text));
        return true;
      } catch (e) {
        CPX.report("mod:sendChat", e);
        return false;
      }
    }

    async function nativeCommand(cid, command, target) {
      if (cid !== curId() || /[\r\n]/.test(command)) return null;
      const api = CPX.chat.controller()?.props?.chatConnectionAPI;
      if (typeof api?.sendMessage !== "function") return null;
      try {
        const result = await api.sendMessage(command);
        if (result === false) return fail("mod", "noChat");
        stats.viaChat++;
        return { ok: true, code: "sent", via: "chat", message: "", ...target };
      } catch (e) {
        CPX.report("mod:command", e);
        return fail("mod", "empty");
      }
    }

    const pending = new Set();
    const pkey = (cid, login) => cid + "|" + login;
    const isPending = (cid, login) => pending.has(pkey(String(cid || curId()), norm(login)));
    function busy(cid, login, on) {
      const k = pkey(cid, login);
      if (on) pending.add(k);
      else pending.delete(k);
      if (cid === curId() && login) CPX.line.refresh({ login });
    }

    async function ban(channelId, x, opts) {
      opts = opts || {};
      const cid = String(channelId || curId());

      const d = opts.duration;
      const hasDur = d != null && d !== 0 && d !== "";
      const secs = !hasDur
        ? 0
        : typeof d === "string" && !/^\d+$/.test(d.trim())
          ? parseDuration(d)
          : Math.round(Number(d));
      const kind = hasDur ? "timeout" : "ban";
      if (hasDur && !(secs >= 1 && secs <= MAX_SEC)) return fail(kind, "duration");
      if (!ID_RE.test(cid)) return fail(kind, "noChat");
      if (!loggedIn()) return fail(kind, "noLogin");
      let w;
      try {
        w = await target(x);
      } catch (e) {
        return { ok: false, code: e.code || "query", message: CPX.gql.describe(e) };
      }
      const login = w.login;
      if (!LOGIN_RE.test(login)) return fail(kind, "noUser", {});
      const input = { channelID: cid, bannedUserLogin: login, expiresIn: secs ? twitchDuration(secs) : null };
      const reason = String(opts.reason || "").trim();
      if (reason) input.reason = reason.slice(0, 500);
      busy(cid, login, true);
      try {
        const command =
          (secs ? "/timeout " + login + " " + secs : "/ban " + login) + (input.reason ? " " + input.reason : "");
        if (opts.fallback !== false && command.length <= 500 && !/[\r\n]/.test(command)) {
          const sent = await nativeCommand(cid, command, { login, userId: w.id });
          if (sent) return sent;
        }

        const { data, err } = await runMutation(DOC.ban, { input }, secs > 0);
        const r = data && data.banUserFromChatRoom;
        const b = r && r.ban;
        if (b) {
          if (err) log.warn(kind, login, "— Twitch выполнил, но с ошибкой в ответе:", err.message);
          const uid = String((b.bannedUser && b.bannedUser.id) || w.id || "");
          const perm = b.isPermanent === true || (!b.expiresAt && b.isPermanent !== false);

          const exp = Date.parse(b.expiresAt || "") || 0;
          const made = Date.parse(b.createdAt || "") || 0;
          const until = perm
            ? 0
            : exp && made && exp > made
              ? Date.now() + (exp - made)
              : exp
                ? CPX.clock.toLocal(exp)
                : secs
                  ? Date.now() + secs * 1000
                  : 0;
          if (uid && login) ids.set(login, uid);
          setBanned(cid, { id: uid, login }, until);
          if (secs && perm) {
            stats.fails++;
            log.error(kind, login, "— просили мут на", secs, "с, а Twitch выдал бан НАВСЕГДА");
            return {
              ok: false,
              code: "permanent",
              message: CPX.t("mod.err.permanent", { login }),
              login,
              userId: uid,
              until: 0,
              channelId: cid,
              via: "gql",
            };
          }
          stats.bans++;
          log.info(kind, login, secs ? secs + " с" : "навсегда", "— готово");
          return { ok: true, code: null, message: "", login, userId: uid, until, via: "gql" };
        }
        const code = failCode(r, err);
        if (code === "TARGET_ALREADY_BANNED") setBanned(cid, w, 0);
        if (schemaTrouble(err, data, "banUserFromChatRoom") && cid === curId() && opts.fallback !== false) {
          if (command.length <= 500 && !/[\r\n]/.test(command) && sendChat(command)) {
            stats.viaChat++;
            log.warn(kind, login, "— GraphQL не прошёл (" + code + "), отдали команду чату Twitch");
            return { ok: true, code: "sent", message: "", login, userId: w.id, via: "chat" };
          }
        }
        stats.fails++;
        log.warn(kind, login, "— отказ:", code);
        const er = r && r.error;
        const vars = {
          login,
          min: (er && er.minTimeoutDurationSeconds) || 1,
          max: (er && er.maxTimeoutDurationSeconds) || MAX_SEC,
        };
        return { ok: false, code, message: errText(kind, code, vars, err), login, userId: w.id };
      } finally {
        busy(cid, login, false);
      }
    }

    async function unban(channelId, x) {
      const cid = String(channelId || curId());
      if (!ID_RE.test(cid)) return fail("unban", "noChat");
      if (!loggedIn()) return fail("unban", "noLogin");
      let w;
      try {
        w = await target(x);
      } catch (e) {
        return { ok: false, code: e.code || "query", message: CPX.gql.describe(e) };
      }
      const login = w.login;
      if (!LOGIN_RE.test(login)) return fail("unban", "noUser", {});
      busy(cid, login, true);
      try {
        const sent = await nativeCommand(cid, "/unban " + login, { login, userId: w.id });
        if (sent) return sent;
        const { data, err } = await runMutation(
          DOC.unban,
          { input: { channelID: cid, bannedUserLogin: login } },
          false,
        );
        const r = data && data.unbanUserFromChatRoom;

        if (r && r.ban && !(r.error && r.error.code)) {
          if (err) log.warn("unban", login, "— Twitch выполнил, но с ошибкой в ответе:", err.message);
          const b = r && r.ban;
          const uid = String((b && b.bannedUser && b.bannedUser.id) || w.id || "");
          if (uid) ids.set(login, uid);
          setUnbanned(cid, { id: uid, login });
          stats.unbans++;
          log.info("unban", login, "— готово");
          return { ok: true, code: null, message: "", login, userId: uid, via: "gql" };
        }
        const code = failCode(r, err);
        if (code === "TARGET_NOT_BANNED") {
          setUnbanned(cid, w);
          return { ok: false, code, info: true, message: errText("unban", code, { login }, err), login, userId: w.id };
        }
        if (schemaTrouble(err, data, "unbanUserFromChatRoom") && cid === curId() && sendChat("/unban " + login)) {
          stats.viaChat++;
          log.warn("unban", login, "— GraphQL не прошёл (" + code + "), отдали команду чату Twitch");
          return { ok: true, code: "sent", message: "", login, userId: w.id, via: "chat" };
        }
        stats.fails++;
        log.warn("unban", login, "— отказ:", code);
        return { ok: false, code, message: errText("unban", code, { login }, err), login, userId: w.id };
      } finally {
        busy(cid, login, false);
      }
    }

    async function del(channelId, messageId, opts) {
      const cid = String(channelId || curId());
      const mid = String(messageId || "").trim();
      if (!ID_RE.test(cid)) return fail("del", "noChat");
      if (!mid || mid.length > 100 || /^cpx-/.test(mid)) return fail("del", "noMsg");
      if (!loggedIn()) return fail("del", "noLogin");
      if (/^[a-z0-9-]+$/i.test(mid)) {
        const sent = await nativeCommand(cid, "/delete " + mid, { messageId: mid });
        if (sent) return sent;
      }
      const { data, err } = await runMutation(DOC.del, { input: { channelID: cid, messageID: mid } }, false);
      const r = data && data.deleteChatMessage;
      const code = String((r && r.responseCode) || "");
      if (code) {
        const sender = r.message && r.message.sender;
        const login = (sender && (sender.displayName || sender.login)) || (opts && opts.login) || "";
        if (code === "SUCCESS" || code === "SUCCESS_STAFF") {
          if (err) log.warn("delete — Twitch выполнил, но с ошибкой в ответе:", err.message);
          stats.dels++;
          return { ok: true, code: null, message: "", messageId: mid, via: "gql" };
        }
        stats.fails++;
        log.warn("delete — отказ:", code);
        const s = CPX.t("mod.err.del." + code, { login });
        return {
          ok: false,
          code,
          message: s !== "mod.err.del." + code ? s : CPX.t("mod.err.del.other", { code }),
          messageId: mid,
        };
      }
      const ecode = (err && (err.mutationCode || err.code)) || "empty";
      if (
        schemaTrouble(err, data, "deleteChatMessage") &&
        cid === curId() &&
        /^[a-z0-9-]+$/i.test(mid) &&
        sendChat("/delete " + mid)
      ) {
        stats.viaChat++;
        log.warn("delete — GraphQL не прошёл (" + ecode + "), отдали команду чату Twitch");
        return { ok: true, code: "sent", message: "", messageId: mid, via: "chat" };
      }
      stats.fails++;
      log.warn("delete — отказ:", ecode);
      return {
        ok: false,
        code: ecode,
        message: ecode === "empty" ? CPX.t("mod.err.empty") : errText("del", ecode, {}, err),
        messageId: mid,
      };
    }

    async function unrestrict(channelId, x) {
      const cid = String(channelId || curId());
      if (!ID_RE.test(cid)) return fail("unrestrict", "noChat");
      if (!loggedIn()) return fail("unrestrict", "noLogin");
      const w = fill(who(x));
      if (!w.id && w.login) {
        try {
          const d = await CPX.gql.query(DOC.user, { login: w.login }, { timeout: 12000 });
          w.id = d && d.user && d.user.id ? String(d.user.id) : "";
        } catch (_) {}
      }
      const login = w.login;
      busy(cid, login, true);
      try {
        if (LOGIN_RE.test(login)) {
          const sent = await nativeCommand(cid, "/unrestrict " + login, { login, userId: String(w.id || "") });
          if (sent) return sent;
        }
        if (ID_RE.test(String(w.id || ""))) {
          const { data, err } = await runMutation(
            DOC.unrestrict,
            { input: { channelID: cid, targetID: String(w.id), treatment: "NONE" } },
            false,
          );
          const r = data && data.updateLowTrustUserTreatment;
          if (r && !r.error && !err) {
            log.info("unrestrict", login || w.id, "— готово");
            return { ok: true, code: null, message: "", login, userId: String(w.id), via: "gql" };
          }
          if (!schemaTrouble(err, data, "updateLowTrustUserTreatment")) {
            const code = (r && r.error && String(r.error)) || (err && (err.mutationCode || err.code)) || "empty";
            stats.fails++;
            log.warn("unrestrict", login || w.id, "— отказ:", code);
            return {
              ok: false,
              code,
              message: code === "empty" ? CPX.t("mod.err.empty") : errText("unrestrict", code, { login }, err),
              login,
              userId: String(w.id),
            };
          }
        }
        if (LOGIN_RE.test(login) && cid === curId() && sendChat("/unrestrict " + login)) {
          stats.viaChat++;
          return { ok: true, code: "sent", message: "", login, userId: String(w.id || ""), via: "chat" };
        }
        return fail("unrestrict", "noUser");
      } finally {
        busy(cid, login, false);
      }
    }

    async function automod(messageId, allow) {
      const mid = String(messageId || "").trim();
      if (!mid || mid.length > 100) return fail("automod", "noMsg");
      if (!loggedIn()) return fail("automod", "noLogin");
      const field = allow ? "allowRejectedChatMessage" : "denyRejectedChatMessage";
      const { data, err } = await runMutation(allow ? DOC.allow : DOC.deny, { input: { id: mid } }, false);
      if (!err && String(data?.[field]?.message?.id || "") === mid) {
        log.info("automod", allow ? "allow" : "deny", mid, "— готово");
        return { ok: true, code: null, message: "", via: "gql" };
      }
      const code = (err && (err.mutationCode || err.code)) || "empty";
      stats.fails++;
      log.warn("automod", allow ? "allow" : "deny", "— отказ:", code);
      return {
        ok: false,
        code,
        message: code === "empty" ? CPX.t("mod.err.empty") : errText("automod", code, {}, err),
      };
    }

    const asked = new Map();
    const queue = [];
    let running = 0;
    async function fetchBan(channelId, x) {
      const cid = String(channelId || curId());
      const v0 = ver;
      let w;
      try {
        w = fill(who(x));
        if (!w.id && w.login) {
          const d = await CPX.gql.query(DOC.user, { login: w.login }, { timeout: 12000 });
          if (d && d.user && d.user.id) {
            w.id = String(d.user.id);
            ids.set(w.login, w.id);
          }
        }
      } catch (_) {
        return null;
      }
      if (!ID_RE.test(cid) || !w.id) return null;
      try {
        const d = await CPX.gql.query(DOC.status, { channelID: cid, userID: w.id }, { timeout: 12000 });
        stats.fetched++;
        const b = d && d.chatRoomBanStatus;
        const login = norm((b && b.bannedUser && b.bannedUser.login) || w.login);

        if (touchedSince(cid, { id: w.id, login }, v0)) {
          stats.stale++;
          return isBanned(cid, { id: w.id, login });
        }
        if (b) {
          const until = b.isPermanent ? 0 : CPX.clock.toLocal(Date.parse(b.expiresAt || "") || 0);
          if (until && until <= Date.now()) {
            setUnbanned(cid, { id: w.id, login });
            return false;
          }
          setBanned(cid, { id: w.id, login }, until);
          return true;
        }
        setUnbanned(cid, { id: w.id, login });
        return false;
      } catch (e) {
        log.debug("chatRoomBanStatus:", e && e.code);
        return null;
      }
    }
    function pump() {
      while (running < 2 && queue.length) {
        const job = queue.shift();
        running++;
        fetchBan(job.cid, job.w).finally(() => {
          running--;
          pump();
        });
      }
    }

    function want(channelId, x) {
      const cid = String(channelId || curId());
      if (!canModerate() || !loggedIn()) return;
      const w = fill(who(x));
      const key = cid + "|" + (w.id || "@" + w.login);
      const at = asked.get(key);
      if (at && Date.now() - at < 600000) return;

      if (queue.length >= 50) return;
      asked.set(key, Date.now());
      if (asked.size > 3000) asked.delete(asked.keys().next().value);
      queue.push({ cid, w });
      pump();
    }

    const PERMS = { del: "chat.message:delete", delMod: "chat.mod_chat_message:delete", pin: "chat.messages:pin" };
    const PERM_TTL = 10 * 60000;
    const PERM_RETRY = 60000;
    const PERM_Q =
      "query CpxHasPermission($channelID: ID!, $userID: ID!, $permission: String!) { channel(id: $channelID) { id hasPermission(userID: $userID, permission: $permission) } }";
    const permCache = new Map();
    function can(what) {
      const perm = PERMS[what];
      const st = CPX.chat.state;
      if (!perm || !st || !st.loggedIn || !st.me || !st.me.id) return false;
      const r = roles();
      if (r.broadcaster) return true;
      if (!r.mod && !r.staff) return false;
      const set = CPX.input && typeof CPX.input.permSet === "function" ? CPX.input.permSet() : null;
      if (set && set.has(perm)) return true;
      const key = st.channelId + "|" + st.me.id + "|" + perm;
      const now = Date.now();
      const c = permCache.get(key);
      if (c && (c.busy || now < c.at)) return c.v;
      const entry = { v: c ? c.v : null, at: 0, busy: true };
      permCache.set(key, entry);
      if (permCache.size > 60) permCache.delete(permCache.keys().next().value);
      const was = entry.v;
      CPX.gql
        .query(PERM_Q, { channelID: st.channelId, userID: st.me.id, permission: perm }, { timeout: 15000 })
        .then((d) => {
          entry.v = !!(d && d.channel && d.channel.hasPermission);
          entry.at = Date.now() + PERM_TTL;
        })
        .catch((e) => {
          log.debug("hasPermission:", perm, e && e.code);
          if (entry.v == null) entry.v = false;
          entry.at = Date.now() + PERM_RETRY;
        })
        .finally(() => {
          entry.busy = false;
          if (entry.v !== was) {
            ev.emit("perms", { channelId: st.channelId, what, v: entry.v });
            CPX.line.refresh({});
          }
        });
      return entry.v;
    }

    CPX.diag.add("mod", () => {
      const c = chans.get(curId());
      return {
        can: canModerate(),
        on: modeOn(),
        mode: mode(),
        actions: actions().length,
        bans: c ? c.bans.size : 0,
        timed: timed.size,
        channels: chans.size,
        ids: ids.size,
        pending: pending.size,
        queue: queue.length,
        stats: Object.assign({}, stats),
      };
    });

    return {
      on: (name, fn) => ev.on(name, fn),
      emit: (name, data) => ev.emit(name, data),
      roles,
      canModerate,
      can,
      modeOn,
      setMode,
      ban: (cid, x, opts) => ban(cid, x, opts),
      timeout(cid, x, secs, opts) {
        const s =
          typeof secs === "string" && !/^\d+$/.test(secs.trim()) ? parseDuration(secs) : Math.round(Number(secs));
        if (!(s >= 1 && s <= MAX_SEC)) return Promise.resolve(fail("timeout", "duration"));
        return ban(cid, x, Object.assign({}, opts, { duration: s }));
      },
      unban,
      del,
      unrestrict,
      automod,
      isBanned,
      banInfo,
      fetchBan,
      want,
      isPending,
      sendChat,
      actions,
      liveReplaced,
      timeouts,
      classic,
      mode,
      sliderCfg,
      lastTimeout,
      parseDuration,
      twitchDuration,
      formatDuration,
      durationWords,
      unitLabel,
      ICONS,
      MAX_SEC,
      UNIT_SEC,
    };
  })();
}
