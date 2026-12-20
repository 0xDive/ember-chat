export default function mainUiForms(CPX) {
  const ui = CPX.ui;
  const U = ui._;
  const cls = U.cls;

  const guard = (scope, fn) => (typeof fn === "function" ? CPX.guard(scope, fn) : null);

  const BTN_TONE = {
    primary: "acc",
    secondary: "raised",
    ghost: "ghost",
    danger: "bads",
    "danger-soft": "bad",
    ok: "raised",
  };
  ui.button = function (o) {
    o = o || {};
    const kind = o.kind || "secondary";
    const b = CPX.el("button", {
      type: o.type || "button",
      class: cls(
        "cpx-btn",
        "cpx-btn--" + kind,
        o.size && o.size !== "md" && "cpx-btn--" + o.size,
        o.full && "cpx-btn--full",
        "cpx-mz cpx-mzb",
        kind === "primary" ? "cpx-k21" : "cpx-k1",
        "cpx-t-" + (BTN_TONE[kind] || "raised"),
        o.className,
      ),
    });
    const iconSize = o.size === "sm" ? 14 : 16;
    let label = null;
    if (o.icon) b.appendChild(ui.icon(o.icon, iconSize));
    if (o.label != null) {
      label = CPX.el("span", { class: "cpx-btn__label", text: String(o.label) });
      b.appendChild(label);
    }
    if (o.tip) b.dataset.cpxTip = o.tip;
    if (o.ariaLabel) b.setAttribute("aria-label", o.ariaLabel);
    let spin = null;
    b.setLoading = (v) => {
      v = !!v;
      b.classList.toggle("cpx-busy", v);
      b.setAttribute("aria-busy", v ? "true" : "false");
      if (v && !spin) {
        spin = ui.spinner(14);
        b.insertBefore(spin, b.firstChild);
      } else if (!v && spin) {
        spin.remove();
        spin = null;
      }
    };
    b.setDisabled = (v) => {
      b.disabled = !!v;
    };
    b.setLabel = (t) => {
      if (!label) {
        label = CPX.el("span", { class: "cpx-btn__label" });
        b.appendChild(label);
      }
      label.textContent = String(t == null ? "" : t);
    };
    const click = guard("ui:button", o.onClick);
    if (click) {
      b.addEventListener("click", (e) => {
        if (b.disabled || b.classList.contains("cpx-busy")) return;
        U.tap(b);
        const r = click(e, b);
        if (r && typeof r.then === "function") {
          b.setLoading(true);
          r.then(
            () => b.isConnected && b.setLoading(false),
            () => b.isConnected && b.setLoading(false),
          );
        }
      });
    }
    if (o.disabled) b.disabled = true;
    if (o.loading) b.setLoading(true);
    return b;
  };

  ui.iconButton = function (o) {
    o = o || {};
    const size = o.size || "md";
    const iconSize = o.iconSize || (size === "sm" ? 14 : size === "lg" ? 18 : 16);
    const b = CPX.el("button", {
      type: "button",
      class: cls(
        "cpx-ibtn",
        o.kind && "cpx-ibtn--" + o.kind,
        size !== "md" && "cpx-ibtn--" + size,
        "cpx-mz cpx-mzb cpx-k1",
        o.className,
      ),
    });
    let icon = ui.icon(o.icon, iconSize);
    b.appendChild(icon);
    b.setLabel = (t) => {
      t = String(t == null ? "" : t);
      if (t) b.setAttribute("aria-label", t);
      else b.removeAttribute("aria-label");
      if (o.tip !== false && t) b.dataset.cpxTip = t;
      else delete b.dataset.cpxTip;
    };
    b.setLabel(o.label);
    if (o.tipSide) b.dataset.cpxTipSide = o.tipSide;
    b.setActive = (v) => {
      b.classList.toggle("cpx-on", !!v);
      b.setAttribute("aria-pressed", v ? "true" : "false");
    };
    if ("active" in o) b.setActive(o.active);
    b.setIcon = (name) => {
      const n = ui.icon(name, iconSize);
      b.replaceChild(n, icon);
      icon = n;
    };
    b.setDisabled = (v) => {
      b.disabled = !!v;
    };
    if (o.disabled) b.disabled = true;
    const click = guard("ui:iconButton", o.onClick);
    if (click) {
      b.addEventListener("click", (e) => {
        if (b.disabled) return;
        U.tap(b);
        click(e, b);
      });
    }
    return b;
  };

  ui.input = function (o) {
    o = o || {};
    const multi = !!o.multiline;
    const wrap = CPX.el("label", {
      class: cls("cpx-field", multi && "cpx-field--multi", o.mono && "cpx-field--mono", o.className),
    });
    if (o.label) wrap.appendChild(CPX.el("span", { class: "cpx-field__label", text: o.label }));
    const box = CPX.el("span", { class: "cpx-field__box cpx-mz cpx-k1 cpx-t-field" });
    if (o.icon) box.appendChild(ui.icon(o.icon, 16));
    const inp = multi
      ? CPX.el("textarea", { class: "cpx-field__input", rows: String(o.rows || 3) })
      : CPX.el("input", { class: "cpx-field__input", type: o.type === "search" ? "text" : o.type || "text" });
    if (o.placeholder) inp.placeholder = o.placeholder;
    if (o.maxLength) inp.maxLength = o.maxLength;
    if (o.inputMode) inp.inputMode = o.inputMode;
    if (o.name) inp.name = o.name;
    inp.autocomplete = "off";
    inp.spellcheck = o.spellcheck === true;
    if (o.value != null) inp.value = String(o.value);
    if (o.label) inp.setAttribute("aria-label", o.label);
    else if (o.placeholder) inp.setAttribute("aria-label", o.placeholder);
    box.appendChild(inp);
    let clear = null;
    if (o.clearable) {
      clear = ui.iconButton({
        icon: "close",
        size: "sm",
        iconSize: 12,
        label: CPX.t("ui.clear"),
        tip: false,
        className: "cpx-field__clear",
        onClick: (e) => {
          e.preventDefault();
          inp.value = "";
          sync();
          inp.focus();
          if (onInput) onInput("", e);
        },
      });
      box.appendChild(clear);
    }
    let count = null;
    if (o.counter && o.maxLength) {
      count = CPX.el("span", { class: "cpx-field__count", "aria-hidden": "true" });
      box.appendChild(count);
    }
    wrap.appendChild(box);
    const hint = CPX.el("span", { class: "cpx-field__hint" });
    hint.hidden = !o.hint;
    if (o.hint) hint.textContent = o.hint;
    wrap.appendChild(hint);

    function sync() {
      if (clear) clear.hidden = !inp.value;
      if (count) count.textContent = inp.value.length + "/" + o.maxLength;
    }
    sync();
    const onInput = guard("ui:input", o.onInput);
    const onEnter = guard("ui:input:enter", o.onEnter);
    const onEsc = guard("ui:input:esc", o.onEsc);

    if (onEsc) inp.setAttribute("data-cpx-esc", "");
    inp.addEventListener("input", (e) => {
      sync();
      if (wrap.classList.contains("cpx-field--error") && o.clearErrorOnInput !== false) wrap.setError(null);
      if (onInput) onInput(inp.value, e);
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && onEnter && (!multi || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onEnter(inp.value, e);
      } else if (e.key === "Escape" && !e.isComposing && onEsc && inp.value) {
        e.preventDefault();
        e.stopPropagation();
        onEsc(inp.value, e);
      }
    });
    wrap.input = inp;
    Object.defineProperty(wrap, "value", {
      get: () => inp.value,
      set: (v) => {
        inp.value = String(v == null ? "" : v);
        sync();
      },
    });
    const baseHint = o.hint || "";
    wrap.setError = (msg) => {
      wrap.classList.toggle("cpx-field--error", !!msg);

      if (msg) U.tap(box);
      inp.setAttribute("aria-invalid", msg ? "true" : "false");
      hint.textContent = msg || baseHint;
      hint.hidden = !(msg || baseHint);
    };
    wrap.setHint = (t) => {
      if (wrap.classList.contains("cpx-field--error")) return;
      hint.textContent = t || "";
      hint.hidden = !t;
    };
    wrap.setDisabled = (v) => {
      inp.disabled = !!v;
      wrap.classList.toggle("cpx-field--disabled", !!v);
    };
    wrap.focus = () => U.focus(inp);
    if (o.disabled) wrap.setDisabled(true);
    if (o.error) wrap.setError(o.error);
    if (o.autofocus) U.whenStyled(() => setTimeout(() => U.focus(inp), 0));
    return wrap;
  };

  ui.toggle = function (o) {
    o = o || {};
    const check = o.look === "check";
    const wrap = CPX.el("label", { class: cls("cpx-toggle", check && "cpx-toggle--check", o.className) });
    const inp = CPX.el("input", { type: "checkbox", class: "cpx-toggle__input" });
    if (!check) inp.setAttribute("role", "switch");
    inp.checked = !!o.checked;
    const track = CPX.el(
      "span",
      { class: "cpx-toggle__track", "aria-hidden": "true" },
      check ? ui.icon("check", 14) : CPX.el("span", { class: "cpx-toggle__thumb" }),
    );
    wrap.append(inp, track);
    if (o.label || o.hint) {
      const text = CPX.el("span", { class: "cpx-toggle__text" });
      if (o.label) text.appendChild(CPX.el("span", { class: "cpx-toggle__label", text: o.label }));
      if (o.hint) text.appendChild(CPX.el("span", { class: "cpx-toggle__hint", text: o.hint }));
      wrap.appendChild(text);
    }
    if (o.label) inp.setAttribute("aria-label", o.label);
    const onChange = guard("ui:toggle", o.onChange);
    inp.addEventListener("change", (e) => onChange && onChange(inp.checked, e));
    wrap.input = inp;
    Object.defineProperty(wrap, "checked", {
      get: () => inp.checked,
      set: (v) => {
        inp.checked = !!v;
      },
    });
    wrap.setDisabled = (v) => {
      inp.disabled = !!v;
      wrap.classList.toggle("cpx-toggle--disabled", !!v);
    };
    if (o.disabled) wrap.setDisabled(true);
    return wrap;
  };

  ui.chips = function (o) {
    o = o || {};
    const multi = !!o.multi;
    const action = !!o.onPick && !o.onChange && o.value === undefined;
    const box = CPX.el("div", {
      class: cls("cpx-chips", o.size === "sm" && "cpx-chips--sm", o.nowrap && "cpx-chips--nowrap", o.className),
      role: action ? "group" : multi ? "group" : "radiogroup",
    });
    if (o.label) box.setAttribute("aria-label", o.label);
    let value = multi ? new Set(o.value || []) : o.value;
    let items = [];
    const onChange = guard("ui:chips", o.onChange);
    const onPick = guard("ui:chips:pick", o.onPick);
    const selected = (v) => (multi ? value.has(v) : value === v);
    function paint() {
      if (action) return;
      const any = !multi && [...box.children].some((b) => selected(b._item.value));
      for (const b of box.children) {
        const on = selected(b._item.value);
        if (multi) b.setAttribute("aria-pressed", on ? "true" : "false");
        else {
          b.setAttribute("aria-checked", on ? "true" : "false");

          b.tabIndex = on || (!any && b === box.firstElementChild) ? 0 : -1;
        }
      }
    }
    function render() {
      box.textContent = "";
      for (const it of items) {
        if (!it) continue;
        const b = CPX.el("button", {
          type: "button",
          class: "cpx-chip cpx-mz cpx-mzb cpx-k1 cpx-t-raised",
          role: action || multi ? null : "radio",
        });
        if (it.icon) b.appendChild(ui.icon(it.icon, 14));
        if (it.label != null) b.appendChild(document.createTextNode(String(it.label)));
        if (it.tip) b.dataset.cpxTip = it.tip;
        if (it.disabled) b.disabled = true;
        b._item = it;
        box.appendChild(b);
      }
      paint();
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".cpx-chip");
      if (!b || b.disabled || !box.contains(b)) return;
      const it = b._item;
      U.tap(b);
      if (onPick) onPick(it, e);
      if (action) return;
      if (multi) {
        if (value.has(it.value)) value.delete(it.value);
        else value.add(it.value);
      } else {
        if (value === it.value && !o.allowDeselect) return;
        value = value === it.value ? undefined : it.value;
      }
      paint();
      if (onChange) onChange(multi ? [...value] : value, it, e);
    });

    box.addEventListener("keydown", (e) => {
      const list = [...box.querySelectorAll(".cpx-chip:not(:disabled)")];
      const i = list.indexOf(U.active());
      if (i < 0) return;
      let j = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % list.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + list.length) % list.length;
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = list.length - 1;
      if (j < 0) return;
      e.preventDefault();
      U.focus(list[j]);
      if (!multi && !action && o.followFocus) list[j].click();
    });
    box.setItems = (arr) => {
      items = Array.isArray(arr) ? arr.slice() : [];
      render();
    };
    Object.defineProperty(box, "value", {
      get: () => (multi ? [...value] : value),
      set: (v) => {
        value = multi ? new Set(v || []) : v;
        paint();
      },
    });
    box.setItems(o.items);
    return box;
  };

  ui.spinner = function (size) {
    const s = CPX.el("span", { class: "cpx-scan3", role: "progressbar", "aria-label": CPX.t("ui.loading") });
    const c = size >= 18 ? 5 : size && size <= 12 ? 3 : 4;
    s.style.setProperty("--cpx-sc", c + "px");
    for (let i = 0; i < 9; i++) s.appendChild(CPX.el("i"));
    return s;
  };
  ui.skeleton = function (o) {
    o = o || {};
    const box = CPX.el("div", {
      class: "cpx-skels",
      "aria-hidden": "true",
      style: { display: "flex", flexDirection: "column", gap: "8px" },
    });
    const widths = [92, 76, 84, 64, 88];
    for (let i = 0; i < (o.lines || 3); i++) {
      const l = CPX.el("span", { class: "cpx-skel" });
      l.style.width = (o.width || widths[i % widths.length]) + "%";
      box.appendChild(l);
    }
    return box;
  };

  ui.list = function (o) {
    o = o || {};
    const pick = guard("ui:list:pick", o.onPick);
    const render = guard("ui:list:render", o.render) || ((it) => String(it));
    const keyOf = typeof o.key === "function" ? o.key : null;

    const box = CPX.el("div", {
      class: cls(
        "cpx-list",
        pick && "cpx-list--pick",
        o.flat && "cpx-list--flat",
        !o.flat && "cpx-mz cpx-k2 cpx-t-well",
        o.className,
      ),
      role: pick ? "listbox" : "list",
    });
    const sc = CPX.el("div", { class: "cpx-list__scroll" });
    box.appendChild(sc);
    if (o.label) box.setAttribute("aria-label", o.label);
    if (o.maxHeight) box.style.maxHeight = typeof o.maxHeight === "number" ? o.maxHeight + "px" : o.maxHeight;
    let items = [];
    let sel = o.selected;

    function state(kind, icon, text, extra) {
      sc.textContent = "";
      box.setAttribute("aria-busy", kind === "loading" ? "true" : "false");
      const st = CPX.el("div", {
        class: "cpx-list__state cpx-list__state--" + kind,
        role: kind === "error" ? "alert" : "status",
      });
      if (icon) st.appendChild(icon);
      if (text) st.appendChild(CPX.el("div", { text }));
      if (extra) st.appendChild(extra);
      sc.appendChild(st);
    }
    box.setLoading = (text) => {
      items = [];
      sc.textContent = "";
      box.setAttribute("aria-busy", "true");
      if (o.skeleton === false) return state("loading", ui.spinner(18), text || o.loadingText || CPX.t("ui.loading"));
      for (let i = 0; i < (o.skeletonRows || 3); i++) {
        sc.appendChild(
          CPX.el("div", { class: "cpx-list__skel", "aria-hidden": "true" }, [
            CPX.el("span", { class: "cpx-skel" }),
            CPX.el("span", { class: "cpx-skel", style: { width: [70, 52, 62][i % 3] + "%" } }),
          ]),
        );
      }
      sc.appendChild(
        CPX.el("span", {
          class: "cpx-sr",
          text: text || CPX.t("ui.loading"),
          style: { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" },
        }),
      );
    };
    box.setEmpty = (text) => {
      items = [];
      state("empty", ui.icon(o.emptyIcon || "message", 22), text || o.empty || CPX.t("ui.empty"));
    };
    box.setError = (text, retry) => {
      items = [];
      const r =
        typeof retry === "function"
          ? ui.button({ label: CPX.t("ui.retry"), icon: "refresh", size: "sm", kind: "secondary", onClick: retry })
          : null;
      state("error", ui.icon("warning", 22), text || CPX.t("ui.error"), r);
    };

    function roving(target) {
      if (!pick) return;
      const rows = box.querySelectorAll(".cpx-list__row");
      let cur = target || null;
      if (!cur && keyOf) for (const r of rows) if (keyOf(r._item) === sel) cur = r;
      if (!cur) cur = rows[0] || null;
      for (const r of rows) r.tabIndex = r === cur ? 0 : -1;
    }
    function paintSel() {
      if (keyOf)
        for (const row of sc.children)
          if (row._item !== undefined) row.setAttribute("aria-selected", keyOf(row._item) === sel ? "true" : "false");
      roving(null);
    }
    box.setSelected = (k) => {
      sel = k;
      paintSel();
    };
    box.setItems = (arr) => {
      items = Array.isArray(arr) ? arr.slice() : [];
      if (!items.length) return box.setEmpty();
      box.setAttribute("aria-busy", "false");
      const frag = document.createDocumentFragment();
      items.forEach((it, i) => {
        const row = CPX.el("div", { class: "cpx-list__row cpx-mz cpx-k1", role: pick ? "option" : "listitem" });
        const c = render(it, i);
        if (c != null) CPX.el.append(row, c);
        row._item = it;
        frag.appendChild(row);
      });
      sc.textContent = "";
      sc.appendChild(frag);
      paintSel();
    };
    Object.defineProperty(box, "items", { get: () => items.slice() });
    if (pick) {
      box.addEventListener("click", (e) => {
        const row = e.target.closest && e.target.closest(".cpx-list__row");
        if (!row || !box.contains(row)) return;

        const ctl = e.target.closest("button, a, input, textarea, select, label");
        if (ctl && ctl !== row && row.contains(ctl)) return;
        roving(row);
        pick(row._item, e);
      });
    }
    box.addEventListener("keydown", (e) => {
      const rows = [...box.querySelectorAll(".cpx-list__row")];
      const cur = U.active();
      const i = rows.indexOf(cur);
      if (i < 0) return;
      let j = -1;
      if (e.key === "ArrowDown") j = Math.min(rows.length - 1, i + 1);
      else if (e.key === "ArrowUp") j = Math.max(0, i - 1);
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = rows.length - 1;
      else if ((e.key === "Enter" || e.key === " ") && pick && cur === rows[i]) {
        e.preventDefault();
        pick(rows[i]._item, e);
        return;
      }
      if (j < 0) return;
      e.preventDefault();
      roving(rows[j]);
      U.focus(rows[j]);
      rows[j].scrollIntoView({ block: "nearest" });
    });
    if (o.items) box.setItems(o.items);
    else if (o.loading) box.setLoading();
    else box.setEmpty();
    return box;
  };
}
