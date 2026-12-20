export default function mainPlayerShot(CPX) {
  CPX.playerShot = (() => {
    const log = CPX.log("shot");
    const GROUP = ".video-player__default-player .player-controls__right-control-group";

    const CLIP_PATH = "M8 9H6v2h2V9zm1 0h2v2H9V9zm5 0h-2v2h2V9z";
    const CLIP = [
      '[data-a-target="player-clip-button"]',
      'button[aria-label*="alt+x" i]',
      'button[aria-label]:has(path[d="' + CLIP_PATH + '"])',
      'button[aria-label*="клип" i]',
      'button[aria-label*="clip" i]',
    ];
    const NOTE_MS = 1800;

    CPX.i18n.add({
      ru: {
        "shot.btn": "Скриншот в буфер обмена",
        "shot.ok": "Скриншот скопирован в буфер обмена",
        "shot.file": "Буфер обмена недоступен — скриншот сохранён файлом",
        "shot.noFrame": "Скриншот не снят: видео ещё не показывается",
        "shot.fail": "Скриншот не снят",
      },
      en: {
        "shot.btn": "Screenshot to clipboard",
        "shot.ok": "Screenshot copied to clipboard",
        "shot.file": "Clipboard unavailable — screenshot saved as a file",
        "shot.noFrame": "No screenshot: the video isn't showing yet",
        "shot.fail": "Screenshot failed",
      },
    });

    const ICON =
      '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M3.5 8.6c0-.9.7-1.6 1.6-1.6h2.6l1.4-2.2h5.8l1.4 2.2h2.6c.9 0 1.6.7 1.6 1.6v9c0 .9-.7 1.6-1.6 1.6H5.1c-.9 0-1.6-.7-1.6-1.6z" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round"/>' +
      '<circle cx="12" cy="12.9" r="3.3" style="fill:none;stroke:currentColor;stroke-width:2"/></svg>';

    const B = { wrap: null, btn: null, note: null, noteT: 0, busy: false };
    const on = () => CPX.settings.get("player.shotButton") !== false;

    function canvas() {
      const p = CPX.player.get();
      const v = p && p.video;
      if (!v || !v.videoWidth || !v.videoHeight || v.readyState < 2) return null;
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      return c;
    }
    const blobOf = (c) =>
      new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob: пусто"))), "image/png"));

    function fileName() {
      const d = new Date();
      const z = (n) => String(n).padStart(2, "0");
      const who = CPX.route.login || "twitch";
      return (
        who +
        "_" +
        d.getFullYear() +
        "-" +
        z(d.getMonth() + 1) +
        "-" +
        z(d.getDate()) +
        "_" +
        z(d.getHours()) +
        "-" +
        z(d.getMinutes()) +
        "-" +
        z(d.getSeconds()) +
        ".png"
      );
    }
    function saveFile(blob) {
      const url = URL.createObjectURL(blob);
      const a = CPX.el("a", { href: url, download: fileName() });
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    async function shoot() {
      let c;
      try {
        c = canvas();
      } catch (e) {
        log.warn("кадр не снят:", e.message);
        return done("", "shot.fail");
      }
      if (!c) return done("", "shot.noFrame");
      flash();
      const blobP = blobOf(c);
      const cb = navigator.clipboard;
      if (cb && typeof cb.write === "function" && typeof window.ClipboardItem === "function") {
        try {
          await cb.write([new ClipboardItem({ "image/png": blobP })]);
          return done("clipboard", "shot.ok");
        } catch (e) {
          log.info("буфер с обещанием не принял:", e && e.message);
        }
        try {
          await cb.write([new ClipboardItem({ "image/png": await blobP })]);
          return done("clipboard", "shot.ok");
        } catch (e) {
          log.info("буфер недоступен:", e && e.message);
        }
      }
      try {
        saveFile(await blobP);
        return done("file", "shot.file");
      } catch (e) {
        log.warn("PNG не получился:", e && e.message);
        return done("", "shot.fail");
      }
    }
    function done(how, key) {
      note(CPX.t(key), !!how);
      return how;
    }

    const boxOf = () => {
      const p = CPX.player.get();
      const v = p && p.video;
      return v && (v.closest(".video-player__container") || v.parentElement);
    };
    function flash() {
      const box = boxOf();
      if (!box) return;
      const f = CPX.el("div", { class: "cpx-own cpx-shot-flash" });
      box.appendChild(f);
      f.addEventListener("animationend", () => f.remove());
      setTimeout(() => f.remove(), 1000);
    }

    function note(text, ok) {
      const box = boxOf();
      if (!box) return;
      if (!B.note) {
        B.noteIco = CPX.el("span", { class: "cpx-prn__ico", "aria-hidden": "true" });
        B.noteText = CPX.el("span", { class: "cpx-prn__t" });
        B.note = CPX.el("div", { class: "cpx-own cpx-prn cpx-shot-note cpx-mz cpx-k2 cpx-t-raised", role: "status" }, [
          B.noteIco,
          B.noteText,
        ]);
      }
      const el = B.note;
      B.noteText.textContent = text;
      B.noteIco.replaceChildren(CPX.glyph(ok ? "check" : "warning", 14));
      el.classList.toggle("cpx-prn--done", ok);
      el.classList.toggle("cpx-shot-note--err", !ok);
      if (el.parentNode !== box) {
        box.appendChild(el);
        CPX.mz.in(el);
      } else if (el._cpxMzOut) CPX.mz.in(el);
      clearTimeout(B.noteT);
      B.noteT = setTimeout(() => CPX.mz.out(el, () => el.remove()), NOTE_MS);
    }

    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };

    function clipOf(group) {
      for (const sel of CLIP)
        for (const b of group.querySelectorAll(sel)) if (!b.closest(".cpx-own")) return childOf(group, b);
      return null;
    }

    function makeButton(group) {
      const fs =
        group.querySelector('[data-a-target="player-fullscreen-button"]') ||
        [...group.querySelectorAll("button")].pop();
      const model = childOf(group, fs);
      if (!model || model.classList.contains("cpx-own")) return null;
      const wrap = model.cloneNode(true);
      const btn = wrap.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      if (!btn || !svg) return null;
      for (const a of ["data-a-target", "aria-haspopup", "aria-pressed", "aria-expanded", "title"])
        btn.removeAttribute(a);
      wrap.classList.add("cpx-own", "cpx-shot");
      btn.classList.add("cpx-shot__btn");
      btn.type = "button";
      btn.setAttribute("aria-label", CPX.t("shot.btn"));
      svg.replaceWith(CPX.el.trusted(ICON));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (B.busy) return;
        B.busy = true;
        shoot()
          .catch((err) => CPX.report("shot", err))
          .finally(() => (B.busy = false));
      });

      btn.addEventListener("dblclick", (e) => e.stopPropagation());
      btn.addEventListener("mouseenter", showTip);
      btn.addEventListener("mouseleave", hideTip);
      btn.addEventListener("focus", () => btn.matches(":focus-visible") && showTip());
      btn.addEventListener("blur", hideTip);
      B.btn = btn;
      return wrap;
    }

    function showTip() {
      if (B.btn && CPX.ui && CPX.ui.tip) CPX.ui.tip.show(B.btn, CPX.t("shot.btn"), { side: "top", delay: 150 });
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }

    function place(group) {
      group = group || document.querySelector(GROUP);
      if (!group || !on() || window.top !== window) return;
      if (!B.wrap) B.wrap = makeButton(group);
      if (!B.wrap) return;
      const was = B.wrap.isConnected;
      const clip = clipOf(group);
      if (clip) {
        if (clip.nextElementSibling !== B.wrap) clip.after(B.wrap);
      } else {
        const before =
          group.querySelector(":scope > .cpx-pr") ||
          childOf(group, group.querySelector('button[aria-label*="alt+t" i]')) ||
          childOf(group, group.querySelector('[data-a-target="player-fullscreen-button"]'));
        if (B.wrap.parentElement !== group || B.wrap.nextElementSibling !== before)
          group.insertBefore(B.wrap, before && before.parentElement === group ? before : null);
      }

      if (!was)
        CPX.dom.gone(B.wrap, () =>
          setTimeout(
            CPX.guard("shot:place", () => place()),
            50,
          ),
        );
    }

    function unplace() {
      hideTip();
      if (B.wrap) B.wrap.remove();
    }

    CPX.boot.add(
      "playerShot",
      () => {
        if (window.top !== window) return;
        CPX.dom.on(GROUP, (g) => on() && place(g));

        CPX.settings.on("general.lang", () => B.btn && B.btn.setAttribute("aria-label", CPX.t("shot.btn")));

        CPX.dom.on(CLIP.map((c) => GROUP + " " + c).join(", "), () => on() && place());
        CPX.settings.on("player.shotButton", (v) => (v ? place() : unplace()));
      },
      74,
    );

    CPX.diag.add("playerShot", () => ({ on: on(), button: !!(B.wrap && B.wrap.isConnected) }));

    const api = { shoot };

    return api;
  })();
}
