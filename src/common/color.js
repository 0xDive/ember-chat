export default function commonColor(CPX) {
  CPX.color = (() => {
    function parse(c) {
      const h = CPX.safe.hex(c);
      if (!h) return null;
      return {
        r: parseInt(h.slice(1, 3), 16),
        g: parseInt(h.slice(3, 5), 16),
        b: parseInt(h.slice(5, 7), 16),
        a: h.length === 9 ? parseInt(h.slice(7, 9), 16) / 255 : 1,
      };
    }

    const to2 = (v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0");

    function hex(c) {
      return "#" + to2(c.r) + to2(c.g) + to2(c.b) + (c.a != null && c.a < 1 ? to2(c.a * 255) : "");
    }

    function mix(a, b, t) {
      const x = typeof a === "string" ? parse(a) : a;
      const y = typeof b === "string" ? parse(b) : b;
      if (!x || !y) return "";
      return hex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
    }

    function luminance(c) {
      const x = typeof c === "string" ? parse(c) : c;
      if (!x) return 0;
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(x.r) + 0.7152 * f(x.g) + 0.0722 * f(x.b);
    }

    function contrast(a, b) {
      const l1 = luminance(a);
      const l2 = luminance(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    function readable(color, bg, min = 4.5) {
      const c = parse(color);
      const b = parse(bg);
      if (!c || !b) return color;
      if (contrast(c, b) >= min) return hex(c);
      const toward = luminance(b) < 0.5 ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        const m = { r: c.r + (toward.r - c.r) * mid, g: c.g + (toward.g - c.g) * mid, b: c.b + (toward.b - c.b) * mid };
        if (contrast(m, b) >= min) hi = mid;
        else lo = mid;
      }
      return hex({ r: c.r + (toward.r - c.r) * hi, g: c.g + (toward.g - c.g) * hi, b: c.b + (toward.b - c.b) * hi });
    }

    return { parse, hex, mix, luminance, contrast, readable };
  })();
}
