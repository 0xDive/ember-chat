export default function mainInputSend(CPX) {
  const log = CPX.log("input:send");
  const MARK = Symbol("cpx.input");
  const TAIL = " ͏";

  CPX.i18n.add({
    ru: {
      "input.role.noUser": "Не указан пользователь",
      "input.role.noChat": "Чат канала не открыт",
      "input.role.empty": "Twitch не подтвердил действие — проверьте и попробуйте ещё раз",
      "input.role.vip": "{login} теперь VIP канала",
      "input.role.unvip": "{login} больше не VIP",
      "input.role.mod": "{login} теперь модератор канала",
      "input.role.unmod": "{login} больше не модератор",
      "input.role.FORBIDDEN": "Нет прав на это действие",
      "input.role.NOT_FOUND": "Нет такого пользователя: {login}",
      "input.role.GRANTEE_ALREADY_VIP": "{login} уже VIP",
      "input.role.BANNED": "{login} забанен в этом канале — сначала разбаньте",
      "input.role.MAX_VIPS_REACHED": "Места для VIP закончились",
      "input.role.VIP_ACHIEVEMENT_INCOMPLETE": "VIP для канала ещё не открыты (достижение в панели автора)",
      "input.role.REVOKEE_NOT_VIP": "{login} не VIP",
      "input.role.TARGET_ALREADY_MOD": "{login} уже модератор",
      "input.role.MAX_MODS_REACHED_FOR_CHANNEL": "Достигнут предел модераторов канала",
      "input.role.TARGET_IS_INVALID": "{login} нельзя сделать модератором",
      "input.role.TARGET_NOT_MOD": "{login} не модератор",
    },
    en: {
      "input.role.noUser": "No user given",
      "input.role.noChat": "Channel chat is not open",
      "input.role.empty": "Twitch did not confirm the action — check and try again",
      "input.role.vip": "{login} is now a VIP of this channel",
      "input.role.unvip": "{login} is no longer a VIP",
      "input.role.mod": "{login} is now a moderator of this channel",
      "input.role.unmod": "{login} is no longer a moderator",
      "input.role.FORBIDDEN": "You don't have permission to do that",
      "input.role.NOT_FOUND": "No such user: {login}",
      "input.role.GRANTEE_ALREADY_VIP": "{login} is already a VIP",
      "input.role.BANNED": "{login} is banned in this channel — unban them first",
      "input.role.MAX_VIPS_REACHED": "No VIP slots left",
      "input.role.VIP_ACHIEVEMENT_INCOMPLETE":
        "VIPs are not unlocked for this channel yet (creator dashboard achievement)",
      "input.role.REVOKEE_NOT_VIP": "{login} is not a VIP",
      "input.role.TARGET_ALREADY_MOD": "{login} is already a moderator",
      "input.role.MAX_MODS_REACHED_FOR_CHANNEL": "The channel has reached the moderator limit",
      "input.role.TARGET_IS_INVALID": "{login} cannot be made a moderator",
      "input.role.TARGET_NOT_MOD": "{login} is not a moderator",
    },
  });

  const FFZ = Object.create(null);
  for (const c of CPX.fx.CATALOG) {
    if (c.provider === "ffz") FFZ[c.code.toLowerCase()] = c.code;
  }

  function parseWord(word, allowLeadingBang) {
    if (!word) return null;
    if (word.length === 2) {
      let norm = "";
      if (word.charAt(1) === "!") norm = word.toLowerCase();
      else if (allowLeadingBang && word.charAt(0) === "!") norm = word.charAt(1).toLowerCase() + "!";
      const e = norm && CPX.fx.bttv(norm);
      if (e) return { src: "bttv", canon: norm, exact: norm === word };
    }
    const f = FFZ[word.toLowerCase()];
    if (f) return { src: "ffz", canon: f, exact: word === f };
    return null;
  }

  function normalizeEffects(text, o) {
    if (typeof text !== "string" || !text || !o || typeof o.isEmote !== "function") return text;
    const isTwitch = typeof o.isTwitch === "function" ? o.isTwitch : () => false;

    const words = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(text))) words.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    if (words.length < 2) return text;

    const asFx = words.map((w, i) => parseWord(w.text, i > 0));
    const asEmote = words.map((w, i) => !asFx[i] && !!o.isEmote(w.text));

    const touching = (l, r) => words[l].end + 1 === words[r].start && text.charAt(words[l].end) === " ";

    const owner = words.map(() => -1);
    const search = (w, forward) => {
      for (let k = w; ;) {
        if (forward) {
          if (k + 1 >= words.length || !touching(k, k + 1)) return -1;
          k++;
        } else {
          if (k === 0 || !touching(k - 1, k)) return -1;
          k--;
        }
        if (asEmote[k]) return k;
        if (!asFx[k]) return -1;
      }
    };

    const isZw = typeof o.isZw === "function" ? o.isZw : () => false;
    const zw = words.map((w, i) => asEmote[i] && !!isZw(w.text));
    const baseOf = (k) => {
      let j = k;
      while (j > 0 && zw[j] && asEmote[j - 1] && touching(j - 1, j)) j--;
      return j;
    };
    for (let w = 0; w < words.length; w++) {
      if (!asFx[w]) continue;
      const right = asFx[w].src !== "ffz";
      let found = search(w, right);
      if (found < 0) found = search(w, !right);
      owner[w] = found >= 0 ? baseOf(found) : -1;
    }

    let out = "";
    let copied = 0;
    for (let w = 0; w < words.length; w++) {
      if (!asEmote[w] || baseOf(w) !== w) continue;
      let first = w;
      while (first > 0 && asFx[first - 1] && owner[first - 1] === w && touching(first - 1, first)) first--;
      let top = w;
      while (top + 1 < words.length && zw[top + 1] && touching(top, top + 1)) top++;
      let last = top;
      while (last + 1 < words.length && asFx[last + 1] && owner[last + 1] === w && touching(last, last + 1)) last++;
      if (first === w && last === top) continue;

      const twitch = !!isTwitch(words[w].text);
      const before = [];
      const after = [];
      let changed = false;
      let skip = false;
      for (let k = first; k <= last; k++) {
        if (k >= w && k <= top) continue;
        const x = asFx[k];

        if (x.src === "bttv" && twitch) {
          skip = true;
          break;
        }
        const prefix = x.src === "bttv";
        if (!x.exact || (prefix && k > w) || (!prefix && k < w)) changed = true;
        (prefix ? before : after).push(x.canon);
      }
      if (skip || !changed) continue;

      out +=
        text.slice(copied, words[first].start) +
        before.concat([text.slice(words[w].start, words[top].end)], after).join(" ");
      copied = words[last].end;
    }
    return copied === 0 ? text : out + text.slice(copied);
  }

  function lookup() {
    const st = CPX.chat.state;
    const chId = (st && st.channelId) || "";
    const me = (st && st.me) || CPX.twitch.me();
    const tw = CPX.input.twitchTokens();
    const list = CPX.emotes.list(chId);
    const pers = me && me.id && CPX.settings.get("emotes.stv") !== false ? CPX.cosm.personal(me.id) : null;
    return {
      isEmote: (w) => tw.has(w) || list.has(w) || !!(pers && pers.has(w)),
      isTwitch: (w) => tw.has(w),

      isZw: (w) => {
        if (tw.has(w)) return false;
        const p = pers && pers.get(w);
        if (p) return !!p.z;
        const e = list.get(w);
        return !!(e && e.rec && e.rec.z);
      },
    };
  }

  const allowRepeat = () => CPX.settings.get("input.allowRepeat") !== false;
  const last = new CPX.LRU(50);
  const squash = (s) => s.replace(/\s+/g, " ").trim();
  const cmdOf = (s) => {
    const m = /^[/.]([A-Za-z0-9_-]+)/.exec(s);
    return m ? m[1].toLowerCase() : null;
  };

  function repeatFix(text, channel, look) {
    if (!allowRepeat() || !text) return text;
    const cmd = cmdOf(text);
    if (text.charAt(0) === "/" && cmd !== "me") return text;
    const roles = CPX.chat.state && CPX.chat.state.roles;
    if (roles && (roles.mod || roles.vip || roles.broadcaster)) return text;
    const key = squash(text);
    const prev = last.get(channel);
    if (!key || !prev || key !== prev.key) return text;

    const words = key.split(" ");
    const fx = words.map((w, i) => !!parseWord(w, i > 0, true));
    const em = (i) => !fx[i] && !!look().isEmote(words[i]);
    const inGroup = (i) => (fx[i] && (fx[i + 1] || em(i + 1))) || (fx[i + 1] && em(i));
    let at = -1;
    for (let i = key.charAt(0) === "/" || key.charAt(0) === "." ? 1 : 0; i + 1 < words.length; i++) {
      if (!inGroup(i)) {
        at = i;
        break;
      }
    }
    let out = at < 0 ? key + TAIL : words.slice(0, at + 1).join(" ") + "  " + words.slice(at + 1).join(" ");

    if (out === prev.raw) out = key + TAIL;
    return out;
  }

  function remember(channel, sent, fixed) {
    last.set(channel, { key: fixed ? sent : squash(sent), raw: sent });
  }

  function chanKey() {
    const st = CPX.chat.state;
    return (st && st.channelId) || CPX.route.login || "";
  }

  function prepare(text, channel) {
    let out = text;
    let look = null;
    const lk = () => look || (look = lookup());
    if (CPX.settings.get("emotes.effects") !== false) out = normalizeEffects(out, lk());
    const fixed = repeatFix(out, channel, lk);
    return { text: fixed, fixed: fixed !== out };
  }

  function afterSend(typed, sent, fixed, meta, channel) {
    const cmd = cmdOf(sent);
    const isMsg = !cmd || cmd === "me" || sent.charAt(0) === ".";
    if (isMsg) remember(channel, sent, fixed);
    const st = CPX.chat.state;
    const r = meta && meta.reply;
    CPX.input._emit("sent", {
      text: sent,
      typed,
      channelId: (st && st.channelId) || "",
      channelLogin: (st && st.login) || CPX.route.login || "",
      command: sent.charAt(0) === "/" && cmd !== "me" ? cmd : null,
      reply: r && r.parentMsgId ? { id: String(r.parentMsgId), login: String(r.parentUserLogin || "") } : null,
    });
  }

  function userCard(text) {
    const m = /^\/user\s+@?([a-z0-9_]{1,25})\s*$/i.exec(text.trim());
    if (!m || !CPX.card || !CPX.card.enabled()) return false;
    const st = CPX.chat.state || {};
    const h = CPX.safely("input:userCard", () =>
      CPX.card.open({
        login: m[1].toLowerCase(),
        channelId: st.channelId || "",
        channelLogin: st.login || "",
        anchor: CPX.ui && CPX.ui.inputAnchor,
      }),
    );
    return !!h;
  }

  let inside = 0;

  function hookSend() {
    const ctl = CPX.chat.controller();
    const api = ctl && ctl.props && ctl.props.chatConnectionAPI;
    if (!api || typeof api.sendMessage !== "function" || api.sendMessage[MARK]) return;
    const orig = api.sendMessage;
    const wrapped = function (text, meta, ...rest) {
      if (inside || typeof text !== "string") return orig.call(this, text, meta, ...rest);
      if (userCard(text)) return undefined;

      if (CPX.chatLink && CPX.chatLink.command(text)) return undefined;
      const channel = chanKey();
      let p = { text, fixed: false };
      try {
        p = prepare(text, channel);
      } catch (e) {
        CPX.report("input:prepare", e);
      }
      inside++;
      let res;
      try {
        res = orig.call(this, p.text, meta, ...rest);
      } finally {
        inside--;
      }
      CPX.safely("input:sent", () => afterSend(text, p.text, p.fixed, meta, channel));
      return res;
    };
    wrapped[MARK] = true;
    api.sendMessage = wrapped;
    log.debug("отправка подключена");
  }

  function hookDupCheck() {
    const c = CPX.input.controller();
    const checks = c && c.props && c.props.sendMessageErrorChecks;
    const d = checks && checks["duplicated-messages"];
    if (!d || typeof d.check !== "function" || d.check[MARK]) return;
    const orig = d.check;
    const wrapped = function (...a) {
      return allowRepeat() ? false : orig.apply(this, a);
    };
    wrapped[MARK] = true;
    d.check = wrapped;
  }

  const ensure = CPX.guard("input:send", () => {
    hookSend();
    hookDupCheck();
  });

  const DOCS = {
    vip: {
      doc: "mutation CpxGrantVIP($input: GrantVIPInput!) { grantVIP(input: $input) { grantee { id login } error { code } } }",
      field: "granteeLogin",
      root: "grantVIP",
      who: "grantee",
    },
    unvip: {
      doc: "mutation CpxRevokeVIP($input: RevokeVIPInput!) { revokeVIP(input: $input) { revokee { id login } error { code } } }",
      field: "revokeeLogin",
      root: "revokeVIP",
      who: "revokee",
    },
    mod: {
      doc: "mutation CpxModUser($input: ModUserInput!) { modUser(input: $input) { target { id login } error { code } } }",
      field: "targetLogin",
      root: "modUser",
      who: "target",
    },
    unmod: {
      doc: "mutation CpxUnmodUser($input: UnmodUserInput!) { unmodUser(input: $input) { target { id login } error { code } } }",
      field: "targetLogin",
      root: "unmodUser",
      who: "target",
    },
  };
  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  const NOT_FOUND = new Set(["GRANTEE_NOT_FOUND", "REVOKEE_NOT_FOUND", "TARGET_NOT_FOUND"]);
  const BANNED = new Set(["GRANTEE_CHAT_BANNED", "TARGET_IS_CHAT_BANNED"]);

  async function loginOf(who) {
    if (typeof who === "string") return who.replace(/^@/, "").trim().toLowerCase();
    if (!who || typeof who !== "object") return "";
    if (who.login) return String(who.login).replace(/^@/, "").trim().toLowerCase();
    if (who.id && /^\d{1,20}$/.test(String(who.id))) {
      const d = await CPX.gql.query("query CpxUserLogin($id: ID!) { user(id: $id) { login } }", { id: String(who.id) });
      return d && d.user && d.user.login ? String(d.user.login).toLowerCase() : "";
    }
    return "";
  }

  async function role(action, who, opts) {
    const st = CPX.chat.state;
    const channelId = String((opts && opts.channelId) || (st && st.channelId) || "");
    let login = "";
    try {
      login = await loginOf(who);
    } catch (e) {
      return { ok: false, code: e.code || "query", message: CPX.gql.describe(e), login: "" };
    }
    if (!LOGIN_RE.test(login)) return { ok: false, code: "noUser", message: CPX.t("input.role.noUser"), login };
    if (!/^\d{1,20}$/.test(channelId)) return { ok: false, code: "noChat", message: CPX.t("input.role.noChat"), login };
    const d = DOCS[action];
    try {
      const data = await CPX.gql.mutate(d.doc, { input: { channelID: channelId, [d.field]: login } });
      const who = data && data[d.root] && data[d.root][d.who];
      if (!who || !who.login) {
        log.warn(action, login, "— пустой ответ Twitch");
        return { ok: false, code: "empty", message: CPX.t("input.role.empty"), login };
      }
      log.info(action, login, "— готово");
      return { ok: true, code: null, message: CPX.t("input.role." + action, { login }), login };
    } catch (e) {
      const code = e && e.mutationCode ? String(e.mutationCode) : (e && e.code) || "network";
      let key = null;
      if (NOT_FOUND.has(code)) key = "NOT_FOUND";
      else if (BANNED.has(code)) key = "BANNED";
      else if (e && e.mutationCode) key = code;
      const known = key && CPX.t("input.role." + key, { login });
      const message = known && known !== "input.role." + key ? known : CPX.gql.describe(e);
      log.warn(action, login, "— отказ:", code);
      return { ok: false, code, message, login };
    }
  }

  CPX.boot.add(
    "input:send",
    () => {
      CPX.input.on("attach", () => setTimeout(ensure, 0));
      CPX.chat.on("attach", () => setTimeout(ensure, 0));
      setInterval(ensure, 2000);

      window.addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Enter" && !e.shiftKey && e.target && e.target.closest && e.target.closest(".chat-input"))
            ensure();
        },
        true,
      );
      window.addEventListener(
        "pointerdown",
        (e) => {
          if (e.target && e.target.closest && e.target.closest("button[data-a-target='chat-send-button']")) ensure();
        },
        true,
      );
      ensure();
    },
    77,
  );

  CPX.diag.add("inputSend", () => {
    const ctl = CPX.chat.controller();
    const api = ctl && ctl.props && ctl.props.chatConnectionAPI;
    const c = CPX.input.controller();
    const d = c && c.props && c.props.sendMessageErrorChecks && c.props.sendMessageErrorChecks["duplicated-messages"];
    return {
      send: !!(api && api.sendMessage && api.sendMessage[MARK]),
      dupCheck: !!(d && d.check && d.check[MARK]),
      allowRepeat: allowRepeat(),
      remembered: last.size,
    };
  });

  Object.assign(CPX.input, {
    normalizeEffects,
    prepareOutgoing: (text, opts) =>
      prepare(String(text == null ? "" : text), (opts && opts.channel) || chanKey()).text,
    vip: (who, opts) => role("vip", who, opts),
    unvip: (who, opts) => role("unvip", who, opts),
    mod: (who, opts) => role("mod", who, opts),
    unmod: (who, opts) => role("unmod", who, opts),
    _ensureSend: ensure,
  });
}
