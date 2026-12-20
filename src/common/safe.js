export default function commonSafe(CPX) {
  CPX.safe = (() => {
    const IMG_HOSTS = [
      "jtvnw.net",
      "twitchcdn.net",
      "twitch.tv",
      "7tv.app",
      "7tv.io",
      "betterttv.net",
      "frankerfacez.com",
      "ffzap.com",
      "d3aqoihi2n8ty8.cloudfront.net",
      "giphy.com",
      "files.kick.com",
    ];

    const BAD_CHARS = /["'()\\\s<>`]/;

    function hostAllowed(host) {
      host = host.toLowerCase();
      return IMG_HOSTS.some((h) => host === h || host.endsWith("." + h));
    }

    function imgUrl(url) {
      if (typeof url !== "string" || url.length > 2048 || BAD_CHARS.test(url)) return "";
      if (url.startsWith("//")) url = "https:" + url;
      let u;
      try {
        u = new URL(url);
      } catch (_) {
        return "";
      }
      if (u.protocol !== "https:" || !hostAllowed(u.hostname)) return "";
      return u.href;
    }

    const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

    function hex(c) {
      if (typeof c !== "string") return "";
      const m = HEX_RE.exec(c.trim());
      if (!m) return "";
      let h = m[1].toLowerCase();
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return "#" + h;
    }

    function num(v, lo, hi, def) {
      const n = Number(v);
      if (!Number.isFinite(n)) return def;
      return Math.min(hi, Math.max(lo, n));
    }

    function ident(s, max = 64) {
      return String(s == null ? "" : s)
        .replace(/[^A-Za-z0-9_-]/g, "")
        .slice(0, max);
    }

    return { IMG_HOSTS, imgUrl, hex, num, ident, hostAllowed };
  })();

  if (typeof document !== "undefined") {
    CPX.el = function el(tag, attrs, children) {
      const n = document.createElement(tag);
      if (attrs) {
        for (const k in attrs) {
          const v = attrs[k];
          if (v == null || v === false) continue;
          if (k === "class") n.className = v;
          else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
          else if (k === "text") n.textContent = v;
          else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
          else if (k === "dataset" && typeof v === "object") Object.assign(n.dataset, v);
          else n.setAttribute(k, v === true ? "" : String(v));
        }
      }
      if (children != null) CPX.el.append(n, children);
      return n;
    };
    CPX.el.append = function (parent, children) {
      if (!Array.isArray(children)) children = [children];
      for (const c of children) {
        if (c == null || c === false) continue;
        parent.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
      }
      return parent;
    };

    CPX.el.trusted = function (markup) {
      const xml = '<svg xmlns="http://www.w3.org/2000/svg">' + markup + "</svg>";
      const root = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
      const icon = root.firstElementChild;
      if (root.localName !== "svg" || icon?.localName !== "svg") throw Error("Invalid Ember icon");
      return document.importNode(icon, true);
    };
  }
}
