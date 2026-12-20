export default function mainEmoteTooltip(CPX) {
  CPX.tip = (() => {
    CPX.i18n.add({
      ru: {
        "tip.emote.twitch": "Смайлик Twitch",
        "tip.emote.kick": "Смайлик Kick",
        "tip.emote.7tv.channel": "Смайлик 7TV канала",
        "tip.emote.7tv.global": "Глобальный смайлик 7TV",
        "tip.emote.7tv.personal": "Личный смайлик 7TV",
        "tip.emote.bttv.channel": "Смайлик BetterTTV канала",
        "tip.emote.bttv.shared": "Общий смайлик BetterTTV",
        "tip.emote.bttv.global": "Глобальный смайлик BetterTTV",
        "tip.emote.ffz.channel": "Смайлик FFZ канала",
        "tip.emote.ffz.global": "Глобальный смайлик FFZ",
        "tip.by": "Автор: {name}",
        "tip.alias": "Другое имя: {name}",
        "tip.deleted": "<удалён>",
        "tip.open": "Открыть на {site}",
      },
      en: {
        "tip.emote.twitch": "Twitch Emote",
        "tip.emote.kick": "Kick Emote",
        "tip.emote.7tv.channel": "Channel 7TV Emote",
        "tip.emote.7tv.global": "Global 7TV Emote",
        "tip.emote.7tv.personal": "Personal 7TV Emote",
        "tip.emote.bttv.channel": "Channel BetterTTV Emote",
        "tip.emote.bttv.shared": "Shared BetterTTV Emote",
        "tip.emote.bttv.global": "Global BetterTTV Emote",
        "tip.emote.ffz.channel": "Channel FFZ Emote",
        "tip.emote.ffz.global": "Global FFZ Emote",
        "tip.by": "By: {name}",
        "tip.alias": "Alias of {name}",
        "tip.deleted": "<deleted>",
        "tip.open": "Open on {site}",
      },
    });

    const hosts = [];
    let box = null;
    let cur = null;
    let showT = 0;

    let body = null;
    let tail = null;
    let shown = false;

    const tipRoot = () =>
      document.fullscreenElement || document.webkitFullscreenElement || document.body || document.documentElement;
    function ensureBox() {
      if (box && box.parentNode === tipRoot()) return box;
      if (!box) {
        box = CPX.el("div", { class: "cpx-own cpx-etip cpx-mz cpx-k1 cpx-t-tip", role: "tooltip" });
        body = CPX.el("div", { class: "cpx-etip-body", style: { display: "contents" } });
        tail = CPX.el("i", { class: "cpx-mz-tail", "aria-hidden": "true" });
        box.append(body, tail);
      }
      tipRoot().appendChild(box);
      return box;
    }

    let muted = null;
    function onDown(e) {
      muted = cur;
      hide();

      downAt = { x: e.clientX, y: e.clientY };
      const t = e.target;
      if (card.el && !(t instanceof Node && (card.box.contains(t) || card.el.contains(t)))) closeCard();
    }

    function hide() {
      clearTimeout(showT);
      showT = 0;
      cur = null;
      if (!box || !shown) return;
      shown = false;
      const b = box;
      CPX.mz.out(b, () => !shown && b.classList.remove("cpx-etip-on"));
    }

    const imgSrc = (u) => CPX.safe.imgUrl(u);

    function fill(to, d) {
      to.textContent = "";
      if (d.img) {
        const pic = CPX.el("span", { class: "cpx-etip-pic" });
        const add = (u, cls, sized) => {
          const src = imgSrc(u);
          if (!src) return;
          const im = CPX.el("img", { class: cls, src, alt: "", decoding: "async" });
          if (sized && d.w && d.h) {
            im.width = d.w;
            im.height = d.h;
          } else if (d.h) im.style.maxHeight = d.h + "px";
          pic.appendChild(im);
        };
        add(d.img, "cpx-etip-img", true);
        for (const u of d.layers || []) add(u, "cpx-etip-img cpx-etip-layer", false);
        to.appendChild(pic);
      }
      if (d.title) to.appendChild(CPX.el("div", { class: "cpx-etip-title", text: d.title }));
      for (const line of d.lines || []) if (line) to.appendChild(CPX.el("div", { class: "cpx-etip-line", text: line }));
      if (d.rows) {
        const list = CPX.el("div", { class: "cpx-etip-rows" });
        for (const w of d.rows) {
          const src = imgSrc(w.img);
          list.appendChild(
            CPX.el("div", { class: "cpx-etip-row" }, [
              src
                ? CPX.el("img", { class: "cpx-etip-row__pic", src, alt: "", decoding: "async" })
                : CPX.el("span", { class: "cpx-etip-row__pic" }),
              CPX.el("div", { class: "cpx-etip-row__t" }, [
                CPX.el("div", { class: "cpx-etip-row__n", text: w.name }),
                CPX.el("div", { class: "cpx-etip-row__s", text: w.sub }),
              ]),
              w.link ? goLink(w.link, false) : null,
            ]),
          );
        }
        to.appendChild(list);
      }
      if (d.fx) to.appendChild(CPX.el("div", { class: "cpx-etip-fx", text: d.fx }));
      if (d.mono) to.appendChild(CPX.el("div", { class: "cpx-etip-mono cpx-mz cpx-k1 cpx-t-well", text: d.mono }));
      if (d.go) to.appendChild(goLink(d.go, true));
    }

    function build(d) {
      const b = ensureBox();
      fill(body, d);
      return b;
    }

    function place(el, b) {
      b = b || box;
      if (!b || !el.isConnected) return b === box ? hide() : closeCard();
      const r = el.getBoundingClientRect();
      const tw = b.offsetWidth;
      const th = b.offsetHeight;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      let top = r.top - th - 9;
      let side = "top";
      if (top < 4) {
        top = r.bottom + 9;
        side = "bottom";
      }
      let left = r.left + r.width / 2 - tw / 2;
      left = Math.max(4, Math.min(left, vw - tw - 4));
      b.style.transform = "translate(" + Math.round(left) + "px," + Math.round(top) + "px)";
      b.dataset.side = side;

      const tx = Math.max(6, Math.min(tw - 18, r.left + r.width / 2 - left - 6));
      b.style.setProperty("--cpx-tail-x", Math.round(tx) + "px");
    }

    function show(el, d) {
      build(d);
      box.style.transform = "translate(-9999px,-9999px)";
      box.classList.add("cpx-etip-on");
      place(el);

      if (!shown) {
        shown = true;
        CPX.mz.in(box);
      }

      for (const im of box.querySelectorAll("img"))
        if (!im.complete) im.addEventListener("load", () => cur === el && place(el), { once: true });
    }

    function onOver(e) {
      const t = e.target;
      if (!t || !t.closest) return;
      for (const h of hosts) {
        const el = t.closest(h.sel);
        if (!el) continue;
        if (el === cur || el === muted || el === card.el) return;
        clearTimeout(showT);
        cur = el;
        showT = setTimeout(() => {
          if (cur !== el) return;
          const d = CPX.safely("tip:" + h.sel, () => h.fn(el));
          if (d) show(el, d);
          else hide();
        }, 80);
        return;
      }
    }

    let lastT = null;
    function onMove(e) {
      if (e.target === lastT) return;
      lastT = e.target;
      onOver(e);
    }

    function onOut(e) {
      const to = e.relatedTarget;
      if (!to) lastT = null;
      if (muted && !(to && muted.contains(to))) muted = null;
      if (!cur) return;
      if (to && cur.contains(to)) return;
      hide();
    }

    let moveQueued = false;
    function follow() {
      if (card.el) followCard();
      if (!cur || moveQueued || !box || !shown) return;
      moveQueued = true;
      requestAnimationFrame(() => {
        moveQueued = false;
        if (!cur) return;
        const r = cur.getBoundingClientRect();
        if (!cur.isConnected || r.bottom < 0 || r.top > window.innerHeight || !r.width) return hide();
        place(cur);
      });
    }

    function syncFullscreen() {
      lastT = muted = null;
      hide();
      closeCard(true);
      if (box) box.remove();
    }
    function start() {
      document.addEventListener("fullscreenchange", syncFullscreen);
      document.addEventListener("webkitfullscreenchange", syncFullscreen);
      document.addEventListener("mousemove", onMove, { capture: true, passive: true });
      document.addEventListener("mouseout", onOut, true);

      document.addEventListener("wheel", hide, { capture: true, passive: true });

      document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
      document.addEventListener("scroll", follow, { capture: true, passive: true });
      window.addEventListener("blur", hide);
      document.addEventListener("click", onClick, true);

      window.addEventListener(
        "keydown",
        (e) => e.key === "Escape" && card.el && (closeCard(), e.stopPropagation()),
        true,
      );

      window.addEventListener("blur", closeCard);
    }

    function kindLine(tok) {
      if (tok.provider === "twitch" || tok.provider === "kick") return CPX.t("tip.emote." + tok.provider);
      if (tok.provider === "bttv" && tok.scope === "channel" && tok.ownerName) return CPX.t("tip.emote.bttv.shared");
      return CPX.t("tip.emote." + tok.provider + "." + (tok.scope || "global"));
    }

    function bigSize(tok) {
      const s = CPX.emoteRender.sizeOf(tok);
      if (!s.w || !s.h) return { w: 0, h: 0 };

      const k = Math.min(3, 112 / s.h, 336 / s.w);
      return { w: Math.round(s.w * k), h: Math.round(s.h * k) };
    }

    function ownerOf(tok) {
      if (tok.provider === "twitch" || tok.provider === "kick") return "";

      if (!tok.ownerName && tok.provider === "bttv" && tok.scope === "channel")
        return (CPX.chat.state && CPX.chat.state.displayName) || "";

      if (!tok.ownerName && tok.provider === "7tv") return CPX.t("tip.deleted");
      return tok.ownerName || "";
    }

    function emoteTip(el) {
      const tok = el.__cpxEmote;
      if (!tok) return null;
      const u = tok.urls || {};
      const size = bigSize(tok);
      const names = [tok.name].concat((tok.zw || []).map((z) => z.name));
      const lines = [kindLine(tok)];
      if (tok.baseName && tok.baseName !== tok.name) lines.push(CPX.t("tip.alias", { name: tok.baseName }));
      const owner = ownerOf(tok);
      if (owner) lines.push(CPX.t("tip.by", { name: owner }));
      let mono = "";
      let fx = "";
      if (tok.fx && tok.fx.length) {
        const names = CPX.fx.titles(tok.fx);
        if (names.length && names.length <= 3) fx = names.join(" · ");
        mono = CPX.fx.recipe(tok.fx, tok.name);
      }
      for (const z of tok.zw || []) lines.push(z.name + " — " + kindLine(z));
      return {
        img: u[4] || u[2] || u[1],
        w: size.w,
        h: size.h,
        layers: (tok.zw || []).map((z) => (z.urls && (z.urls[4] || z.urls[1])) || "").filter(Boolean),
        title: names.join(" + "),
        lines,
        fx,
        mono,
      };
    }

    const SITES = {
      "7tv": { name: "7TV", url: "https://7tv.app/emotes/" },
      bttv: { name: "BetterTTV", url: "https://betterttv.com/emotes/" },
      ffz: { name: "FFZ", url: "https://www.frankerfacez.com/emoticon/" },
    };
    const DRAG_PX = 5;
    const card = { box: null, body: null, el: null, timer: 0 };
    let downAt = null;
    let cardQueued = false;

    function linkOf(tok) {
      const s = tok && SITES[tok.provider];
      const id = s ? String(tok.id || "") : "";
      return s && /^[A-Za-z0-9]{1,40}$/.test(id) ? { href: s.url + id, site: s.name } : null;
    }

    function goLink(link, withLabel) {
      const label = CPX.t("tip.open", { site: link.site });
      return CPX.el(
        "a",
        {
          class: "cpx-etip-go cpx-mz cpx-mzb cpx-k1 cpx-t-raised" + (withLabel ? "" : " cpx-etip-go--icon"),
          href: link.href,
          target: "_blank",
          rel: "noopener noreferrer",
          title: withLabel ? null : label,
          "aria-label": label,
        },
        [CPX.glyph("external", 14), withLabel ? CPX.el("span", { text: label }) : null],
      );
    }

    function cardTip(el) {
      const tok = el.__cpxEmote;
      if (!tok) return null;
      const seen = new Set();
      const all = [tok].concat(tok.zw || []).filter((t) => {
        const k = t.provider + ":" + (t.id || t.name);
        return !seen.has(k) && seen.add(k);
      });
      if (!all.some(linkOf)) return null;
      const d = emoteTip(el);
      if (all.length === 1) return Object.assign(d, { go: linkOf(tok) });
      const sub = (t) => {
        const o = ownerOf(t);
        const a = t.baseName && t.baseName !== t.name ? CPX.t("tip.alias", { name: t.baseName }) : "";
        return [kindLine(t), o, a].filter(Boolean).join(" · ");
      };
      const rows = all.map((t) => ({
        img: (t.urls && (t.urls[2] || t.urls[1])) || "",
        name: t.name,
        sub: sub(t),
        link: linkOf(t),
      }));
      return { img: d.img, w: d.w, h: d.h, layers: d.layers, rows, fx: d.fx, mono: d.mono };
    }

    function openCard(el, d) {
      closeCard(true);
      if (!card.box) {
        card.box = CPX.el("div", {
          class: "cpx-own cpx-etip cpx-etip--card cpx-etip-on cpx-mz cpx-k1 cpx-t-tip",
          role: "dialog",
        });
        card.body = CPX.el("div", { class: "cpx-etip-body", style: { display: "contents" } });
        card.box.append(card.body, CPX.el("i", { class: "cpx-mz-tail", "aria-hidden": "true" }));
      }
      fill(card.body, d);
      card.box.setAttribute("aria-label", (el.__cpxEmote && el.__cpxEmote.name) || "");
      card.box.style.transform = "translate(-9999px,-9999px)";
      tipRoot().appendChild(card.box);
      card.el = el;
      place(el, card.box);
      CPX.mz.in(card.box);
      for (const im of card.box.querySelectorAll("img"))
        if (!im.complete) im.addEventListener("load", () => card.el === el && place(el, card.box), { once: true });

      card.timer = setInterval(followCard, 250);
    }

    function closeCard(now) {
      clearInterval(card.timer);
      card.timer = 0;
      if (!card.el) return;
      card.el = null;
      const b = card.box;
      if (now === true) b.remove();
      else CPX.mz.out(b, () => !card.el && b.remove());
    }

    function followCard() {
      if (!card.el || cardQueued) return;
      cardQueued = true;
      requestAnimationFrame(() => {
        cardQueued = false;
        const el = card.el;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!el.isConnected || r.bottom < 0 || r.top > window.innerHeight || !r.width) return closeCard();
        place(el, card.box);
      });
    }

    function onClick(e) {
      if (e.button !== 0 || !(e.target instanceof Element)) return;
      const t = e.target;
      if (card.box && card.box.contains(t)) {
        if (t.closest(".cpx-etip-go")) setTimeout(closeCard, 0);
        return;
      }
      const el = t.closest(".cpx-em");
      if (!el || !el.__cpxEmote) return;
      if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > DRAG_PX) return;
      if (el === card.el) {
        closeCard();
        e.stopPropagation();
        return;
      }
      const d = CPX.safely("tip:card", () => cardTip(el));
      if (!d) return;

      e.stopPropagation();
      e.preventDefault();
      openCard(el, d);
    }

    const api = {
      register(sel, fn) {
        hosts.push({ sel, fn });
      },
      hide,
    };

    api.register(".cpx-em", emoteTip);
    CPX.boot.add("tip", start, 58);
    return api;
  })();
}
