export default function mainPlayerPip(CPX) {
  CPX.playerPip = (() => {
    const log = CPX.log("pip");
    const GROUP = ".video-player__default-player .player-controls__right-control-group";
    const FOREIGN = '#bttv-picture-in-picture, [data-a-target="ffz-player-pip-button"]';

    CPX.i18n.add({
      ru: {
        "pip.btn": "Картинка в картинке",
        "pip.off": "Вернуть видео в плеер",
        "pip.noVideo": "Картинка в картинке: видео ещё не показывается",
        "pip.fail": "Картинка в картинке не открылась: {why}",
      },
      en: {
        "pip.btn": "Picture in picture",
        "pip.off": "Back to the player",
        "pip.noVideo": "Picture in picture: the video isn't showing yet",
        "pip.fail": "Picture in picture didn't open: {why}",
      },
    });

    const ICON =
      '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<rect x="3" y="5" width="18" height="14" rx="1.6" style="fill:none;stroke:currentColor;stroke-width:2"/>' +
      '<rect x="11.5" y="11" width="7" height="5.5" rx=".8" style="fill:currentColor"/></svg>';

    const B = { wrap: null, btn: null };
    const can = () =>
      document.pictureInPictureEnabled === true &&
      typeof HTMLVideoElement.prototype.requestPictureInPicture === "function";
    const on = () => CPX.settings.get("player.pipButton") !== false;
    const video = () => {
      const p = CPX.player.get();
      return (p && p.video) || null;
    };
    const active = () => {
      const v = video();
      return !!v && document.pictureInPictureElement === v;
    };
    const toast = (text) => CPX.ui && CPX.ui.toast && CPX.ui.toast({ text, kind: "error" });

    async function toggle() {
      const v = video();
      if (v && document.pictureInPictureElement === v) {
        await document.exitPictureInPicture();
        return "off";
      }
      if (!v || v.readyState < 1 || !v.videoWidth) {
        toast(CPX.t("pip.noVideo"));
        return "";
      }
      try {
        await v.requestPictureInPicture();
        return "on";
      } catch (e) {
        log.info("окно не открылось:", e && e.message);
        toast(CPX.t("pip.fail", { why: String((e && e.message) || e).slice(0, 160) }));
        return "";
      }
    }

    function changed(e) {
      if (e.type === "enterpictureinpicture" && e.target === video() && document.fullscreenElement)
        document.exitFullscreen().catch(() => {});
      sync();
    }
    function sync() {
      if (!B.btn) return;
      const a = active();
      B.btn.setAttribute("aria-label", CPX.t(a ? "pip.off" : "pip.btn"));
      B.btn.setAttribute("aria-pressed", a ? "true" : "false");
    }

    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };
    const fsOf = (group) => childOf(group, group.querySelector('[data-a-target="player-fullscreen-button"]'));

    function makeButton(group) {
      const model = fsOf(group) || childOf(group, [...group.querySelectorAll("button")].pop());
      if (!model || model.classList.contains("cpx-own")) return null;
      const wrap = model.cloneNode(true);
      const btn = wrap.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      if (!btn || !svg) return null;
      for (const a of ["data-a-target", "aria-haspopup", "aria-expanded", "title"]) btn.removeAttribute(a);
      wrap.classList.add("cpx-own", "cpx-pip");
      btn.classList.add("cpx-pip__btn");
      btn.type = "button";
      svg.replaceWith(CPX.el.trusted(ICON));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        hideTip();
        toggle().catch((err) => CPX.report("pip", err));
      });

      btn.addEventListener("dblclick", (e) => e.stopPropagation());
      btn.addEventListener("mouseenter", showTip);
      btn.addEventListener("mouseleave", hideTip);
      btn.addEventListener("focus", () => btn.matches(":focus-visible") && showTip());
      btn.addEventListener("blur", hideTip);
      B.btn = btn;
      sync();
      return wrap;
    }

    function showTip() {
      if (B.btn && CPX.ui && CPX.ui.tip)
        CPX.ui.tip.show(B.btn, B.btn.getAttribute("aria-label"), { side: "top", delay: 150 });
    }
    function hideTip() {
      if (CPX.ui && CPX.ui.tip) CPX.ui.tip.hide();
    }

    function place(group) {
      group = group || document.querySelector(GROUP);
      if (!group || !on() || !can() || window.top !== window) return;

      if (group.querySelector(FOREIGN)) return unplace();
      if (!B.wrap) B.wrap = makeButton(group);
      if (!B.wrap) return;
      const was = B.wrap.isConnected;
      const before = fsOf(group);
      if (B.wrap.parentElement !== group || B.wrap.nextElementSibling !== before)
        group.insertBefore(B.wrap, before && before.parentElement === group ? before : null);
      sync();

      if (!was)
        CPX.dom.gone(B.wrap, () =>
          setTimeout(
            CPX.guard("pip:place", () => place()),
            50,
          ),
        );
    }

    function unplace() {
      hideTip();
      if (B.wrap) B.wrap.remove();
    }

    CPX.boot.add(
      "playerPip",
      () => {
        if (window.top !== window || !can()) return;
        CPX.dom.on(GROUP, (g) => on() && place(g));

        CPX.dom.on(GROUP + " " + FOREIGN.split(", ").join(", " + GROUP + " "), () => unplace());
        document.addEventListener("enterpictureinpicture", changed, true);
        document.addEventListener("leavepictureinpicture", changed, true);
        CPX.settings.on("general.lang", sync);
        CPX.settings.on("player.pipButton", (v) => (v ? place() : unplace()));
      },
      74,
    );

    CPX.diag.add("playerPip", () => ({
      can: can(),
      on: on(),
      button: !!(B.wrap && B.wrap.isConnected),
      active: active(),
    }));

    const api = { toggle };

    return api;
  })();
}
