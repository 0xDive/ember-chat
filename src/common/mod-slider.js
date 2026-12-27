export default function commonModSlider(CPX) {
  CPX.modSlider = (() => {
    CPX.i18n.add({
      ru: {
        "msl.del": "Удалить",
        "msl.ban": "Бан",
        "msl.unban": "Разбан",
        "msl.unmute": "Размут",
        "msl.unrestrict": "Снять ограничения",
        "msl.cancel": "Отмена",
        "msl.u.d": "д",
        "msl.u.h": "ч",
        "msl.u.m": "мин",
        "msl.u.s": "с",
      },
      en: {
        "msl.del": "Delete",
        "msl.ban": "Ban",
        "msl.unban": "Unban",
        "msl.unmute": "Remove timeout",
        "msl.unrestrict": "Unrestrict",
        "msl.cancel": "Cancel",
        "msl.u.d": "d",
        "msl.u.h": "h",
        "msl.u.m": "min",
        "msl.u.s": "s",
      },
    });

    const MAX = 1209600;
    const DEF = [1, 30, 60, 600, 1800, 3600, 86400, 604800, 1209600];
    const STEP = { s: 16, m: 22, l: 30 };
    const MAX_STOPS = 15;
    const DZ = 16;
    const START = 4;
    const HYST = 3;
    const MAGNET = 0.3;
    const V_OUT = 56;
    const V_IN = 40;
    const BAN_GAP = 0.6;
    const UNBAN_W = 1.5;

    function stops(raw) {
      const out = [];
      for (const v of Array.isArray(raw) ? raw : []) {
        const n = Number(v);
        if (Number.isInteger(n) && n >= 1 && n <= MAX && !out.includes(n)) out.push(n);
      }
      out.sort((a, b) => a - b);
      return out.slice(0, MAX_STOPS);
    }

    const UNITS = [
      ["d", 86400],
      ["h", 3600],
      ["m", 60],
      ["s", 1],
    ];

    function short(secs) {
      let r = Math.round(Number(secs) || 0);
      const out = [];
      for (const [u, k] of UNITS) {
        if (r < k) continue;
        const n = Math.floor(r / k);
        r -= n * k;
        out.push(n + " " + CPX.t("msl.u." + u));
      }
      return out.join(" ") || "0 " + CPX.t("msl.u.s");
    }

    function plan(o) {
      o = o || {};
      const right = [];
      if (o.del) right.push({ kind: "del" });
      const st = stops(o.stops);
      st.forEach((secs, j) => right.push({ kind: "to", secs, sev: st.length > 1 ? j / (st.length - 1) : 0.5 }));
      if (o.ban) right.push({ kind: "ban" });
      const left = [];
      if (o.unban) left.push({ kind: "unban", timeout: !!o.timeout });
      else if (o.unrestrict) left.push({ kind: "unrestrict" });
      return { right, left };
    }

    function label(s) {
      if (!s) return "";
      if (s === "cancel") return CPX.t("msl.cancel");
      if (s.kind === "to") return short(s.secs);
      if (s.kind === "unban" && s.timeout) return CPX.t("msl.unmute");
      return CPX.t("msl." + s.kind);
    }

    function paint(s) {
      if (!s || s === "cancel") return ["#8d8a99", "#6b6878"];
      if (s.kind === "del") return ["#c9c8d2", "#55535f"];
      if (s.kind === "to") {
        const h = Math.round(254 + 100 * s.sev);
        return ["hsl(" + h + ", 80%, 79%)", "hsl(" + h + ", 52%, 46%)"];
      }
      if (s.kind === "ban") return ["#f24d5c", "#c42b3a"];
      return ["#3fb950", "#2b8a39"];
    }

    let TRASH = null;
    function trash() {
      if (!TRASH) {
        const NS = "http://www.w3.org/2000/svg";
        TRASH = document.createElementNS(NS, "svg");
        TRASH.setAttribute("viewBox", "0 0 16 16");
        TRASH.setAttribute("width", "14");
        TRASH.setAttribute("height", "14");
        TRASH.setAttribute("aria-hidden", "true");
        TRASH.setAttribute("class", "cpx-sl-ico");
        const p = document.createElementNS(NS, "path");
        p.setAttribute(
          "d",
          "M2.4 4.16H13.6M6.4 4.16V2.4H9.6V4.16M3.84 4.64L4.64 13.44H11.36L12.16 4.64M6.4 5.92L6.72 12.16M8 5.92V12.16M9.6 5.92L9.28 12.16",
        );
        TRASH.appendChild(p);
      }
      return TRASH.cloneNode(true);
    }

    function handle(o) {
      const h = document.createElement("span");
      h.className =
        "cpx-sl" +
        (o && o.banned ? " cpx-sl--banned" : "") +
        (o && o.busy ? " cpx-sl--busy" : "") +
        (o && o.soft ? " cpx-sl--soft" : "");
      h.setAttribute("aria-hidden", "true");
      h.appendChild(document.createElement("i"));
      if (ro) {
        ro.observe(h);
        watched.add(h);
        if (++made % 300 === 0) sweep();
      }
      return h;
    }

    function release(h) {
      if (ro && watched.delete(h)) ro.unobserve(h);
    }

    const watched = new Set();
    let made = 0;
    function sweep() {
      for (const h of watched) if (!h.isConnected) release(h);
    }

    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    function place(entries) {
      const put = [];
      for (const en of entries) {
        const h = en.target;
        if (!h.isConnected) {
          release(h);
          continue;
        }
        const line = h.closest(".cpx-msg");
        const main = h.closest(".cpx-msg__main");
        const name = main && main.querySelector(".cpx-name");
        if (!line || !name || line.classList.contains("cpx-msg--inline")) continue;
        const hr = h.getBoundingClientRect();
        const nr = name.getBoundingClientRect();
        if (!hr.height || !nr.height) continue;

        const body = main.querySelector(".cpx-body");
        const rs = body ? body.getClientRects() : [];
        const last = rs.length ? rs[rs.length - 1] : null;
        if (last && last.top >= nr.bottom - 0.5) {
          const mr = main.getBoundingClientRect();
          put.push([h, Math.round(mr.top - hr.top + 2), Math.round(hr.bottom - mr.bottom + 2)]);
        } else put.push([h, Math.round((nr.top + nr.bottom) / 2 - hr.top - 5), null]);
      }
      for (const [h, a, b] of put) {
        h.classList.toggle("cpx-sl--tall", b !== null);
        if (b === null) h.style.setProperty("--sl-gy", a + "px");
        else {
          h.style.setProperty("--sl-gt", a + "px");
          h.style.setProperty("--sl-gb", b + "px");
        }
      }
    }

    function geom(p, W, room) {
      const n = p.right.length;
      const ban = n > 1 && p.right[n - 1].kind === "ban";
      let w = W;
      const need = DZ + (n + (ban ? BAN_GAP : 0)) * w;
      if (room > 0 && need > room) w = Math.max(10, (room - DZ) / (n + (ban ? BAN_GAP : 0)));
      const b = [DZ];
      for (let k = 1; k < n; k++) b.push(b[k - 1] + w + (ban && k === n - 1 ? w * BAN_GAP : 0));
      return { n, w, b, ban, left: p.left.length > 0 };
    }
    const lo = (g, i) => (i === -2 ? -Infinity : i === -1 ? (g.left ? -DZ : -Infinity) : g.b[i]);
    const hi = (g, i) => (i === -2 ? -DZ : i === -1 ? (g.n ? DZ : Infinity) : i === g.n - 1 ? Infinity : g.b[i + 1]);
    function raw(g, dx) {
      if (g.left && dx < -DZ) return -2;
      if (!g.n || dx < DZ) return -1;
      let i = g.n - 1;
      while (i > 0 && dx < g.b[i]) i--;
      return i;
    }
    function pick(g, dx, cur) {
      const i = raw(g, dx);
      if (i > cur && dx < hi(g, cur) + HYST) return cur;
      if (i < cur && dx > lo(g, cur) - HYST) return cur;
      return i;
    }
    const clamp = (v, a, z) => Math.min(z, Math.max(a, v));

    function visual(g, dx, i) {
      if (i === -1) return clamp(dx * 0.5, g.left ? -DZ / 2 : -6, g.n ? DZ / 2 : 6);
      let a;
      let z;
      if (i === -2) {
        a = -DZ - g.w * UNBAN_W;
        z = -DZ;
      } else {
        a = g.b[i];
        z = i === g.n - 1 ? a + g.w : g.b[i + 1];
      }
      const c = (a + z) / 2;
      return clamp(c + (dx - c) * MAGNET, a, z);
    }
    const at = (p, i) => (i >= 0 ? p.right[i] : i === -2 ? p.left[0] : null);

    function attach(root, host) {
      let d = null;
      let back = null;
      let swallowAt = 0;
      const div = (cls) => {
        const n = document.createElement("div");
        n.className = cls;
        return n;
      };

      function onDown(e) {
        const h = e.target instanceof Element ? e.target.closest(".cpx-sl") : null;
        if (!h || !root.contains(h)) return;

        e.preventDefault();
        e.stopPropagation();
        if (d || e.button !== 0 || !e.isPrimary) return;
        const line = h.closest(".cpx-msg");
        const ctx = line ? host.ctx(line) : null;
        if (!ctx) return;
        settle();
        d = {
          id: e.pointerId,
          type: e.pointerType,
          x0: e.clientX,
          y0: e.clientY,
          dx: 0,
          dy: 0,
          line,
          ctx,
          h,
          started: false,
          idx: -1,
          out: false,
          shown: undefined,
          right: true,
        };
        try {
          root.setPointerCapture(e.pointerId);
        } catch (_) {}
        listen(true);
      }

      function listen(on) {
        const f = on ? "addEventListener" : "removeEventListener";
        window[f]("pointermove", onMove, true);
        window[f]("pointerup", onUp, true);
        window[f]("pointercancel", onCancel, true);
        window[f]("keydown", onKey, true);
        window[f]("contextmenu", onMenu, true);
        window[f]("blur", onCancel);
        root[f]("lostpointercapture", onLost);
      }

      function onMove(e) {
        if (!d || e.pointerId !== d.id) return;

        if (e.pointerType === "mouse" && !(e.buttons & 1)) return finish(false);
        d.dx = e.clientX - d.x0;
        d.dy = e.clientY - d.y0;
        if (!d.started) {
          if (Math.abs(d.dx) < START && Math.abs(d.dy) < START) return;
          if (!begin()) return finish(false);
        }
        e.preventDefault();
        draw();
      }
      function onUp(e) {
        if (!d || e.pointerId !== d.id) return;
        if (d.started) e.preventDefault();
        finish(true);
      }
      function onCancel(e) {
        if (d && (e.type === "blur" || e.pointerId === d.id)) finish(false);
      }
      function onLost(e) {
        if (d && e.pointerId === d.id) finish(false);
      }
      function onKey(e) {
        if (!d || e.key !== "Escape") return;

        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
      function onMenu(e) {
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }

      function begin() {
        const line = d.line;
        const inner = line.isConnected ? line.querySelector(":scope > .cpx-msg__in") : null;
        if (!inner || host.ctx(line) !== d.ctx) return false;
        const p = host.plan(d.ctx, line);
        if (!p || (!p.right.length && !p.left.length)) return false;
        const lr = line.getBoundingClientRect();
        const hr = d.h.isConnected ? d.h.getBoundingClientRect() : lr;
        d.started = true;
        d.plan = p;
        d.inner = inner;
        d.lw = lr.width;
        d.hx = Math.max(0, hr.left - lr.left);
        d.g = geom(p, host.step ? host.step() : STEP.m, lr.width - d.hx - 28);

        const nm = line.querySelector(".cpx-msg__main .cpx-name");
        const nr = nm ? nm.getBoundingClientRect() : null;
        const y = (nr && nr.height ? nr.top + nr.height / 2 : hr.top + Math.min(hr.height, 28) / 2) - lr.top;
        d.strip = div("cpx-sl-strip");
        d.strip.style.setProperty("--sl-y", y.toFixed(1) + "px");
        for (let k = 1; k < d.g.n; k++) {
          const t = div("cpx-sl-tick" + (d.g.ban && k === d.g.n - 1 ? " cpx-sl-tick--wall" : ""));
          t.style.left = (d.hx + d.g.b[k]).toFixed(1) + "px";
          d.strip.appendChild(t);
        }
        d.pill = div("cpx-sl-pill");
        d.pill.style.top = (y - 9).toFixed(1) + "px";
        line.append(d.strip, d.pill);
        line.classList.add("cpx-sl-on");
        root.classList.add("cpx-sl-drag");
        d.release = host.hold ? host.hold() : null;
        if (host.start) CPX.safely("modslider:start", () => host.start(d.ctx));
        return true;
      }

      function show(step) {
        d.shown = step;
        const [cd, cl] = paint(step);
        for (const n of [d.strip, d.pill]) {
          n.style.setProperty("--sl-cd", cd);
          n.style.setProperty("--sl-cl", cl);
        }
        const text = label(step);
        d.pill.textContent = step && step.kind === "del" ? "" : text;
        if (step && step.kind === "del") d.pill.appendChild(trash());
        d.pill.setAttribute("aria-label", text);
        d.pill.classList.toggle("cpx-sl-pill--ico", !!step && step.kind === "del");
        d.pill.classList.toggle("cpx-sl-pill--on", !!text);
        d.pw = text ? d.pill.offsetWidth : 0;
        if (text) {
          d.pill.classList.remove("cpx-sl-pop");
          void d.pill.offsetWidth;
          d.pill.classList.add("cpx-sl-pop");
        }
      }

      function draw() {
        const ay = Math.abs(d.dy);
        if (!d.out && ay > V_OUT) d.out = true;
        else if (d.out && ay < V_IN) d.out = false;
        const i = pick(d.g, d.dx, d.idx);
        d.idx = i;
        const v = visual(d.g, d.dx, i);
        d.inner.style.transform = "translate3d(" + v.toFixed(1) + "px,0,0)";
        const step = d.out ? "cancel" : at(d.plan, i);
        if (step !== d.shown) show(step);
        const right = v >= 0;
        if (right !== d.right) {
          d.right = right;
          d.strip.classList.toggle("cpx-sl-strip--r", !right);
        }

        d.strip.style.width = (right ? d.hx + v : Math.max(12 - v, d.pw ? d.pw + 12 : 0)).toFixed(1) + "px";
        const x = right ? Math.max(3, d.hx + v - d.pw - 5) : d.lw - d.pw - 6;
        d.pill.style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)";
      }

      function finish(ok) {
        const s = d;
        d = null;
        listen(false);
        try {
          if (root.hasPointerCapture(s.id)) root.releasePointerCapture(s.id);
        } catch (_) {}
        if (!s.started) {
          if (ok && s.h.isConnected) {
            nudge(s.h);
            if (host.tap) CPX.safely("modslider:tap", () => host.tap(s.h, s.type));
          }
          return;
        }
        swallowAt = performance.now();
        root.classList.remove("cpx-sl-drag");
        const step = ok && !s.out ? at(s.plan, s.idx) : null;
        const live = s.line.isConnected && host.ctx(s.line) === s.ctx;
        if (step && live) {
          s.pill.classList.add("cpx-sl-pill--done");
          CPX.safely("modslider:apply", () => host.apply(s.ctx, step, s.plan, s.line));
          goBack(s, 160);
        } else goBack(s, 0);
      }

      function nudge(h) {
        h.classList.remove("cpx-sl--nudge");
        void h.offsetWidth;
        h.classList.add("cpx-sl--nudge");
        setTimeout(() => h.classList.remove("cpx-sl--nudge"), 500);
      }

      function goBack(s, delay) {
        back = { s, timer: 0 };
        const me = back;
        const run = () => {
          if (back !== me) return;
          const ease = "220ms cubic-bezier(.25,.8,.3,1)";
          s.inner.style.transition = "transform " + ease;
          s.inner.style.transform = "translate3d(0,0,0)";
          s.strip.style.transition = "width " + ease;
          s.strip.style.width = (s.right ? s.hx : 0) + "px";
          s.pill.classList.add("cpx-sl-pill--out");
          me.timer = setTimeout(settle, 240);
        };
        if (delay) me.timer = setTimeout(run, delay);
        else run();
      }

      function settle() {
        if (!back) return;
        const s = back.s;
        clearTimeout(back.timer);
        back = null;
        s.strip.remove();
        s.pill.remove();
        s.inner.style.transition = "";
        s.inner.style.transform = "";
        s.line.classList.remove("cpx-sl-on");
        if (s.release) s.release();
      }

      function onClick(e) {
        const onHandle = e.target instanceof Element && e.target.closest(".cpx-sl");
        if (!onHandle && performance.now() - swallowAt > 350) return;
        swallowAt = 0;
        e.preventDefault();
        e.stopPropagation();
      }

      root.addEventListener("pointerdown", onDown, true);
      root.addEventListener("click", onClick, true);
      return function detach() {
        root.removeEventListener("pointerdown", onDown, true);
        root.removeEventListener("click", onClick, true);
        if (d) finish(false);
        settle();
      };
    }

    return {
      DEF,
      STEP,
      MAX,
      MAX_STOPS,
      stops,
      plan,
      label,
      short,
      paint,
      handle,
      release,
      attach,
      _: { geom, pick, visual, DZ },
    };
  })();
}
