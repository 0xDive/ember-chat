export default function mainListHeld(CPX) {
  const K = CPX.listKit;
  const ID_RE = /^\d{1,20}$/;

  CPX.i18n.add({
    ru: {
      "held.am": "AutoMod:",
      "held.amText": "задержал сообщение — {r}.",
      "held.amText0": "задержал сообщение.",
      "held.allow": "Разрешить",
      "held.deny": "Отклонить",
      "held.allowed": "Разрешено",
      "held.denied": "Отклонено",
      "held.expired": "Время на решение вышло.",
      "held.by": "{s} ({m}).",
      "held.level": "уровень {n}",
      "held.blocked": "запрещённое слово",
      "held.cat.aggressive": "агрессия",
      "held.cat.aggression": "агрессия",
      "held.cat.bullying": "травля",
      "held.cat.disability": "инвалидность",
      "held.cat.sexual": "сексуальное",
      "held.cat.sex_based_terms": "сексуальное",
      "held.cat.misogyny": "мизогиния",
      "held.cat.homophobia": "сексуальность и пол",
      "held.cat.sexuality_sex_or_gender": "сексуальность и пол",
      "held.cat.racism": "раса, этнос, религия",
      "held.cat.race_ethnicity_or_religion": "раса, этнос, религия",
      "held.cat.swearing": "мат",
      "held.cat.profanity": "мат",
      "held.lt": "Ограничен — сообщение видят только модераторы.",
      "held.lifted": "Ограничения сняты.",
    },
    en: {
      "held.am": "AutoMod:",
      "held.amText": "held a message — {r}.",
      "held.amText0": "held a message.",
      "held.allow": "Allow",
      "held.deny": "Deny",
      "held.allowed": "Allowed",
      "held.denied": "Denied",
      "held.expired": "Time to decide ran out.",
      "held.by": "{s} ({m}).",
      "held.level": "level {n}",
      "held.blocked": "blocked term",
      "held.cat.aggressive": "aggression",
      "held.cat.aggression": "aggression",
      "held.cat.bullying": "bullying",
      "held.cat.disability": "disability",
      "held.cat.sexual": "sex-based terms",
      "held.cat.sex_based_terms": "sex-based terms",
      "held.cat.misogyny": "misogyny",
      "held.cat.homophobia": "sexuality, sex or gender",
      "held.cat.sexuality_sex_or_gender": "sexuality, sex or gender",
      "held.cat.racism": "race, ethnicity or religion",
      "held.cat.race_ethnicity_or_religion": "race, ethnicity or religion",
      "held.cat.swearing": "swearing",
      "held.cat.profanity": "swearing",
      "held.lt": "Restricted — only moderators see this message.",
      "held.lifted": "Restrictions removed.",
    },
  });

  const items = new CPX.LRU(300);
  const canMod = () => !!(CPX.mod && typeof CPX.mod.canModerate === "function" && CPX.mod.canModerate());
  const roomId = () => String((CPX.chat.state && CPX.chat.state.channelId) || "");

  K.heldOwn = () => canMod() && !!(CPX.pubsub && CPX.pubsub.attached());

  function partsOf(text, frags) {
    const P = K.P();
    const out = [];
    for (const f of Array.isArray(frags) ? frags : []) {
      if (!f || typeof f !== "object") continue;
      const t = String(f.text || "");
      const em = f.emoticon;
      const eid = em && String(em.emoticonID || em.emoticon_id || em.id || "");
      if (eid) out.push({ type: P.Emote, content: { emoteID: eid, alt: t } });
      else if (t) out.push({ type: P.Text, content: t });
    }
    if (!out.length && text) out.push({ type: P.Text, content: text });
    return out;
  }
  function badgesOf(a) {
    const o = {};
    for (const b of Array.isArray(a) ? a : []) if (b && b.id) o[String(b.id)] = String(b.version || "1");
    return o;
  }

  function insert(h, sender, content, sentAt) {
    const st = CPX.chat.state || {};
    const text = String((content && content.text) || "");
    const ts = Date.parse(String(sentAt || ""));
    const badges = badgesOf(sender.badges);
    const name = String(sender.display_name || sender.displayName || h.login);
    const msg = {
      type: K.T().Message,
      id: "cpx-held-" + h.id,
      messageBody: text,
      messageParts: partsOf(text, content && content.fragments),
      timestamp: Number.isFinite(ts) ? ts : Date.now(),
      channel: "#" + (st.login || ""),
      user: {
        userID: h.uid,
        userLogin: h.login,
        displayName: name,
        userDisplayName: name,
        color: String(sender.chat_color || sender.color || ""),
        badges,
      },
      badges,
      _cpxHeld: h,
    };
    CPX.list.insertMessage(msg, { channelId: roomId() });
  }

  function reasonOf(d) {
    const c = d.content_classification || {};
    const cat = String(c.category || "").toLowerCase();
    const lvl = Number(c.level) || 0;
    if (cat) {
      const key = "held.cat." + cat;
      const name = CPX.t(key) !== key ? CPX.t(key) : cat.replace(/_/g, " ");
      return lvl > 0 ? name + ", " + CPX.t("held.level", { n: lvl }) : name;
    }
    return /blocked|term/i.test(String(d.reason_code || "")) ? CPX.t("held.blocked") : "";
  }

  function onAutomod(d) {
    if (K.fbContainer()) return;
    if (!d || !canMod()) return;
    const m = d.message || {};
    const id = String(m.id || "");
    if (!id) return;
    const status = String(d.status || "").toUpperCase();
    const old = items.get(id);
    if (old) {
      if (status && status !== old.status) {
        old.status = status;
        old.by = String(d.resolver_login || "") || old.by;
        repaint(old);
      }
      return;
    }
    if (status !== "PENDING") return;
    const s = m.sender || {};
    const uid = String(s.user_id || "");
    const login = String(s.login || "").toLowerCase();
    if (!ID_RE.test(uid) || !login) return;
    const h = { kind: "automod", id, uid, login, status, by: "", reason: reasonOf(d) };
    items.set(id, h);
    insert(h, s, m.content, m.sent_at);
  }

  function onLowTrust(d) {
    const lt = d && d.low_trust_user;
    if (!lt || !canMod() || String(lt.treatment || "") !== "RESTRICTED" || String(lt.channel_id || "") !== roomId())
      return;
    const id = String(d.message_id || "");
    const s = lt.sender || {};
    const uid = String(lt.id || "");
    const login = String(s.login || "").toLowerCase();
    if (!id || items.get(id) || !ID_RE.test(uid) || !login) return;
    const h = { kind: "restricted", id, uid, login, extra: K.ltExtra ? K.ltExtra(lt) : "", lifted: false };
    items.set(id, h);
    insert(h, s, d.message_content, d.sent_at);
  }

  function onTreatment(d) {
    if (!d || String(d.channel_id || "") !== roomId()) return;
    const uid = String(d.target_user_id || "");
    const on = String(d.treatment || "") === "RESTRICTED";
    for (const h of items.map.values()) {
      if (h.kind !== "restricted" || h.uid !== uid || h.lifted === !on) continue;
      h.lifted = !on;
      repaint(h);
    }
  }

  K.heldLift = function (who) {
    const k = String(who || "").toLowerCase();
    for (const h of items.map.values()) {
      if (h.kind !== "restricted" || h.lifted || (h.uid !== k && h.login !== k)) continue;
      h.lifted = true;
      repaint(h);
    }
  };

  function act(kind, busy) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cpx-held__act cpx-held__act--" + kind;
    b.dataset.act = kind;
    b.textContent = CPX.t("held." + kind);
    if (busy) b.disabled = true;
    return b;
  }
  function paintHead(ctx) {
    const h = ctx && ctx.msg && ctx.msg._cpxHeld;
    const line = ctx && ctx.el && ctx.el.line;
    const inner = line && line.querySelector(".cpx-msg__in");
    if (!h || !inner) return;
    const old = inner.querySelector(":scope > .cpx-held");
    if (old) old.remove();
    line.classList.add("cpx-msg--lowtrust", "cpx-msg--held");
    line.classList.toggle("cpx-msg--held-am", h.kind === "automod");
    const head = K.div("cpx-lt cpx-held");
    if (h.kind === "automod") {
      head.appendChild(K.span("cpx-lt__who", CPX.t("held.am")));
      head.appendChild(
        K.span("cpx-lt__text", " " + (h.reason ? CPX.t("held.amText", { r: h.reason }) : CPX.t("held.amText0")) + " "),
      );
      if (h.status === "PENDING") {
        head.append(act("allow", h.busy), K.span("cpx-held__sep", " · "), act("deny", h.busy));
      } else if (h.status === "ALLOWED" || h.status === "DENIED") {
        const s = CPX.t(h.status === "ALLOWED" ? "held.allowed" : "held.denied");
        head.appendChild(
          K.span(
            "cpx-held__st cpx-held__st--" + (h.status === "ALLOWED" ? "ok" : "no"),
            h.by ? CPX.t("held.by", { s, m: h.by }) : s + ".",
          ),
        );
      } else head.appendChild(K.span("cpx-held__st", CPX.t("held.expired")));
      line.classList.toggle("cpx-held--done", h.status === "DENIED" || h.status === "EXPIRED");
    } else {
      head.appendChild(K.span("cpx-lt__who", CPX.t("lt.head")));
      head.appendChild(K.span("cpx-lt__text", " " + CPX.t("held.lt") + (h.extra ? " " + h.extra : "") + " "));
      if (h.lifted) head.appendChild(K.span("cpx-held__st cpx-held__st--ok", CPX.t("held.lifted")));
    }
    inner.insertBefore(head, inner.firstChild);
  }

  const repaint = (h) => CPX.list.each((ctx) => ctx.id === "cpx-held-" + h.id && CPX.line.decorate(ctx));

  function onClick(e) {
    const b = e.target instanceof Element ? e.target.closest(".cpx-held__act") : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const line = b.closest(".cpx-msg");
    const h = line && line._cpxCtx && line._cpxCtx.msg && line._cpxCtx.msg._cpxHeld;
    if (!h || h.kind !== "automod" || h.status !== "PENDING" || h.busy || !CPX.mod) return;
    const allow = b.dataset.act === "allow";
    h.busy = true;
    repaint(h);
    Promise.resolve(CPX.mod.automod(h.id, allow))
      .then((r) => {
        if (r && r.ok) {
          if (h.status === "PENDING") {
            h.status = allow ? "ALLOWED" : "DENIED";
            h.by = h.by || String((K.me() || {}).login || "");
          }
        } else CPX.ui.toast({ text: (r && r.message) || CPX.t("mod.err.empty"), kind: "error" });
      })
      .catch((err) => CPX.report("held:automod", err))
      .then(() => {
        h.busy = false;
        repaint(h);
      });
  }

  CPX.boot.add(
    "list:held",
    () => {
      if (!CPX.pubsub) return;
      CPX.pubsub.on("automod_caught_message", (d) => CPX.safely("held:automod", () => onAutomod(d)));
      CPX.pubsub.on("low_trust_user_new_message", (d) => CPX.safely("held:lt", () => onLowTrust(d)));
      CPX.pubsub.on("low_trust_user_treatment_update", (d) => CPX.safely("held:treat", () => onTreatment(d)));
      CPX.line.addDecorator({ name: "held", order: 5, fn: (ctx) => ctx.msg && ctx.msg._cpxHeld && paintHead(ctx) });
      CPX.list.on("root", (root) => {
        root.addEventListener("click", onClick, true);
        root.addEventListener(
          "mousedown",
          (e) => e.target instanceof Element && e.target.closest(".cpx-held__act") && e.preventDefault(),
          true,
        );
      });
    },
    46,
  );

  CPX.diag.add("listHeld", () => ({ items: items.map.size, own: K.heldOwn() }));
}
