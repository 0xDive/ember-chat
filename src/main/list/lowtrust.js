export default function mainListLowtrust(CPX) {
  const K = CPX.listKit;
  const ID_RE = /^\d{1,20}$/;
  const MARKS_MAX = 300;

  CPX.i18n.add({
    ru: {
      "lt.head": "Подозрительный пользователь:",
      "lt.monitored": "Под наблюдением.",
      "lt.evaderLikely": "Определён как вероятный обходчик бана.",
      "lt.evaderPossible": "Определён как возможный обходчик бана.",
      "lt.shared": ({ n }) =>
        "Забанен в " + n + " " + (n % 10 === 1 && n % 100 !== 11 ? "общем чате." : "общих чатах."),
      "lt.mMonitor": "{m} поставил наблюдение на {u}.",
      "lt.mRestrict": "{m} установил ограничения на {u}.",
      "lt.mUnmonitor": "{m} снял наблюдение с {u}.",
      "lt.mUnrestrict": "{m} снял ограничения с {u}.",
      "lt.monitor0": "{u} теперь под наблюдением.",
      "lt.restrict0": "{u} теперь с ограничениями.",
      "lt.unmonitor0": "С {u} снято наблюдение.",
      "lt.unrestrict0": "С {u} сняты ограничения.",
    },
    en: {
      "lt.head": "Suspicious User:",
      "lt.monitored": "Monitored.",
      "lt.evaderLikely": "Detected as likely ban evader.",
      "lt.evaderPossible": "Detected as possible ban evader.",
      "lt.shared": ({ n }) => "Banned in " + n + (n === 1 ? " shared channel." : " shared channels."),
      "lt.mMonitor": "{m} started monitoring {u}.",
      "lt.mRestrict": "{m} set restrictions on {u}.",
      "lt.mUnmonitor": "{m} stopped monitoring {u}.",
      "lt.mUnrestrict": "{m} removed restrictions from {u}.",
      "lt.monitor0": "{u} is now monitored.",
      "lt.restrict0": "{u} is now restricted.",
      "lt.unmonitor0": "{u} is no longer monitored.",
      "lt.unrestrict0": "{u} is no longer restricted.",
    },
  });

  const status = new CPX.LRU(500);
  const marks = new CPX.LRU(MARKS_MAX);
  const here = (room) => {
    const st = CPX.chat.state;
    return !!(st && room && String(st.channelId) === String(room));
  };

  function extra(lt) {
    const out = [];
    const types = Array.isArray(lt.types) ? lt.types.map(String) : [];
    if (types.includes("BAN_EVADER_DETECTOR"))
      out.push(CPX.t(String(lt.ban_evasion_evaluation) === "LIKELY" ? "lt.evaderLikely" : "lt.evaderPossible"));
    const n = Array.isArray(lt.shared_ban_channel_ids) ? lt.shared_ban_channel_ids.length : 0;
    if (types.includes("SHARED_CHANNEL_BAN") && n > 0) out.push(CPX.t("lt.shared", { n }));
    return out.join(" ");
  }
  K.ltExtra = extra;
  function headText(lt) {
    const x = extra(lt);
    return CPX.t("lt.monitored") + (x ? " " + x : "");
  }

  function decorate(ctx, text) {
    const line = ctx && ctx.el && ctx.el.line;
    if (!line || line.querySelector(".cpx-lt")) return;
    const inner = line.querySelector(".cpx-msg__in");
    if (!inner) return;
    line.classList.add("cpx-msg--lowtrust");
    inner.insertBefore(
      K.div("cpx-lt", [K.span("cpx-lt__who", CPX.t("lt.head")), K.span("cpx-lt__text", " " + text)]),
      inner.firstChild,
    );
  }

  function onNew(d) {
    const lt = d && d.low_trust_user;
    if (!lt || !K.isMod()) return;
    const uid = String(lt.id || "");
    const tr = String(lt.treatment || "");
    if (ID_RE.test(uid)) status.set(uid, tr);
    const id = String(d.message_id || "");
    if (tr !== "ACTIVE_MONITORING" || !id || !here(lt.channel_id)) return;
    const text = headText(lt);
    marks.set(id, text);
    CPX.list.each((ctx) => ctx.id === id && decorate(ctx, text));
  }

  function onUpdate(d) {
    if (!d || !K.isMod() || !here(d.channel_id)) return;
    const uid = String(d.target_user_id || "");
    const login = String(d.target_user || "").toLowerCase();
    const tr = String(d.treatment || "");
    const prev = ID_RE.test(uid) ? status.get(uid) : "";
    if (ID_RE.test(uid)) status.set(uid, tr === "NO_TREATMENT" ? "NONE" : tr);
    if (!login) return;
    const by = d.updated_by || {};
    const byLogin = String(by.login || "").toLowerCase();
    const kind =
      tr === "ACTIVE_MONITORING"
        ? "monitor"
        : tr === "RESTRICTED"
          ? "restrict"
          : prev === "RESTRICTED"
            ? "unrestrict"
            : "unmonitor";
    const u = K.evNick({ login, name: login, id: uid });
    const text = byLogin
      ? K.evT("lt.m" + kind[0].toUpperCase() + kind.slice(1), {
          m: K.evNick({ login: byLogin, name: byLogin, id: String(by.id || "") }),
          u,
        })
      : K.evT("lt." + kind + "0", { u });
    const b = K.ev({ cat: kind === "monitor" || kind === "restrict" ? "mod" : "modok", text });
    CPX.list.insertCustom({
      key: "cpx-lt-" + d.channel_id + "-" + (uid || login) + "-" + Date.now(),
      node: b.el,
      channelId: String(d.channel_id),
    });
  }

  CPX.boot.add(
    "list:lowtrust",
    () => {
      if (!CPX.pubsub) return;
      CPX.pubsub.on("low_trust_user_new_message", (d) => CPX.safely("lt:new", () => onNew(d)));
      CPX.pubsub.on("low_trust_user_treatment_update", (d) => CPX.safely("lt:update", () => onUpdate(d)));

      CPX.list.on("line", (ctx) => {
        if (!marks.map.size || !ctx || !ctx.id) return;
        const text = marks.get(ctx.id);
        if (text) decorate(ctx, text);
      });
    },
    46,
  );

  CPX.diag.add("listLowTrust", () => ({ marks: marks.map.size, known: status.map.size }));
}
