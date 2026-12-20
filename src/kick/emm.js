export default function kickEmm(CPX) {
  const CLS = "cpx-kemm";
  const LOGO =
    '<svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true"><path fill="#ff905b" d="M32 2C35 15 18 20 21 32c-4-2-6-6-6-10C3 35 6 46 13 52L9 62l15-4C43 65 62 49 56 31c-2-6-5-10-10-13 2 6 0 11-2 12C46 18 40 8 32 2Z"/><path fill="#351e19" d="M34 28c0 8-11 11-11 18a10 10 0 0 0 20 0c0-7-5-14-9-18Z"/><path fill="#ffe1a3" d="M34 40c-1 4-6 7-6 11a5 5 0 0 0 10 0c0-4-1-7-4-11Z"/></svg>';
  const S = { off: false };
  const menuOn = () => CPX.settings.get("input.menu") !== false;

  function kickBtn(wrap) {
    const all = [...wrap.querySelectorAll(":scope > button")].filter((b) => !b.classList.contains(CLS));
    return all[all.length - 1] || null;
  }

  function mount(wrap) {
    if (S.off || !wrap.isConnected) return;
    const k = kickBtn(wrap);
    if (!k) return;
    let b = wrap.querySelector(":scope > ." + CLS);
    if (b && b.nextElementSibling === k) return;
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = k.className + " cpx-own " + CLS;
      b.setAttribute("aria-label", CPX.t("kick.emm"));
      b.setAttribute("aria-haspopup", "dialog");
      b.appendChild(CPX.el.trusted(LOGO));
      b.addEventListener("mouseenter", () =>
        CPX.safely("kick:emm:tip", () => CPX.ui.tip.show(b, CPX.t("kick.emm"), { side: "top" })),
      );
      b.addEventListener("mouseleave", () => CPX.ui.tip.hide());
    }
    b.hidden = !menuOn();
    wrap.insertBefore(b, k);
  }

  CPX.i18n.add({
    ru: { "kick.emm": "Смайлики Ember (7TV)" },
    en: { "kick.emm": "Ember emotes (7TV)" },
  });

  CPX.boot.add(
    "kick:emm",
    () => {
      if (window.top !== window) return;
      const stop = CPX.dom.on("#chat-input-wrapper", (w) => {
        CPX.safely("kick:emm", () => mount(w));

        const mo = new MutationObserver(() => CPX.safely("kick:emm", () => mount(w)));
        mo.observe(w, { childList: true });
        CPX.dom.gone(w, () => mo.disconnect());
      });
      CPX.settings.on("input.menu", () => {
        for (const b of document.querySelectorAll("." + CLS)) b.hidden = !menuOn();
      });
      CPX.siteChat.on("off", () => {
        S.off = true;
        stop();
        for (const b of document.querySelectorAll("." + CLS)) b.remove();
        if (CPX.emoteMenu && CPX.emoteMenu.close) CPX.emoteMenu.close("off");
      });
    },
    79,
  );
}
