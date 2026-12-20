export default function mainEffects(CPX) {
  CPX.fx = (() => {
    CPX.i18n.add({
      ru: {
        "fx.wide": "Шире",
        "fx.grow_x": "Вдвое шире",
        "fx.flip_x": "Зеркально",
        "fx.flip_y": "Вверх ногами",
        "fx.no_space": "Вплотную",
        "fx.cursed": "Проклятый",
        "fx.rotate_left": "Влево",
        "fx.rotate_right": "Вправо",
        "fx.party": "Вечеринка",
        "fx.shake": "Тряска",
        "fx.shake_ffz": "Тряска",
        "fx.spin": "Вращение",
        "fx.rainbow": "Радуга",
        "fx.hyper": "Гипер",
        "fx.jam": "Покачивание",
        "fx.bounce": "Прыжки",
        "fx.slide": "Дорожка",
        "fx.arrive": "Приход",
        "fx.leave": "Уход",
      },
      en: {
        "fx.wide": "Wide",
        "fx.grow_x": "Grow X",
        "fx.flip_x": "Flip",
        "fx.flip_y": "Flip vertical",
        "fx.no_space": "No space",
        "fx.cursed": "Cursed",
        "fx.rotate_left": "Rotate left",
        "fx.rotate_right": "Rotate right",
        "fx.party": "Party",
        "fx.shake": "Shake",
        "fx.shake_ffz": "Shake",
        "fx.spin": "Spin",
        "fx.rainbow": "Rainbow",
        "fx.hyper": "Hyper",
        "fx.jam": "Jam",
        "fx.bounce": "Bounce",
        "fx.slide": "Slide",
        "fx.arrive": "Arrive",
        "fx.leave": "Leave",
      },
    });

    const B = {
      FlipX: 1 << 0,
      FlipY: 1 << 1,
      Cursed: 1 << 2,
      BttvWide: 1 << 3,
      BttvRotateLeft: 1 << 4,
      BttvRotateRight: 1 << 5,
      BttvZeroSpace: 1 << 6,
      BttvParty: 1 << 7,
      BttvShake: 1 << 8,
      FfzGrowX: 1 << 9,
      FfzSpin: 1 << 10,
      FfzRainbow: 1 << 11,
      FfzHyperRed: 1 << 12,
      FfzShake: 1 << 13,
      FfzJam: 1 << 14,
      FfzBounce: 1 << 15,
      FfzSlide: 1 << 16,
      FfzAppear: 1 << 17,
      FfzLeave: 1 << 18,
      FfzNoSpace: 1 << 19,
    };

    const BITS = {
      wide: B.BttvWide,
      grow_x: B.FfzGrowX,
      flip_x: B.FlipX,
      flip_y: B.FlipY,
      no_space: B.BttvZeroSpace,
      cursed: B.Cursed,
      rotate_left: B.BttvRotateLeft,
      rotate_right: B.BttvRotateRight,
      party: B.BttvParty,
      shake: B.BttvShake,
      spin: B.FfzSpin,
      rainbow: B.FfzRainbow,
      hyper: B.FfzHyperRed | B.FfzShake,
      shake_ffz: B.FfzShake,
      jam: B.FfzJam,
      bounce: B.FfzBounce,
      slide: B.FfzSlide,
      arrive: B.FfzAppear,
      leave: B.FfzLeave,
    };

    const ANIMATED =
      B.BttvParty |
      B.BttvShake |
      B.FfzShake |
      B.FfzSpin |
      B.FfzRainbow |
      B.FfzHyperRed |
      B.FfzJam |
      B.FfzBounce |
      B.FfzSlide |
      B.FfzAppear |
      B.FfzLeave;
    const MOTION = B.BttvShake | B.FfzShake | B.FfzJam | B.FfzSpin | B.FfzBounce | B.FfzAppear | B.FfzLeave;
    const HUE = B.BttvParty | B.FfzRainbow;
    const COLOR = B.Cursed | B.FfzHyperRed | HUE;

    const CATALOG = [];
    for (const [code, effect] of [
      ["w!", "wide"],
      ["h!", "flip_x"],
      ["v!", "flip_y"],
      ["z!", "no_space"],
      ["c!", "cursed"],
      ["l!", "rotate_left"],
      ["r!", "rotate_right"],
      ["p!", "party"],
      ["s!", "shake"],
    ])
      CATALOG.push({
        code,
        provider: "bttv",
        position: "before",
        applies_to: "third_party",
        case_sensitive: true,
        effect,
      });
    for (const [code, effect] of [
      ["ffzW", "grow_x"],
      ["ffzX", "flip_x"],
      ["ffzY", "flip_y"],
      ["ffzCursed", "cursed"],
    ])
      CATALOG.push({ code, provider: "ffz", position: "after", applies_to: "any", effect });
    for (const [code, effect] of [
      ["ffzSpin", "spin"],
      ["ffzRainbow", "rainbow"],
      ["ffzHyper", "hyper"],
      ["ffzJam", "jam"],
      ["ffzBounce", "bounce"],
      ["ffzSlide", "slide"],
      ["ffzArrive", "arrive"],
      ["ffzLeave", "leave"],
    ])
      CATALOG.push({ code, provider: "ffz", position: "after", applies_to: "any", requires: "ffz_supporter", effect });
    const byBttv = Object.create(null);
    const byFfz = Object.create(null);

    const paid = Object.create(null);
    for (const c of CATALOG) {
      if (c.provider === "bttv") byBttv[c.code] = c.effect;
      else if (c.provider === "ffz") {
        byFfz[c.code] = c.effect;
        if (c.requires) paid[c.effect] = true;
      }
    }

    const FFZ_FLAGS = [
      [1 << 12, "hyper"],
      [1 << 7, "spin"],
      [1 << 11, "rainbow"],
      [1 << 15, "jam"],
      [1 << 16, "bounce"],
      [1 << 4, "slide"],
      [1 << 5, "arrive"],
      [1 << 6, "leave"],
      [1 << 13, "shake_ffz"],
      [1 << 3, "grow_x"],
      [1 << 1, "flip_x"],
      [1 << 2, "flip_y"],
      [1 << 14, "cursed"],
      [1 << 17, "no_space"],
    ];

    const bttv = (word) => (typeof word === "string" && byBttv[word]) || null;

    function ffz(rec) {
      if (!rec || !rec.m) return null;
      if (typeof rec.n === "string" && byFfz[rec.n]) return byFfz[rec.n];
      for (const [bit, name] of FFZ_FLAGS) if (rec.m & bit) return name;
      return null;
    }

    const isPaidFfz = (effect) => !!paid[effect];
    const noSpace = (effects) => !!effects && effects.includes("no_space");

    function targetSize(w, h, m) {
      if (m & B.BttvWide) w = h * 4;
      else if (m & B.FfzGrowX) w = Math.min(w * 2, (h * 128) / 28);
      if (m & (B.FfzSpin | B.BttvRotateLeft | B.BttvRotateRight)) {
        const s = Math.min(w, h);
        w = s;
        h = s;
      }
      return { w, h };
    }

    function sizeFactor(m) {
      let f = 1;
      if (m & B.FfzSpin) f = Math.min(f, 1 / 1.42);
      if (m & B.FfzBounce) f = Math.min(f, 1 / 1.2);
      if (m & (B.FfzAppear | B.FfzLeave)) f = Math.min(f, 0.62);
      if (m & B.FfzJam) f = Math.min(f, 0.86);
      if (m & (B.BttvShake | B.FfzShake)) f = Math.min(f, 0.88);
      return f;
    }

    function contentAspect(aspect, m) {
      if (m & B.BttvWide) return 4;
      if (m & B.FfzGrowX) return Math.min(aspect * 2, 128 / 28);
      return aspect;
    }

    const SHAKE_BTTV = [
      [0, [0, 1]],
      [0.1, [2, 0]],
      [0.2, [1, -2]],
      [0.3, [-2, 1]],
      [0.4, [0, -1]],
      [0.5, [2, 2]],
      [0.6, [-1, -1]],
      [0.7, [-2, 2]],
      [0.8, [2, 1]],
      [0.9, [-1, -2]],
      [1, [1, 0]],
    ];

    const SHAKE_FFZ = [
      [0, [1, 1]],
      [0.1, [-1, -2]],
      [0.2, [-3, 0]],
      [0.3, [3, 2]],
      [0.4, [1, -1]],
      [0.5, [-1, 2]],
      [0.6, [-3, 1]],
      [0.7, [3, 1]],
      [0.8, [-1, -1]],
      [0.9, [1, 2]],
      [1, [1, -2]],
    ];

    const JAM = [
      [0, [-2, -2, -6]],
      [0.1, [-1.5, -2, -8]],
      [0.2, [1, -1.5, -8]],
      [0.3, [3, 2.5, -6]],
      [0.4, [3, 4, -2]],
      [0.5, [2, 4, 3]],
      [0.6, [1, 4, 3]],
      [0.7, [-0.5, 3, 2]],
      [0.8, [-1.25, 1, 0]],
      [0.9, [-1.75, -0.5, -2]],
      [1, [-2, -2, -5]],
    ];

    const BOUNCE = [
      [0, [0.8, 1]],
      [0.1, [0.9, 0.8]],
      [0.2, [1, 0.4]],
      [0.25, [1.2, 0.3]],
      [0.25001, [-1.2, 0.3]],
      [0.3, [-1, 0.4]],
      [0.4, [-0.9, 0.8]],
      [0.5, [-0.8, 1]],
      [0.6, [-0.9, 0.8]],
      [0.7, [-1, 0.4]],
      [0.75, [-1.2, 0.3]],
      [0.75001, [1.2, 0.3]],
      [0.8, [1, 0.4]],
      [0.9, [0.9, 0.8]],
      [1, [0.8, 1]],
    ];

    const ARRIVE = [
      [0, [-18, 0, 0]],
      [0.1999, [-18, 0, 0]],
      [0.2, [-18, 0.1, 0]],
      [0.25, [-16, 0.2, 0.6]],
      [0.3, [-14, 0.3, -4]],
      [0.35, [-12, 0.4, 0.6]],
      [0.4, [-10, 0.5, -4]],
      [0.45, [-8, 0.6, 2]],
      [0.5, [-6, 0.7, -3]],
      [0.55, [-4, 0.8, 2]],
      [0.6, [-2, 0.9, -3]],
      [0.65, [0, 1, 0]],
      [1, [0, 1, 0]],
    ];

    const LEAVE = [
      [0, [0, 1, 1, 0]],
      [0.3999, [0, 1, 1, 0]],
      [0.4, [0, -0.9, 0.9, -3]],
      [0.45, [-2, -0.8, 0.8, 2]],
      [0.5, [-4, -0.7, 0.7, -3]],
      [0.55, [-6, -0.6, 0.6, 2]],
      [0.6, [-8, -0.5, 0.5, -4]],
      [0.65, [-10, -0.4, 0.4, 0.6]],
      [0.7, [-12, -0.3, 0.3, -4]],
      [0.75, [-14, -0.2, 0.2, 0.6]],
      [0.8, [-16, -0.1, 0.1, 0]],
      [0.85, [-18, -0.01, 0, 0]],
      [1, [-18, 0, 0, 0]],
    ];

    const cyc = (t, ms) => (t % ms) / ms;

    function sample(frames, pos, stepped) {
      for (let i = 0; i + 1 < frames.length; i++) {
        const a = frames[i];
        const b = frames[i + 1];
        if (pos >= a[0] && pos < b[0]) {
          if (stepped) return a[1];
          const t = (pos - a[0]) / (b[0] - a[0]);
          return a[1].map((v, k) => v + (b[1][k] - v) * t);
        }
      }
      return frames[frames.length - 1][1];
    }

    function staticGeo(m) {
      if (m & B.BttvRotateRight) return { r: 90, sx: 1, sy: 1 };
      if (m & B.BttvRotateLeft) return { r: -90, sx: 1, sy: 1 };
      if (m & B.FlipY) return { r: 0, sx: 1, sy: -1 };
      if (m & B.FlipX) return { r: 0, sx: -1, sy: 1 };
      return { r: 0, sx: 1, sy: 1 };
    }

    function geometry(m, t) {
      const g = staticGeo(m);
      let x = 0;
      let y = 0;
      let r = g.r;
      let sx = g.sx;
      let sy = g.sy;
      let v;
      if (m & B.BttvShake) {
        v = sample(SHAKE_BTTV, cyc(t, 500), true);
        x += v[0];
        y += v[1];
      }
      if (m & B.FfzShake) {
        v = sample(SHAKE_FFZ, cyc(t, 100));
        x += v[0];
        y += v[1];
      }
      if (m & B.FfzJam) {
        v = sample(JAM, cyc(t, 600));
        x += v[0];
        y += v[1];
        r += v[2];
      }
      if (m & B.FfzSpin) r += (t / 1500) * 360;
      if (m & B.FfzBounce) {
        v = sample(BOUNCE, cyc(t, 500));
        sx *= v[0];
        sy *= v[1];
      }
      let arrive = null;
      let leave = null;
      if (m & B.FfzAppear && m & B.FfzLeave) {
        const p = cyc(t, 6000);
        if (p < 0.5) arrive = sample(ARRIVE, p * 2);
        else leave = sample(LEAVE, (p - 0.5) * 2);
      } else if (m & B.FfzAppear) arrive = sample(ARRIVE, cyc(t, 3000));
      else if (m & B.FfzLeave) leave = sample(LEAVE, cyc(t, 3000));
      if (arrive) {
        x += arrive[0];
        sx *= arrive[1];
        sy *= arrive[1];
        y += arrive[2];
      }
      if (leave) {
        x += leave[0];
        sx *= leave[1];
        sy *= leave[2];
        y += leave[3];
      }
      return { x, y, r, sx, sy };
    }

    function tracks(m) {
      const out = [];
      const at = (frames) => frames.map((f) => f[0]);
      if (m & B.BttvShake) out.push([500, at(SHAKE_BTTV), true]);
      if (m & B.FfzShake) out.push([100, at(SHAKE_FFZ)]);
      if (m & B.FfzJam) out.push([600, at(JAM)]);
      if (m & B.FfzSpin) out.push([1500, [0, 1]]);
      if (m & B.FfzBounce) out.push([500, at(BOUNCE)]);
      if (m & B.FfzAppear && m & B.FfzLeave) {
        out.push([
          6000,
          at(ARRIVE)
            .map((f) => f / 2)
            .concat(at(LEAVE).map((f) => 0.5 + f / 2)),
        ]);
      } else if (m & B.FfzAppear) out.push([3000, at(ARRIVE)]);
      else if (m & B.FfzLeave) out.push([3000, at(LEAVE)]);
      return out;
    }

    const gcd = (a, b) => {
      while (b) [a, b] = [b, a % b];
      return a;
    };
    const lcm = (a, b) => (a / gcd(a, b)) * b;
    const num = (x) => String(Math.round(x * 1000) / 1000);
    const pct = (x) => String(Math.round(x * 1e7) / 1e5) + "%";

    let sheet = null;
    const made = Object.create(null);

    function addRule(text) {
      if (!sheet) {
        const st = document.createElement("style");
        st.id = "cpx-effects";
        (document.head || document.documentElement).appendChild(st);
        sheet = st.sheet;
      }
      try {
        sheet.insertRule(text, sheet.cssRules.length);
      } catch (e) {
        CPX.report("fx:rule", e);
      }
    }

    function motionKeyframes(m, k) {
      k = Math.round(k * 100) / 100 || 1;
      const mm = m & (MOTION | B.FlipX | B.FlipY | B.BttvRotateLeft | B.BttvRotateRight);
      const name = "cpx-fxm-" + mm.toString(36) + "-" + Math.round(k * 100);
      if (made[name]) return [name, made[name]];
      const tr = tracks(m);
      let P = 1;
      for (const x of tr) P = lcm(P, x[0]);
      const eps = P * 1e-5;
      const times = [0, P];
      for (const x of tr) {
        for (let n = 0; n < P / x[0]; n++) {
          for (const f of x[1]) {
            const t = Math.round((n + f) * x[0] * 1000) / 1000;
            times.push(t);
            if (x[2] && t > 0) times.push(t - eps);
          }
        }
      }
      times.sort((a, b) => a - b);
      const f = sizeFactor(m);
      const seen = Object.create(null);
      const out = [];
      for (const t of times) {
        const key = pct(t / P);
        if (seen[key]) continue;
        seen[key] = true;
        const g = geometry(m, t);

        out.push(
          key +
            "{transform:translate(" +
            num(g.x * k) +
            "px," +
            num(g.y * k) +
            "px) rotate(" +
            num(g.r) +
            "deg) scale(" +
            num(g.sx * f) +
            "," +
            num(g.sy * f) +
            ")}",
        );
      }
      addRule("@keyframes " + name + "{" + out.join("") + "}");
      made[name] = P;
      return [name, P];
    }

    function filterOf(m, party, rainbow) {
      const s = [];
      if (m & B.Cursed) s.push("grayscale(1) brightness(0.7) contrast(2.5)");
      if (m & B.FfzHyperRed) s.push("brightness(0.2) sepia(1) brightness(2.2) contrast(3) saturate(8)");
      if (m & B.BttvParty) s.push("sepia(0.5) hue-rotate(" + num(party) + "deg) saturate(2.5)");
      if (m & B.FfzRainbow) s.push("hue-rotate(" + num(rainbow) + "deg)");
      return s.join(" ");
    }

    function hueKeyframes(m) {
      const mm = m & COLOR;
      const name = "cpx-fxc-" + mm.toString(36);
      if (made[name]) return [name, made[name]];
      const P = lcm(m & B.BttvParty ? 1500 : 1, m & B.FfzRainbow ? 2000 : 1);
      addRule(
        "@keyframes " +
          name +
          "{0%{filter:" +
          filterOf(m, 0, 0) +
          "}100%{filter:" +
          filterOf(m, (360 * P) / 1500, (360 * P) / 2000) +
          "}}",
      );
      made[name] = P;
      return [name, P];
    }

    function cssUrl(u) {
      const ok = CPX.safe.imgUrl(u);
      return ok ? 'url("' + ok + '")' : "";
    }

    function scaleLayer(z, kx, ky) {
      const go = () => {
        const w = Number(z.getAttribute("width")) || z.naturalWidth;
        const h = Number(z.getAttribute("height")) || z.naturalHeight;
        if (!w || !h) return;
        z.style.width = num(w * kx) + "px";
        z.style.height = num(h * ky) + "px";
      };
      if ((Number(z.getAttribute("width")) && Number(z.getAttribute("height"))) || (z.complete && z.naturalWidth))
        return go();
      z.addEventListener("load", go, { once: true });
    }

    function apply(wrap, effects, box) {
      if (!wrap || !effects || !effects.length) return;
      let m = 0;
      const cls = ["cpx-fx"];
      for (const e of effects) {
        const bit = BITS[e];
        if (!bit) continue;
        m |= bit;
        if (!cls.includes("cpx-fx-" + e)) cls.push("cpx-fx-" + e);
      }
      if (!m) return;
      const st = wrap.style;
      const w0 = box ? +box.w : 0;
      const h0 = box ? +box.h : 0;
      const sized = w0 > 0 && h0 > 0;
      const imgs = [...wrap.children].filter((c) => c.tagName === "IMG" && !c.classList.contains("cpx-em-zw"));

      if (sized) {
        const size = targetSize(w0, h0, m);
        st.width = num(size.w) + "px";
        st.height = num(size.h) + "px";
        for (const img of imgs) {
          img.style.width = num(size.w) + "px";
          img.style.height = num(size.h) + "px";
        }

        const kx = size.w / w0;
        const ky = size.h / h0;
        if (Math.abs(kx - 1) > 0.001 || Math.abs(ky - 1) > 0.001)
          for (const z of wrap.children)
            if (z.tagName === "IMG" && z.classList.contains("cpx-em-zw")) scaleLayer(z, kx, ky);
      }

      const g = staticGeo(m);
      let still = "";
      if (g.r) {
        let cx = 1;
        let cy = 1;
        if (sized && !(m & ANIMATED)) {
          const a = contentAspect(w0 / h0, m);
          if (a >= 1) cy = 1 / a;
          else cx = a;
        }
        still = "rotate(" + g.r + "deg) scale(" + num(cx) + "," + num(cy) + ")";
      } else if (g.sx < 0 || g.sy < 0) {
        still = "scale(" + g.sx + "," + g.sy + ")";
      }

      const names = [];
      const durs = [];
      if (m & MOTION) {
        const kf = motionKeyframes(m, sized ? h0 / 28 : 1);
        names.push(kf[0]);
        durs.push(kf[1]);
      }
      if (still || m & MOTION) {
        cls.push("cpx-fx-tf");
        st.setProperty("--cpx-fx-still", still || "none");
      }
      if (m & COLOR) {
        cls.push("cpx-fx-color");
        st.setProperty("--cpx-fx-filter", filterOf(m, 0, 0));
        if (m & HUE) {
          const hk = hueKeyframes(m);
          names.push(hk[0]);
          durs.push(hk[1]);
        }
      }
      if (m & B.FfzSlide && imgs.length) {
        const src = cssUrl(imgs[0].currentSrc || imgs[0].src);
        if (src) {
          st.setProperty("--cpx-fx-src", src);
          cls.push("cpx-fx-strip");
        }
      }
      if (names.length) {
        cls.push("cpx-fx-anim");
        st.setProperty("--cpx-fx-an", names.join(","));
        st.setProperty("--cpx-fx-ad", durs.map((d) => d + "ms").join(","));
      }
      if (m & (MOTION | HUE | B.FfzSlide)) {
        const base = performance.now() + (box && box.seed != null ? box.seed % 3000 : Math.floor(Math.random() * 3000));
        if (durs.length) st.setProperty("--cpx-fx-delay", durs.map((d) => -Math.round(base % d) + "ms").join(","));
        if (m & B.FfzSlide) st.setProperty("--cpx-fx-sdelay", -Math.round(base % 500) + "ms");
      }
      for (const c of cls) wrap.classList.add(c);
    }

    function seedOf(key) {
      let h = 0;
      for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
      return h >>> 0;
    }

    function attach(wrap, img, tok, size, key) {
      const seed = key ? seedOf(String(key)) : null;
      const go = (w, h) => {
        apply(wrap, tok.fx, { w, h, seed });

        if (wrap.classList.contains("cpx-em-stack") && !wrap.classList.contains("cpx-fx-strip")) wrap.style.width = "";
      };
      if (size && size.w > 0 && size.h > 0) return go(size.w, size.h);
      let done = false;
      const once = () => {
        if (done) return;
        done = true;
        const nh = img.naturalHeight || 0;
        const nw = img.naturalWidth || 0;
        const h = (size && size.h) || nh;
        const aspect = nw > 0 && nh > 0 ? nw / nh : 1;
        CPX.safely("fx:attach", () => go(h * aspect, h));
      };
      if (img.complete && img.naturalWidth) return once();
      img.addEventListener("load", once, { once: true });
      img.addEventListener("error", once, { once: true });
    }

    const title = (effect) => CPX.t("fx." + effect);

    const ROWS = [
      ["w!", "bttv", B.BttvWide, "wide"],
      ["h!", "bttv", B.FlipX, "flip_x"],
      ["v!", "bttv", B.FlipY, "flip_y"],
      ["z!", "bttv", B.BttvZeroSpace, "no_space"],
      ["c!", "bttv", B.Cursed, "cursed"],
      ["l!", "bttv", B.BttvRotateLeft, "rotate_left"],
      ["r!", "bttv", B.BttvRotateRight, "rotate_right"],
      ["p!", "bttv", B.BttvParty, "party"],
      ["s!", "bttv", B.BttvShake, "shake"],
      ["ffzW", "ffz", B.FfzGrowX, "grow_x"],
      ["ffzX", "ffz", B.FlipX, "flip_x"],
      ["ffzY", "ffz", B.FlipY, "flip_y"],
      ["ffzCursed", "ffz", B.Cursed, "cursed"],
      ["ffzSpin", "ffz", B.FfzSpin, "spin", 1],
      ["ffzRainbow", "ffz", B.FfzRainbow, "rainbow", 1],
      ["ffzHyper", "ffz", B.FfzHyperRed, "hyper", 1],
      ["ffzJam", "ffz", B.FfzJam, "jam", 1],
      ["ffzBounce", "ffz", B.FfzBounce, "bounce", 1],
      ["ffzSlide", "ffz", B.FfzSlide, "slide", 1],
      ["ffzArrive", "ffz", B.FfzAppear, "arrive", 1],
      ["ffzLeave", "ffz", B.FfzLeave, "leave", 1],
    ];

    const maskOf = (effects) => (effects || []).reduce((m, e) => m | (BITS[e] || 0), 0);
    const loneShake = (m) => !!(m & B.FfzShake) && !(m & B.FfzHyperRed);

    function titles(effects) {
      const m = maskOf(effects);
      const out = [];
      const put = (t) => out.includes(t) || out.push(t);
      for (const r of ROWS) if (m & r[2]) put(title(r[3]));
      if (loneShake(m)) put(title("shake_ffz"));
      return out;
    }

    function chatText(m, name) {
      const pre = [];
      const post = [];
      for (const [code, src, bit] of ROWS) {
        if (!(m & bit) || pre.includes(code) || post.includes(code)) continue;
        if (src === "ffz" && ROWS.some((o) => o[1] === "bttv" && o[2] === bit && pre.includes(o[0]))) continue;
        (src === "bttv" ? pre : post).push(code);
      }
      return pre.concat(name, post).join(" ");
    }

    function recipe(effects, name) {
      const mask = maskOf(effects);
      return mask ? chatText(mask, name) : "";
    }
    return { CATALOG, B, BITS, bttv, ffz, isPaidFfz, noSpace, apply, attach, title, titles, recipe, targetSize };
  })();
}
