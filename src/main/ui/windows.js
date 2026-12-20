export default function mainUiWindows(CPX) {
  const ui = CPX.ui;
  const U = ui._;
  const cls = U.cls;

  const floats = [];
  const wins = [];
  const modals = [];
  let zTop = 1;

  U.hasOpen = () => floats.length > 0 || wins.length > 0;

  const drop = (arr, x) => {
    const i = arr.indexOf(x);
    if (i >= 0) arr.splice(i, 1);
  };
  const inPath = (path, el) => !!el && path.indexOf(el) >= 0;

  const winOfHandle = (h) => (h && h._w && h._w.children instanceof Set ? h._w : null);
  const modalOfHandle = (h) => (h && h._m && h._m.type === "modal" ? h._m : null);
  const floatOfHandle = (h) => (h && h._f && (h._f.type === "popover" || h._f.type === "menu") ? h._f : null);

  function winOf(el) {
    if (!el) return null;
    for (const w of wins) if (!w.closed && w.el.contains(el)) return w;
    return null;
  }

  function floatOf(el) {
    if (!el) return null;
    for (let i = floats.length - 1; i >= 0; i--) if (!floats[i].closed && floats[i].el.contains(el)) return floats[i];
    return null;
  }

  function groupOf(w) {
    const out = new Set([w]);
    const q = [w];
    while (q.length) {
      const x = q.shift();
      const next = [...x.children];
      if (x.parent) next.push(x.parent);
      for (const n of next) {
        if (!out.has(n)) {
          out.add(n);
          q.push(n);
        }
      }
    }
    return out;
  }
  function ancestors(w) {
    const s = new Set();
    for (let x = w; x; x = x.parent) s.add(x);
    return s;
  }
  function floatRoot(f) {
    while (f.parent) f = f.parent;
    return f;
  }

  function floatHit(f, path, list) {
    for (const g of list || floats) {
      for (let x = g; x; x = x.parent || x.host) {
        if (x === f) {
          if (inPath(path, g.el)) return true;
          break;
        }
      }
    }
    return false;
  }
  function restore(prev) {
    if (prev && prev.isConnected && prev !== document.body && prev !== document.documentElement) U.focus(prev);
  }

  function triggerOf(o) {
    if (typeof Element === "undefined") return null;
    if (o.trigger instanceof Element) return o.trigger;
    const e = o.event;
    if (!e || e.type === "contextmenu" || e.button === 2) return null;
    const t = e.target;
    if (!(t instanceof Element)) return null;
    const b = t.closest("button, a, [role='button'], [data-cpx-trigger]");
    return b && b !== document.body && b !== document.documentElement ? b : null;
  }

  function covered(a, r) {
    const vw = U.viewW();
    const vh = U.viewH();
    const pts = [
      [r.left + r.width / 2, r.top + r.height / 2],
      [r.left + 2, r.top + 2],
      [r.right - 2, r.bottom - 2],
    ];
    let n = 0;
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
      const hit = document.elementFromPoint(x, y);
      if (
        !hit ||
        hit === a ||
        a.contains(hit) ||
        hit.contains(a) ||
        (hit.classList && hit.classList.contains("cpx-own"))
      )
        return false;
      n++;
    }
    return n > 0;
  }
  function topWin(pred) {
    let best = null;
    for (const w of wins) if (!w.closed && pred(w) && (!best || w.z > best.z)) best = w;
    return best;
  }

  const downSnap = new WeakMap();
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (floats.length || modals.length) downSnap.set(e, { modal: modals.length > 0, floats: floats.slice() });
    },
    true,
  );
  U.onOutside((path, ep, e) => {
    const snap = (e && downSnap.get(e)) || { modal: modals.length > 0, floats: floats.slice() };

    if (inPath(path, U.layer("toast")) || inPath(path, U.layer("tip"))) return;

    const hitList = snap.floats.concat(floats);
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      if (!f || f.closed || f.born > ep || !f.closeOnOutside) continue;
      if (floatHit(f, path, hitList) || inPath(path, f.anchorEl) || inPath(path, f.triggerEl)) continue;
      if (f.inside && inPath(path, f.inside())) continue;
      f.close("outside");
    }

    if (snap.modal || modals.length) {
      let over = null;
      for (const w of wins) if (!w.closed && w.modal && inPath(path, w.el)) over = w;
      const keepO = over ? groupOf(over) : null;
      for (const w of wins.slice()) {
        if (!w.modal || w.closed || w.born > ep || w.pinned || !w.autoClose) continue;
        if (keepO && keepO.has(w)) continue;
        if (inPath(path, w.anchorEl) || inPath(path, w.triggerEl)) continue;
        w.close("outside");
      }
      return;
    }
    let hit = null;
    for (const w of wins) {
      if (!w.closed && inPath(path, w.el)) {
        hit = w;
        break;
      }
    }
    if (!hit) {
      for (const f of snap.floats) {
        if (f.owner && inPath(path, f.el)) {
          hit = f.owner;
          break;
        }
      }
    }
    const keep = hit && !hit.closed ? groupOf(hit) : null;
    for (const w of wins.slice()) {
      if (w.closed || w.born > ep || w.pinned || !w.autoClose) continue;
      if (keep && keep.has(w)) continue;
      if (inPath(path, w.anchorEl) || inPath(path, w.triggerEl)) continue;
      w.close("outside");
    }
  });

  U.onEscape(() => {
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      if (!f.closed && f.closeOnEsc) {
        f.close("esc");
        return true;
      }
    }
    const ow = topWin((x) => !!x.modal && x.closable);
    if (ow) {
      ow.close("esc");
      return true;
    }
    const m = modals[modals.length - 1];
    if (m) {
      if (m.dismissable) m.close(null, "esc");
      return true;
    }
    const a = U.active();
    if (a) {
      const w = topWin((x) => x.el.contains(a));
      if (w && w.closable) {
        w.close("esc");
        return true;
      }
    }
    return false;
  });

  function relayout() {
    for (const f of floats.slice()) if (f.update) f.update();
    for (const w of wins) if (w.placed) setPos(w, w.x, w.y);
    placeToasts();
  }
  window.addEventListener("resize", CPX.throttle(relayout, 50));
  U.onFullscreen(() => requestAnimationFrame(relayout));

  ui.popover = function (o) {
    o = o || {};
    if (o.kind) for (const f of floats.slice()) if (f.kind === o.kind) f.close("replaced");
    const keepFocus = !!o.keepFocus;
    const el = CPX.el("div", {
      class: cls("cpx-pop", o.className),
      role: o.role || "dialog",
      tabindex: keepFocus ? null : "-1",
    });
    if (o.label) el.setAttribute("aria-label", o.label);
    if (o.width) el.style.width = typeof o.width === "number" ? o.width + "px" : o.width;
    if (keepFocus) {
      el.addEventListener("mousedown", (e) => {
        const t = e.target;
        if (
          !(t instanceof Element) ||
          !t.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")
        )
          e.preventDefault();
      });
    }
    const body = CPX.el("div", { class: "cpx-pop__body" });
    el.appendChild(body);

    const arrow = o.arrow ? CPX.el("span", { class: "cpx-pop__arrow cpx-mz-tail", "aria-hidden": "true" }) : null;
    if (arrow) el.appendChild(arrow);

    U.surface(el, { tone: o.tone || "tip", shape: "mzj", cell: o.cell });
    U.mzj(el, { kind: o.kind || o.className || "pop", body, bites: 0.08, smallK2: true });
    const anchorEl = typeof Element !== "undefined" && o.anchor instanceof Element ? o.anchor : null;
    const parent = floatOfHandle(o.parent) || floatOf(anchorEl);
    const triggerEl = triggerOf(o);
    const f = {
      type: "popover",
      kind: o.kind ? String(o.kind) : "",
      el,
      anchorEl,
      triggerEl,
      parent,
      owner: winOfHandle(o.owner) || winOf(anchorEl) || winOf(triggerEl) || (parent && parent.owner) || null,
      modal: modalOfHandle(o.owner) || (parent && parent.modal) || null,
      closeOnOutside: o.closeOnOutside !== false,
      closeOnEsc: o.closeOnEsc !== false,

      inside: typeof o.inside === "function" ? o.inside : null,
      closed: false,
      born: U.born(),
      prevFocus: U.active(),
    };
    const setContent = (c) => {
      body.textContent = "";
      if (c != null) CPX.el.append(body, c);
    };
    setContent(o.content);
    floats.push(f);
    U.layer("pop").appendChild(el);
    const offset = o.offset != null ? o.offset : arrow ? 11 : 6;
    f.update = () => {
      if (f.closed || !U.styled()) return;
      const r = U.rectOf(o.anchor);
      if (!r) return f.close("anchor");

      if (anchorEl && (r.bottom < 0 || r.top > U.viewH() || r.right < 0 || r.left > U.viewW() || covered(anchorEl, r)))
        return f.close("anchor");

      if (o.matchWidth) {
        const m = o.matchWidth;
        const w = Math.round(Math.min(m.max || Infinity, Math.max(m.min || 0, r.width)));
        if (w !== f.w) {
          f.w = w;
          el.style.width = w + "px";
        }
      }
      U.place(el, r, { side: o.side || "bottom", align: o.align || "center", offset, arrow });
    };

    const follow = o.follow !== false && (anchorEl || typeof o.anchor === "function");
    let raf = 0;
    let sig = "";
    const loop = () => {
      raf = 0;
      if (f.closed) return;
      const r = U.rectOf(o.anchor);
      const s = r
        ? Math.round(r.left) + "," + Math.round(r.top) + "," + Math.round(r.width) + "," + Math.round(r.height)
        : "";
      if (s !== sig) {
        sig = s;
        f.update();
      }
      if (!f.closed) raf = requestAnimationFrame(loop);
    };
    const ro = new ResizeObserver(() => f.update());
    ro.observe(el);

    const io =
      anchorEl && typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            const en = entries[entries.length - 1];
            if (en && !en.isIntersecting) f.close("anchor");
          })
        : null;
    f.close = (reason) => {
      if (f.closed) return;
      f.closed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      U.unmzj(el);
      if (io) io.disconnect();
      drop(floats, f);
      for (const g of floats.slice()) if (g.parent === f || g.host === f) g.close("parent");
      const had = U.focusIn(el);
      U.vanish(el);
      if (had && reason !== "outside") restore(f.prevFocus);
      if (typeof o.onClose === "function") CPX.safely("ui:popover:onClose", () => o.onClose(reason));
    };

    U.whenStyled(() => {
      if (f.closed) return;
      f.update();
      if (f.closed) return;
      U.appear(el);
      if (follow) raf = requestAnimationFrame(loop);
      if (io) io.observe(anchorEl);
      if (o.focus) U.focus(U.focusables(el)[0] || el);
    });
    f.h = {
      _f: f,
      el,
      body,
      update: () => f.update(),
      setContent,
      close: (r) => f.close(r || "close"),
      get open() {
        return !f.closed;
      },
    };
    return f.h;
  };

  const isRealItem = (it) => !!it && it !== "-" && it.type !== "separator" && it.type !== "header";
  ui.menu = function (o) {
    o = o || {};

    if (!Array.isArray(o.items) || !o.items.some(isRealItem))
      return { el: null, close() {}, setItems() {}, open: false };
    for (const f of floats.slice()) if (f.type === "menu" && !f.parent) f.close("replaced");
    return openMenu(o, null, null).h;
  };

  function openMenu(o, parent, row) {
    const rootO = parent ? parent.rootO : o;
    const el = CPX.el("div", { class: cls("cpx-menu", rootO.className), role: "menu", tabindex: "-1" });

    const rowsEl = CPX.el("div", { class: "cpx-menu__list" });
    el.appendChild(rowsEl);
    U.surface(el, { tone: "tip", shape: "k2" });
    if (!parent && o.label) el.setAttribute("aria-label", o.label);
    if (!parent && o.minWidth) el.style.minWidth = o.minWidth + "px";
    let anchor = null;
    let side = o.side || "bottom";
    let align = o.align || "start";
    let offset = 4;
    let keyboard = !!o.keyboard;
    if (parent) {
      anchor = () => {
        const r = U.rectOf(row);
        return r && { left: r.left, top: r.top - 5, width: r.width, height: r.height };
      };
      side = "right";
      align = "start";
      offset = 6;
    } else if (o.anchor) {
      anchor = o.anchor;
    } else if (o.at) {
      anchor = { x: o.at.x, y: o.at.y };
      offset = 2;
    } else if (o.event) {
      const e = o.event;
      if (e.clientX || e.clientY) {
        anchor = { x: e.clientX, y: e.clientY };
        offset = 2;
      } else {
        anchor = e.target instanceof Element ? e.target : null;
        keyboard = true;
      }
    }
    if (!anchor) anchor = { x: U.viewW() / 2, y: U.viewH() / 3 };
    const anchorEl = parent ? row : anchor instanceof Element ? anchor : null;
    const triggerEl = parent ? null : triggerOf(o);

    const host = parent ? null : floatOfHandle(o.owner) || floatOf(anchorEl) || floatOf(triggerEl);
    const f = {
      type: "menu",
      el,
      parent,
      host,
      rootO,
      anchorEl,
      triggerEl,
      owner: parent
        ? parent.owner
        : winOfHandle(o.owner) || winOf(anchorEl) || winOf(triggerEl) || (host && host.owner) || null,
      modal: parent ? parent.modal : modalOfHandle(o.owner) || (host && host.modal) || null,
      closeOnOutside: true,
      closeOnEsc: true,
      closed: false,
      born: U.born(),
      prevFocus: parent ? null : U.active(),
      rows: [],
      act: -1,
      sub: null,
      subRow: null,
      timer: 0,
    };

    function render(items) {
      rowsEl.textContent = "";
      f.rows = [];
      f.act = -1;
      const list = (Array.isArray(items) ? items : []).filter(Boolean);
      const hasCheck = list.some((it) => typeof it.checked === "boolean");
      const hasIcon = list.some((it) => it.icon);
      for (const it of list) {
        if (it === "-" || it.type === "separator") {
          rowsEl.appendChild(CPX.el("div", { class: "cpx-menu__sep", role: "separator" }));
          continue;
        }
        if (it.type === "header") {
          rowsEl.appendChild(
            CPX.el("div", {
              class: "cpx-menu__head",
              role: "presentation",
              text: String(it.label == null ? "" : it.label),
            }),
          );
          continue;
        }
        const sub = !!it.items;
        const chk = typeof it.checked === "boolean";
        const r = CPX.el("div", {
          class: cls("cpx-menu__item cpx-mz cpx-k1", it.danger && "cpx-menu__item--danger"),
          role: chk ? "menuitemcheckbox" : "menuitem",
          id: "cpx-mi-" + CPX.uid(),
          "aria-disabled": it.disabled ? "true" : null,
          "aria-checked": chk ? String(it.checked) : null,
          "aria-haspopup": sub ? "menu" : null,
          "aria-expanded": sub ? "false" : null,
        });

        if (hasCheck) r.appendChild(CPX.el("span", { class: "cpx-menu__check", "aria-hidden": "true" }));
        if (hasIcon) r.appendChild(CPX.el("span", { class: "cpx-menu__icon" }, it.icon ? ui.icon(it.icon, 16) : null));
        r.appendChild(CPX.el("span", { class: "cpx-menu__label", text: String(it.label == null ? "" : it.label) }));
        if (it.hint) r.appendChild(CPX.el("span", { class: "cpx-menu__hint", text: String(it.hint) }));
        if (sub) r.appendChild(CPX.el("span", { class: "cpx-menu__sub" }, ui.icon("chevronRight", 14)));
        if (it.tip) {
          r.dataset.cpxTip = it.tip;
          r.dataset.cpxTipSide = "right";
        }
        r._it = it;
        rowsEl.appendChild(r);
        f.rows.push(r);
      }
    }
    const usable = (r) => !!(r && r._it && !r._it.disabled);
    function setAct(i, scroll) {
      const prev = f.rows[f.act];
      if (prev) prev.classList.remove("cpx-act");
      f.act = i;
      const r = f.rows[i];
      if (r) {
        r.classList.add("cpx-act");
        el.setAttribute("aria-activedescendant", r.id);
        if (scroll) r.scrollIntoView({ block: "nearest" });
      } else el.removeAttribute("aria-activedescendant");
    }
    function move(d) {
      const n = f.rows.length;
      let i = f.act;
      for (let k = 0; k < n; k++) {
        i = i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n;
        if (usable(f.rows[i])) return setAct(i, true);
      }
    }
    f.first = () => {
      f.act = -1;
      move(1);
    };
    function closeSub() {
      if (f.sub) f.sub.close("back");
    }
    function openSub(r, focusFirst) {
      if (f.sub && f.subRow === r) {
        if (focusFirst) {
          U.focus(f.sub.el);
          f.sub.first();
        }
        return;
      }
      closeSub();
      let items = r._it.items;
      if (typeof items === "function") items = CPX.safely("ui:menu:items", items);
      if (!Array.isArray(items) || !items.length) return;
      const s = openMenu({ items, keyboard: focusFirst }, f, r);
      f.sub = s;
      f.subRow = r;
      r.setAttribute("aria-expanded", "true");
    }
    function activate(r, e) {
      const it = r && r._it;
      if (!it || it.disabled) return;
      if (it.items) return openSub(r, true);
      if (typeof it.checked === "boolean") {
        it.checked = !it.checked;
        r.setAttribute("aria-checked", String(it.checked));
      }

      if (!it.keepOpen) floatRoot(f).close("select");
      CPX.safely("ui:menu:click", () => {
        if (typeof it.onClick === "function") it.onClick(it, e);
        if (typeof rootO.onSelect === "function") rootO.onSelect(it, e);
      });
    }

    el.addEventListener("mouseover", (e) => {
      const r = e.target.closest && e.target.closest(".cpx-menu__item");
      if (!r || !el.contains(r)) return;
      const i = f.rows.indexOf(r);
      if (i !== f.act) setAct(i, false);
      if (!U.focusIn(el)) U.focus(el);
      clearTimeout(f.timer);
      if (parent) clearTimeout(parent.timer);
      const hasSub = !!r._it.items && !r._it.disabled;
      if (hasSub && f.subRow === r) return;
      f.timer = setTimeout(
        () => {
          if (f.closed) return;
          if (hasSub) openSub(r, false);
          else closeSub();
        },
        hasSub ? 110 : 180,
      );
    });
    el.addEventListener("mouseleave", () => {
      clearTimeout(f.timer);
      if (!f.sub && f.act >= 0) setAct(-1);
    });
    el.addEventListener("click", (e) => {
      const r = e.target.closest && e.target.closest(".cpx-menu__item");
      if (r && el.contains(r)) activate(r, e);
    });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowDown") move(1);
      else if (k === "ArrowUp") move(-1);
      else if (k === "Home") f.first();
      else if (k === "End") {
        f.act = -1;
        move(-1);
      } else if (k === "ArrowRight") {
        const r = f.rows[f.act];
        if (usable(r) && r._it.items) openSub(r, true);
      } else if (k === "ArrowLeft") {
        if (!parent) return;
        f.close("back");
        U.focus(parent.el);
      } else if (k === "Enter" || k === " ") {
        const r = f.rows[f.act];
        if (r) activate(r, e);
      } else if (k === "Tab") {
        floatRoot(f).close("tab");
        return;
      } else if (k.length === 1 && /\S/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const n = f.rows.length;
        const ch = k.toLowerCase();
        for (let s = 1; s <= n; s++) {
          const i = (Math.max(f.act, -1) + s + n) % n;
          const r = f.rows[i];
          if (
            usable(r) &&
            String(r._it.label || "")
              .toLowerCase()
              .startsWith(ch)
          ) {
            setAct(i, true);
            break;
          }
        }
      } else return;
      e.preventDefault();
      e.stopPropagation();
    });

    render(o.items);
    floats.push(f);
    U.layer("pop").appendChild(el);
    f.update = () => {
      if (f.closed || !U.styled()) return;
      const r = U.rectOf(anchor);
      if (!r) return f.close("anchor");
      U.place(el, r, { side, align, offset });
    };
    f.close = (reason) => {
      if (f.closed) return;
      f.closed = true;
      clearTimeout(f.timer);
      if (f.sub) f.sub.close("parent");
      drop(floats, f);
      if (parent) {
        if (parent.sub === f) {
          parent.sub = null;
          parent.subRow = null;
        }
        row.setAttribute("aria-expanded", "false");
      }
      const had = U.focusIn(el);
      U.vanish(el);
      if (had && !parent && reason !== "outside") restore(f.prevFocus);
      if (!parent && typeof o.onClose === "function") CPX.safely("ui:menu:onClose", () => o.onClose(reason));
    };
    U.whenStyled(() => {
      if (f.closed) return;
      f.update();
      if (f.closed) return;
      U.appear(el);
      U.focus(el);
      if (keyboard) f.first();
    });
    f.h = {
      _f: f,
      el,
      close: (r) => f.close(r || "close"),
      setItems: (items) => {
        if (f.closed) return;
        closeSub();
        if (!Array.isArray(items) || !items.some(isRealItem)) return f.close("empty");
        render(items);
        f.update();
      },
      get open() {
        return !f.closed;
      },
    };
    return f;
  }

  ui.modal = function (o) {
    o = o || {};
    let resolve;
    const result = new Promise((r) => (resolve = r));
    const wrap = CPX.el("div", { class: "cpx-modal-wrap cpx-in" });
    const box = CPX.el("div", {
      class: cls("cpx-modal", o.danger && "cpx-modal--danger", o.className),
      role: o.alert ? "alertdialog" : "dialog",
      "aria-modal": "true",
      tabindex: "-1",
    });
    if (o.width) box.style.width = typeof o.width === "number" ? o.width + "px" : o.width;
    const m = {
      type: "modal",
      wrap,
      box,
      dismissable: o.dismissable !== false,
      closed: false,
      born: U.born(),
      prevFocus: U.active(),
    };
    if (o.title || m.dismissable) {
      const head = CPX.el("div", { class: "cpx-modal__head" });
      const titleId = "cpx-mt-" + CPX.uid();
      head.appendChild(CPX.el("div", { class: "cpx-modal__title", id: titleId, text: o.title ? String(o.title) : "" }));
      if (o.title) box.setAttribute("aria-labelledby", titleId);

      if (m.dismissable)
        head.appendChild(
          ui.iconButton({ icon: "close", label: CPX.t("ui.close"), tip: false, onClick: () => close(null, "close") }),
        );
      box.appendChild(head);
    }
    const body = CPX.el("div", { class: "cpx-modal__body" });
    if (o.body != null) CPX.el.append(body, o.body);
    else if (o.text != null)
      for (const para of String(o.text).split(/\n{2,}/)) body.appendChild(CPX.el("p", { text: para }));
    if (body.childNodes.length) box.appendChild(body);
    const btns = Array.isArray(o.buttons)
      ? o.buttons.filter(Boolean)
      : [{ label: CPX.t("ui.ok"), kind: "primary", value: true, autofocus: true }];
    let auto = null;
    const handle = { _m: m, el: box, body, close: (v) => close(v === undefined ? null : v, "close"), result };
    if (btns.length) {
      const stack = btns.some((b) => b.full);
      const foot = CPX.el("div", { class: cls("cpx-modal__foot", stack && "cpx-modal__foot--stack") });
      for (const b of btns) {
        const value = b.value !== undefined ? b.value : b.label;
        const btn = ui.button({
          label: b.label,
          icon: b.icon,
          kind: b.kind || "secondary",
          full: stack,
          disabled: b.disabled,
          onClick: (e) => {
            if (typeof b.onClick !== "function") return close(value, "button");

            const r = b.onClick(e, handle);
            if (r && typeof r.then === "function") {
              return r.then(
                (x) => x !== false && close(value, "button"),
                (err) => CPX.report("ui:modal:button", err),
              );
            }
            if (r !== false) close(value, "button");
          },
        });
        if (b.autofocus && !auto) auto = btn;
        foot.appendChild(btn);
      }
      box.appendChild(foot);
    }

    box.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const list = U.focusables(box);
      if (!list.length) return e.preventDefault();
      const i = list.indexOf(U.active());
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        U.focus(list[list.length - 1]);
      } else if (!e.shiftKey && (i < 0 || i === list.length - 1)) {
        e.preventDefault();
        U.focus(list[0]);
      }
    });
    let downOnWrap = false;
    wrap.addEventListener("pointerdown", (e) => (downOnWrap = e.target === wrap));
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap && downOnWrap && m.dismissable) close(null, "backdrop");
      downOnWrap = false;
    });

    U.surface(box, { tone: "panel", shape: "mzj" });
    U.mzj(box, { kind: "modal" + (o.danger ? "-danger" : ""), body, bites: 0.07 });
    wrap.appendChild(box);
    modals.push(m);
    U.layer("modal").appendChild(wrap);
    U.hideTip();
    U.whenStyled(() => {
      if (m.closed) return;
      U.appear(box);
      void wrap.offsetWidth;
      requestAnimationFrame(() => wrap.classList.remove("cpx-in"));
      U.focus(auto || box);
    });
    function close(v, reason) {
      if (m.closed) return;
      m.closed = true;
      drop(modals, m);

      const mine = (x) => x && box.contains(x);
      for (const f of floats.slice()) if (f.modal === m || mine(f.anchorEl) || mine(f.triggerEl)) f.close("owner");
      for (const w of wins.slice()) if (w.modal === m && !w.closed) w.close("parent");
      const had = U.focusIn(wrap);
      U.unmzj(box);
      wrap.classList.add("cpx-out");
      U.vanish(box, () => wrap.remove());
      if (had) restore(m.prevFocus);
      resolve(v === undefined ? null : v);
      if (typeof o.onClose === "function") CPX.safely("ui:modal:onClose", () => o.onClose(v, reason));
    }
    m.close = close;
    return handle;
  };

  ui.confirm = function (o) {
    o = o || {};
    const buttons = o.danger
      ? [
          {
            label: o.ok || CPX.t("ui.confirm"),
            kind: "danger",
            icon: o.okIcon,
            value: true,
            autofocus: true,
            full: true,
          },
          { label: o.cancel || CPX.t("ui.cancel"), kind: "ghost", value: false, full: true },
        ]
      : [
          { label: o.cancel || CPX.t("ui.cancel"), kind: "ghost", value: false },
          { label: o.ok || CPX.t("ui.ok"), kind: "primary", icon: o.okIcon, value: true, autofocus: true },
        ];
    return ui
      .modal({
        title: o.title,
        body: o.body,
        text: o.text,
        buttons,
        width: o.width,
        danger: !!o.danger,
        className: o.className,
      })
      .result.then((v) => v === true);
  };

  const stacks = { chat: null, page: null };
  function toastStack(where) {
    let s = stacks[where];
    if (!s || !s.isConnected) {
      s = stacks[where] = CPX.el("div", { class: "cpx-toasts" });
      U.layer("toast").appendChild(s);
    }
    return s;
  }
  const PLAYER_BAR = 64;

  function pageArea() {
    const vw = U.viewW();
    const vh = U.viewH();
    const c = ui.chatRect();
    let a = { left: 0, right: vw, bottom: vh, fromTop: 0 };
    if (c.width < vw || c.height < vh) {
      if (Math.max(c.left, vw - c.right) >= 240)
        a = c.left >= vw - c.right ? { left: 0, right: c.left, bottom: vh } : { left: c.right, right: vw, bottom: vh };
      else if (c.top >= 80) a.bottom = c.top;
      else a.fromTop = 14;
    }

    const p = document.querySelector(".persistent-player") || document.querySelector(".video-player__default-player");
    const r = p && p.getBoundingClientRect();

    if (
      !a.fromTop &&
      r &&
      r.bottom > a.bottom - PLAYER_BAR - 48 &&
      r.top < a.bottom - PLAYER_BAR * 2 &&
      r.left < a.right &&
      r.right > a.left
    )
      a.bottom = Math.min(a.bottom, r.bottom) - PLAYER_BAR;
    return a;
  }
  let toastTimer = 0;

  function placeToasts() {
    const live = Object.keys(stacks).filter((k) => stacks[k] && stacks[k].childElementCount);
    if (!live.length) {
      clearInterval(toastTimer);
      toastTimer = 0;
      return;
    }
    if (!toastTimer) toastTimer = setInterval(placeToasts, 500);
    const vh = U.viewH();
    for (const k of live) {
      const s = stacks[k];
      const r = k === "page" ? pageArea() : ui.chatRect();
      s.style.left = Math.round(r.left + 10) + "px";
      s.style.width = Math.max(140, Math.round(r.right - r.left - 20)) + "px";
      s.style.top = r.fromTop ? r.fromTop + "px" : "";
      s.style.bottom = r.fromTop ? "" : Math.round(Math.max(14, vh - r.bottom + 14)) + "px";
    }
  }
  ui.toast = function (o) {
    if (typeof o === "string") o = { text: o };
    o = o || {};
    const kind = o.kind === "ok" || o.kind === "error" ? o.kind : "info";
    const go = typeof o.onClick === "function" ? CPX.guard("ui:toast:click", o.onClick) : null;
    const el = CPX.el("div", {
      class: cls("cpx-toast", "cpx-toast--" + kind, go && "cpx-toast--link"),
      role: kind === "error" ? "alert" : "status",
    });
    U.surface(el, { tone: "raised", shape: "k2" });
    el.appendChild(
      CPX.el(
        "span",
        { class: "cpx-toast__icon", "aria-hidden": "true" },
        ui.icon(kind === "ok" ? "check" : kind === "error" ? "warning" : "info", 14),
      ),
    );
    el.appendChild(CPX.el("span", { class: "cpx-toast__text", text: String(o.text == null ? "" : o.text) }));
    let closed = false;
    let timer = 0;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      U.vanish(el, placeToasts);
    };
    if (o.action && o.action.label) {
      const act = typeof o.action.onClick === "function" ? CPX.guard("ui:toast:action", o.action.onClick) : null;
      el.appendChild(
        CPX.el("button", {
          type: "button",
          class: "cpx-toast__action cpx-mz cpx-mzb cpx-k1 cpx-t-acc",
          text: String(o.action.label),
          onclick: (e) => {
            e.stopPropagation();
            if (act) act(e);
            close();
          },
        }),
      );
    }

    if (o.dismiss && o.dismiss.label) {
      const fn = typeof o.dismiss.onClick === "function" ? CPX.guard("ui:toast:dismiss", o.dismiss.onClick) : null;
      const x = CPX.el(
        "button",
        {
          type: "button",
          class: "cpx-toast__x",
          "aria-label": String(o.dismiss.label),
          "data-cpx-tip": String(o.dismiss.label),
        },
        ui.icon("close", 12),
      );
      x.addEventListener("click", (e) => {
        e.stopPropagation();
        if (fn) fn(e);
        close();
      });
      el.appendChild(x);
    }

    el.addEventListener("click", (e) => {
      if (go) go(e);
      close();
    });
    const ms = o.timeout != null ? o.timeout : kind === "error" ? 6000 : 3500;
    const arm = () => {
      clearTimeout(timer);
      if (ms > 0 && !closed) timer = setTimeout(close, ms);
    };
    el.addEventListener("mouseenter", () => clearTimeout(timer));
    el.addEventListener("mouseleave", arm);
    const s = toastStack(o.where === "page" ? "page" : "chat");

    const live = [...s.children].filter((x) => !x.classList.contains("cpx-mz-out"));
    for (let i = 0; i < live.length - 2; i++) if (live[i]._cpxClose) live[i]._cpxClose();
    el._cpxClose = close;
    s.appendChild(el);
    U.whenStyled(() => {
      if (closed) return;
      placeToasts();
      U.appear(el);
      arm();
    });
    return { el, close };
  };
  ui.toast.ok = (text, o) => ui.toast(Object.assign({}, o, { text, kind: "ok" }));
  ui.toast.error = (text, o) => ui.toast(Object.assign({}, o, { text, kind: "error" }));

  const INTERACTIVE =
    "button, a, input, textarea, select, label, summary, [contenteditable=''], [contenteditable='true'], [role='button'], [role='slider'], [role='menuitem'], [data-nodrag], .cpx-nodrag, .cpx-list, .cpx-chips";
  const M = 8;

  function setPos(w, x, y) {
    const vw = U.viewW();
    const vh = U.viewH();
    const ww = w.el.offsetWidth;
    const hh = w.el.offsetHeight;
    w.x = U.clamp(x, M, Math.max(M, vw - ww - M));
    w.y = U.clamp(y, M, Math.max(M, vh - hh - M));
    w.el.style.left = Math.round(w.x) + "px";
    w.el.style.top = Math.round(w.y) + "px";
  }
  function raise(w) {
    w.z = ++zTop;
    w.el.style.zIndex = String(w.z);
  }

  ui.window = function (o) {
    o = o || {};
    const kind = o.kind ? String(o.kind) : "";
    let parent = winOfHandle(o.parent);
    if (parent && parent.closed) parent = null;

    if (kind) {
      const anc = ancestors(parent);
      for (const x of wins.slice()) if (x.kind === kind && !x.pinned && !anc.has(x)) x.close("replaced");
    }
    const el = CPX.el("section", {
      class: cls("cpx-win", o.bare && "cpx-win--bare", o.header === false && "cpx-win--frameless", o.className),
      role: o.role || "dialog",
      tabindex: "-1",
    });
    if (o.width) el.style.width = typeof o.width === "number" ? o.width + "px" : o.width;
    if (o.height) el.style.height = typeof o.height === "number" ? o.height + "px" : o.height;
    const ev = o.event && typeof o.event.clientX === "number" ? o.event : null;
    const w = {
      kind,
      el,
      parent,
      children: new Set(),

      modal: modalOfHandle(o.overModal) || (parent && parent.modal) || null,
      pinned: !!o.pinned,
      autoClose: o.autoClose !== false,
      closable: o.closable !== false,
      closed: false,
      born: U.born(),
      prevFocus: U.active(),

      anchorEl: o.anchor instanceof Element ? o.anchor : null,
      triggerEl: triggerOf(o),
      x: 0,
      y: 0,
      z: 0,
      placed: false,
      closeFns: [],
      pinBtns: [],
    };
    if (w.pinned) el.classList.add("cpx-win--pinned");

    function pinButton() {
      const b = ui.iconButton({
        icon: w.pinned ? "pinFilled" : "pin",
        label: CPX.t(w.pinned ? "ui.unpin" : "ui.pin"),
        tip: false,
        className: "cpx-ibtn--bare",
        onClick: () => pin(!w.pinned),
      });
      b.setActive(w.pinned);
      w.pinBtns.push(b);
      return b;
    }
    const closeButton = () =>
      ui.iconButton({
        icon: "close",
        label: CPX.t("ui.close"),
        kind: "danger",
        tip: false,
        onClick: () => close("close"),
      });

    let head = null;
    let titleEl = null;
    let actions = null;
    let tail = null;
    if (o.header !== false) {
      head = CPX.el("header", { class: "cpx-win__head" });
      titleEl = CPX.el("div", { class: "cpx-win__title" });
      actions = CPX.el("div", { class: "cpx-win__actions" });
      for (const a of o.actions || []) if (a) actions.appendChild(a);
      if (o.pinnable !== false) {
        tail = pinButton();
        actions.appendChild(tail);
      }
      if (w.closable) {
        const c = closeButton();
        if (!tail) tail = c;
        actions.appendChild(c);
      }
      head.append(titleEl, actions);
      el.appendChild(head);
    }
    function setTitle(t) {
      if (typeof t === "string" && !o.label) el.setAttribute("aria-label", t);
      if (!titleEl) return;
      titleEl.textContent = "";
      if (t instanceof Node) titleEl.appendChild(t);
      else titleEl.textContent = String(t == null ? "" : t);
    }
    setTitle(o.title);
    if (o.label) el.setAttribute("aria-label", o.label);
    const body = CPX.el("div", { class: "cpx-win__body" });
    if (o.body != null) CPX.el.append(body, o.body);
    el.appendChild(body);

    U.surface(el, { tone: "panel", shape: "mzj" });
    U.mzj(el, { kind: kind || o.className || "win", body, bites: 0.07 });

    function dragHandle(t) {
      t.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || w.closed || e.isPrimary === false) return;
        const x = e.target;
        const ia = x instanceof Element ? x.closest(INTERACTIVE) : null;
        if (ia && ia !== t && t.contains(ia)) return;
        e.preventDefault();
        raise(w);
        if (!U.focusIn(el)) U.focus(el);
        const sx = e.clientX - w.x;
        const sy = e.clientY - w.y;
        try {
          t.setPointerCapture(e.pointerId);
        } catch (_) {}
        el.classList.add("cpx-dragging");
        U.hideTip();
        const mv = (ev2) => setPos(w, ev2.clientX - sx, ev2.clientY - sy);
        const up = () => {
          t.removeEventListener("pointermove", mv);
          t.removeEventListener("pointerup", up);
          t.removeEventListener("pointercancel", up);
          el.classList.remove("cpx-dragging");
        };
        t.addEventListener("pointermove", mv);
        t.addEventListener("pointerup", up);
        t.addEventListener("pointercancel", up);
      });
    }
    if (head) dragHandle(head);
    if (o.dragAnywhere) dragHandle(el);

    function pin(v) {
      w.pinned = !!v;
      el.classList.toggle("cpx-win--pinned", w.pinned);
      U.hideTip();
      for (const b of w.pinBtns) {
        b.setIcon(w.pinned ? "pinFilled" : "pin");
        b.setActive(w.pinned);
        b.setLabel(CPX.t(w.pinned ? "ui.unpin" : "ui.pin"));
      }
      if (typeof o.onPin === "function") CPX.safely("ui:window:onPin", () => o.onPin(w.pinned));
    }

    const ro = new ResizeObserver(() => {
      if (!w.closed && w.placed) setPos(w, w.x, w.y);
    });

    function close(reason) {
      if (w.closed) return;
      w.closed = true;
      ro.disconnect();
      U.unmzj(el);

      for (const c of [...w.children]) {
        if (c.pinned) c.parent = null;
        else c.close("parent");
      }
      w.children.clear();
      if (w.parent) w.parent.children.delete(w);
      for (const f of floats.slice()) if (f.owner === w) f.close("owner");
      drop(wins, w);
      const had = U.focusIn(el);
      U.vanish(el);
      if (had && reason !== "outside") {
        const p = w.parent && !w.parent.closed ? w.parent.el : null;
        if (p) U.focus(p);
        else restore(w.prevFocus);
      }
      for (const fn of w.closeFns.splice(0)) CPX.safely("ui:window:onClose", () => fn(reason));
    }
    w.close = close;
    if (typeof o.onClose === "function") w.closeFns.push(o.onClose);

    function initialPlace() {
      const ww = el.offsetWidth;
      const hh = el.offsetHeight;
      let x = null;
      let y = null;
      const pt = o.at || (ev && (ev.clientX || ev.clientY) ? { x: ev.clientX, y: ev.clientY } : null);
      if (pt) {
        x = pt.x - ww / 3;
        y = pt.y - hh / 5;
      } else if (o.anchor) {
        const r = U.rectOf(o.anchor);
        if (r) {
          x = r.left;
          y = r.bottom + 8;
          if (y + hh > U.viewH() - M && r.top - 8 - hh >= M) y = r.top - 8 - hh;
        }
      }
      if (x == null) {
        const c = ui.chatRect();
        x = c.left + (c.width - ww) / 2;
        y = c.top + Math.max(12, (c.height - hh) / 3);
      }
      setPos(w, x, y);
    }

    wins.push(w);
    if (parent) parent.children.add(w);
    raise(w);
    el.addEventListener("pointerdown", () => raise(w), true);
    U.layer(w.modal && !w.modal.closed ? "over" : "win").appendChild(el);
    ro.observe(el);
    U.whenStyled(() => {
      if (w.closed) return;
      initialPlace();
      w.placed = true;
      U.appear(el);
      if (o.focus !== false) U.focus(el);
    });

    const h = {
      _w: w,
      el,
      head,
      body,
      kind,
      get pinned() {
        return w.pinned;
      },
      get isOpen() {
        return !w.closed;
      },
      get parent() {
        return w.parent ? w.parent.h : null;
      },
      pin: (v) => pin(v === undefined ? true : v),
      close: (r) => close(r || "close"),
      move: (x, y) => w.placed && setPos(w, x, y),
      fit: () => w.placed && setPos(w, w.x, w.y),
      setTitle,
      addAction(node) {
        if (actions && node) actions.insertBefore(node, tail && tail.parentNode === actions ? tail : null);
      },
      dragHandle: (t) => t && dragHandle(t),
      pinButton,
      closeButton,
      onClose(fn) {
        w.closeFns.push(fn);
        return () => drop(w.closeFns, fn);
      },
      focus: () => U.focus(el),
      children: () => [...w.children].map((c) => c.h),
    };
    w.h = h;
    return h;
  };

  ui.windows = (kind) => wins.filter((w) => !w.closed && (!kind || w.kind === kind)).map((w) => w.h);
  ui.closeWindows = (kind) => {
    for (const w of wins.slice()) if (!w.closed && !w.pinned && (!kind || w.kind === kind)) w.close("close");
  };

  CPX.settings.on("general.lang", () => {
    for (const w of wins.slice()) if (!w.closed && w.kind !== "cpx-settings") w.close("close");
  });

  CPX.diag.add("uiOpen", () => ({
    windows: wins.length,
    floats: floats.length,
    modals: modals.length,
    toasts: Object.values(stacks).reduce((count, stack) => count + (stack?.childElementCount ?? 0), 0),
  }));
}
