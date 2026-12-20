export default function mainEmoteMenuFx(CPX) {
  const EM = CPX.emoteMenu;
  const PREVIEW_H = 24;
  const PREVIEW_MAX_W = 88;
  const STAGE_H = 32;
  const STAGE_MAX_W = 130;

  CPX.i18n.add({
    ru: {
      "emm.fx.previewOn": "Предпросмотр на",
      "emm.fx.shuffle": "Другой смайлик",
      "emm.fx.noPreview": "Нет смайлика для предпросмотра — эффекты показаны кодами",
      "emm.fx.sec.bttv": "BetterTTV",
      "emm.fx.sec.ffz": "FrankerFaceZ",
      "emm.fx.sec.paidFfz": "Эффекты подписчиков · FrankerFaceZ",
      "emm.fx.sec.paidNone": "Эффекты FFZ (нужна подписка)",
      "emm.fx.locked": "Для этого эффекта нужна подписка FrankerFaceZ",
      "emm.fx.hint": "Код встанет у курсора. Смайлик ставьте с любой стороны — при отправке порядок выправится",
      "emm.fx.loading": "Эффекты смайликов ещё загружаются",
      "emm.fx.off": "Смайлики BetterTTV и FFZ выключены в настройках — их эффекты недоступны",
      "emm.fx.offNote": "BetterTTV и FFZ выключены в настройках",
      "emm.fx.ffzLoading": "Эффекты FrankerFaceZ ещё загружаются",
      "emm.fx.noMatch": "Нет эффектов по «{q}»",
      "emm.fx.for": "Эффекты для {name}",
      "emm.fx.back": "Назад",
      "emm.fx.insert": "Вставить",
      "emm.fx.reset": "Сбросить",
      "emm.fx.pick": "Отметьте эффекты — запись появится здесь",
      "emm.fx.twitchNote": "Смайлик Twitch: коды BetterTTV на нём не работают — только FFZ и наши",
      "emm.fx.none": "Для этого смайлика эффектов нет",
      "emm.fx.check": "Отметить",
    },
    en: {
      "emm.fx.previewOn": "Preview on",
      "emm.fx.shuffle": "Another emote",
      "emm.fx.noPreview": "No emote to preview — effects are shown as codes",
      "emm.fx.sec.bttv": "BetterTTV",
      "emm.fx.sec.ffz": "FrankerFaceZ",
      "emm.fx.sec.paidFfz": "Subscriber effects · FrankerFaceZ",
      "emm.fx.sec.paidNone": "FFZ effects (subscription required)",
      "emm.fx.locked": "Requires FrankerFaceZ support",
      "emm.fx.hint": "The code goes at the cursor. Put the emote on either side — the order is fixed on send",
      "emm.fx.loading": "Emote effects are still loading",
      "emm.fx.off": "BetterTTV and FFZ emotes are turned off in settings — their effects are unavailable",
      "emm.fx.offNote": "BetterTTV and FFZ are turned off in settings",
      "emm.fx.ffzLoading": "FrankerFaceZ effects are still loading",
      "emm.fx.noMatch": "No effects match “{q}”",
      "emm.fx.for": "Effects for {name}",
      "emm.fx.back": "Back",
      "emm.fx.insert": "Insert",
      "emm.fx.reset": "Reset",
      "emm.fx.pick": "Tick effects — the chat text appears here",
      "emm.fx.twitchNote": "Twitch emote: BetterTTV codes don't work on it — only FFZ and ours",
      "emm.fx.none": "No effects for this emote",
      "emm.fx.check": "Toggle",
    },
  });

  const el = (tag, attrs, kids) => CPX.el(tag, attrs, kids);

  const focusIn = (box) => {
    const r = box && box.getRootNode && box.getRootNode();
    const a = r && r.activeElement;
    return !!a && box.contains(a);
  };
  const focus = (x) => x && x.isConnected && x.focus({ preventScroll: true });

  function previewOf(it, row, style, h, maxW) {
    if (!it) return el("span", { class: "cpx-emm-fxcode-chip cpx-k1", text: row.code });
    return EM.fx.wrap(it, [row.effect], { h, maxW, style });
  }

  function columnWidth(rows, pick, maxW) {
    maxW = maxW || PREVIEW_MAX_W;
    let w = 0;
    for (const r of rows) {
      const it = pick(r);
      if (!it) {
        w = Math.max(w, 8 * r.code.length + 14);
        continue;
      }
      const a = it.w > 0 && it.h > 0 ? it.w / it.h : 1;
      w = Math.max(w, EM.fx.size(a, [r.effect], { h: PREVIEW_H, maxW }).w);
    }
    return Math.ceil(Math.min(maxW, Math.max(PREVIEW_H, w)));
  }

  function badgeCell(row, noLock) {
    const cell = el("span", { class: "cpx-emm-fxbadge" });
    if (row.locked && !noLock) cell.appendChild(lockIcon());
    return cell;
  }
  function lockIcon() {
    const lock = el("span", { class: "cpx-emm-lock", "data-cpx-tip": CPX.t("emm.fx.locked") });
    lock.appendChild(CPX.ui.icon("emmLock", 14));
    return lock;
  }
  function columns(box, rows, noLock) {
    const badges = rows.some((r) => r.locked && !noLock);
    box.classList.toggle("cpx-emm-fxcols--badge", badges);
    box.style.setProperty("--cpx-emm-cw", String(rows.reduce((n, r) => Math.max(n, r.code.length), 2)));
  }

  const paidTitle = (st) => CPX.t(st.ffzSub ? "emm.fx.sec.paidFfz" : "emm.fx.sec.paidNone");

  function stateNote(st) {
    const k = !st.bttv && !st.ffzOn ? "emm.fx.offNote" : st.ffzOn && !st.ffzReady ? "emm.fx.ffzLoading" : "";
    return k ? el("div", { class: "cpx-emm-fxnote cpx-mz cpx-k1 cpx-t-well", text: CPX.t(k) }) : null;
  }

  function rowNav(list, onActivate) {
    let act = -1;
    const vis = () => list.filter((b) => !b.hidden);
    function set(b) {
      for (const x of list) x.classList.toggle("cpx-act", x === b);
      act = list.indexOf(b);
      if (b) b.scrollIntoView({ block: "nearest" });
    }
    return {
      move(d) {
        const v = vis();
        if (!v.length) return;
        const cur = v.indexOf(list[act]);
        set(v[cur < 0 ? (d > 0 ? 0 : v.length - 1) : Math.max(0, Math.min(v.length - 1, cur + d))]);
      },
      edge(last) {
        const v = vis();
        if (v.length) set(v[last ? v.length - 1 : 0]);
      },
      activate(e) {
        const b = list[act];
        if (!b || b.hidden) return false;
        onActivate(b, e);
        return true;
      },
      current: () => (act >= 0 && !list[act].hidden ? list[act] : null),
      set,
      reset: () => set(null),
    };
  }

  function catalog(o) {
    const st = EM.fx.state();
    const root = el("div", { class: "cpx-emm-fx", role: "listbox", "aria-label": CPX.t("emm.fx.tab") });
    const pv = o.preview || { third: null, any: null };
    const secs = EM.fx.catalog();
    const rows = [];

    const head = el("div", { class: "cpx-emm-fxhead" });
    if (pv.any) {
      head.appendChild(el("span", { class: "cpx-emm-fxhead__label", text: CPX.t("emm.fx.previewOn") }));
      head.appendChild(EM.fx.wrap(pv.any, [], { h: 20, maxW: 60 }));
      head.appendChild(el("span", { class: "cpx-emm-fxhead__name", text: pv.any.n }));
      const sh = CPX.ui.iconButton({
        icon: "refresh",
        size: "sm",
        label: CPX.t("emm.fx.shuffle"),
        className: "cpx-emm-fxhead__btn",
        onClick: () => o.onShuffle && o.onShuffle(),
      });
      head.appendChild(sh);
    } else head.appendChild(el("span", { class: "cpx-emm-fxhead__label", text: CPX.t("emm.fx.noPreview") }));
    root.appendChild(head);

    if (!secs.length) {
      root.appendChild(
        el("div", { class: "cpx-emm-fxempty", text: CPX.t(!st.bttv && !st.ffzOn ? "emm.fx.off" : "emm.fx.loading") }),
      );
      return { el: root, key: () => false, filter() {}, rows };
    }
    const note = stateNote(st);
    if (note) root.appendChild(note);

    const pick = (r) => (r.src === "bttv" ? pv.third : pv.any);
    const all = [];
    for (const s of secs) all.push(...s.rows);
    const colW = columnWidth(all, pick, o.maxW);
    root.style.setProperty("--cpx-emm-pw", colW + "px");
    columns(root, all);

    const titles = [];
    for (const s of secs) {
      const title = s.id === "paid" ? paidTitle(st) : CPX.t("emm.fx.sec." + s.id);
      const t = el("div", {
        class: "cpx-emm-fxsec" + (s.id === "paid" && !st.unlocked ? " cpx-emm-fxsec--locked" : ""),
        text: title,
      });
      titles.push({ t, rows: [] });
      root.appendChild(t);
      for (const r of s.rows) {
        const name = CPX.fx.title(r.effect);
        const b = el("button", {
          type: "button",
          class: "cpx-emm-fxrow cpx-mz cpx-k1" + (r.locked ? " cpx-emm-fxrow--locked" : ""),
          role: "option",
          tabindex: "-1",
          "aria-label": name + " " + r.code,
        });
        b._row = r;
        b._q = (name + " " + r.code).toLowerCase();
        const col = el("span", { class: "cpx-emm-fxprev" });
        col.appendChild(previewOf(pick(r), r, o.style, PREVIEW_H, o.maxW || PREVIEW_MAX_W));
        b.appendChild(col);
        b.appendChild(el("span", { class: "cpx-emm-fxname", text: name }));
        b.appendChild(badgeCell(r));
        b.appendChild(el("span", { class: "cpx-emm-fxcode", text: r.code }));
        root.appendChild(b);
        rows.push(b);
        titles[titles.length - 1].rows.push(b);
      }
    }
    const empty = el("div", { class: "cpx-emm-fxempty", hidden: true });
    root.appendChild(empty);

    const nav = rowNav(rows, (b, e) => o.onPick && o.onPick(b._row, e));
    root.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".cpx-emm-fxrow");
      if (!b || !root.contains(b)) return;
      nav.set(b);
      if (o.onPick) o.onPick(b._row, e);
    });
    root.addEventListener("mouseover", (e) => {
      const b = e.target.closest && e.target.closest(".cpx-emm-fxrow");
      if (o.onHover) o.onHover(b && root.contains(b) ? b._row : null);
    });
    root.addEventListener("mouseleave", () => o.onHover && o.onHover(null));

    function filter(q) {
      q = String(q || "")
        .trim()
        .toLowerCase();
      let n = 0;
      for (const x of titles) {
        let any = false;
        for (const b of x.rows) {
          b.hidden = !!q && b._q.indexOf(q) < 0;
          if (!b.hidden) any = true;
        }
        x.t.hidden = !any;
        if (any) n++;
      }
      empty.hidden = n > 0;
      if (!n) empty.textContent = CPX.t("emm.fx.noMatch", { q });
      const cur = nav.current();
      if (!cur) nav.reset();
      if (q) nav.edge(false);
    }
    if (o.q) filter(o.q);

    function key(e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        nav.move(e.key === "ArrowDown" ? 1 : -1);
        return true;
      }
      if (e.key === "Enter" && !e.isComposing) return nav.activate(e);
      return false;
    }
    return { el: root, key, filter, rows, scroller: root };
  }

  function item(o) {
    const it = o.item;
    const rows = EM.fx.rows(it);
    const st = EM.fx.state();

    const sel = new Set((o.selected || []).filter((e) => rows.some((r) => r.effect === e && !r.locked)));
    const root = el("div", { class: "cpx-emm-item" });

    const back = CPX.ui.iconButton({
      icon: "arrowLeft",
      label: CPX.t("emm.fx.back"),
      tip: false,
      onClick: () => o.onBack && o.onBack(),
    });
    const title = el("div", { class: "cpx-emm-item__title" });
    const pre = CPX.t("emm.fx.for", { name: "\u0000" }).split("\u0000");
    title.append(pre[0] || "", el("b", { text: it.n }), pre[1] || "");
    root.appendChild(el("div", { class: "cpx-emm-item__head" }, [back, title]));

    const stageEm = el("div", { class: "cpx-emm-stage__em" });
    const recipeEl = el("div", { class: "cpx-emm-stage__text" });
    const info = el("div", { class: "cpx-emm-stage__info" }, [recipeEl]);
    if (it.p === "twitch")
      info.appendChild(el("div", { class: "cpx-emm-stage__note", text: CPX.t("emm.fx.twitchNote") }));
    root.appendChild(el("div", { class: "cpx-emm-stage cpx-mz cpx-k1 cpx-t-well" }, [stageEm, info]));

    const list = el("div", {
      class: "cpx-emm-item__list",
      role: "group",
      tabindex: "-1",
      "aria-label": CPX.t("emm.fx.for", { name: it.n }),
    });
    const btns = [];
    const colW = columnWidth(rows, () => it, o.maxW);
    list.style.setProperty("--cpx-emm-pw", colW + "px");
    columns(list, rows, true);
    const note = rows.length ? stateNote(st) : null;
    if (note) list.appendChild(note);
    let paidShown = false;
    for (const r of rows) {
      if (r.group === "paid" && !paidShown) {
        paidShown = true;
        list.appendChild(
          el("div", { class: "cpx-emm-fxsec" + (st.unlocked ? "" : " cpx-emm-fxsec--locked"), text: paidTitle(st) }),
        );
      }
      const name = CPX.fx.title(r.effect);
      const b = el("button", {
        type: "button",
        class: "cpx-emm-fxrow cpx-mz cpx-k1 cpx-emm-fxrow--check" + (r.locked ? " cpx-emm-fxrow--locked" : ""),
        role: "checkbox",
        "aria-checked": "false",
        "aria-label": name + " " + r.code,
        tabindex: "-1",
      });
      b._row = r;
      if (r.locked) b.appendChild(lockIcon());
      else {
        b.appendChild(el("span", { class: "cpx-emm-check", "aria-hidden": "true" }));
      }
      const col = el("span", { class: "cpx-emm-fxprev" });
      col.appendChild(previewOf(it, r, o.style, PREVIEW_H, o.maxW || PREVIEW_MAX_W));
      b.appendChild(col);
      b.appendChild(el("span", { class: "cpx-emm-fxname", text: name }));
      b.appendChild(badgeCell(r, true));
      b.appendChild(el("span", { class: "cpx-emm-fxcode", text: r.code }));
      list.appendChild(b);
      btns.push(b);
    }
    if (!rows.length)
      list.appendChild(
        el("div", { class: "cpx-emm-fxempty", text: CPX.t(!st.bttv && !st.ffzOn ? "emm.fx.off" : "emm.fx.none") }),
      );
    root.appendChild(list);

    const reset = CPX.ui.button({
      label: CPX.t("emm.fx.reset"),
      kind: "ghost",
      size: "sm",
      onClick: () => (sel.clear(), paint()),
    });
    const insert = CPX.ui.button({
      label: CPX.t("emm.fx.insert"),
      kind: "primary",
      size: "sm",
      onClick: (e) => doInsert(e),
    });
    root.appendChild(el("div", { class: "cpx-emm-item__foot" }, [reset, insert]));

    const chosen = () => rows.filter((r) => sel.has(r.effect));
    const text = () => EM.fx.recipe(it.n, chosen());
    function paint() {
      for (const b of btns) {
        const on = sel.has(b._row.effect);
        b.setAttribute("aria-checked", on ? "true" : "false");
        b.classList.toggle("cpx-on", on);
      }
      stageEm.textContent = "";
      stageEm.appendChild(EM.fx.wrap(it, [...sel], { h: STAGE_H, maxW: STAGE_MAX_W, style: o.style }));
      recipeEl.textContent = sel.size ? text() : CPX.t("emm.fx.pick");
      recipeEl.classList.toggle("cpx-emm-stage__text--dim", !sel.size);
      reset.setDisabled(!sel.size);
    }
    function toggle(b) {
      const r = b._row;
      if (r.locked) {
        CPX.ui.toast({ text: CPX.t("emm.fx.locked"), kind: "info" });
        return;
      }
      if (sel.has(r.effect)) sel.delete(r.effect);
      else sel.add(r.effect);
      paint();
    }
    function doInsert(e) {
      if (o.onInsert) o.onInsert(sel.size ? text() : it.n, e, it);
    }
    const nav = rowNav(btns, (b) => toggle(b));
    list.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".cpx-emm-fxrow");
      if (!b || !list.contains(b)) return;
      nav.set(b);
      toggle(b);
    });
    paint();

    function key(e) {
      const k = e.key;
      if (k === "ArrowDown" || k === "ArrowUp") {
        nav.move(k === "ArrowDown" ? 1 : -1);
        const c = nav.current();
        if (c && focusIn(root)) focus(c);
        return true;
      }
      if (k === " " && !e.isComposing) {
        if (e.target && e.target.closest && e.target.closest("input, textarea")) return false;
        if (!nav.current()) {
          nav.edge(false);
          if (focusIn(root)) focus(nav.current());
          return true;
        }
        return nav.activate(e);
      }
      if (k === "Enter" && !e.isComposing) {
        const t = e.target && e.target.closest ? e.target.closest(".cpx-btn, .cpx-ibtn") : null;
        if (t) return false;
        doInsert(e);
        return true;
      }
      if (k === "Backspace" || k === "ArrowLeft") {
        if (o.onBack) o.onBack();
        return true;
      }
      return false;
    }
    return {
      el: root,
      item: it,
      scroller: list,
      key,

      focus(kb) {
        if (!btns.length) focus(insert);
        else if (kb) {
          nav.edge(false);
          focus(btns[0]);
        } else focus(list);
      },
      selected: () => [...sel],
      text,
    };
  }

  EM.views = { catalog, item };
}
