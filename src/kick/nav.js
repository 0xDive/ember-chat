export default function kickNav(CPX) {
  const ROOT_ID = "cpx-navbtn";
  const NAV = "nav.fixed.top-0";
  const S = { mo: null, group: null, off: false };

  function groupOf(nav) {
    const kids = [...nav.children].filter((c) => c.id !== ROOT_ID && c.querySelector("button, a"));
    const g = kids[kids.length - 1];
    return g && g !== nav.firstElementChild ? g : null;
  }

  function template(g) {
    return (
      [...g.querySelectorAll("button")].find(
        (b) => !b.closest("#" + ROOT_ID) && b.querySelector("svg") && !b.textContent.trim(),
      ) || null
    );
  }

  function keepFirst(root, g) {
    if (S.mo) S.mo.disconnect();
    S.group = g;
    const fix = () => {
      if (!root.isConnected || root.parentElement !== g) return;
      if (g.firstElementChild !== root) g.insertBefore(root, g.firstElementChild);
    };
    S.mo = new MutationObserver(() => CPX.safely("kick:nav:keep", fix));
    S.mo.observe(g, { childList: true });
    fix();
  }

  function visibleNav() {
    for (const n of document.querySelectorAll(NAV)) if (n.getBoundingClientRect().height > 0) return n;
    return null;
  }

  function mount() {
    if (window.top !== window || S.off) return;
    const nav = visibleNav();
    const g = nav && groupOf(nav);
    if (!g) return;
    let root = document.getElementById(ROOT_ID);
    if (root && root.parentElement === g) return keepFirst(root, g);
    if (root) root.remove();
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.className = "cpx-own cpx-navbtn cpx-knav";
    root.appendChild(CPX.settingsPanel.button(template(g)));
    g.insertBefore(root, g.firstElementChild);
    keepFirst(root, g);

    CPX.dom.gone(root, () => setTimeout(() => CPX.safely("kick:nav", mount), 0));
  }

  CPX.boot.add(
    "kick:nav",
    () => {
      if (window.top !== window) return;
      const stop = CPX.dom.on(NAV, () => CPX.safely("kick:nav", mount));

      let rt = 0;
      const onResize = () => {
        clearTimeout(rt);
        rt = setTimeout(() => CPX.safely("kick:nav", mount), 200);
      };
      window.addEventListener("resize", onResize, { passive: true });

      CPX.siteChat.on("off", () => {
        S.off = true;
        stop();
        window.removeEventListener("resize", onResize);
        clearTimeout(rt);
        if (S.mo) S.mo.disconnect();
        const r = document.getElementById(ROOT_ID);
        if (r) r.remove();
        CPX.settingsPanel.close();
      });
    },
    94,
  );

  CPX.diag.add("kickNav", () => {
    const r = document.getElementById(ROOT_ID);
    return { button: !!r, first: !!(r && r.parentElement && r.parentElement.firstElementChild === r) };
  });
}
