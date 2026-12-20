export default function mainEmoteRender(CPX) {
  CPX.emoteRender = (() => {
    const TW_BASE = "https://static-cdn.jtvnw.net/emoticons/v2/";

    const SIZES = { 0.5: 0.5, 0.75: 0.75, 1: 1, 1.25: 1.25, 1.5: 1.5, 2: 2 };
    const factor = () => SIZES[CPX.settings.get("emotes.size")] || 1;

    function theme() {
      const r = document.documentElement;
      return r && r.classList.contains("tw-root--theme-light") ? "light" : "dark";
    }

    function twitchUrls(id) {
      const base = TW_BASE + encodeURIComponent(String(id)) + "/default/" + theme() + "/";
      return { 1: base + "1.0", 2: base + "2.0", 4: base + "3.0" };
    }

    function urlsOf(tok) {
      let u = tok.urls;
      if ((!u || !u[1]) && tok.provider === "twitch" && tok.id) u = tok.urls = twitchUrls(tok.id);
      return u || {};
    }

    function sizeOf(tok) {
      if (tok.giant) return { w: 112, h: 112 };
      if (tok.w > 0 && tok.h > 0) return { w: tok.w, h: tok.h };
      if (tok.provider === "twitch" || tok.provider === "kick") return { w: 28, h: 28 };
      if (tok.provider === "bttv") return { w: 0, h: 28 };
      return { w: 0, h: 0 };
    }

    function giveUp(im) {
      const wrap = im.parentNode;
      if (!wrap) return;
      if (im.classList.contains("cpx-em-zw")) {
        im.remove();
        return;
      }

      if (wrap.parentNode) wrap.parentNode.replaceChild(document.createTextNode(im.alt || ""), wrap);
    }

    function onError(e) {
      const im = e.currentTarget;
      const one = im.dataset.cpxSrc || im.src;
      const G = CPX.imgGate;
      if (G) G.fail(one);
      if (!im.dataset.cpxRetry) {
        im.dataset.cpxRetry = "1";
        setTimeout(() => {
          if (!im.isConnected && !im.parentNode) return;
          if ((im.dataset.cpxSrc || "") !== one && im.dataset.cpxSrc) return;
          if (G && !G.allow(one)) {
            im.removeEventListener("error", onError);
            giveUp(im);
            return;
          }
          im.removeAttribute("srcset");
          im.src = one + (one.indexOf("?") < 0 ? "?" : "&") + "cpxr=1";
        }, 5000);
        return;
      }
      im.removeEventListener("error", onError);
      giveUp(im);
    }

    const density = (url) => (/(?:\/3\.0|\/3x(?:_static)?\.webp)$/.test(url) ? 3 : 4);

    function cands(tok) {
      const u = urlsOf(tok);

      const r = (x) => CPX.safe.imgUrl(x);
      const one = r(u[1]);
      if (!one) return [];
      const out = [[one, 1]];
      const two = r(u[2]);
      if (two && two !== one) out.push([two, 2]);
      const four = r(u[4]);
      if (four && four !== out[out.length - 1][0]) out.push([four, density(four)]);
      return out;
    }

    const kOf = (tok) => (tok.giant || tok.noScale ? 1 : factor());

    function zoomK() {
      const h = document.documentElement;
      return (h.classList.contains("cpx-fs") && parseFloat(h.style.getPropertyValue("--cpx-set-k"))) || 1;
    }

    function choose(tok, k) {
      if (tok.giant) {
        const u = urlsOf(tok);
        return { one: CPX.safe.imgUrl(u[4] || u[1]), set: "", d: 0 };
      }
      const c = cands(tok);
      if (!c.length) return { one: "", set: "", d: 0 };
      if (k === 1) return { one: c[0][0], set: c.map(([x, d]) => x + " " + d + "x").join(", "), d: 1 };
      const need = k * (window.devicePixelRatio || 1) * zoomK() - 0.01;
      const hit = c.find(([, d]) => d >= need) || c[c.length - 1];
      return { one: hit[0], set: "", d: hit[1] };
    }

    function twFit(im) {
      const k = Number(im.dataset.cpxK) || 1;
      const nh = im.naturalHeight || 0;
      if (k === 1 || !nh) return;
      let d = Number(im.dataset.cpxD) || 1;
      if (d === 3 && nh >= 100) d = 4;
      im.height = Math.round((nh / d) * k);
    }
    const onTwLoad = (e) => twFit(e.currentTarget);

    function sizeImg(im, tok, k) {
      const s = (tok.provider === "twitch" || tok.provider === "kick") && !tok.w ? {} : sizeOf(tok);
      const tw = k !== 1 && tok.provider === "twitch" && !tok.w && !tok.giant;
      const h = s.h || (tw ? 28 : 0);
      if (s.w) im.width = Math.round(s.w * k);
      else im.removeAttribute("width");
      if (h) im.height = Math.round(h * k);
      else im.removeAttribute("height");
      if (tw && im.complete && im.naturalHeight) twFit(im);
    }

    function load(im, one, set) {
      const routed = CPX.imgRoute && CPX.imgRoute.load(im, one, set, () => giveUp(im));
      if (routed) return;
      if (set) im.srcset = set;
      else im.removeAttribute("srcset");
      im.src = one;
    }

    function img(tok, zw) {
      const k = kOf(tok);
      const { one, set, d } = choose(tok, k);
      if (!one) return null;

      const G = CPX.imgGate;
      const queued = !!(CPX.imgRoute && CPX.imgRoute.handles && CPX.imgRoute.handles(one));
      if (G && !G.allow(one, { queued })) return null;
      const im = document.createElement("img");
      im.className = zw ? "cpx-em-img cpx-em-zw" : "cpx-em-img";
      im.alt = tok.name || "";
      im.decoding = "async";
      im.draggable = false;
      im.dataset.cpxSrc = one;
      im.dataset.cpxK = String(k);
      im.dataset.cpxD = String(d);
      im.__cpxTok = tok;
      remember(im);
      if (!queued) im.addEventListener("error", onError);
      if (tok.provider === "twitch" && !tok.w && !tok.giant) im.addEventListener("load", onTwLoad);
      load(im, one, set);
      if (G) G.watch(im, one, { errors: false });
      sizeImg(im, tok, k);
      return im;
    }

    function render(tok, ctx) {
      const wrap = document.createElement("span");
      wrap.className = "cpx-em";
      const main = img(tok, false);
      if (!main) return document.createTextNode(tok.name || "");
      wrap.appendChild(main);
      if (Array.isArray(tok.zw) && tok.zw.length) {
        wrap.classList.add("cpx-em-stack");
        for (const z of tok.zw.slice(0, 8)) {
          const zi = img(tok.noScale ? Object.assign({}, z, { noScale: true }) : z, true);
          if (zi) wrap.appendChild(zi);
        }
      }
      if (Array.isArray(tok.fx) && tok.fx.length) {
        const key = ctx && ctx.id ? ctx.id + "|" + (tok.name || "") + "|" + tok.fx.join(",") : "";
        const s = sizeOf(tok);
        const k = kOf(tok);
        CPX.safely("emote:fx", () => CPX.fx.attach(wrap, main, tok, { w: s.w * k, h: s.h * k }, key));
        wrap.__cpxKey = key;
      }

      if (tok.provider === "twitch" && tok.id) {
        wrap.classList.add("cpx-em-tw");
        wrap.dataset.cpxEmote = String(tok.id);
        wrap.dataset.cpxEmoteName = tok.name || "";
      }
      if (tok.giant) wrap.classList.add("cpx-em-giant");

      if (tok.provider === "kick") wrap.classList.add("cpx-em-kick");
      wrap.__cpxEmote = tok;
      return wrap;
    }

    CPX.tokens.addRenderer("emote", render);

    const drawn = new Set();
    const SWEEP_EVERY = 3000;
    let sinceSweep = 0;
    function remember(im) {
      if (typeof WeakRef !== "function") return;
      drawn.add(new WeakRef(im));
      if (++sinceSweep < SWEEP_EVERY) return;
      sinceSweep = 0;
      for (const w of drawn) if (!w.deref()) drawn.delete(w);
    }

    function rescale(im, k, force) {
      const tok = im.__cpxTok;
      if (!tok || tok.giant || tok.noScale || (!force && Number(im.dataset.cpxK) === k)) return;
      const { one, set, d } = choose(tok, k);
      if (!one) return;
      if (CPX.imgRoute && CPX.imgRoute.cancel) CPX.imgRoute.cancel(im);
      delete im.dataset.cpxRetry;
      im.dataset.cpxK = String(k);
      im.dataset.cpxD = String(d);
      im.dataset.cpxSrc = one;
      load(im, one, set);
      sizeImg(im, tok, k);
    }

    function applyVar() {
      const k = factor();
      const h = document.documentElement;
      h.style.setProperty("--cpx-emk", String(k));
      h.classList.toggle("cpx-emk", k !== 1);
      return k;
    }

    const REDRAWN = ".cpx-line, .cpx-sbody";

    function redrawAll(force) {
      const k = applyVar();
      const fx = new Set();
      for (const w of drawn) {
        const im = w.deref();
        if (!im) {
          drawn.delete(w);
          continue;
        }
        if (!im.isConnected || im.closest(REDRAWN)) continue;
        const wrap = im.closest(".cpx-em");
        if (wrap && wrap.classList.contains("cpx-fx") && wrap.__cpxEmote) fx.add(wrap);
        else CPX.safely("emote:rescale", () => rescale(im, k, force));
      }
      for (const wrap of fx) {
        CPX.safely("emote:refx", () => {
          const key = wrap.__cpxKey || "";
          const node = render(wrap.__cpxEmote, key ? { id: key.split("|")[0] } : null);
          wrap.replaceWith(node);
        });
      }
      CPX.line.refresh({ body: true });
    }

    function watchDensity() {
      if (typeof matchMedia !== "function") return;
      const mq = matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");
      const on = () => {
        mq.removeEventListener("change", on);
        if (factor() !== 1) redrawAll(true);
        watchDensity();
      };
      mq.addEventListener("change", on);
    }

    CPX.boot.add(
      "emote-size",
      () => {
        applyVar();
        CPX.settings.on("emotes.size", () => redrawAll(false));

        CPX.settings.on("chat.fontSize", () => factor() !== 1 && setTimeout(() => redrawAll(true), 0));
        watchDensity();
      },
      57,
    );

    return {
      render,
      twitchUrls,
      sizeOf,
      factor,
    };
  })();
}
