import { createCopies } from "./copies.js";
export default function mainListEngine(CPX) {
  const K = CPX.listKit;
  const copies = createCopies(CPX);
  const folding = () => CPX.settings.get("chat.foldCopies");
  let pendingFold = false;
  function regroup() {
    if (pendingFold || !folding()) return;
    pendingFold = true;
    queueMicrotask(() => {
      pendingFold = false;
      copies.rebuild(E.box);
    });
  }
  CPX.settings.on("chat.foldCopies", () => {
    copies.rebuild(E.box);
    if (E.box && !E.paused) toBottom();
  });
  const log = K.log;
  const GLIDE_MS = [0, 110, 160, 210, 260, 320, 390, 470, 560, 680, 800];
  const HOVER_SECONDS = 5;
  const reduceMotion = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const isMac = /Mac/i.test(navigator.platform || "");

  const E = (K.E = {
    on: false,
    channelId: "",
    host: null,
    root: null,
    scroller: null,
    clip: null,
    box: null,
    footer: null,
    ro: null,
    queue: [],
    late: [],
    delayed: [],
    delayTimer: 0,
    refreshQ: [],
    paused: null,
    hidden: false,
    seenOnScreen: true,
    io: null,
    unread: 0,
    seq: 0,
    byId: new Map(),
    byNonce: new Map(),
    byUser: new Map(),
    imported: new Set(),
    customs: new Map(),
    seen: new WeakSet(),
    lostAt: 0,
    raf: 0,
    glide: null,
    inflow: 0,
    inflowAt: 0,
    arrivals: [],

    inTimes: [],
    lineH: 28,
    fast: false,
    busyAt: 0,
    lastIns: 0,
    batchT: 0,
    userScrollUntil: 0,
    pointerDown: false,
    hoverLeft: 0,
    hoverTimer: 0,
    footerHover: false,
    footerSig: "",
    histTimer: 0,
    padTop: -1,
    tsOn: null,
    sigBody: "",
    sigName: "",
    stats: {
      hides: 0,
      own: 0,
      fallback: 0,
      byType: {},
      dropped: 0,
      frames: 0,
      frameMs: 0,
      frameMax: 0,
      built: 0,
      builtLines: 0,
      buildMs: 0,
      layoutMs: 0,
      trimmed: 0,
      refreshed: 0,
      deleted: 0,
      cleared: 0,
      glides: 0,
      imported: 0,
      history: 0,
      custom: 0,
    },
  });

  const maxLines = () => CPX.safe.num(CPX.settings.get("chat.maxLines"), 50, 1000, 200) | 0;
  const pauseSetting = () => String(K.room().chatPauseSetting || "SCROLL_ONLY");
  const bufProps = () => {
    const b = K.buffer();
    return (b && b.props) || {};
  };
  const REJOIN_MS = 3000;
  const REVEAL_MAX = 80;

  function newRec(kind, msg, extra) {
    return Object.assign(
      {
        seq: ++E.seq,
        kind,
        msg,
        id: msg && msg.id ? String(msg.id) : "",
        innerId: "",
        login: "",
        ctx: null,
        el: null,
        dead: false,
        type: msg ? msg.type : -1,
      },
      extra,
    );
  }
  function register(rec) {
    if (rec.id) E.byId.set(rec.id, rec);
    const inner = rec.msg && rec.msg.message && typeof rec.msg.message === "object" ? rec.msg.message : null;
    if (inner && inner.id && String(inner.id) !== rec.id) {
      rec.innerId = String(inner.id);
      E.byId.set(rec.innerId, rec);
    }
    const u = (rec.msg && rec.msg.user) || (inner && inner.user);
    const login =
      u && (u.userLogin || u.username || u.login) ? String(u.userLogin || u.username || u.login).toLowerCase() : "";
    rec.login = login;
    if (login) {
      let s = E.byUser.get(login);
      if (!s) E.byUser.set(login, (s = new Set()));
      s.add(rec);
    }
    if (rec.msg && rec.msg.nonce) E.byNonce.set(String(rec.msg.nonce), rec);
  }
  function unregister(rec) {
    if (!rec || rec.dead) return;
    rec.dead = true;
    if (rec.id && E.byId.get(rec.id) === rec) E.byId.delete(rec.id);
    if (rec.innerId && E.byId.get(rec.innerId) === rec) E.byId.delete(rec.innerId);
    if (rec.login) {
      const s = E.byUser.get(rec.login);
      if (s) {
        s.delete(rec);
        if (!s.size) E.byUser.delete(rec.login);
      }
    }
    if (rec.msg && rec.msg.nonce) {
      const n = String(rec.msg.nonce);
      if (E.byNonce.get(n) === rec) E.byNonce.delete(n);
    }
    if (rec.kind === "tw") K.fbRelease(rec);
    if (rec.kind === "custom" && E.customs.get(rec.key) === rec) E.customs.delete(rec.key);
  }
  function mark(rec, el) {
    el.classList.add("cpx-line");
    el._cpxRec = rec;
    rec.el = el;
  }
  function countType(t) {
    const s = E.stats.byType;
    s[t] = (s[t] || 0) + 1;
  }

  function build(rec) {
    if (rec.el || rec.dead) return;
    if (rec.kind === "msg") {
      const ctx = K.makeCtx(rec.msg);
      ctx._refLine = !rec.msg._cpxHeld;

      if (rec.idOk) {
        ctx.id = rec.id;
        ctx.data.idOk = true;
      }
      if (rec.hidden) ctx._hidden = true;
      if (rec.pendingDelete) {
        ctx.flags.deleted = true;
        ctx._mod = rec.pendingDelete;
      }
      rec.ctx = ctx;
      const el = K.buildMessage(ctx, { giant: rec.giant });
      mark(rec, el);
      if (ctx.el.line && ctx.el.line.classList.contains("cpx-gone") && el !== ctx.el.line) el.classList.add("cpx-gone");
    }
    E.stats.built++;
  }

  function schedule() {
    if (!E.raf && !E.batchT && E.on && !E.hidden) E.raf = requestAnimationFrame(flush);
  }
  function capQueue() {
    const max = maxLines();
    if (E.queue.length <= max) return;
    const drop = E.queue.splice(0, E.queue.length - max);
    for (const r of drop) unregister(r);
    E.stats.dropped += drop.length;
  }
  function push(rec) {
    if (rec.kind === "msg" && K.onLiveMsg) CPX.safely("list:ping", () => K.onLiveMsg(rec));
    E.queue.push(rec);

    const now = performance.now();
    const t = E.inTimes;
    t.push(now);
    while (t[0] < now - 2000) t.shift();
    if (E.paused) E.unread++;
    capQueue();
    if (E.paused) updateFooter();
    else schedule();
  }
  function enqueue(rec, delay, since) {
    rec.arrived = since || Date.now();
    if (delay > 0 && rec.arrived + delay > Date.now()) {
      rec.due = rec.arrived + delay;

      let i = E.delayed.length;
      while (i > 0 && E.delayed[i - 1].due > rec.due) i--;
      E.delayed.splice(i, 0, rec);
      if (i === 0 && E.delayTimer) {
        clearTimeout(E.delayTimer);
        E.delayTimer = 0;
      }
      armDelay();
      return;
    }
    push(rec);
  }
  function armDelay() {
    if (E.delayTimer || !E.delayed.length) return;
    const wait = Math.max(0, E.delayed[0].due - Date.now());
    E.delayTimer = setTimeout(() => {
      E.delayTimer = 0;
      const now = Date.now();

      const hideDeleted = !CPX.settings.get("chat.deletedDim") && !bufProps().shouldSeeBlockedAndDeletedMessages;
      while (E.delayed.length && E.delayed[0].due <= now) {
        const r = E.delayed.shift();
        if (r.dead) continue;
        if (r.pendingDelete && hideDeleted) unregister(r);
        else push(r);
      }
      armDelay();
    }, wait + 5);
  }

  function lastDomSeq() {
    const l = E.box && E.box.lastElementChild;
    return l && l._cpxRec ? l._cpxRec.seq : 0;
  }

  function placeBySeq(rec) {
    let n = E.box.lastElementChild;
    while (n && n._cpxRec && n._cpxRec.seq > rec.seq) n = n.previousElementSibling;
    E.box.insertBefore(rec.el, n ? n.nextSibling : E.box.firstChild);
    restripe(rec.el);
    regroup();
  }

  const striped = (el) => !!el._cpxRec && !el.classList.contains("cpx-gone");
  function setAlt(el, alt) {
    if (el._cpxAlt === alt) return;
    el._cpxAlt = alt;
    el.classList.toggle("cpx-alt", alt);
  }

  function restripe(el) {
    if (!el) return;
    let p = el.previousElementSibling;
    while (p && !striped(p)) p = p.previousElementSibling;
    let alt = p ? !p._cpxAlt : false;
    for (let n = el; n; n = n.nextElementSibling) {
      if (!striped(n)) continue;
      if (n !== el && n._cpxAlt === alt) break;
      setAlt(n, alt);
      alt = !alt;
    }
  }

  function stripeTail(first) {
    if (!first) return;
    let p = first.previousElementSibling;
    while (p && !striped(p)) p = p.previousElementSibling;
    let alt = p ? !p._cpxAlt : false;
    for (let n = first; n; n = n.nextElementSibling) {
      if (!striped(n)) continue;
      setAlt(n, alt);
      alt = !alt;
    }
  }

  function stripeUp(last) {
    let n = last && last.nextElementSibling;
    while (n && !striped(n)) n = n.nextElementSibling;
    let alt = n ? !n._cpxAlt : false;
    for (let p = last; p; p = p.previousElementSibling) {
      if (!striped(p)) continue;
      setAlt(p, alt);
      alt = !alt;
    }
  }

  function syncGone(rec, was) {
    const el = rec.el;
    if (!el || !rec.ctx || !rec.ctx.el.line) return;
    if (el !== rec.ctx.el.line) el.classList.toggle("cpx-gone", rec.ctx.el.line.classList.contains("cpx-gone"));
    if (el.classList.contains("cpx-gone") !== was && el.parentNode === E.box) restripe(el);
  }

  function noteArrivals(n) {
    const now = performance.now();
    for (let i = 0; i < n; i++) E.arrivals.push(now);
    while (E.arrivals.length && E.arrivals[0] < now - 2000) E.arrivals.shift();
  }
  const rate = () => E.arrivals.length / 2;

  const FAST = { on: 240, off: 150, calm: 3000, batch: 200 };

  function flowNow(now) {
    const t = E.inTimes;
    while (t.length && t[0] < now - 2000) t.shift();
    return (t.length / 2) * E.lineH;
  }
  function fastNow(now) {
    const flow = flowNow(now);
    if (flow >= FAST.off) E.busyAt = now;
    if (CPX.settings.get("chat.smoothAuto") === false) E.fast = false;
    else if (!E.fast) E.fast = flow >= FAST.on;
    else if (now - E.busyAt >= FAST.calm) E.fast = false;
    return E.fast;
  }

  function holdBatch(ms) {
    if (E.batchT) return;
    E.batchT = setTimeout(() => {
      E.batchT = 0;
      schedule();
    }, ms);
  }

  function glideOmega() {
    const lvl = CPX.safe.num(CPX.settings.get("chat.smooth"), 0, 10, 5) | 0;
    const base = GLIDE_MS[lvl];
    if (!base || reduceMotion.matches || document.hidden) return 0;
    return 3.89 / ((0.75 * base) / 1000);
  }

  function setShift(px) {
    if (!E.box) return;
    const d = window.devicePixelRatio || 1;
    const s = Math.round(px * d) / d;
    E.box.style.transform = s ? "translate3d(0," + s + "px,0)" : "";
  }
  function glideStep(now) {
    const g = E.glide;
    if (!g) return;

    const dt = Math.min(50, Math.max(0, now - g.last)) / 1000;
    g.last = now;

    if (dt > 0) {
      E.inflow += (g.acc / dt - E.inflow) * (1 - Math.exp(-dt / 1.5));
      E.inflowAt = now;
      g.acc = 0;
    }

    const r = Math.abs(g.off) / g.cap;
    const want = Math.max(g.w, (2 * E.inflow) / g.aim) * (1 + 3 * r * r);

    g.k = want >= g.k ? want : g.k + (want - g.k) * (1 - Math.exp(-dt / 0.25));
    const w = g.k;

    if (g.off * (g.v + w * g.off) < 0) g.v = -w * g.off;
    const e = Math.exp(-w * dt);
    const k = (g.v + w * g.off) * dt;
    g.off = (g.off + k) * e;
    g.v = (g.v - w * k) * e;
    if (Math.abs(g.off) < 0.5 && Math.abs(g.v) < 20) {
      E.glide = null;
      setShift(0);
      return;
    }
    setShift(g.off);
    g.raf = requestAnimationFrame(glideStep);
  }

  function stopGlide() {
    const g = E.glide;
    if (!g) return;
    E.glide = null;
    cancelAnimationFrame(g.raf);
    setShift(0);
  }

  function addGlide(moved) {
    const w = glideOmega();
    if (!w) return stopGlide();
    if (E.fast) return;
    const h = E.scroller.clientHeight;
    const cap = Math.max(80, h * 0.75);
    const prev = E.glide ? E.glide.off : 0;
    const off = Math.max(-cap, Math.min(cap, prev + moved));
    if (Math.abs(off) < 0.5) return stopGlide();
    if (!E.glide) {
      const now = performance.now();

      E.inflow *= Math.exp(-(now - E.inflowAt) / 1500);
      E.inflowAt = now;
      E.glide = { off: 0, v: 0, w, k: 0, cap, aim: 0, acc: 0, last: now, raf: requestAnimationFrame(glideStep) };
    }

    if (prev * off < 0) E.glide.v = 0;
    E.glide.acc += Math.abs(moved);
    E.glide.off = off;
    E.glide.w = w;
    E.glide.cap = cap;
    E.glide.aim = 0.4 * Math.max(80, h * 0.5);
    setShift(off);
    E.stats.glides++;
  }

  function toBottom() {
    const s = E.scroller;
    if (s) s.scrollTop = s.scrollHeight;
  }
  function stickBottom() {
    const s = E.scroller;
    if (s && !E.paused && s.scrollHeight - s.scrollTop - s.clientHeight > 1) s.scrollTop = s.scrollHeight;
  }

  function trim(lazy) {
    const max = maxLines();
    const extra = E.box.childElementCount - max;
    if (extra <= 0 || (lazy && extra <= Math.max(20, Math.round(max / 4)))) return;
    const first = E.box.firstElementChild;
    let last = first;
    for (let i = 1; i < extra && last; i++) last = last.nextElementSibling;
    for (let n = first; n; n = n.nextElementSibling) {
      if (n._cpxRec) unregister(n._cpxRec);
      if (n === last) break;
    }
    const r = document.createRange();
    r.setStartBefore(first);
    r.setEndAfter(last);
    r.deleteContents();
    E.stats.trimmed += extra;
    if (folding()) copies.rebuild(E.box);
  }

  function insert() {
    E.lastIns = performance.now();
    const batch = E.queue;
    E.queue = [];
    let late = E.late;
    E.late = [];

    let ref = E.box.lastElementChild;
    while (ref && (ref.classList.contains("cpx-gone") || ref.classList.contains("cpx-copy-hidden")))
      ref = ref.previousElementSibling;
    const before = ref ? ref.getBoundingClientRect().top : 0;

    const edge = lastDomSeq();
    const tail = [];
    for (const rec of late) {
      if (rec.dead || !rec.el) continue;
      if (rec.seq < edge) placeBySeq(rec);
      else tail.push(rec);
    }
    const all = tail.length ? batch.concat(tail).sort((a, b) => a.seq - b.seq) : batch;
    const frag = document.createDocumentFragment();
    const fresh = [];
    const tb = performance.now();
    for (const rec of all) {
      if (rec.dead) continue;
      if (!rec.el) CPX.safely("list:build", () => build(rec));
      if (!rec.el) {
        if (rec.kind !== "tw") unregister(rec);
        else rec.queued = false;
        continue;
      }
      frag.appendChild(rec.el);
      fresh.push(rec.el);
    }
    const tl = performance.now();
    E.stats.buildMs += tl - tb;
    E.stats.builtLines += fresh.length;
    E.box.appendChild(frag);
    if (folding()) for (const row of fresh) copies.add(row);
    stripeTail(fresh[0]);
    noteArrivals(fresh.length);
    trim(true);
    toBottom();
    if (ref && ref.isConnected && fresh.length) {
      const moved = before - ref.getBoundingClientRect().top;

      if (moved > 0)
        E.lineH += (Math.min(200, Math.max(12, moved / fresh.length)) - E.lineH) * Math.min(1, fresh.length / 20);
      addGlide(moved);
    }
    E.stats.layoutMs += performance.now() - tl;
    if (CPX.list.hasLine()) for (const rec of all) if (rec.ctx && !rec.dead) CPX.list.ev.emit("line", rec.ctx);
  }

  function flush() {
    E.raf = 0;
    if (!E.on || !E.box || !E.box.isConnected || E.hidden) return;
    const t0 = performance.now();
    if (E.refreshQ.length) CPX.safely("list:refresh", doRefresh);
    if (!E.paused && (E.queue.length || E.late.length)) {
      const wait = fastNow(t0) ? E.lastIns + FAST.batch - t0 : 0;
      if (wait > 1) holdBatch(wait);
      else CPX.safely("list:insert", insert);
    }
    const dt = performance.now() - t0;
    const st = E.stats;
    st.frames++;
    st.frameMs += dt;
    if (dt > st.frameMax) st.frameMax = dt;
  }

  function match(ctx, f) {
    if (f.channelId && ctx.channelId !== String(f.channelId)) return 0;
    if (f.test && !CPX.safely("list:refresh:test", () => f.test(ctx))) return 0;
    if (!f.userId && !f.login) return 1;
    const id = f.userId ? String(f.userId) : "";
    const login = f.login ? String(f.login).toLowerCase() : "";
    const u = ctx.user;
    if ((!id || (u && u.id === id)) && (!login || (u && u.login === login))) return 1;
    const m = ctx.data && ctx.data.mentions;
    if (m && (!id || m.ids.has(id)) && (!login || m.logins.has(login))) return 2;
    return 0;
  }
  function doRefresh() {
    const q = E.refreshQ;
    E.refreshQ = [];
    const recs = [];
    for (const el of E.box.children) if (el._cpxRec && el._cpxRec.ctx) recs.push(el._cpxRec);
    for (const r of E.queue) if (r.ctx) recs.push(r);
    let n = 0;
    for (const rec of recs) {
      let hit = false;
      let body = false;
      for (const f of q) {
        const how = match(rec.ctx, f);
        if (how) {
          hit = true;
          if (f.body && how === 1) body = true;
        }
      }
      if (!hit) continue;
      const was = !!rec.el && rec.el.classList.contains("cpx-gone");
      K.refreshMessage(rec.ctx, body);
      syncGone(rec, was);
      n++;
    }
    E.stats.refreshed += n;
    if (n && folding()) copies.rebuild(E.box);
    if (!E.paused) toBottom();
  }
  K.refresher = function (filter) {
    if (!E.on) return;
    E.refreshQ.push(filter || {});

    if (E.refreshQ.length > 100) E.refreshQ = [{ body: E.refreshQ.some((f) => f.body) }];
    schedule();
  };

  K.markDeletedCtx = function (ctx, info) {
    ctx.flags.deleted = true;
    const prev = ctx._mod || {};
    ctx._mod = {
      action: info.action || prev.action,
      login: info.login || prev.login,
      duration: info.duration || prev.duration,
    };
    K.renderBody(ctx);
    CPX.line.decorate(ctx);
  };
  function markDeleted(rec, info) {
    if (!rec || rec.dead || rec.kind === "tw") return;
    E.stats.deleted++;
    if (!rec.ctx) {
      rec.pendingDelete = Object.assign({}, rec.pendingDelete, info);
      return;
    }
    const ctx = rec.ctx;
    CPX.safely("list:delete", () => {
      const was = !!rec.el && rec.el.classList.contains("cpx-gone");
      K.markDeletedCtx(ctx, info);
      regroup();
      syncGone(rec, was);
    });
  }
  function userRecs(login) {
    return E.byUser.get(String(login || "").toLowerCase()) || [];
  }
  function onModeration(m) {
    const MOD = K.MOD();
    if (m.moderationType === MOD.Delete) {
      const id = String(m.targetMessageID || "");
      markDeleted(E.byId.get(id), { action: "delete" });
      return CPX.list.ev.emit("moderated", { id, info: { action: "delete" } });
    }
    const info = { action: m.moderationType === MOD.Ban ? "ban" : "timeout", duration: Number(m.duration) || 0 };
    for (const rec of [...userRecs(m.userLogin)]) markDeleted(rec, info);
    CPX.list.ev.emit("moderated", { login: String(m.userLogin || "").toLowerCase(), info });
  }
  function onModAction(m) {
    if (m.level && m.level !== "User") return;
    const a = String(m.moderationActionType || "").toLowerCase();
    if (a !== "ban" && a !== "timeout" && a !== "delete") return;
    const args = Array.isArray(m.args) ? m.args : [];
    const info = {
      action: a,
      login: String(m.createdByLogin || ""),
      duration: a === "timeout" ? Number(m.duration) || Number(args[1]) || 0 : 0,
    };
    if (a === "delete") {
      const id = String(m.messageID || m.targetMessageID || "");
      markDeleted(E.byId.get(id), info);
      return CPX.list.ev.emit("moderated", { id, info });
    }
    for (const rec of [...userRecs(m.targetUserLogin)]) markDeleted(rec, info);
    CPX.list.ev.emit("moderated", { login: String(m.targetUserLogin || "").toLowerCase(), info });
  }
  function wipe() {
    for (const el of E.box ? [...E.box.children] : []) if (el._cpxRec) unregister(el._cpxRec);
    if (E.box) E.box.textContent = "";
    for (const r of E.queue.concat(E.late, E.delayed)) unregister(r);
    E.queue = [];
    E.late = [];
    E.delayed = [];
    E.unread = 0;
    stopGlide();
  }
  function onClear() {
    const st = CPX.chat.state;
    const me = K.me();

    if (K.isMod() || (st && me && st.login === me.login)) return;
    wipe();
    E.stats.cleared++;
    updateFooter();
  }
  function onIdUpdate(m) {
    const rec = m.nonce ? E.byNonce.get(String(m.nonce)) : null;
    if (!rec || !m.id) return;
    if (rec.id && E.byId.get(rec.id) === rec) E.byId.delete(rec.id);
    rec.id = String(m.id);
    rec.idOk = true;
    E.byId.set(rec.id, rec);
    if (rec.ctx) {
      rec.ctx.id = rec.id;
      rec.ctx.data.idOk = true;
      if (rec.ctx.el.line) rec.ctx.el.line.dataset.id = rec.id;
    }
  }

  function channelDelay(b) {
    if (!b || CPX.settings.get("chat.channelDelay") !== true) return 0;
    try {
      return Number(b.delayDuration) || 0;
    } catch (_) {
      return 0;
    }
  }

  function delayFor(msg) {
    const b = K.buffer();
    if (!b || !msg) return 0;
    const d = channelDelay(b);
    if (!d) return 0;
    const me = K.me();
    const u = msg.user;
    if (me && u && String(u.userLogin || "").toLowerCase() === me.login) return 0;
    return Math.min(d, 60000);
  }

  function specialDelay(msg) {
    const T = K.T();
    if (
      (msg.type === T.Resubscription || msg.type === T.ChannelPointsReward) &&
      msg.message &&
      typeof msg.message === "object"
    )
      return delayFor(msg.message);
    return 0;
  }

  const ACTIVITY = [
    "AnonSubMysteryGift",
    "CharityDonation",
    "Raid",
    "Resubscription",
    "RewardGift",
    "Shoutout",
    "SubMysteryGift",
    "Subscription",
  ];
  function activityDropped(t) {
    if (!bufProps().useActivityEvents) return false;
    const T = K.T();
    return ACTIVITY.some((n) => T[n] === t);
  }

  function noRow(t) {
    const T = K.T();
    return (
      t === T.RoomState ||
      t === T.BadgesUpdated ||
      t === T.Disconnected ||
      t === T.MessageIdUpdate ||
      t === T.Reconnect ||
      t === T.Purchase ||
      t === T.CrateGift ||
      t === T.FirstMessageHighlight ||
      t === T.LiveMessageSeparator
    );
  }

  function plainText(msg) {
    const m = msg && msg.message;
    const t =
      typeof m === "string"
        ? m
        : m && typeof m === "object" && typeof m.body === "string"
          ? m.body
          : typeof msg.body === "string"
            ? msg.body
            : "";
    return t.trim().slice(0, 500);
  }
  function fallback(msg) {
    if (noRow(msg.type)) return false;

    if (!K.fbContainer() && sevenTV()) {
      const text = plainText(msg);
      if (!text) return false;
      const rec = newRec("notice", msg, { ctx: null });
      mark(rec, K.ev({ cat: "gen", text }).el);
      register(rec);
      E.seen.add(msg);
      enqueue(rec, 0);
      E.stats.own++;
      countType("plain:" + msg.type);
      K.passOthers(msg);
      return true;
    }

    const rec = newRec("tw", msg, { look: K.evTwLook ? K.evTwLook(msg.type) : null });
    register(rec);
    E.seen.add(msg);
    K.fbExpect(msg, rec);
    E.stats.fallback++;
    countType("tw:" + msg.type);
    return false;
  }

  function blockedMsg(msg) {
    const b = K.buffer();
    try {
      return !!(b && typeof b.messageIncludesBlockedUser === "function" && b.messageIncludesBlockedUser(msg));
    } catch (_) {
      return false;
    }
  }
  K.blockedMsg = blockedMsg;
  const dropBlocked = () =>
    CPX.settings.get("chat.hideBlocked") === true || !bufProps().shouldSeeBlockedAndDeletedMessages;

  function chat(msg, giant, wrapper) {
    const outer = wrapper || msg;
    if (msg.id && E.byId.has(String(msg.id)) && !msg.nonce) {
      K.passOthers(outer);
      return true;
    }
    let hidden = false;
    const b = K.buffer();
    if (b) {
      if (blockedMsg(msg)) {
        if (dropBlocked()) {
          K.passOthers(outer);
          return true;
        }
        hidden = true;
      }
      try {
        if (typeof b.sanitizeBlockedReplyParent === "function") b.sanitizeBlockedReplyParent(msg);
      } catch (_) {}
    }
    const rec = newRec("msg", msg, { giant: !!giant, hidden, outer: wrapper || null });
    register(rec);
    E.seen.add(outer);

    if (K.onLiveChat) CPX.safely("list:spam", () => K.onLiveChat(msg, rec));

    enqueue(rec, giant ? 0 : delayFor(msg));
    E.stats.own++;
    countType(outer.type);
    K.passOthers(outer);
    return true;
  }

  function special(msg, route) {
    const out = CPX.safely("list:special", () => route.fn(msg));
    if (out === K.EV_SKIP) {
      E.seen.add(msg);
      countType("skip:" + msg.type);
      if (route.keep) return false;
      K.passOthers(msg);
      return true;
    }
    if (!out || !out.el) return route.keep ? false : fallback(msg);
    const rec = newRec("notice", msg, { ctx: out.ctx || null });
    mark(rec, out.el);
    register(rec);
    E.seen.add(msg);
    enqueue(rec, specialDelay(msg));
    E.stats.own++;
    countType(msg.type);
    if (route.keep) return false;
    K.passOthers(msg);
    return true;
  }

  K.onTwitchMessage = function (msg) {
    if (!E.on || !msg || typeof msg !== "object") return false;
    if (!E.root) return false;
    if (!E.root.isConnected) {
      const now = Date.now();
      if (!E.lostAt) E.lostAt = now;
      if (now - E.lostAt > REJOIN_MS) return false;
    } else if (E.lostAt) E.lostAt = 0;
    const T = K.T();
    const t = msg.type;
    if (activityDropped(t)) return false;
    if (t === T.Message) return chat(msg, false, null);
    if (t === T.GigantifiedEmote) return msg.message ? chat(msg.message, true, msg) : fallback(msg);
    if (t === T.MessageIdUpdate) {
      onIdUpdate(msg);
      return false;
    }
    if (t === T.Moderation) CPX.safely("list:moderation", () => onModeration(msg));
    else if (t === T.ModerationAction) CPX.safely("list:modAction", () => onModAction(msg));
    else if (t === T.Clear) CPX.safely("list:clear", onClear);
    const route = K.evRoute ? K.evRoute(t) : null;
    if (route) return special(msg, route);
    return fallback(msg);
  };

  K.onFallbackNode = function (rec, node) {
    if (!rec || rec.dead || !E.box) return;
    if (!rec.el) {
      const look = rec.look;
      if (look && look.cat && K.evShell) {
        const sh = K.evShell(look.cat);
        sh.el.classList.add("cpx-tw");
        mark(rec, sh.el);
        rec.holder = sh.holder;
      } else mark(rec, K.div("cpx-tw" + (look && look.edge ? " cpx-tw--" + look.edge : "")));
    }
    const holder = rec.holder || rec.el;
    holder.textContent = "";
    holder.appendChild(node);
    if (rec.el.isConnected || rec.queued || E.late.includes(rec)) return;

    let i = E.late.length;
    while (i > 0 && E.late[i - 1].seq > rec.seq) i--;
    E.late.splice(i, 0, rec);
    if (E.paused) {
      if (rec.seq > lastDomSeq()) E.unread++;
      updateFooter();
    }
    schedule();
  };
  K.onFallbackGone = function (rec) {
    if (!rec || rec.dead || !rec.el) return;
    setTimeout(() => {
      if (rec.dead || !rec.el || (rec.holder || rec.el).childNodes.length) return;
      dropRec(rec);
    }, 1000);
  };

  K.onFallbackExpired = function (rec) {
    if (rec && !rec.dead) dropRec(rec);
  };
  function dropRec(rec) {
    unregister(rec);
    if (rec.el) {
      const next = rec.el.parentNode === E.box ? rec.el.nextElementSibling : null;
      rec.el.remove();
      if (next) restripe(next);
      regroup();
    }
    const i = E.late.indexOf(rec);
    if (i >= 0) E.late.splice(i, 1);
  }

  function importOne(m, node) {
    const T = K.T();
    E.seen.add(m);
    if (m.id) E.imported.add(String(m.id));
    if (m.type === T.Message) {
      const bl = blockedMsg(m);
      if (bl && dropBlocked()) return null;
      const rec = newRec("msg", m, bl ? { hidden: true } : undefined);
      register(rec);
      return rec;
    }
    const route = activityDropped(m.type) || !K.evRoute ? null : K.evRoute(m.type);
    if (route) {
      K.evImport = true;
      let out;
      try {
        out = CPX.safely("list:special", () => route.fn(m));
      } finally {
        K.evImport = false;
      }
      if (out === K.EV_SKIP) return null;
      if (out && out.el) {
        const rec = newRec("notice", m, { ctx: out.ctx || null });
        mark(rec, out.el);
        register(rec);
        return rec;
      }
      if (route.keep) return null;
    }
    if (noRow(m.type)) return null;

    const rec = newRec("tw", m, { queued: true, look: K.evTwLook ? K.evTwLook(m.type) : null });
    register(rec);
    if (!node || !K.fbAdopt(node, rec)) K.fbExpect(m, rec);
    E.stats.fallback++;
    return rec;
  }

  function importBuffer() {
    const b = K.buffer();
    if (!b || !Array.isArray(b.buffer)) return;
    const nodes = K.fbNodesByMsg();
    const fresh = (m) => {
      if (!m || typeof m !== "object" || E.seen.has(m)) return false;
      return !(m.id && (E.byId.has(String(m.id)) || E.imported.has(String(m.id))));
    };
    const hist = [];
    const live = [];
    for (const m of b.buffer.slice(-maxLines())) {
      if (!fresh(m)) continue;
      const rec = importOne(m, nodes.get(m));
      if (rec) (m.isHistorical ? hist : live).push(rec);
    }

    let delayed = 0;
    const dd = channelDelay(b);
    for (const x of Array.isArray(b.delayedMessageBuffer) ? b.delayedMessageBuffer : []) {
      const m = x && x.event;
      if (!fresh(m)) continue;
      if (m.deleted && !bufProps().shouldSeeBlockedAndDeletedMessages) continue;
      const rec = importOne(m, nodes.get(m));
      if (!rec) continue;
      if (x.shouldDelay && dd && rec.kind !== "tw" && Number(x.time) + dd > Date.now()) {
        enqueue(rec, dd, Number(x.time));
        delayed++;
      } else live.push(rec);
    }

    const all = hist.slice();
    for (const r of live) all.push(r);
    E.stats.imported += hist.length + live.length + delayed;
    E.stats.history += hist.length;
    if (!all.length) return;

    const hi = E.queue.length ? E.queue[0].seq : E.seq + 1;
    let lo = lastDomSeq();
    if (!(lo < hi)) lo = hi - all.length - 1;
    const step = (hi - lo) / (all.length + 1);
    all.forEach((r, i) => (r.seq = lo + step * (i + 1)));
    E.queue = all.concat(E.queue);
    capQueue();
    if (E.paused) {
      E.unread += live.length;
      updateFooter();
    }
    schedule();
  }

  function watchHistory() {
    clearInterval(E.histTimer);
    const t0 = Date.now();
    E.histTimer = setInterval(
      CPX.guard("list:history", () => {
        const b = K.buffer();
        if (!E.on || Date.now() - t0 > 30000) return clearInterval(E.histTimer);
        if (!b || !b.props || b.props.isLoadingHistoricalMessages) return;
        clearInterval(E.histTimer);
        const nodes = K.fbNodesByMsg();
        const hist = [];
        for (const m of b.buffer || []) {
          if (!m || typeof m !== "object" || !m.isHistorical || E.seen.has(m)) continue;
          if (m.id && (E.byId.has(String(m.id)) || E.imported.has(String(m.id)))) continue;
          const rec = importOne(m, nodes.get(m));
          if (rec) hist.push(rec);
        }
        if (!hist.length) return;
        E.stats.history += hist.length;
        prepend(hist);
      }),
      400,
    );
  }
  function prepend(recs) {
    const frag = document.createDocumentFragment();

    let s = -1e9;
    for (const r of recs) r.seq = s++;
    for (const rec of recs) {
      CPX.safely("list:build", () => build(rec));
      if (rec.el) frag.appendChild(rec.el);
      else if (rec.kind === "tw") rec.queued = false;
    }
    const old = E.box.firstElementChild;
    E.box.insertBefore(frag, old);
    if (folding()) copies.rebuild(E.box);
    stripeUp(old ? old.previousElementSibling : E.box.lastElementChild);
    trim();
    if (!E.paused) toBottom();
  }

  function footerText() {
    if (E.footerHover) {
      if (E.unread === 0) return K.twStr("See new messages", "ChatList", CPX.t("list.seeNew"));
      if (E.unread > 20) return K.twStr("20+ new messages", "ChatList", CPX.t("list.new20"));
      return K.twStr(
        "{unreadCount, plural, one {# new message} other {# new messages}}",
        "ChatList",
        CPX.t("list.newCount", { n: E.unread }),
        { unreadCount: E.unread },
      );
    }
    if (E.paused === "hover") return K.twStr("Chat paused due to mouseover", "ChatList", CPX.t("list.pausedHover"));
    if (E.paused === "alt") {
      const key = isMac ? "option" : "Alt";
      return K.twStr("Chat paused with the {pauseKey} key", "ChatList", CPX.t("list.pausedKey", { key }), {
        pauseKey: key,
      });
    }
    return K.twStr("Chat paused due to scroll", "ChatList", CPX.t("list.pausedScroll"));
  }
  function countdown(left) {
    const NS = "http://www.w3.org/2000/svg";
    const box = K.span("cpx-cd");
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", "50");
    c.setAttribute("cy", "50");
    c.setAttribute("r", "45");
    c.setAttribute("class", "cpx-cd__track");
    const p = document.createElementNS(NS, "circle");
    p.setAttribute("cx", "50");
    p.setAttribute("cy", "50");
    p.setAttribute("r", "45");
    p.setAttribute("class", "cpx-cd__left");
    p.setAttribute("stroke-dasharray", Math.round(283 * ((left - 1) / HOVER_SECONDS)) + " 283");
    svg.append(c, p);
    box.append(svg, K.span("cpx-cd__n", String(left)));
    return box;
  }
  function updateFooter() {
    const f = E.footer;
    if (!f) return;
    if (!E.paused) {
      f.hidden = true;
      f.firstChild.style.minWidth = "";
      E.footerSig = "";
      return;
    }
    const text = footerText();
    const icon = E.footerHover ? "down" : E.paused === "hover" ? "cd" + E.hoverLeft : "pause";
    const sig = text + "|" + icon;
    f.hidden = false;
    if (sig === E.footerSig) return;
    E.footerSig = sig;
    const ic = f.querySelector(".cpx-footer__icon");
    ic.textContent = "";
    ic.appendChild(icon.startsWith("cd") ? countdown(E.hoverLeft) : K.icon(icon, 20));
    f.querySelector(".cpx-footer__text").textContent = text;
  }

  function stopHover() {
    clearInterval(E.hoverTimer);
    E.hoverTimer = 0;
  }
  function pause(reason) {
    if (E.paused === reason) return;
    if (E.paused && reason === "hover") return;
    E.paused = reason;
    stopGlide();
    stopHover();
    if (reason === "hover") {
      E.hoverLeft = HOVER_SECONDS;
      E.hoverTimer = setInterval(() => {
        if (E.paused !== "hover") return stopHover();
        if (E.hoverLeft > 1) {
          E.hoverLeft--;
          updateFooter();
        } else resume(false);
      }, 1000);
    }
    E.root.classList.add("cpx-paused");
    updateFooter();
  }
  function resume(scroll) {
    if (!E.paused) return;
    E.paused = null;
    E.unread = 0;
    E.footerHover = false;
    stopHover();
    if (E.root) E.root.classList.remove("cpx-paused");
    updateFooter();
    if (scroll) toBottom();
    schedule();
  }
  K.pause = pause;
  K.resume = resume;

  function onScroll() {
    if (!(E.pointerDown || performance.now() < E.userScrollUntil)) return;
    const s = E.scroller;
    const dist = s.scrollHeight - s.scrollTop - s.clientHeight;
    if (dist > 10) {
      if (E.paused !== "scroll") {
        stopHover();
        E.paused = null;
        pause("scroll");
      }
    } else if (E.paused) {
      resume(true);
    }
  }
  const intent = () => (E.userScrollUntil = performance.now() + 800);

  function onEnter() {
    const p = pauseSetting();
    const lp = CPX.chat.list() && CPX.chat.list().props;
    if (lp && lp.mouseoverPausingDisabled) return;
    if ((p === "MOUSEOVER" || p === "MOUSEOVER_ALTKEY") && !E.paused) pause("hover");
  }
  function onLeave() {
    if (E.paused === "hover") resume(false);
  }
  function onKey(e) {
    if (e.key !== "Alt" || !E.root) return;
    const p = pauseSetting();
    if (p !== "ALTKEY" && p !== "MOUSEOVER_ALTKEY") return;
    if (e.type === "keydown" && !e.repeat && !E.paused) pause("alt");
    else if (e.type === "keyup" && E.paused === "alt") resume(false);
  }
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("keyup", onKey, true);
  window.addEventListener("blur", () => E.paused === "alt" && resume(false));
  window.addEventListener("pointerup", () => (E.pointerDown = false), true);
  document.addEventListener("visibilitychange", () => !document.hidden && schedule());

  function buildDom() {
    const root = K.div("cpx-own cpx-chat");
    const scroller = K.div("cpx-chat__scroller");
    const clip = K.div("cpx-chat__clip");
    const box = K.div("cpx-chat__lines");
    box.setAttribute("role", "log");
    clip.appendChild(box);
    scroller.appendChild(clip);
    const footer = K.div("cpx-footer");
    footer.hidden = true;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cpx-footer__btn";
    btn.append(K.span("cpx-footer__icon"), K.span("cpx-footer__text"));
    footer.appendChild(btn);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      resume(true);
    });

    btn.addEventListener("mouseenter", () => {
      btn.style.minWidth = btn.offsetWidth + "px";
      E.footerHover = true;
      updateFooter();
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.minWidth = "";
      E.footerHover = false;
      updateFooter();
    });
    root.append(scroller, footer);

    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("wheel", intent, { passive: true });
    scroller.addEventListener("touchmove", intent, { passive: true });
    scroller.addEventListener(
      "keydown",
      (e) => /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key) && intent(),
    );
    scroller.addEventListener("pointerdown", (e) => {
      if (e.target === scroller) E.pointerDown = true;
    });
    root.addEventListener("mouseenter", onEnter);
    root.addEventListener("mouseleave", onLeave);

    E.root = root;
    E.scroller = scroller;
    E.clip = clip;
    E.box = box;
    E.footer = footer;

    E.ro = new ResizeObserver(() => {
      checkHidden();
      stickBottom();
    });
    E.ro.observe(root);
    E.ro.observe(scroller);
    E.ro.observe(box);

    E.io = new IntersectionObserver((ents) => {
      E.seenOnScreen = ents[ents.length - 1].isIntersecting;
      checkHidden();
    });
    E.io.observe(root);
    CPX.list.ev.emit("root", root);
  }

  function fullscreenHides() {
    const fs = document.fullscreenElement;
    return !!(fs && E.root && !fs.contains(E.root));
  }
  function checkHidden() {
    const h = !!E.root && (!E.seenOnScreen || !E.root.offsetWidth || !E.root.offsetHeight || fullscreenHides());
    if (h === E.hidden) return;
    E.hidden = h;
    if (h) {
      E.stats.hides++;
      stopGlide();
      if (E.raf) cancelAnimationFrame(E.raf);
      E.raf = 0;
      return;
    }

    if (!E.paused && E.queue.length > REVEAL_MAX) {
      const drop = E.queue.splice(0, E.queue.length - REVEAL_MAX);
      for (const r of drop) unregister(r);
      E.stats.dropped += drop.length;
    }
    if (!E.paused) toBottom();
    schedule();
  }
  document.addEventListener("fullscreenchange", () => CPX.safely("list:fullscreen", checkHidden));

  function resetState() {
    wipe();
    E.byId.clear();
    E.byNonce.clear();
    E.byUser.clear();
    E.imported.clear();
    E.customs.clear();
    E.seen = new WeakSet();
    E.lostAt = 0;
    E.padTop = -1;
    E.tsOn = null;
    E.sigBody = "";
    E.sigName = "";
    clearInterval(E.histTimer);
    clearTimeout(E.delayTimer);
    E.delayTimer = 0;
    clearTimeout(E.batchT);
    E.batchT = 0;
    E.inTimes.length = 0;
    E.fast = false;
    E.inflow = 0;
    stopHover();
    E.paused = null;
  }

  function teardownDom() {
    stopGlide();
    if (E.ro) E.ro.disconnect();
    E.ro = null;
    if (E.io) E.io.disconnect();
    E.io = null;
    E.seenOnScreen = true;
    E.hidden = false;
    if (E.root) E.root.remove();
    if (E.host) E.host.removeAttribute("data-cpx-host");
    K.fbDetach(true);
    E.root = E.scroller = E.clip = E.box = E.footer = E.host = null;
  }

  const sevenTV = () => document.documentElement.hasAttribute("data-seventv-extension");
  K.attach = function () {
    if (!E.on) return false;
    const st = CPX.chat.state;
    const host = CPX.chat.listEl();
    const container = host && host.querySelector(".chat-scrollable-area__message-container");

    if (!st || !host || (!container && !sevenTV())) return false;
    if (E.root && E.channelId !== st.channelId) {
      teardownDom();
      resetState();
    }
    E.channelId = st.channelId;
    if (E.root && E.host === host && E.root.isConnected) {
      if (container && K.fbContainer() !== container) {
        K.fbAttach(container);
        importBuffer();
      }
      return true;
    }
    const reuse = !!E.root;
    if (reuse) {
      if (E.host && E.host !== host) E.host.removeAttribute("data-cpx-host");
    } else {
      buildDom();
    }
    E.host = host;
    host.setAttribute("data-cpx-host", "");
    host.appendChild(E.root);
    E.lostAt = 0;
    K.resetComponents();
    if (container) K.fbAttach(container);

    importBuffer();
    if (!reuse) watchHistory();
    updateRoom();
    toBottom();
    schedule();
    CPX.list.ev.emit("attach", st);
    log.info(reuse ? "свой список перенесён в новый чат" : "свой список встроен:", st.login);
    return true;
  };

  K.watchHistory = watchHistory;

  K.detach = function () {
    teardownDom();
    resetState();
    E.channelId = "";
    CPX.list.ev.emit("detach");
  };

  K.giveBack = function () {
    const b = K.buffer();
    if (!b || !Array.isArray(b.buffer) || !E.box) return;
    const have = new Set(b.buffer.map((m) => m && m.id));
    const ours = (r) =>
      r && !r.dead && (r.kind === "msg" || r.kind === "notice") && r.msg && !(r.msg.id && have.has(r.msg.id));

    const give = (r) => {
      if ((r.ctx && r.ctx.flags.deleted) || r.pendingDelete) ((r.ctx && r.ctx.msg) || r.msg).deleted = true;
      return r.outer || r.msg;
    };
    const shown = [];
    for (const el of E.box.children) if (ours(el._cpxRec)) shown.push(give(el._cpxRec));

    for (const r of E.queue) if (ours(r)) shown.push(give(r));

    let delayed = 0;
    if (Array.isArray(b.delayedMessageBuffer)) {
      for (const r of E.delayed) {
        if (!ours(r) || (r.pendingDelete && !bufProps().shouldSeeBlockedAndDeletedMessages)) continue;
        b.delayedMessageBuffer.push({ event: give(r), time: r.arrived || Date.now(), shouldDelay: true });
        delayed++;
      }
    }
    if (!shown.length && !delayed) return;
    if (shown.length) {
      const times = (arr) => {
        const t = arr.map((m) => Number(m.timestamp || (m.message && m.message.timestamp)) || 0);
        let prev = t.find(Boolean) || 0;
        return t.map((x) => (prev = x || prev));
      };
      const bt = times(b.buffer);
      const ot = times(shown);
      const all = b.buffer
        .map((m, i) => ({ m, i, t: bt[i] }))
        .concat(shown.map((m, j) => ({ m, i: b.buffer.length + j, t: ot[j] })));
      all.sort((a, b2) => a.t - b2.t || a.i - b2.i);
      b.buffer = all.slice(-150).map((x) => x.m);
    }
    if (typeof b.notifySubscribers === "function") b.notifySubscribers();
  };

  function updateRoom() {
    if (!E.root) return;
    const rp = K.room();
    const ts = !!rp.showTimestamps;
    if (ts !== E.tsOn) {
      E.tsOn = ts;
      E.root.classList.toggle("cpx-ts-on", ts);
    }
    const lst = CPX.chat.list();
    const pad = lst && lst.props && lst.props.hasCommunityHighlights ? Number(lst.props.highlightStackHeight) || 0 : 0;
    if (pad !== E.padTop) {
      E.padTop = pad;
      E.box.style.paddingTop = pad + "px";
    }

    const gp = K.gifPrefs();
    const sigBody = [K.theme(), rp.deletedMessageDisplay, K.isMod(), gp.show, gp.animate].join("|");
    const sigName = [
      !!rp.useHighContrastColors,
      rp.badgeSets && rp.badgeSets.count,
      rp.badgeSets && rp.badgeSets.loading,
    ].join("|");
    if (E.sigBody && sigBody !== E.sigBody) K.refresher({ body: true });
    else if (E.sigName && sigName !== E.sigName) K.refresher({});
    E.sigBody = sigBody;
    E.sigName = sigName;
  }

  K.tick = function () {
    if (!E.on) return;
    if (CPX.chat.state && (!E.root || !E.root.isConnected || !K.fbContainer() || !K.fbContainer().isConnected))
      K.attach();
    if (!E.root) return;
    updateRoom();
    K.fbSweep();
  };

  K.enable = function (v) {
    E.on = !!v;
  };

  K.retrim = function () {
    if (!E.box || E.paused) return;
    trim();
    stickBottom();
  };

  CPX.list.each = function (fn) {
    if (!E.box) return;
    for (const el of E.box.children) {
      const r = el._cpxRec;
      if (r && r.ctx && !r.dead) CPX.safely("list:each", () => fn(r.ctx));
    }
  };
  CPX.list.state = () => ({
    on: E.on,
    embedded: !!(E.root && E.root.isConnected),
    paused: E.paused,
    lines: E.box ? E.box.childElementCount : 0,
  });
  CPX.list.scrollToBottom = () => resume(true) || toBottom();
  CPX.list.root = () => E.root;

  CPX.list.topInset = () => (E.padTop > 0 ? E.padTop : 0);

  CPX.list.insertCustom = function (o) {
    if (!o || o.key == null || !(o.node instanceof Node)) return false;
    const key = String(o.key);
    const old = E.customs.get(key);
    if (old && !old.dead && old.el) {
      old.el.textContent = "";
      old.el.appendChild(o.node);
      return true;
    }
    if (!E.on || !E.root || !E.box) return false;
    if (o.channelId != null && String(o.channelId) !== E.channelId) return false;
    const rec = newRec("custom", null, { key });
    mark(rec, K.div("cpx-custom", o.node));
    E.customs.set(key, rec);
    E.stats.custom++;
    enqueue(rec, 0);
    return true;
  };

  CPX.list.insertMessage = function (msg, o) {
    if (!msg || typeof msg !== "object" || !E.on || !E.root || !E.box) return false;
    if (o && o.channelId != null && String(o.channelId) !== E.channelId) return false;
    if (msg.id && E.byId.has(String(msg.id))) return false;
    const rec = newRec("msg", msg);
    register(rec);
    enqueue(rec, 0);
    E.stats.own++;
    return true;
  };
  CPX.list.removeCustom = function (key) {
    const rec = E.customs.get(String(key));
    if (!rec) return false;
    const qi = E.queue.indexOf(rec);
    if (qi >= 0) {
      E.queue.splice(qi, 1);
      if (E.paused && E.unread > 0) {
        E.unread--;
        updateFooter();
      }
    }
    dropRec(rec);
    return true;
  };

  CPX.diag.add("list", () => {
    const s = E.stats;
    return {
      on: E.on,
      embedded: !!(E.root && E.root.isConnected),
      channel: E.channelId,
      lines: E.box ? E.box.childElementCount : 0,
      queued: E.queue.length,
      late: E.late.length,
      delayed: E.delayed.length,
      paused: E.paused,
      hidden: E.hidden,
      hides: s.hides,
      unread: E.unread,
      smooth: CPX.settings.get("chat.smooth"),
      maxLines: maxLines(),
      own: s.own,
      fallback: s.fallback,
      byType: s.byType,
      fb: Object.assign({ pending: K.fbPending() }, K.fbStats),
      pass: K.passStats,
      built: s.built,
      trimmed: s.trimmed,
      dropped: s.dropped,
      deleted: s.deleted,
      cleared: s.cleared,
      refreshed: s.refreshed,
      glides: s.glides,
      imported: s.imported,
      history: s.history,
      custom: { total: s.custom, now: E.customs.size },
      rate: rate(),

      auto: {
        on: CPX.settings.get("chat.smoothAuto") !== false,
        fast: E.fast,
        flow: Math.round(flowNow(performance.now())),
        lineH: +E.lineH.toFixed(1),
      },
      frame: { n: s.frames, avgMs: s.frames ? +(s.frameMs / s.frames).toFixed(3) : 0, maxMs: +s.frameMax.toFixed(2) },

      perLine: s.builtLines
        ? { buildMs: +(s.buildMs / s.builtLines).toFixed(3), insertMs: +(s.layoutMs / s.builtLines).toFixed(3) }
        : null,
    };
  });
}
