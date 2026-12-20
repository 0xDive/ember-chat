export default function mainUiInput(CPX) {
  const ui = CPX.ui;
  const U = ui._;
  const ROW = 'div[data-test-selector="chat-input-buttons-container"]';
  const specs = new Map();
  let host = null;
  let bar = null;
  let row = null;
  let rowMo = null;
  let rowRo = null;
  let roSeen = new WeakSet();
  let collapsed = false;
  let raf = 0;
  let watching = false;
  let seq = 0;

  function schedule() {
    if (!raf) raf = requestAnimationFrame(remount);
  }

  function ensureHost() {
    if (host) return;
    host = document.createElement("cpx-ib");
    host.className = "cpx-own";
    host.setAttribute("style", "display:flex;align-items:center;flex:none;margin:0;padding:0;border:0;");
    const shadow = host.attachShadow({ mode: "closed" });
    bar = CPX.el("div", { class: "cpx-ibar" });
    bar.hidden = !U.styled();
    shadow.appendChild(bar);
    U.track(shadow, bar, false);
    U.adopt(shadow, bar);
    U.whenStyled(() => (bar.hidden = false));
  }

  function visibleSpecs() {
    const out = [];
    for (const s of specs.values()) {
      const v = typeof s.visible === "function" ? CPX.safely("ui:inputButton:visible", s.visible) : true;
      if (v) out.push(s);
    }
    return out.sort((a, b) => a.order - b.order || a.seq - b.seq);
  }

  function inRow(p) {
    const cs = getComputedStyle(p);
    if (!/flex/.test(cs.display) || /column/.test(cs.flexDirection)) return false;
    let n = 0;
    for (const c of p.children) {
      if (c === host) continue;
      const ccs = getComputedStyle(c);
      if (ccs.display !== "none" && ccs.position !== "absolute" && ccs.position !== "fixed") n++;
    }
    return n > 1;
  }
  function slotIn(r) {
    const anchor =
      r.querySelector('button[data-a-target="chat-settings"]') ||
      r.querySelector('button[data-a-target="chat-send-button"]');
    if (!anchor) return { parent: r, before: null };
    let slot = anchor;
    while (slot.parentElement && slot.parentElement !== r && !inRow(slot.parentElement)) slot = slot.parentElement;
    return { parent: slot.parentElement || r, before: slot };
  }

  const remount = CPX.guard("ui:inputButtons", () => {
    raf = 0;
    const r = document.querySelector(ROW);
    if (r !== row) {
      if (rowMo) rowMo.disconnect();
      rowMo = null;
      if (rowRo) rowRo.disconnect();
      rowRo = null;
      row = r;
      if (row) {
        rowMo = new MutationObserver(schedule);
        rowMo.observe(row, { childList: true, subtree: true });

        rowRo = new ResizeObserver(schedule);
        rowRo.observe(row);
        roSeen = new WeakSet();
      }
    }

    if (row && rowRo) {
      for (const c of row.children) {
        if (c === host || roSeen.has(c)) continue;
        roSeen.add(c);
        rowRo.observe(c);
      }
    }
    const all = visibleSpecs();
    const vis = collapsed ? all.filter((s) => !s.menu) : all;
    if (!row || !vis.length) {
      if (host && host.parentNode) host.remove();

      if (row && collapsed) fit(row, all);
      return;
    }
    ensureHost();
    vis.forEach((s, i) => {
      const cur = bar.children[i];
      if (cur !== s.el) bar.insertBefore(s.el, cur || null);
    });
    while (bar.children.length > vis.length) bar.lastElementChild.remove();
    const { parent, before } = slotIn(row);
    if (host.parentNode !== parent || host.nextSibling !== before) parent.insertBefore(host, before);
    fit(row, all);
  });

  const GAP = 4;
  function used(r) {
    let w = 0;
    let n = 0;
    for (const c of r.children) {
      const cs = getComputedStyle(c);
      if (cs.display === "none" || cs.position === "absolute" || cs.position === "fixed") continue;
      w += c.getBoundingClientRect().width;
      n++;
    }
    return w + Math.max(0, n - 1) * GAP;
  }
  function fit(r, all) {
    const menu = all.filter((s) => s.menu);
    if (!menu.length) {
      collapsed = false;
      return;
    }
    const cs = getComputedStyle(r);
    const avail = r.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const w = used(r);
    if (!collapsed && w > avail + 0.5) {
      collapsed = true;
      for (const s of menu) s.el.remove();
    } else if (collapsed && w + menu.length * BTN_W <= avail - 0.5) {
      collapsed = false;
      schedule();
    }
  }
  const BTN_W = 34;

  function templateRow(bal) {
    return (
      bal.querySelector('[data-test-selector="recent-raids-button"]') ||
      [...bal.querySelectorAll("button.tw-interactable")].find(
        (b) => b.children.length === 1 && b.firstElementChild.children.length === 2 && b.querySelector("svg"),
      )
    );
  }
  function ensureMenu(bal) {
    if (!bal.isConnected) return;
    for (const it of bal.querySelectorAll(".cpx-gear-item"))
      if (!collapsed || !specs.has(it.dataset.cpxId)) it.remove();
    if (!collapsed) return;
    const tpl = templateRow(bal);
    if (!tpl) return;
    for (const s of visibleSpecs()) {
      if (!s.menu || bal.querySelector('.cpx-gear-item[data-cpx-id="' + s.id + '"]')) continue;
      const item = tpl.cloneNode(true);
      item.classList.add("cpx-gear-item");
      item.dataset.cpxId = s.id;
      item.removeAttribute("data-test-selector");
      item.removeAttribute("data-a-target");
      const label = item.firstElementChild.firstElementChild;
      label.textContent = typeof s.menu.label === "function" ? s.menu.label() : String(s.menu.label || "");
      const svg = item.querySelector("svg");
      const ico = ui.icon(s.menu.icon || s.icon || "dots", 20, "line");
      ico.style.color = "#b8a7f0";
      if (svg) svg.replaceWith(ico);
      item.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const gear = document.querySelector('button[data-a-target="chat-settings"]');
        if (gear) gear.click();
        setTimeout(() => s.click && s.click(e, gear || s.el), 0);
      });
      tpl.parentElement.insertBefore(item, tpl);
    }
  }
  function watchGear() {
    CPX.dom.on('[data-a-target="chat-settings-balloon"]', (bal) => {
      CPX.safely("ui:gearMenu", () => ensureMenu(bal));

      let queued = false;
      const mo = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          CPX.safely("ui:gearMenu", () => ensureMenu(bal));
        });
      });
      mo.observe(bal, { childList: true, subtree: true });
      CPX.dom.gone(bal, () => mo.disconnect());
    });
  }

  function watch() {
    if (watching) return;
    watching = true;
    CPX.dom.on(ROW, schedule);
    watchGear();
    for (const name of ["attach", "change", "detach"]) CPX.chat.on(name, schedule);
    CPX.route.on(schedule);
  }

  ui.inputButton = function (o) {
    o = o || {};
    const id = String(o.id || "cpx-ib-" + (seq + 1));
    const old = specs.get(id);
    if (old) old.el.remove();
    const el = CPX.el("button", { type: "button", class: "cpx-ib" + (o.accent ? " cpx-ib--accent" : "") });
    let icon = ui.icon(o.icon || "dots", 20, "line");
    el.appendChild(icon);
    const s = {
      id,
      order: Number.isFinite(o.order) ? o.order : 50,
      seq: ++seq,
      visible: o.visible,
      el,
      menu: o.menu || null,
      icon: o.icon || "dots",
      click: null,
    };
    const setTitle = (t) => {
      t = String(t == null ? "" : t);
      if (t) {
        el.setAttribute("aria-label", t);
        el.dataset.cpxTip = t;
        el.dataset.cpxTipSide = "top";
      } else {
        el.removeAttribute("aria-label");
        delete el.dataset.cpxTip;
      }
    };
    setTitle(o.title);
    const click = typeof o.onClick === "function" ? CPX.guard("ui:inputButton:" + id, o.onClick) : null;
    s.click = click;
    el.addEventListener("click", (e) => {
      U.hideTip();
      if (click) click(e, el);
    });
    specs.set(id, s);
    watch();
    schedule();
    return {
      el,
      update: schedule,
      remove() {
        if (specs.get(id) === s) specs.delete(id);
        el.remove();
        schedule();
      },
      setActive(v) {
        el.setAttribute("aria-pressed", v ? "true" : "false");
      },
      setIcon(name) {
        const n = ui.icon(name, 20, "line");
        el.replaceChild(n, icon);
        icon = n;
      },
      setTitle,
    };
  };
  ui.inputButtons = { refresh: schedule };

  ui.inputAnchor = function () {
    const el =
      document.querySelector(".chat-input__textarea") ||
      document.querySelector('[data-a-target="chat-input"]') ||
      document.querySelector(".chat-input");
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
      x: r.left,
      y: r.top,
    };
  };

  CPX.diag.add("uiInput", () => ({
    buttons: specs.size,
    row: !!(row && row.isConnected),
    mounted: !!(host && host.isConnected),
    shown: bar ? bar.childElementCount : 0,
  }));
}
