export default function mainPollsCore(CPX) {
  CPX.polls = (() => {
    const log = CPX.log("polls");
    const ev = new CPX.Emitter();

    CPX.i18n.add({
      ru: {
        "polls.dur.s": "{n}с",
        "polls.dur.m": "{n}м",
        "polls.dur.ms": "{m}м {s}с",
        "polls.v.titlePoll": "Введите вопрос опроса",
        "polls.v.titlePrediction": "Введите вопрос прогноза",
        "polls.v.optionsPoll": "Нужно минимум 2 непустых варианта",
        "polls.v.optionsPrediction": "Нужно минимум 2 непустых исхода",
        "polls.v.dupe": "Варианты не должны повторяться",
        "polls.err.no-chat": "Чат канала ещё не загрузился — попробуйте через пару секунд",
        "polls.err.POLL_ALREADY_ACTIVE": "Опрос уже идёт — сначала завершите его",
        "polls.err.EVENT_ALREADY_ACTIVE": "Прогноз уже идёт — сначала завершите его",
        "polls.err.AUTOMOD_FAILED": "AutoMod не пропустил текст — измените формулировку",
        "polls.err.CHANNEL_NOT_BITS_ENABLED": "На этом канале опросы недоступны (нужен статус компаньона или партнёра)",
        "polls.err.CHANNEL_POINTS_NOT_ENABLED": "На канале выключены баллы канала — прогнозы недоступны",
        "polls.err.FORBIDDEN": "Twitch не дал управлять прогнозом. Так бывает, если вы сделали в нём ставку",
        "polls.err.noRights": "Нет прав: опросами и прогнозами управляют стример и модераторы канала",
        "polls.err.unconfirmed":
          "Twitch не подтвердил действие. Если оно всё же прошло, панель обновится через пару секунд",
        "polls.err.unknownRetry": "Twitch отказал без объяснения — попробуйте ещё раз через минуту",
        "polls.err.COLORS_NOT_UNIQUE": "Twitch отклонил цвета исходов (это ошибка расширения)",
        "polls.err.NOT_ENOUGH_OUTCOMES": "Нужно от 2 до 10 исходов",
        "polls.err.TOO_MANY_OUTCOMES": "Нужно от 2 до 10 исходов",
        "polls.err.INVALID_PREDICTION_WINDOW": "Такую длительность Twitch не принимает",
        "polls.err.EVENT_NOT_ACTIVE": "Приём ставок уже закрыт",
        "polls.err.EVENT_ENDED": "Прогноз уже завершён",
        "polls.err.UNKNOWN": "Twitch отказал без объяснения. Опросы и прогнозы есть только у компаньонов и партнёров",
        "polls.err.other": "Twitch не выполнил действие: {code}",
      },
      en: {
        "polls.dur.s": "{n}s",
        "polls.dur.m": "{n}m",
        "polls.dur.ms": "{m}m {s}s",
        "polls.v.titlePoll": "Enter the poll question",
        "polls.v.titlePrediction": "Enter the prediction question",
        "polls.v.optionsPoll": "At least 2 non-empty choices are needed",
        "polls.v.optionsPrediction": "At least 2 non-empty outcomes are needed",
        "polls.v.dupe": "Choices must not repeat",
        "polls.err.no-chat": "The channel chat hasn't loaded yet — try again in a moment",
        "polls.err.POLL_ALREADY_ACTIVE": "A poll is already running — end it first",
        "polls.err.EVENT_ALREADY_ACTIVE": "A prediction is already running — end it first",
        "polls.err.AUTOMOD_FAILED": "AutoMod blocked the text — try different wording",
        "polls.err.CHANNEL_NOT_BITS_ENABLED": "Polls aren't available on this channel (Affiliate or Partner only)",
        "polls.err.CHANNEL_POINTS_NOT_ENABLED": "Channel Points are turned off — predictions aren't available",
        "polls.err.FORBIDDEN":
          "Twitch won't let you manage this prediction. This happens if you made a prediction in it",
        "polls.err.noRights": "Not allowed: only the streamer and channel moderators manage polls and predictions",
        "polls.err.unconfirmed":
          "Twitch didn't confirm the action. If it went through, the panel will update in a moment",
        "polls.err.unknownRetry": "Twitch refused without a reason — try again in a minute",
        "polls.err.COLORS_NOT_UNIQUE": "Twitch rejected the outcome colors (an extension bug)",
        "polls.err.NOT_ENOUGH_OUTCOMES": "2 to 10 outcomes are needed",
        "polls.err.TOO_MANY_OUTCOMES": "2 to 10 outcomes are needed",
        "polls.err.INVALID_PREDICTION_WINDOW": "Twitch doesn't accept this duration",
        "polls.err.EVENT_NOT_ACTIVE": "Predictions are already locked",
        "polls.err.EVENT_ENDED": "The prediction has already ended",
        "polls.err.UNKNOWN":
          "Twitch refused without a reason. Polls and predictions are for Affiliates and Partners only",
        "polls.err.other": "Twitch did not perform the action: {code}",
      },
    });

    const LIMITS = {
      poll: { title: 60, option: 25, min: 2, max: 5, durations: [30, 60, 120, 180, 300, 600, 900, 1800], def: 60 },
      prediction: { title: 45, option: 25, min: 2, max: 10, durations: [30, 60, 120, 300, 600, 900, 1800], def: 120 },
    };
    const KINDS = ["poll", "prediction"];

    const Q_STATE = `query CPX_PollsState($login: String!) {
  user(login: $login) {
    id
    roles { isAffiliate isPartner }
    viewablePoll {
      id title status durationSeconds remainingDurationMilliseconds startedAt endedAt totalVoters
      choices { id title totalVoters votes { total } }
    }
  }
  channel(name: $login) {
    id
    communityPointsSettings { isEnabled }
    activePredictionEvents { ...CPXPollsPrediction }
    lockedPredictionEvents { ...CPXPollsPrediction }
  }
}
fragment CPXPollsPrediction on PredictionEvent {
  id title status createdAt lockedAt endedAt predictionWindowSeconds
  winningOutcome { id }
  self { prediction { id } }
  outcomes { id title color totalPoints totalUsers }
}`;

    const Q_HISTORY = `query CPX_PollsHistory($login: String!) {
  user(login: $login) {
    id
    polls(first: 10) { edges { node { id title status durationSeconds startedAt choices { title } } } }
  }
  channel(name: $login) {
    id
    resolvedPredictionEvents(first: 10) { edges { node { id title status createdAt predictionWindowSeconds outcomes { title } } } }
  }
}`;

    const M = {
      createPoll: `mutation CPX_CreatePoll($input: CreatePollInput!) {
  createPoll(input: $input) { poll { id title status durationSeconds choices { id title } } error { code } }
}`,
      terminatePoll: `mutation CPX_TerminatePoll($input: TerminatePollInput!) {
  terminatePoll(input: $input) { poll { id status } }
}`,
      archivePoll: `mutation CPX_ArchivePoll($input: ArchivePollInput!) {
  archivePoll(input: $input) { poll { id status } }
}`,
      createPrediction: `mutation CPX_CreatePredictionEvent($input: CreatePredictionEventInput!) {
  createPredictionEvent(input: $input) { predictionEvent { id title status } error { code maxOutcomes maxPredictionWindowSeconds } }
}`,
      lockPrediction: `mutation CPX_LockPredictionEvent($input: LockPredictionEventInput!) {
  lockPredictionEvent(input: $input) { predictionEvent { id status } error { code } }
}`,
      resolvePrediction: `mutation CPX_ResolvePredictionEvent($input: ResolvePredictionEventInput!) {
  resolvePredictionEvent(input: $input) { predictionEvent { id status winningOutcome { id } } error { code } }
}`,
      cancelPrediction: `mutation CPX_CancelPredictionEvent($input: CancelPredictionEventInput!) {
  cancelPredictionEvent(input: $input) { predictionEvent { id status } error { code } }
}`,
    };

    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    };
    const str = (v, max) => (typeof v === "string" ? v : v == null ? "" : String(v)).slice(0, max || 200);
    const LOGIN_RE = /^[a-z0-9_]{1,25}$/;

    function fmtDuration(sec) {
      sec = num(sec);
      if (!sec) return "";
      if (sec < 60) return CPX.t("polls.dur.s", { n: sec });
      if (sec % 60 === 0) return CPX.t("polls.dur.m", { n: sec / 60 });
      return CPX.t("polls.dur.ms", { m: Math.floor(sec / 60), s: sec % 60 });
    }

    function fmtClock(ms) {
      const s = Math.max(0, Math.ceil(ms / 1000));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }
    function fmtNum(n) {
      try {
        return Number(n || 0).toLocaleString(CPX.i18n.lang === "ru" ? "ru-RU" : "en-US");
      } catch (_) {
        return String(n || 0);
      }
    }

    function gqlErr(code, message) {
      return Object.assign(new Error(message || code), { cpxPolls: true, code });
    }

    function chatCtx() {
      const s = CPX.chat.state;
      return s && s.channelId && LOGIN_RE.test(s.login) ? { channelId: s.channelId, login: s.login } : null;
    }

    let force = null;

    function canManage() {
      if (force != null) return force;
      const s = CPX.chat.state;
      return !!(s && s.me && s.loggedIn && s.roles && (s.roles.broadcaster || s.roles.mod));
    }

    const snaps = new CPX.LRU(20);
    const inflight = new Map();

    function parsePoll(p, now) {
      if (!p || typeof p !== "object" || !p.id) return null;
      const choices = (Array.isArray(p.choices) ? p.choices : []).slice(0, 10).map((c) => ({
        id: str(c && c.id, 64),
        title: str(c && c.title, 100),

        votes: num(c && c.votes && c.votes.total) || num(c && c.totalVoters),
        voters: num(c && c.totalVoters),
      }));
      const dur = num(p.durationSeconds);

      const rem = p.remainingDurationMilliseconds;
      const started = Date.parse(p.startedAt) || 0;
      let endsAt = 0;
      if (typeof rem === "number" && Number.isFinite(rem)) endsAt = now + Math.max(0, Math.round(rem));
      else if (started && dur) endsAt = CPX.clock.toLocal(started + dur * 1000);
      return {
        kind: "poll",
        id: str(p.id, 64),
        title: str(p.title, 100),
        status: str(p.status, 20) || "UNKNOWN",
        durationSec: dur,
        totalMs: dur * 1000,
        endsAt,
        voters: num(p.totalVoters),
        choices,
      };
    }

    function parsePrediction(e) {
      if (!e || typeof e !== "object" || !e.id) return null;
      const created = Date.parse(e.createdAt) || 0;
      const win = num(e.predictionWindowSeconds);
      return {
        kind: "prediction",
        id: str(e.id, 64),
        title: str(e.title, 100),
        status: str(e.status, 20) || "ACTIVE",
        windowSec: win,
        totalMs: win * 1000,

        endsAt: created && win ? CPX.clock.toLocal(created + win * 1000) : 0,
        winnerId: e.winningOutcome && e.winningOutcome.id ? str(e.winningOutcome.id, 64) : "",
        selfBet: !!(e.self && e.self.prediction),
        outcomes: (Array.isArray(e.outcomes) ? e.outcomes : []).slice(0, 10).map((o) => ({
          id: str(o && o.id, 64),
          title: str(o && o.title, 100),
          color: /^[A-Z]{3,10}$/.test(o && o.color) ? o.color : "BLUE",
          points: num(o && o.totalPoints),
          users: num(o && o.totalUsers),
        })),
      };
    }

    function parseState(login, data) {
      const now = Date.now();
      const u = (data && data.user) || null;
      const c = (data && data.channel) || null;
      const roles = u && u.roles;
      const active = c && Array.isArray(c.activePredictionEvents) ? c.activePredictionEvents : [];
      const locked = c && Array.isArray(c.lockedPredictionEvents) ? c.lockedPredictionEvents : [];
      return {
        login,
        channelId: str((u && u.id) || (c && c.id), 32),
        at: now,
        affiliate: roles ? !!(roles.isAffiliate || roles.isPartner) : null,
        points: c && c.communityPointsSettings ? !!c.communityPointsSettings.isEnabled : null,
        poll: parsePoll(u && u.viewablePoll, now),

        prediction: parsePrediction(active[0] || locked[0]),
      };
    }

    function snapshot() {
      const c = chatCtx();
      return c ? snaps.get(c.login) || null : null;
    }

    function eligible() {
      if (force != null) return force;
      const s = snapshot();
      if (!s) return null;
      if (s.affiliate === true || s.points === true) return true;
      return s.affiliate === false && s.points === false ? false : null;
    }

    function fetch(opts) {
      opts = opts || {};
      const c = chatCtx();
      if (!c) return Promise.reject(gqlErr("no-chat", "чата нет"));
      const have = snaps.get(c.login);
      if (have && opts.maxAge && Date.now() - have.at < opts.maxAge) return Promise.resolve(have);
      if (inflight.has(c.login)) return inflight.get(c.login);
      const p = CPX.gql
        .query(Q_STATE, { login: c.login }, { allowPartial: true, timeout: 15000 })
        .then((data) => {
          const s = parseState(c.login, data);
          snaps.set(c.login, s);
          observe(s);
          ev.emit("state", s);
          return s;
        })
        .finally(() => inflight.delete(c.login));
      inflight.set(c.login, p);
      return p;
    }

    function observe(s) {
      const recs = [];
      if (s.poll && s.poll.status === "ACTIVE")
        recs.push({
          kind: "poll",
          eventId: s.poll.id,
          title: s.poll.title,
          options: s.poll.choices.map((x) => x.title),
          durationSec: s.poll.durationSec,
          ts: CPX.clock.now(),
        });
      if (s.prediction && (s.prediction.status === "ACTIVE" || s.prediction.status === "LOCKED"))
        recs.push({
          kind: "prediction",
          eventId: s.prediction.id,
          title: s.prediction.title,
          options: s.prediction.outcomes.map((x) => x.title),
          durationSec: s.prediction.windowSec,
          ts: CPX.clock.now(),
        });
      if (recs.length) rememberMany(s.login, recs);
    }

    function refetchSoon() {
      setTimeout(() => fetch().catch(() => {}), 900);
    }

    function validate(kind, d) {
      const L = LIMITS[kind] || LIMITS.poll;
      d = d || {};
      const title = str(d.title, 500).trim().slice(0, L.title);
      const options = (Array.isArray(d.options) ? d.options : [])
        .map((o) => str(o, 500).trim().slice(0, L.option))
        .filter(Boolean)
        .slice(0, L.max);
      const errors = {};

      let dupe = -1;
      const seen = new Set();
      (Array.isArray(d.options) ? d.options : []).forEach((o, i) => {
        const k = str(o, 500).trim().slice(0, L.option).toLowerCase();
        if (!k) return;
        if (seen.has(k) && dupe < 0) dupe = i;
        seen.add(k);
      });
      if (!title) errors.title = CPX.t(kind === "prediction" ? "polls.v.titlePrediction" : "polls.v.titlePoll");
      if (options.length < L.min)
        errors.options = CPX.t(kind === "prediction" ? "polls.v.optionsPrediction" : "polls.v.optionsPoll");
      else if (new Set(options.map((o) => o.toLowerCase())).size !== options.length)
        errors.options = CPX.t("polls.v.dupe");
      else dupe = -1;
      let duration = num(d.duration);
      if (!L.durations.includes(duration)) duration = L.def;
      return {
        ok: !errors.title && !errors.options,
        title,
        options,
        duration,
        errors,
        dupe: errors.options ? dupe : -1,
      };
    }

    async function mutate(doc, input, field, obj, action) {
      let data;
      try {
        data = await CPX.gql.mutate(doc, { input });
      } catch (e) {
        if (e && typeof e === "object") e.pollsAction = action;
        throw e;
      }
      const o = data && data[field] && data[field][obj];
      if (!o || !o.id) {
        log.warn(action + ": Twitch ответил без " + field + "." + obj + " — считаем неподтверждённым");
        refetchSoon();
        throw Object.assign(gqlErr("unconfirmed", "нет " + field + "." + obj + " в ответе"), { pollsAction: action });
      }
      return o;
    }

    async function create(kind, draft) {
      const v = validate(kind, draft);
      if (!v.ok) throw Object.assign(gqlErr("invalid", "черновик не прошёл проверку"), { invalid: v.errors });
      const c = chatCtx();
      if (!c) throw gqlErr("no-chat", "чата нет");
      let o;
      if (kind === "prediction") {
        const two = v.options.length === 2;
        const input = {
          channelID: c.channelId,
          title: v.title,
          outcomes: v.options.map((t, i) => ({ title: t, color: two && i === 1 ? "PINK" : "BLUE" })),
          predictionWindowSeconds: v.duration,
        };
        o = await mutate(M.createPrediction, input, "createPredictionEvent", "predictionEvent", "create:prediction");
      } else {
        const input = {
          title: v.title,
          ownedBy: c.channelId,
          choices: v.options.map((t) => ({ title: t })),
          durationSeconds: v.duration,
          multichoiceEnabled: false,
          isCommunityPointsVotingEnabled: false,
          communityPointsCost: 0,
        };
        o = await mutate(M.createPoll, input, "createPoll", "poll", "create:poll");
      }
      const id = str(o.id, 64);
      log.info((kind === "prediction" ? "прогноз" : "опрос") + " создан на канале " + c.login);
      rememberMany(c.login, [
        { kind, eventId: id, title: v.title, options: v.options, durationSec: v.duration, ts: CPX.clock.now() },
      ]);
      refetchSoon();
      return { id };
    }

    async function manage(doc, input, field, obj, action, what) {
      if (!chatCtx()) throw gqlErr("no-chat", "чата нет");
      const o = await mutate(doc, input, field, obj, action);
      log.info(what);
      refetchSoon();
      return o;
    }

    const endPoll = (id, o) =>
      o && o.archive
        ? manage(M.archivePoll, { pollID: String(id) }, "archivePoll", "poll", "archivePoll", "опрос отменён")
        : manage(M.terminatePoll, { pollID: String(id) }, "terminatePoll", "poll", "terminatePoll", "опрос завершён");
    const lockPrediction = (id) =>
      manage(
        M.lockPrediction,
        { id: String(id) },
        "lockPredictionEvent",
        "predictionEvent",
        "lock",
        "приём ставок закрыт",
      );
    const resolvePrediction = (id, outcomeId) =>
      manage(
        M.resolvePrediction,
        { eventID: String(id), outcomeID: String(outcomeId) },
        "resolvePredictionEvent",
        "predictionEvent",
        "resolve",
        "итог прогноза выбран",
      );
    const cancelPrediction = (id) =>
      manage(
        M.cancelPrediction,
        { id: String(id) },
        "cancelPredictionEvent",
        "predictionEvent",
        "cancel",
        "прогноз отменён",
      );

    const PRED_MANAGE = new Set(["lock", "resolve", "cancel"]);

    function describe(e) {
      if (e && e.cpxPolls && e.code === "no-chat") return CPX.t("polls.err.no-chat");
      if (e && e.cpxPolls && e.code === "unconfirmed") return CPX.t("polls.err.unconfirmed");
      if (e && e.code === "mutation" && e.mutationCode) {
        const code = String(e.mutationCode);
        if (code === "FORBIDDEN")
          return CPX.t(PRED_MANAGE.has(e.pollsAction) ? "polls.err.FORBIDDEN" : "polls.err.noRights");

        if (code === "UNKNOWN") return CPX.t(eligible() === true ? "polls.err.unknownRetry" : "polls.err.UNKNOWN");
        const k = "polls.err." + code;
        const s = CPX.t(k);
        return s !== k ? s : CPX.t("polls.err.other", { code: code.slice(0, 60) });
      }
      if (e && e.code === "graphql" && /forbidden|unauthori[sz]ed|not authorized|permission/i.test(e.message || ""))
        return CPX.t("polls.err.noRights");
      return CPX.gql.describe(e);
    }

    const HKEY = "polls.history";
    const PER = 5;
    const CAP = 100;

    let local = null;
    let pending = [];

    let writeQueue = Promise.resolve();

    function clean(r) {
      if (!r || typeof r !== "object" || !KINDS.includes(r.kind) || !LOGIN_RE.test(r.channel)) return null;
      const L = LIMITS[r.kind];
      const title = str(r.title, L.title).trim();
      const options = (Array.isArray(r.options) ? r.options : [])
        .map((o) => str(o, L.option).trim())
        .filter(Boolean)
        .slice(0, L.max);
      if (!title || options.length < L.min) return null;
      return {
        channel: r.channel,
        eventId: str(r.eventId, 64),
        kind: r.kind,
        title,
        options,
        durationSec: num(r.durationSec),
        ts: num(r.ts),
      };
    }

    function all() {
      const src = local || CPX.settings.get(HKEY);
      return (Array.isArray(src) ? src : []).map(clean).filter(Boolean);
    }

    const contentKey = (r) => (r.title + "\n" + r.options.join("\n")).toLowerCase();

    function rememberMany(login, recs) {
      if (!LOGIN_RE.test(login) || !Array.isArray(recs) || !recs.length) return;
      const now = CPX.clock.now();
      recs = recs.map((r) => Object.assign({}, r, { ts: (r && r.ts) || now }));
      const seen = all();
      const quick = mergeInto(seen, login, recs);
      if (JSON.stringify(quick) === JSON.stringify(seen)) return;
      local = quick;
      ev.emit("history");
      writeQueue = writeQueue
        .then(() => persist(login, recs))
        .catch((e) => log.warn("историю не сохранить:", e && e.message));
    }

    async function persist(login, recs) {
      await CPX.settings.ready;
      const fresh = await CPX.bg.call("settings.getAll");
      const stored = fresh && typeof fresh === "object" ? fresh[HKEY] : undefined;
      if (!Array.isArray(stored)) throw new Error("фон не отдал сохранённую историю — не пишем");
      const base = stored.map(clean).filter(Boolean);
      const out = mergeInto(base, login, recs);
      const same = JSON.stringify(out) === JSON.stringify(base);

      local = out;
      if (!same) {
        pending.push(JSON.stringify(out));
        if (pending.length > 20) pending.shift();
      }
      ev.emit("history");
      if (!same) await CPX.settings.set(HKEY, out);
    }

    function mergeInto(src, login, recs) {
      const list = src.slice();
      for (const raw of recs) {
        const rec = clean(Object.assign({}, raw, { channel: login }));
        if (!rec) continue;
        const key = contentKey(rec);
        for (let i = list.length - 1; i >= 0; i--) {
          const r = list[i];
          if (r.channel !== rec.channel || r.kind !== rec.kind) continue;
          const sameId = !!rec.eventId && r.eventId === rec.eventId;
          if (sameId || contentKey(r) === key) {
            if (!rec.durationSec && r.durationSec) rec.durationSec = r.durationSec;
            if (!rec.eventId && r.eventId) rec.eventId = r.eventId;

            rec.ts = sameId ? r.ts : Math.max(rec.ts, r.ts);
            list.splice(i, 1);
          }
        }
        list.push(rec);
      }

      list.sort((a, b) => b.ts - a.ts);
      const per = new Map();
      const out = [];
      for (const r of list) {
        const k = r.channel + "|" + r.kind;
        const n = per.get(k) || 0;
        if (n >= PER) continue;
        per.set(k, n + 1);
        out.push(r);
        if (out.length >= CAP) break;
      }
      return out;
    }

    function history(kind) {
      const c = chatCtx();
      if (!c) return [];
      return all()
        .filter((r) => r.kind === kind && r.channel === c.login)
        .sort((a, b) => b.ts - a.ts)
        .slice(0, PER);
    }

    function remember(kind, rec) {
      const c = chatCtx();
      if (c) rememberMany(c.login, [Object.assign({}, rec, { kind })]);
    }

    const historyLoaded = new Map();

    function loadHistory() {
      const c = chatCtx();
      if (!c) return Promise.resolve(false);
      if (historyLoaded.has(c.login)) return historyLoaded.get(c.login);
      const p = CPX.gql
        .query(Q_HISTORY, { login: c.login }, { allowPartial: true, timeout: 15000 })
        .then((data) => {
          const recs = [];
          const polls =
            data && data.user && data.user.polls && Array.isArray(data.user.polls.edges) ? data.user.polls.edges : [];
          for (const e of polls) {
            const n = e && e.node;
            if (!n || n.status === "MODERATED") continue;
            recs.push({
              kind: "poll",
              eventId: n.id,
              title: n.title,
              options: (n.choices || []).map((x) => x && x.title),
              durationSec: n.durationSeconds,
              ts: Date.parse(n.startedAt) || 1,
            });
          }
          const preds =
            data &&
            data.channel &&
            data.channel.resolvedPredictionEvents &&
            Array.isArray(data.channel.resolvedPredictionEvents.edges)
              ? data.channel.resolvedPredictionEvents.edges
              : [];
          for (const e of preds) {
            const n = e && e.node;
            if (!n) continue;
            recs.push({
              kind: "prediction",
              eventId: n.id,
              title: n.title,
              options: (n.outcomes || []).map((x) => x && x.title),
              durationSec: n.predictionWindowSeconds,
              ts: Date.parse(n.createdAt) || 1,
            });
          }
          rememberMany(c.login, recs);
          ev.emit("history");
          return true;
        })
        .catch((e) => {
          log.debug("прошлые опросы с Twitch не пришли:", e && e.message);
          return false;
        });
      historyLoaded.set(c.login, p);
      return p;
    }

    CPX.boot.add(
      "polls:core",
      () => {
        CPX.settings.on(HKEY, (v) => {
          const i = pending.indexOf(JSON.stringify(v));
          if (i >= 0) pending.splice(0, i + 1);
          else pending = [];
          if (!pending.length) local = null;
          ev.emit("history");
        });
        const prefetch = () => {
          if (!canManage() || force != null) return;
          const c = chatCtx();
          const s = c && snaps.get(c.login);
          if (c && (!s || Date.now() - s.at > 10 * 60000))
            fetch().catch((e) => log.debug("состояние опросов не прочитано:", e && e.message));
        };
        for (const n of ["attach", "change"]) CPX.chat.on(n, prefetch);
        prefetch();
      },
      86,
    );

    CPX.diag.add("polls", () => {
      const s = snapshot();
      return {
        canManage: canManage(),
        eligible: eligible(),
        poll: s && s.poll ? s.poll.status : null,
        prediction: s && s.prediction ? s.prediction.status : null,
        history: all().length,
      };
    });

    return {
      LIMITS,
      canManage,
      eligible,
      snapshot,
      fetch,
      validate,
      create,
      endPoll,
      lockPrediction,
      resolvePrediction,
      cancelPrediction,
      history,
      remember,
      loadHistory,
      describe,
      fmtDuration,
      fmtClock,
      fmtNum,
      on: (name, fn) => ev.on(name, fn),
    };
  })();
}
