export default function mainListSpam(CPX) {
  const K = CPX.listKit;
  const S = (k) => CPX.settings.get("spam." + k);
  const num = (k, def, min) => {
    const v = Number(S(k));
    return Math.max(min, Number.isFinite(v) && S(k) !== undefined ? v : def);
  };
  const BURSTS_CAP = 2000;
  const MESSAGES_CAP = 30;
  const BG_ALPHA = 0x40 / 255;

  CPX.i18n.add({
    ru: {
      "spam.title": "Участники спама ({n})",
      "spam.tip": "Нажмите, чтобы увидеть всех, кто это отправлял",
    },
    en: {
      "spam.title": "Spam participants ({n})",
      "spam.tip": "Click to see everyone who sent this",
    },
  });

  const stats = { seen: 0, hits: 0, repaint: 0, popups: 0 };
  const fresh = (channel) => ({ channel, spam: new Map(), fuzzy: [], bursts: new Map() });
  let st = fresh("");
  const res = new WeakMap();

  const recOf = new WeakMap();

  const isInvisible = (cp) =>
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    cp === 0x2060 ||
    cp === 0xfeff ||
    cp === 0x00ad ||
    cp === 0x034f ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xe0000 && cp <= 0xe007f);

  const SPACE_RE = /[\s\u0085]/u;
  const SPACES_RE = /[\s\u0085]+/u;
  const SYM_RE = /\p{S}/u;

  const TRAIL_RE = /[\s\u0085\p{P}\p{S}\p{Nd}]/u;

  function isSymbolCp(cp, ch) {
    if (cp >= 0x1f000 && cp <= 0x1faff) return true;
    if (cp >= 0x2190 && cp <= 0x2bff) return true;
    return cp <= 0xffff && SYM_RE.test(ch);
  }

  const FOLD = { a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у", k: "к", m: "м", h: "н", t: "т", b: "в" };

  function visibleLength(text) {
    let n = 0;
    let pend = false;
    for (const ch of text) {
      if (isInvisible(ch.codePointAt(0))) continue;
      if (SPACE_RE.test(ch)) {
        pend = n > 0;
        continue;
      }
      if (pend) {
        n++;
        pend = false;
      }
      n++;
    }
    return n;
  }

  function normalizeKey(text, stripTrailing) {
    let out = "";
    for (const ch0 of text) {
      let cp = ch0.codePointAt(0);
      if (isInvisible(cp)) continue;
      if (
        cp === 0xa0 ||
        (cp >= 0x2000 && cp <= 0x200a) ||
        cp === 0x202f ||
        cp === 0x205f ||
        cp === 0x3000 ||
        isSymbolCp(cp, ch0)
      ) {
        out += " ";
        continue;
      }
      if (cp >= 0x41 && cp <= 0x5a) cp += 0x20;
      else if (cp >= 0x410 && cp <= 0x42f) cp += 0x20;
      else if (cp === 0x401) cp = 0x451;
      const ch = String.fromCodePoint(cp);
      out += FOLD[ch] || ch;
    }
    out = out.split(SPACES_RE).filter(Boolean).join(" ");

    if (out) {
      let sq = out[0];
      for (let i = 1; i < out.length; i++) if (out[i] !== out[i - 1]) sq += out[i];
      out = sq;
    }
    if (stripTrailing) {
      let end = out.length;
      while (end > 0 && TRAIL_RE.test(out[end - 1])) end--;
      out = out.slice(0, end);
    }
    return out;
  }

  const wordSet = (key) => new Set(key.split(" ").filter(Boolean));
  function jaccard(a, b) {
    if (!a.size || !b.size) return 0;
    const [small, large] = a.size <= b.size ? [a, b] : [b, a];
    let inter = 0;
    for (const w of small) if (large.has(w)) inter++;
    const uni = a.size + b.size - inter;
    return uni > 0 ? inter / uni : 0;
  }

  const EMOJI_RE =
    /\p{Regional_Indicator}\p{Regional_Indicator}|\p{Extended_Pictographic}(?:️|⃣)?(?:‍\p{Extended_Pictographic}️?)*/gu;
  const countEmoji = (s) => (s.match(EMOJI_RE) || []).length;

  function countSymbols(msg, text, min) {
    const words = text.split(SPACES_RE).filter(Boolean).length;
    if (words + countEmoji(text) < min) return 0;
    const toks = CPX.safely("spam:tokens", () => K.tokenize(K.makeCtx(msg))) || [];
    let n = 0;
    for (const t of toks) {
      if (!t || t.hidden) continue;
      if (t.kind === "emote") n += 1 + (Array.isArray(t.zw) ? t.zw.length : 0);
      else if (t.kind === "text" && t.text) n += countEmoji(t.text);
    }
    return n;
  }

  let ign = { raw: null, set: new Set() };
  function ignored(login) {
    const v = S("ignoreUsers");
    const raw = typeof v === "string" ? v : CPX.SPAM_BOTS.join(" ");
    if (raw !== ign.raw) {
      const set = new Set();
      for (const p of raw.split(/[\s,]+/)) {
        const l = p.trim().toLowerCase().replace(/^@/, "");
        if (l) set.add(l);
      }
      ign = { raw, set };
    }
    return ign.set.has(login);
  }
  function excluded(badges, login) {
    const b = badges && typeof badges === "object" ? badges : {};
    if (S("ignoreBroadcaster") !== false && b.broadcaster) return true;
    if (S("ignoreMods") !== false && (b.moderator || b.lead_moderator || b.staff || b.admin || b.global_mod))
      return true;
    if (S("ignoreVips") === true && b.vip) return true;
    return ignored(login);
  }

  function evict(memory, keep) {
    while (st.spam.size > memory) {
      const k = st.spam.keys().next().value;
      if (k === keep) break;
      st.spam.delete(k);
    }
  }

  function classify(msg) {
    const u = msg.user || {};
    const login = String(u.userLogin || "").toLowerCase();
    if (!login || excluded(msg.badges, login)) return null;
    const text = typeof msg.messageBody === "string" ? msg.messageBody : "";
    const now = CPX.clock.now();
    const ts = Number(msg.timestamp) > 0 ? Number(msg.timestamp) : now;
    const windowMs = num("windowSec", 120, 1) * 1000;

    if (msg.isHistorical || now - ts > windowMs) return null;

    let burstCount = 0;
    {
      const symbolMin = num("symbolMin", 4, 1);
      const burstMin = num("burstMin", 2, 1);
      const burstMs = num("burstWindowSec", 20, 1) * 1000;
      if (countSymbols(msg, text, symbolMin) >= symbolMin) {
        if (st.bursts.size > BURSTS_CAP) {
          for (const [l, b] of st.bursts)
            if (b.streak <= 0 || (b.lastMs > 0 && ts - b.lastMs > burstMs)) st.bursts.delete(l);
        }
        let b = st.bursts.get(login);
        if (!b) st.bursts.set(login, (b = { streak: 0, lastMs: 0 }));
        if (b.lastMs > 0 && ts - b.lastMs > burstMs) b.streak = 0;
        b.streak++;
        b.lastMs = ts;
        if (b.streak >= burstMin) burstCount = b.streak;
      } else {
        const b = st.bursts.get(login);
        if (b) {
          b.streak = 0;
          b.lastMs = ts;
        }
      }
    }
    const burst = () => (burstCount > 0 ? { count: burstCount, multi: false, key: "", firstHit: false } : null);

    const key = normalizeKey(text, S("ignoreTrailing") !== false);
    if (!key) return burst();
    if (visibleLength(text) < num("minLength", 30, 0)) return burst();
    const repeatMin = num("repeatMin", 2, 2);
    const memory = num("memory", 1000, 1);
    const fuzzyOn = S("fuzzy") !== false;
    const fuzzyWindow = num("fuzzyWindow", 30, 1);

    const bump = (rec) => {
      if (rec.lastMs > 0 && Math.abs(ts - rec.lastMs) > windowMs) {
        rec.count = 1;
        rec.firstLogin = login;
        rec.multi = false;
        rec.lastMs = ts;
        rec.msgs = [];
        return 0;
      }
      rec.count++;
      rec.lastMs = ts;
      if (rec.firstLogin && rec.firstLogin !== login) rec.multi = true;
      return rec.count;
    };
    const addMsg = (rec) => {
      rec.msgs.push(msg);
      if (rec.msgs.length > MESSAGES_CAP) rec.msgs.shift();
    };

    const finish = (count, multi, k) =>
      count < repeatMin ? burst() : { count, multi, key: k, firstHit: count === repeatMin };
    const words = wordSet(key);
    const pushFuzzy = (k) => {
      st.fuzzy.push({ words, login, ms: ts, key: k });
      while (st.fuzzy.length > fuzzyWindow) st.fuzzy.shift();
    };

    const same = st.spam.get(key);
    if (same) {
      const count = bump(same);
      addMsg(same);
      if (fuzzyOn) pushFuzzy(key);
      return finish(count, same.multi, key);
    }

    if (fuzzyOn && words.size) {
      const threshold = num("fuzzyThreshold", 85, 0) / 100;
      let best = 0;
      let bestE = null;
      for (const e of st.fuzzy) {
        if (e.ms > 0 && Math.abs(ts - e.ms) > windowMs) continue;

        if (e.words.size) {
          const ceil = Math.min(words.size, e.words.size) / Math.max(words.size, e.words.size);
          if (ceil < threshold || ceil <= best) continue;
        }
        const sim = jaccard(words, e.words);
        if (sim > best) {
          best = sim;
          bestE = e;
        }
      }
      if (bestE && best >= threshold && threshold > 0) {
        const ck = bestE.key;
        let rec = st.spam.get(ck);
        if (!rec) {
          rec = { count: 1, firstLogin: bestE.login, multi: false, lastMs: ts, msgs: [] };
          st.spam.set(ck, rec);
          evict(memory, ck);
        }
        const count = bump(rec);
        addMsg(rec);
        pushFuzzy(ck);
        return finish(count, rec.multi, ck);
      }
      pushFuzzy(key);
    }

    st.spam.set(key, { count: 1, firstLogin: login, multi: false, lastMs: ts, msgs: [msg] });
    evict(memory, "");
    return burst();
  }

  K.onLiveChat = function (msg, rec) {
    if (S("enabled") === false || !msg || typeof msg !== "object") return;
    const ch = (CPX.chat.state && CPX.chat.state.channelId) || "";
    if (st.channel !== ch) st = fresh(ch);
    if (rec) recOf.set(msg, new WeakRef(rec));
    stats.seen++;
    const r = classify(msg);
    if (!r || r.count <= 0) return;
    stats.hits++;
    res.set(msg, { multi: r.multi, count: r.count, key: r.key });
    if (!r.firstHit || !r.key) return;

    const c = st.spam.get(r.key);
    if (!c) return;
    for (const m of c.msgs) {
      if (!m || m === msg || res.has(m)) continue;
      res.set(m, { multi: r.multi, count: 0, key: r.key });
      stats.repaint++;
      const ref = recOf.get(m);
      const lr = ref && ref.deref();
      const ctx = lr && !lr.dead ? lr.ctx : null;
      if (ctx && ctx.el && ctx.el.line) decorate(ctx);
    }
  };

  function decorate(ctx) {
    const line = ctx.el && ctx.el.line;
    if (!line) return;
    if (ctx.data.spamEl) {
      ctx.data.spamEl.remove();
      ctx.data.spamEl = null;
    }
    const r = ctx.msg ? res.get(ctx.msg) : null;
    line.classList.toggle("cpx-msg--spam-self", !!r && !r.multi);
    line.classList.toggle("cpx-msg--spam-multi", !!r && r.multi);
    if (!r || r.count <= 0) return;
    const n = K.span("cpx-spam-n" + (r.multi ? " cpx-spam-n--multi" : ""), "×" + r.count);
    if (r.multi && r.key) {
      n.dataset.cpxSpam = r.key;
      n.dataset.cpxTip = CPX.t("spam.tip");
      n.setAttribute("role", "button");
    }
    ((ctx.el.body && ctx.el.body.parentNode) || line).appendChild(n);
    ctx.data.spamEl = n;
  }
  CPX.line.addDecorator({ name: "spam", order: 45, fn: decorate });

  function applyLook() {
    const root = document.documentElement;
    const mode = !!(CPX.mod && typeof CPX.mod.modeOn === "function" && CPX.mod.modeOn());
    root.classList.toggle("cpx-spam-show", S("enabled") !== false && (S("modOnly") === false || mode));
    root.classList.toggle("cpx-spam-nocount", S("showCount") === false);
    root.classList.toggle("cpx-spam-bg", S("highlight") === true);
    const col = (k, def) => CPX.color.parse(S(k)) || CPX.color.parse(def);
    const rgba = (c, a) => "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + a + ")";
    root.style.setProperty("--cpx-spam-self-bg", rgba(col("selfColor", "#ff3030"), BG_ALPHA.toFixed(3)));
    root.style.setProperty("--cpx-spam-multi-bg", rgba(col("multiColor", "#3050ff"), BG_ALPHA.toFixed(3)));
    root.style.setProperty("--cpx-spam-self-n", rgba(col("countColorSelf", "#ff6a6a"), 1));
    root.style.setProperty("--cpx-spam-multi-n", rgba(col("countColorMulti", "#5ab0ff"), 1));
  }

  function openParticipants(key, e) {
    const c = st.spam.get(key);
    const msgs = c ? c.msgs.filter(Boolean) : [];
    if (!msgs.length) return;
    stats.popups++;
    const chat = CPX.chat.state || {};
    const slotName = "cpx-spam-" + CPX.uid();
    const slot = document.createElement("slot");
    slot.name = slotName;
    const light = CPX.el("div", { class: "cpx-own cpx-spamlist", slot: slotName });
    const list = CPX.el("div", { class: "cpx-spamlist__list" });
    light.appendChild(list);

    const ctxs = new Set();
    const listDel = new Map();
    CPX.list.each(
      (c) => c.flags && c.flags.deleted && c.id && listDel.set(String(c.id), c._mod || { action: "delete" }),
    );
    for (const m of msgs) {
      const line = CPX.safely("spam:line", () => K.buildMessage(K.makeCtx(m), { noHighlight: true, noCards: true }));
      if (!line) continue;
      list.appendChild(line);
      const c = line._cpxCtx;
      if (!c) continue;
      ctxs.add(c);
      const was = c.id && listDel.get(String(c.id));
      if (was) CPX.safely("spam:deleted", () => K.markDeletedCtx(c, was));
    }
    const offMod = CPX.list.on("moderated", (ev) => {
      for (const c of ctxs)
        if ((ev.id && String(c.id) === ev.id) || (ev.login && c.user && c.user.login === ev.login))
          CPX.safely("spam:deleted", () => K.markDeletedCtx(c, ev.info));
    });
    const win = CPX.ui.window({
      kind: "spam",
      title: CPX.t("spam.title", { n: msgs.length }),
      body: CPX.el("div", { class: "cpx-spamwin" }, [slot]),
      width: 440,
      className: "cpx-spamwin-win",
      event: e,
      onClose: () => {
        offMod();
        ctxs.clear();
        light.remove();
      },
    });

    for (const t of ["mouseover", "mouseout", "pointerdown"]) light.addEventListener(t, (ev) => ev.stopPropagation());

    if (CPX.modButtons) CPX.modButtons.attachRoot(light);
    light.addEventListener("click", (ev) => {
      const t =
        ev.target instanceof Element
          ? ev.target.closest(".cpx-user[data-cpx-login], .cpx-mention[data-cpx-login]")
          : null;
      if (!t) return;
      ev.preventDefault();
      const login = t.dataset.cpxLogin;
      const line = t.closest(".cpx-msg");
      const ctx = line && line._cpxCtx;
      const author = t.classList.contains("cpx-user") && ctx && ctx.user && ctx.user.login === login;
      CPX.card.open({
        login,
        id: author ? ctx.user.id : "",
        displayName: author ? ctx.user.displayName : "",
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
  }

  function onRootClick(e) {
    const t = e.target instanceof Element ? e.target.closest("[data-cpx-spam]") : null;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "click") CPX.safely("spam:popup", () => openParticipants(t.dataset.cpxSpam, e));
  }

  function attachRoot(root) {
    if (!root || root._cpxSpam) return;
    root._cpxSpam = true;
    root.addEventListener("click", onRootClick, true);
    root.addEventListener("mousedown", onRootClick, true);
  }

  CPX.boot.add(
    "list:spam",
    () => {
      applyLook();
      CPX.settings.ready.then(applyLook);
      CPX.settings.onAny(applyLook);
      if (CPX.mod && typeof CPX.mod.on === "function") CPX.mod.on("mode", applyLook);
      CPX.chat.on("attach", applyLook);
      CPX.chat.on("change", applyLook);
      attachRoot(CPX.list.root());
      CPX.list.ev.on("root", attachRoot);
    },
    47,
  );

  CPX.diag.add("spam", () =>
    Object.assign({ channel: st.channel, texts: st.spam.size, fuzzy: st.fuzzy.length, bursts: st.bursts.size }, stats),
  );
}
