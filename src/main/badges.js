export default function mainBadges(CPX) {
  const SRC = [
    ["ffz", "emotes.badges.ffz"],
    ["ffzap", "emotes.badges.ffzap"],
    ["bttv", "emotes.badges.bttv"],
  ];
  const RANK = new Map(SRC.map((s, i) => [s[0], i]));
  const SETTING = new Map(SRC);
  const on = (key) => CPX.settings.get(key) === true;
  const prefix = (k) => k.slice(0, k.indexOf(":"));

  const srcsetOf = (one, two, four) =>
    one + " 1x" + (two !== one ? ", " + two + " 2x" : "") + (four !== two ? ", " + four + " 4x" : "");

  function badgeImg(def, extraCls, fb) {
    const u = def && def.u;

    let one = u && CPX.safe.imgUrl(u[1]);
    if (!one) return null;
    let two = CPX.safe.imgUrl(u[2]) || one;
    let four = CPX.safe.imgUrl(u[4]) || two;
    const G = CPX.imgGate;
    let useFb = false;

    if (G && !G.allow(one, { queued: !!(CPX.imgRoute && CPX.imgRoute.handles && CPX.imgRoute.handles(one)) })) {
      if (!fb) return null;
      [one, two, four] = [fb[1], fb[2], fb[4]];
      useFb = true;
    }
    const im = document.createElement("img");
    im.className = "cpx-xb" + (extraCls ? " " + extraCls : "");
    im.alt = def.title || "";
    im.decoding = "async";
    im.draggable = false;
    im.width = 18;
    im.height = 18;
    const set = srcsetOf(one, two, four);
    const bg = CPX.safe.hex(def.color);
    if (bg) {
      im.style.backgroundColor = bg.slice(0, 7);
      im.classList.add("cpx-xb-colored");
    }

    let unwatch = null;

    const dead = (why) => {
      if (!useFb) {
        if (G && typeof why !== "string") G.fail(one);
        if (unwatch) unwatch();
        if (fb) {
          useFb = true;
          fbTip();
          im.srcset = srcsetOf(fb[1], fb[2], fb[4]);
          im.src = fb[1];
          im.addEventListener("error", () => im.remove(), { once: true });
          return;
        }
      }
      im.remove();
    };
    if (useFb || !(CPX.imgRoute && CPX.imgRoute.load(im, one, set, dead))) {
      im.srcset = set;
      im.src = one;
      im.addEventListener("error", dead, { once: true });
    }
    if (G && !useFb) unwatch = G.watch(im, one, { errors: false });
    im.__cpxBadge = { title: def.title || "", img: u[4] || u[2] || u[1] };
    if (useFb) fbTip();

    return im;

    function fbTip() {
      if (!im.__cpxBadge) return;
      im.__cpxBadge.img = fb[4].replace("-light-", "-dark-");
      im.__cpxBadge.fb = true;
    }
  }

  const ffzBad = new Set();
  function ffzRoomBadges(ctx, box) {
    if (!on("emotes.badges.ffz")) return;
    const fb = CPX.emotes.ffzBadges(ctx.channelId);
    if (!fb || (!fb.mod && !fb.vip)) return;

    for (const img of box.querySelectorAll(":scope > img.cpx-badge--tw")) {
      if (img.dataset.cpxFfz) continue;
      const set = String(img.dataset.cpxBadge || "").split("/")[0];
      const mod = set === "moderator" || set === "lead_moderator";
      const u = mod ? fb.mod : set === "vip" ? fb.vip : null;
      const one = u && CPX.safe.imgUrl(u[1]);
      if (!one || ffzBad.has(one)) continue;
      const two = CPX.safe.imgUrl(u[2]) || one;
      const four = CPX.safe.imgUrl(u[4]) || two;
      const tw = { src: img.getAttribute("src"), srcset: img.getAttribute("srcset") };
      img._cpxBack = () => {
        ffzBad.add(one);
        img.dataset.cpxFfz = "x";
        img.style.backgroundColor = "";
        img.classList.remove("cpx-xb-colored");
        if (tw.srcset) img.srcset = tw.srcset;
        else img.removeAttribute("srcset");
        img.src = tw.src;
      };
      img.dataset.cpxFfz = "1";
      img.srcset = one + " 1x" + (two !== one ? ", " + two + " 2x" : "") + (four !== two ? ", " + four + " 4x" : "");
      img.src = one;
      if (mod) {
        img.style.backgroundColor = "#34ae0a";
        img.classList.add("cpx-xb-colored");
      }
    }
  }

  function decorate(ctx) {
    const box = ctx && ctx.el && ctx.el.badges;
    if (!box) return;
    for (const old of box.querySelectorAll(":scope > .cpx-xb")) old.remove();
    CPX.safely("badges:ffz-room", () => ffzRoomBadges(ctx, box));
    const u = ctx.user;
    if (!u || !u.id) return;
    const add = [];
    const c = CPX.cosm.user(u.id, ctx.channelId);
    if (c) {
      const keys = (c.x || []).filter((k) => {
        const s = SETTING.get(prefix(k));
        return s && on(s);
      });
      keys.sort((a, b) => RANK.get(prefix(a)) - RANK.get(prefix(b)));
      for (const k of keys) add.push(badgeImg(CPX.cosm.xdef(k)));
      if (c.b && CPX.settings.get("emotes.badges.stv") !== false) {
        const d = CPX.cosm.badge7(c.b);
        if (d) add.push(badgeImg(d));
      }
    }
    for (const im of add) if (im) box.appendChild(im);
  }

  CPX.line.addDecorator({ name: "badges", order: 20, fn: decorate });

  CPX.tip.register(".cpx-xb", (el) => {
    const b = el.__cpxBadge;
    if (!b) return null;
    return { img: b.img, w: 72, h: 72, title: b.title, lines: b.lines };
  });

  CPX.settings.onAny((ch) => {
    if (Object.keys(ch).some((k) => k.startsWith("emotes.badges."))) CPX.line.refresh({});
  });
}
