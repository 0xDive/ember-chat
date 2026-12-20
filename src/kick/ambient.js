export default function kickAmbient(CPX) {
  CPX.ambientSite = (() => {
    const VIDEO = "#injected-embedded-channel-player-video video";
    const shown = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    return {
      name: "kick",
      when() {
        let v = null;
        for (const x of document.querySelectorAll(VIDEO)) if (shown(x)) v = x;
        if (!v) return null;
        const main = v.closest("main");
        return { video: v, full: !!(main && main.querySelector("#channel-content")), mod: false };
      },
      isDark: () => true,
      theatre: () => !!document.querySelector('[data-theatre="true"]'),
      player(v) {
        const fs = document.fullscreenElement;
        if (fs && fs !== v && fs.contains(v)) return fs;
        const p = v.closest("#injected-channel-player");
        return (p && p.parentElement) || p;
      },
      page(v) {
        const main = v.closest("main");
        if (!main) return null;
        let w = main.querySelector(":scope > .cpx-kamb-page");
        if (!w) {
          w = document.createElement("div");
          w.className = "cpx-own cpx-kamb-page";
          w.setAttribute("aria-hidden", "true");
          main.insertBefore(w, main.firstChild);
        }
        return w;
      },
      column() {
        const root = CPX.chat.root();
        const box = root && (root.id === "chatroom-messages" ? root : root.querySelector("#chatroom-messages"));
        return (box && box.parentElement) || null;
      },
      room: () => null,
      panels: "nav.fixed.top-0, #sidebar-wrapper",
      b: true,
      dAlways: false,
      extras: false,
    };
  })();
}
