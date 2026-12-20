export default function mainModShield(CPX) {
  const SHIELD_D = "M19.004 4.867";
  const SHIELD_ARIA = /защитн|shield mode/i;

  function nativeButton() {
    const row = document.querySelector(".chat-input__buttons-container");
    if (!row) return null;
    for (const b of row.querySelectorAll("button")) {
      const p = b.querySelector("svg path");
      if (
        (p && String(p.getAttribute("d") || "").startsWith(SHIELD_D)) ||
        SHIELD_ARIA.test(b.getAttribute("aria-label") || "")
      )
        return b;
    }
    return null;
  }

  function templateRow(bal) {
    return (
      bal.querySelector('[data-test-selector="recent-raids-button"]') ||
      [...bal.querySelectorAll("button.tw-interactable")].find(
        (b) => b.children.length === 1 && b.firstElementChild.children.length === 2 && b.querySelector("svg"),
      )
    );
  }

  function ensureItem(bal) {
    if (!bal.isConnected || bal.querySelector(".cpx-shield-item")) return;
    const nb = nativeButton();
    const tpl = nb && templateRow(bal);
    if (!tpl) return;
    const item = tpl.cloneNode(true);
    item.classList.add("cpx-shield-item");
    item.removeAttribute("data-test-selector");
    item.removeAttribute("data-a-target");
    const label = item.firstElementChild.firstElementChild;
    label.textContent = nb.getAttribute("aria-label") || "";

    const svg = item.querySelector("svg");
    const nsvg = nb.querySelector("svg");
    if (svg && nsvg) svg.replaceWith(nsvg.cloneNode(true));
    item.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const b = nativeButton();
      if (!b) return;

      const gear = document.querySelector('[data-a-target="chat-settings"]');
      if (gear) gear.click();
      setTimeout(() => b.click(), 0);
    });
    tpl.parentElement.insertBefore(item, tpl);
  }

  CPX.boot.add(
    "mod:shield",
    () => {
      CPX.dom.on('[data-a-target="chat-settings-balloon"]', (bal) => {
        ensureItem(bal);

        let queued = false;
        const mo = new MutationObserver(() => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => {
            queued = false;
            CPX.safely("mod:shield", () => ensureItem(bal));
          });
        });
        mo.observe(bal, { childList: true, subtree: true });
        CPX.dom.gone(bal, () => mo.disconnect());
      });
    },
    86,
  );
}
