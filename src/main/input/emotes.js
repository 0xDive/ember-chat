import { swapLayout } from "../../common/personalization.js";
export default function mainInputEmotes(CPX) {
  const log = CPX.log("input:emotes");
  const PREFIX = "__CPX__";
  const SET_ID = "CPX_EMOTES";
  const RANK = { personal: 0, channel: 1, twitch: 2, global: 3 };
  const FAKE_RE = /emoticons\/v2\/(__CPX__[0-9a-z]+)\//;

  CPX.i18n.add({
    ru: { "input.src.personal": "{p} · личный", "input.src.channel": "{p}", "input.src.global": "{p} · общий" },
    en: { "input.src.personal": "{p} · personal", "input.src.channel": "{p}", "input.src.global": "{p} · global" },
  });
  const PNAME = { "7tv": "7TV", bttv: "BTTV", ffz: "FFZ", stv: "7TV" };

  const on = () => CPX.settings.get("input.emotes") !== false;
  const tabOn = () => on() && CPX.settings.get("input.tab") !== false;

  const fakeOf = new CPX.LRU(20000);
  const byFake = new CPX.LRU(20000);
  let seq = 0;

  let set = { id: SET_ID, emotes: [] };
  let rank = new Map();
  let dirty = true;
  let builtFor = "";

  function fakeId(rec) {
    const key = rec.p + ":" + rec.i + ":" + rec.n;
    let id = fakeOf.get(key);
    if (!id) {
      id = PREFIX + (++seq).toString(36);
      fakeOf.set(key, id);
    }
    return id;
  }

  function me() {
    const st = CPX.chat.state;
    return (st && st.me) || CPX.twitch.me();
  }

  function build() {
    const st = CPX.chat.state;
    const chId = (st && st.channelId) || "";
    const tw = CPX.input.twitchTokens();
    const all = new Map();

    for (const [n, x] of CPX.emotes.list(chId)) all.set(n, x);
    const m = me();
    const pers = m && m.id && CPX.settings.get("emotes.stv") !== false ? CPX.cosm.personal(m.id) : null;
    if (pers) for (const [n, r] of pers) all.set(n, { rec: r, scope: "personal" });
    const emotes = [];
    const nextRank = new Map();
    for (const t of tw) nextRank.set(t, RANK.twitch);
    for (const [n, x] of all) {
      if (tw.has(n) || CPX.fx.bttv(n) || !x || !x.rec) continue;
      const id = fakeId(x.rec);
      byFake.set(id, { rec: x.rec, scope: x.scope, name: n });
      nextRank.set(n, RANK[x.scope] != null ? RANK[x.scope] : RANK.global);
      emotes.push({
        __typename: "Emote",
        id,
        modifiers: null,
        setID: SET_ID,
        token: n,
        type: "SUBSCRIPTIONS",
        assetType: x.rec.a ? "ANIMATED" : "STATIC",
      });
    }
    set = { id: SET_ID, emotes };
    rank = nextRank;
    dirty = false;
    builtFor = chId;
  }

  function current() {
    const st = CPX.chat.state;
    if (dirty || builtFor !== ((st && st.channelId) || "")) build();
    return set;
  }

  const joined = { base: null, set: null, arr: null };
  function combined(base) {
    const s = current();
    if (joined.base !== base || joined.set !== s) {
      joined.base = base;
      joined.set = s;
      joined.arr = (Array.isArray(base) ? base.filter((x) => !x || x.id !== SET_ID) : []).concat([s]);
    }
    return joined.arr;
  }

  const markDirty = CPX.debounce(() => {
    dirty = true;
    CPX.safely("input:syncMap", syncMap);
  }, 300);

  let hooked = null;
  let tabOrig = null;

  function nativeWith(ep, orig, word, args) {
    const p = ep.props;
    ep.props = Object.assign({}, p, { emotes: combined(p && p.emotes) });
    try {
      return orig.call(ep, word, ...args);
    } finally {
      ep.props = p;
    }
  }

  const isOurs = (m) => {
    const r = rank.get(String((m && m.replacement) || ""));
    return r != null && r !== RANK.twitch;
  };

  function order(list, q) {
    const lq = q.toLowerCase();
    return list
      .map((m, i) => {
        const tok = String(m.replacement || "");
        return { m, i, a: tok.toLowerCase().startsWith(lq) ? 0 : 1, r: rank.has(tok) ? rank.get(tok) : RANK.twitch };
      })
      .sort((x, y) => x.a - y.a || x.r - y.r || x.i - y.i)
      .map((x) => x.m);
  }

  const density = (url) => (/(?:\/3\.0|\/3x(?:_static)?\.webp)$/.test(url) ? " 3x" : " 4x");

  function srcOf(rec) {
    const u = CPX.emotes.urls(rec);

    if (!u[1]) return null;
    let set = u[1] + " 1x";
    if (u[2] && u[2] !== u[1]) set += ", " + u[2] + " 2x";
    if (u[4] && u[4] !== u[2]) set += ", " + u[4] + density(u[4]);
    return { one: u[1], two: u[2] || u[1], set };
  }

  function srcLabel(x) {
    const p = PNAME[x.rec.p] || String(x.rec.p || "").toUpperCase();
    return CPX.t("input.src." + (x.scope === "personal" ? "personal" : x.scope === "channel" ? "channel" : "global"), {
      p,
    });
  }

  function dress(m) {
    const el = m && m.element;
    if (!Array.isArray(el) || el.length < 2 || !el[1] || typeof el[1] !== "object") return;
    const box = el[0];
    const img = box && box.props && box.props.children;
    if (!img || img.type !== "img" || !img.props || typeof img.props.srcSet !== "string") return;
    const fake = FAKE_RE.exec(img.props.srcSet);
    const x = fake && byFake.get(fake[1]);
    const src = x && srcOf(x.rec);
    const props = Object.assign({}, img.props, { className: (img.props.className || "") + " cpx-in-img" });
    if (src) {
      props.srcSet = src.set;
      props["data-cpx-fake"] = fake[1];
    }

    const out = [
      Object.assign({}, box, { props: Object.assign({}, box.props, { children: Object.assign({}, img, { props }) }) }),
    ].concat(el.slice(1));
    if (src)
      out.push(
        Object.assign({}, el[1], {
          type: "span",
          key: "cpx-src-" + fake[1],
          ref: null,
          props: { className: "cpx-in-src", children: srcLabel(x) },
        }),
      );
    m.element = out;
  }

  function finish(res, q) {
    if (!Array.isArray(res) || !res.length || !res.some(isOurs)) return res;
    const list = res.length > 1 ? order(res, q) : res;
    for (const m of list) CPX.safely("input:dress", () => dress(m));
    return list;
  }

  function nicks(ep, word, args) {
    const mp = CPX.input.provider("mention");
    if (!mp || mp === ep || typeof mp.getMatches !== "function") return [];
    let r = null;
    try {
      r = mp.getMatches(word, ...args);
    } catch (e) {
      CPX.report("input:tabNicks", e);
    }
    return Array.isArray(r) ? r : [];
  }

  function getMatches(orig, word, tab, ...rest) {
    const args = [tab, ...rest];
    if (!on() || typeof word !== "string") return orig.call(this, word, ...args);
    if (word.charAt(0) === ":") {
      const query = word.slice(1);
      const direct = nativeWith(this, orig, word, args);
      if (direct?.length || !query || !CPX.settings.get("input.layout")) return finish(direct, query);
      const other = swapLayout(query);
      const hits = nativeWith(this, orig, ":" + other, args);
      if (Array.isArray(hits)) for (const hit of hits) hit.current = word;
      return finish(hits, other);
    }
    if (!tab) return orig.call(this, word, ...args);

    if (!tabOn() || word.length < 2 || word.charAt(0) === "@") return null;
    const res = nativeWith(this, orig, ":" + word, args);
    if (!Array.isArray(res)) return null;
    const lq = word.toLowerCase();
    const hit = res.filter((m) =>
      String(m.replacement || "")
        .toLowerCase()
        .startsWith(lq),
    );
    if (!hit.length) return null;

    for (const m of hit) m.current = word;

    return finish(hit, word).concat(nicks(this, word, args));
  }

  function applyTab(ep) {
    if (!ep) return;
    if (tabOrig === null) tabOrig = !!ep.canBeTriggeredByTab;
    ep.canBeTriggeredByTab = tabOn() ? true : tabOrig;
  }

  function hookProvider() {
    const ep = CPX.input.provider("emote");
    if (!ep || ep === hooked) return;
    hooked = ep;
    tabOrig = null;
    CPX.react.hook(ep, "getMatches", getMatches);
    applyTab(ep);

    let prev = ep.props && ep.props.emotes;
    const recheck = () => {
      const now = ep.props && ep.props.emotes;
      if (now !== prev) {
        prev = now;
        markDirty();
      }
    };
    if (typeof ep.componentDidUpdate === "function") {
      CPX.react.hook(ep, "componentDidUpdate", function (orig, ...a) {
        CPX.safely("input:epUpdate", recheck);
        return orig.apply(this, a);
      });
    } else {
      ep.componentDidUpdate = function () {
        CPX.safely("input:epUpdate", recheck);
      };
    }
    log.debug("подсказки смайликов подключены");
  }

  function tabEmotes(prefix) {
    const lq = String(prefix || "").toLowerCase();
    if (!lq) return [];
    const out = [];
    for (const e of current().emotes) {
      if (!e.token.toLowerCase().startsWith(lq)) continue;
      const x = byFake.get(e.id);
      const src = x && srcOf(x.rec);
      out.push({
        token: e.token,
        r: rank.has(e.token) ? rank.get(e.token) : RANK.global,
        src: src ? src.one : "",
        srcset: src ? src.set : "",
      });
    }
    const ep = CPX.input.provider("emote");
    const tw = CPX.input.twitchTokens();
    const seen = new Set();
    for (const set of (ep && ep.props && ep.props.emotes) || []) {
      for (const e of (set && Array.isArray(set.emotes) && set.emotes) || []) {
        const t = e && e.token;
        if (!t || seen.has(t) || !tw.has(t) || !t.toLowerCase().startsWith(lq)) continue;
        seen.add(t);
        const u = CPX.listKit && CPX.listKit.twEmoteUrls ? CPX.listKit.twEmoteUrls(String(e.id)) : null;
        out.push({ token: t, r: RANK.twitch, src: u ? u[1] : "", srcset: u ? u[1] + " 1x, " + u[2] + " 2x" : "" });
      }
    }
    const lc = (t) => t.toLowerCase();
    out.sort(
      (a, b) =>
        a.r - b.r ||
        (lc(a.token) < lc(b.token)
          ? -1
          : lc(a.token) > lc(b.token)
            ? 1
            : a.token < b.token
              ? -1
              : a.token > b.token
                ? 1
                : 0),
    );
    return out.map((x) => ({ token: x.token, src: x.src, srcset: x.srcset }));
  }
  CPX.input._tabEmotes = tabEmotes;

  CPX.input._editorEmote = (name) => {
    const h = mapHook();
    const m = h && h.memoizedState;
    return m && name && Object.prototype.hasOwnProperty.call(m, name) && m[name] && m[name].id ? m[name] : null;
  };

  let lastMap = null;
  let mapFor = null;
  let mapOn = null;

  function mapLike(v) {
    let n = 0;
    for (const k in v) {
      const e = v[k];
      if (!e || typeof e.id !== "string" || typeof e.token !== "string") return false;
      if (++n >= 3) break;
    }
    return true;
  }

  function mapHook() {
    const ed = CPX.input.editorEl();
    if (!ed) return null;
    const f = CPX.react.up(
      ed,
      (n) => {
        if (!n.pendingProps || !Array.isArray(n.pendingProps.emotes)) return false;
        const first = n.memoizedState;
        const doc = first && first.memoizedState;
        if (!Array.isArray(doc) || (doc.length && (!doc[0] || doc[0].type !== "paragraph"))) return false;
        const h = first.next;
        return !!(
          h &&
          h.queue &&
          typeof h.queue.dispatch === "function" &&
          h.memoizedState &&
          typeof h.memoizedState === "object" &&
          !Array.isArray(h.memoizedState) &&
          mapLike(h.memoizedState)
        );
      },
      25,
    );
    return f ? f.memoizedState.next : null;
  }

  function syncMap() {
    const h = mapHook();
    if (!h) return;
    const s = on() ? current() : null;
    const cur = h.memoizedState || {};
    if (cur === lastMap && mapFor === s && mapOn === on()) return;
    const next = {};
    let had = false;
    for (const k in cur) {
      const v = cur[k];
      if (v && typeof v.id === "string" && v.id.startsWith(PREFIX)) had = true;
      else next[k] = v;
    }
    if (s) for (const e of s.emotes) if (!next[e.token]) next[e.token] = e;
    mapFor = s;
    mapOn = on();
    if (!s && !had) {
      lastMap = cur;
      return;
    }
    lastMap = next;
    h.queue.dispatch(next);
  }

  const patched = new WeakMap();
  const sig = (img) => (img.getAttribute("srcset") || "") + "|" + (img.getAttribute("src") || "");
  const PREVIEW = "wysiwyg-chat-input-leaf__preview-image";

  const EMOTE_NODE = '.wysiwig-chat-input-emote, [data-a-target="wysiwyg-chat-input-emote"]';
  function boxes(img, on) {
    if (img.classList.contains(PREVIEW)) {
      if (img.parentElement) img.parentElement.toggleAttribute("data-cpx-wide-prev", on);
      return;
    }
    const node = img.closest(EMOTE_NODE);
    if (!node) return;
    for (let p = img.parentElement; p && p !== node; p = p.parentElement) p.toggleAttribute("data-cpx-wide", on);
  }

  function unpatch(img) {
    boxes(img, false);
    patched.delete(img);
    img.classList.remove("cpx-in-emote");
    delete img.dataset.cpxFake;
    img.style.removeProperty("width");
    img.style.removeProperty("height");
  }

  function patchImg(img) {
    const raw = sig(img);
    if (raw.indexOf(PREFIX) < 0) {
      if (patched.has(img) && patched.get(img) !== raw) unpatch(img);
      return;
    }
    const m = FAKE_RE.exec(raw);
    const x = m && byFake.get(m[1]);
    const src = x && srcOf(x.rec);
    if (!src) return;
    if (img.classList.contains(PREVIEW)) {
      img.setAttribute("src", src.two);
    } else {
      img.setAttribute("srcset", src.set);
      if (img.hasAttribute("src")) img.setAttribute("src", src.one);
    }
    patched.set(img, sig(img));
    img.classList.add("cpx-in-emote");
    img.dataset.cpxFake = m[1];
    boxes(img, true);

    if (img.classList.contains("chat-line__message--emote") && !img.classList.contains(PREVIEW)) {
      const known = x.rec.w > 0 && x.rec.h > 0;
      const k = known ? Math.min(1, 28 / x.rec.h) : 1;
      img.style.width = known ? Math.round(x.rec.w * k) + "px" : "";
      img.style.height = known ? Math.round(x.rec.h * k) + "px" : "";
    }
  }

  function onRecs(recs) {
    for (const rec of recs) {
      if (rec.type === "attributes") {
        if (rec.target.tagName === "IMG") patchImg(rec.target);
        continue;
      }
      for (const n of rec.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.tagName === "IMG") patchImg(n);
        else if (n.firstElementChild) for (const i of n.getElementsByTagName("img")) patchImg(i);
      }
    }
  }
  const IMG_ATTRS = { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"] };

  let mo = null;
  let moRoot = null;
  function observe() {
    const el = CPX.input.root();
    if (el === moRoot) return;
    if (mo) mo.disconnect();
    moRoot = el;
    if (!el) return;
    mo = mo || new MutationObserver(onRecs);
    mo.observe(el, IMG_ATTRS);
    for (const i of el.getElementsByTagName("img")) patchImg(i);
  }

  let layers = null;
  function watchLayers() {
    if (layers || !document.body) return;
    const inner = new MutationObserver(onRecs);
    const take = (n) => {
      if (n.nodeType !== 1 || !n.classList.contains("tw-tooltip-layer")) return;
      inner.observe(n, IMG_ATTRS);
      for (const i of n.getElementsByTagName("img")) patchImg(i);
    };
    layers = new MutationObserver((recs) => {
      for (const rec of recs) for (const n of rec.addedNodes) take(n);
    });
    layers.observe(document.body, { childList: true });
    for (const n of document.body.children) take(n);
  }

  const isFake = (t) =>
    t && t.kind === "emote" && t.provider === "twitch" && typeof t.id === "string" && t.id.startsWith(PREFIX);
  CPX.tokens.addTransform(4, (tokens, ctx) => {
    if (!Array.isArray(tokens) || !tokens.some(isFake)) return tokens;
    return tokens.map((t) => (isFake(t) ? CPX.tokens.resolve(t.name, ctx) || { kind: "text", text: t.name } : t));
  });

  let askedFor = "";
  const sync = CPX.guard("input:emotes", () => {
    if (!CPX.input.attached) return;
    hookProvider();
    observe();
    watchLayers();
    syncMap();

    const m = me();
    const st = CPX.chat.state;
    const key = m && m.id && st ? m.id + "@" + st.channelId : "";
    if (key && key !== askedFor && on()) {
      askedFor = key;
      CPX.cosm.user(m.id, st.channelId);
    }
  });

  CPX.boot.add(
    "input:emotes",
    () => {
      CPX.input.on("attach", () => setTimeout(sync, 0));
      CPX.emotes.on("change", (chId) => {
        const st = CPX.chat.state;
        if (!chId || (st && st.channelId === chId)) markDirty();
      });
      CPX.cosm.on("change", (ids) => {
        const m = me();
        if (m && Array.isArray(ids) && ids.includes(m.id)) markDirty();
      });
      CPX.chat.on("attach", markDirty);
      const mark = () => document.documentElement.toggleAttribute("data-cpx-isugg", on());
      mark();
      CPX.settings.onAny((ch) => {
        if ("input.emotes" in ch) mark();
        if ("input.tab" in ch || "input.emotes" in ch) applyTab(hooked);
        if ("input.emotes" in ch || "emotes.stv" in ch || "emotes.bttv" in ch || "emotes.ffz" in ch) markDirty();
      });

      setInterval(sync, 2000);
      sync();
    },
    76,
  );

  CPX.diag.add("inputEmotes", () => ({
    on: on(),
    tab: tabOn(),
    hooked: !!hooked && hooked === CPX.input.provider("emote"),
    tabFlag: !!(hooked && hooked.canBeTriggeredByTab),
    set: set.emotes.length,
    builtFor,
    map: (() => {
      const h = mapHook();
      if (!h) return null;
      const m = h.memoizedState || {};
      let ours = 0;
      for (const k in m) if (m[k] && typeof m[k].id === "string" && m[k].id.startsWith(PREFIX)) ours++;
      return { ours, size: Object.keys(m).length };
    })(),
    observing: !!moRoot,
    layers: !!layers,
  }));

  CPX.input.fakeEmote = (id) => byFake.get(id) || null;
}
