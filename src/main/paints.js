export default function mainPaints(CPX) {
  CPX.paints = (() => {
    let sheet = null;
    const made = Object.create(null);
    const imgState = Object.create(null);
    const imgWait = Object.create(null);

    const imgFinal = Object.create(null);
    const finalOf = (u) => imgFinal[u] || u;

    function ensureSheet() {
      if (sheet) return sheet;
      const st = document.createElement("style");
      st.id = "cpx-paints";
      (document.head || document.documentElement).appendChild(st);
      sheet = st.sheet;
      return sheet;
    }

    function add(rule) {
      try {
        sheet.insertRule(rule, sheet.cssRules.length);
        return true;
      } catch (e) {
        CPX.report("paints:rule", e);
        return false;
      }
    }

    const num = (x) => Math.round(x * 10000) / 10000;
    const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    const cssUrl = (u) => {
      const ok = CPX.safe.imgUrl(u);
      return ok ? 'url("' + ok + '")' : null;
    };
    function rgbaInt(c) {
      if (c == null || !Number.isFinite(+c)) return null;
      c = +c >>> 0;
      return (
        "rgba(" +
        ((c >>> 24) & 255) +
        "," +
        ((c >>> 16) & 255) +
        "," +
        ((c >>> 8) & 255) +
        "," +
        num((c & 255) / 255) +
        ")"
      );
    }

    function shadowCss(list, base) {
      return list
        .map((s) => num(s[0] / base) + "em " + num(s[1] / base) + "em " + num(Math.max(0, s[2]) / base) + "em " + s[3])
        .join(", ");
    }

    const AFTER_BASE =
      "content:attr(data-text);position:absolute;left:0;top:0;width:100%;height:100%;padding:inherit;box-sizing:border-box;" +
      "pointer-events:none;white-space:nowrap;background-color:currentColor;" +
      "-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;" +
      "text-shadow:none;";

    function insert(cls, shadows, afterCss) {
      add(
        "." +
          cls +
          "{position:relative;display:inline-block;white-space:nowrap;-webkit-text-fill-color:transparent;text-shadow:" +
          (shadows || "none") +
          "}",
      );
      add("." + cls + "::after{" + AFTER_BASE + afterCss + "}");
    }

    function preload(url, fn) {
      const st = imgState[url];
      if (st === "ok" || st === "fail") return fn(st === "ok");
      (imgWait[url] = imgWait[url] || []).push(fn);
      if (st === "loading") return;
      imgState[url] = "loading";
      const done = (ok) => {
        imgState[url] = ok ? "ok" : "fail";
        const list = imgWait[url] || [];
        delete imgWait[url];
        for (const f of list) CPX.safely("paints:img", () => f(ok));
      };

      if (
        CPX.imgRoute &&
        CPX.imgRoute.preload(url, (src) => {
          if (src) imgFinal[url] = src;
          if (src && CPX.imgGate) CPX.imgGate.ok(url);
          done(!!src);
        })
      )
        return;

      const im = new Image();
      im.decoding = "async";
      im.onload = () => {
        if (CPX.imgGate) CPX.imgGate.ok(url);

        done(true);
      };
      im.onerror = () => {
        if (CPX.imgGate) CPX.imgGate.fail(url);
        done(false);
      };
      im.src = url;
    }

    function stvLayer(l) {
      if (l.fn === "URL") return cssUrl(finalOf(l.img || ""));
      const stops = (l.stops || [])
        .map((s) => {
          const c = rgbaInt(s[1]);
          return c ? c + " " + num(clamp(+s[0] || 0, 0, 1) * 100) + "%" : null;
        })
        .filter(Boolean);
      if (!stops.length) return null;
      const rep = l.repeat ? "repeating-" : "";
      if (l.fn === "RADIAL_GRADIENT")
        return (
          rep + "radial-gradient(" + (l.shape === "ellipse" ? "ellipse" : "circle") + ", " + stops.join(", ") + ")"
        );
      return rep + "linear-gradient(" + num(+l.angle || 0) + "deg, " + stops.join(", ") + ")";
    }

    function stv(p) {
      if (!p || !p.id || !Array.isArray(p.layers) || !p.layers.length) return null;
      const cls = "cpx-p7-" + CPX.safe.ident(p.id, 40);
      if (made[cls]) return made[cls] === "fail" ? null : cls;
      ensureSheet();
      const layers = p.layers.map((l) => ({ l, css: stvLayer(l) })).filter((x) => x.css);
      if (!layers.length) {
        made[cls] = "fail";
        return null;
      }
      const pos = (l) => (l.at ? num(l.at[0] * 100) + "% " + num(l.at[1] * 100) + "%" : "0% 0%");
      const size = (l) => (l.size ? num(l.size[0] * 100) + "% " + num(l.size[1] * 100) + "%" : "100% 100%");
      const rep = (l) =>
        l.rep && /^(no-repeat|repeat|repeat-x|repeat-y|space|round)$/.test(l.rep) ? l.rep : "no-repeat";

      const cssOf = () =>
        "background-image:" +
        layers.map((x) => (x.l.fn === "URL" ? stvLayer(x.l) || x.css : x.css)).join(", ") +
        ";" +
        "background-position:" +
        layers.map((x) => pos(x.l)).join(", ") +
        ";" +
        "background-size:" +
        layers.map((x) => size(x.l)).join(", ") +
        ";" +
        "background-repeat:" +
        layers.map((x) => rep(x.l)).join(", ") +
        ";";

      const sh = (p.shadows || [])
        .slice(0, 3)
        .map((s) => [+s[0] || 0, +s[1] || 0, Math.max(0, +s[2] || 0), rgbaInt(s[3])])
        .filter((s) => s[3]);
      const shadows = sh.length ? shadowCss(sh, 13) : "";
      const urls = layers.filter((x) => x.l.fn === "URL").map((x) => x.l.img);
      if (!urls.length) {
        insert(cls, shadows, cssOf());
        made[cls] = "ok";
        return cls;
      }
      made[cls] = "wait";
      let left = urls.length;
      let failed = false;
      for (const u of urls) {
        preload(u, (ok) => {
          if (!ok) failed = true;
          if (--left) return;
          if (failed) made[cls] = "fail";
          else {
            made[cls] = "ok";
            insert(cls, shadows, cssOf());
          }
        });
      }
      return cls;
    }

    function targets(el) {
      const kids = [];
      for (const c of el.children) if (c.textContent.trim()) kids.push(c);
      return kids.length ? kids : [el];
    }

    function wear(el, cls) {
      if (!el || !cls) return;
      el.classList.add("cpx-painted");
      for (const t of targets(el)) {
        t.classList.add("cpx-paint", cls);
        t.setAttribute("data-text", t.textContent);
      }
    }

    function stripOne(t) {
      for (const c of [...t.classList]) if (c === "cpx-paint" || c.startsWith("cpx-p7-")) t.classList.remove(c);
      t.removeAttribute("data-text");
    }

    function strip(el) {
      if (!el || !el.classList.contains("cpx-painted")) return;
      el.classList.remove("cpx-painted");
      stripOne(el);
      for (const t of el.querySelectorAll(".cpx-paint")) stripOne(t);
    }

    return { stv, wear, strip };
  })();

  (() => {
    const paintsOn = () => CPX.settings.get("emotes.paints") !== false;

    function restoreColor(el) {
      if (el.dataset.cpxColor0 === undefined) return;
      el.style.color = el.dataset.cpxColor0;
      delete el.dataset.cpxColor0;
    }

    function dress(el, u, channelId) {
      CPX.paints.strip(el);
      restoreColor(el);
      if (!u || (!u.id && !u.login)) return;
      const custom = CPX.people?.find(u)?.color;
      if (custom) {
        el.style.color = custom;
        return;
      }
      if (!paintsOn()) return;
      if (!u.id) return;
      const c = CPX.cosm.user(u.id, channelId);
      if (c && c.p) {
        const cls = CPX.paints.stv(CPX.cosm.paint7(c.p));
        if (cls) CPX.paints.wear(el, cls);
      }
    }
    CPX.paints.dress = dress;

    function decorate(ctx) {
      const el = ctx && ctx.el && ctx.el.name;
      if (!el) return;
      const u = ctx.user;
      dress(el, u && u.id ? u : null, ctx.channelId);
    }

    CPX.line.addDecorator({ name: "paint", order: 30, fn: decorate });
    CPX.settings.on("emotes.paints", () => CPX.line.refresh({}));
  })();
}
