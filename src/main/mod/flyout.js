export default function mainModFlyout(CPX) {
  const M = CPX.mod;

  CPX.i18n.add({
    ru: {
      "mod.fly.label": "Мут для {login}",
      "mod.fly.del": "Удалить сообщение",
      "mod.fly.chip": "Мут на {d}",
      "mod.fly.chipKey": "Мут на {d} · клавиша {k}",
      "mod.fly.custom": "Своё время",
      "mod.fly.ph": "15м",
      "mod.fly.go": "Мут",
      "mod.fly.bad": "Не понял. Пример: 600, 15м, 2ч, 1д — до 2 недель",
    },
    en: {
      "mod.fly.label": "Timeout for {login}",
      "mod.fly.del": "Delete message",
      "mod.fly.chip": "Timeout for {d}",
      "mod.fly.chipKey": "Timeout for {d} · key {k}",
      "mod.fly.custom": "Custom duration",
      "mod.fly.ph": "15m",
      "mod.fly.go": "Timeout",
      "mod.fly.bad": "Can't read that. E.g. 600, 15m, 2h, 1d — up to 2 weeks",
    },
  });

  let open = null;

  M.flyAnchor = (ctx) => (open && open.ctx === ctx && open.pop.open && open.anchor ? open.anchor : null);
  M.flyOpen = () => !!(open && open.pop.open);

  function chip(text, cls, tip) {
    const b = CPX.el("button", {
      type: "button",
      class: "cpx-mfly__chip cpx-mz cpx-mzb cpx-k1 cpx-t-raised" + (cls ? " " + cls : ""),
    });
    if (text) b.textContent = text;
    if (tip) {
      b.dataset.cpxTip = tip;
      b.setAttribute("aria-label", tip);
    }
    return b;
  }

  M.openFlyout = function (ctx, anchor) {
    if (open && open.pop.open) {
      const same = open.anchor === anchor;
      open.pop.close("toggle");
      if (same) return null;
    }
    const st = CPX.chat.state;
    if (!st || !ctx || !ctx.user || !CPX.ui) return null;
    const login = ctx.user.displayName || ctx.user.login;
    const foreign = !!(ctx.sourceRoomId && ctx.sourceRoomId !== st.channelId);
    const row = CPX.el("div", { class: "cpx-mfly" });
    let pop = null;
    const done = (fn) => () => {
      if (pop) pop.close("action");
      fn();
    };

    if (ctx.id && !foreign && !ctx.flags.deleted) {
      const del = chip("", "cpx-mfly__del", CPX.t("mod.fly.del"));
      delete del.dataset.cpxTip;
      del.appendChild(CPX.ui.icon("trash", 15));
      del.addEventListener(
        "click",
        done(() => M.deleteCtx(ctx)),
      );
      row.appendChild(del);
    }
    const pick = (secs) =>
      done(() => {
        if (secs !== M.lastTimeout()) CPX.settings.set("mod.lastTimeout", secs).catch(() => {});
        M.timeoutCtx(ctx, secs);
      });
    const byKey = [];
    for (const [u, n] of M.timeouts()) {
      const secs = n * M.UNIT_SEC[u];
      byKey.push(secs);
      const d = M.durationWords(secs);
      const c = chip(
        n + M.unitLabel(u),
        "",
        byKey.length <= 8 ? CPX.t("mod.fly.chipKey", { d, k: byKey.length }) : CPX.t("mod.fly.chip", { d }),
      );
      c.addEventListener("click", pick(secs));
      row.appendChild(c);
    }
    const more = chip("…", "cpx-mfly__more", CPX.t("mod.fly.custom"));
    row.appendChild(more);

    let custom = false;
    const onKey = (e) => {
      if (custom || e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing) return;
      const n = /^[1-8]$/.test(e.key) ? +e.key : 0;
      if (!n || n > byKey.length) return;
      const tg = e.composedPath()[0];
      if (tg instanceof Element && tg.closest("input, textarea, select")) return;
      e.preventDefault();
      e.stopPropagation();
      pick(byKey[n - 1])();
    };
    document.addEventListener("keydown", onKey, true);

    more.addEventListener("click", () => {
      custom = true;
      const inp = CPX.el("input", {
        class: "cpx-mfly__in",
        type: "text",
        placeholder: CPX.t("mod.fly.ph"),
        maxlength: "8",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": CPX.t("mod.fly.custom"),
      });

      const inw = CPX.el("span", { class: "cpx-mfly__inw cpx-mz cpx-k1 cpx-t-field" }, [inp]);
      const go = CPX.el("button", {
        type: "button",
        class: "cpx-mfly__go cpx-mz cpx-mzb cpx-k1 cpx-t-acc",
        text: CPX.t("mod.fly.go"),
      });
      const err = CPX.el("div", { class: "cpx-mfly__err", role: "alert" });
      err.hidden = true;
      const apply = () => {
        const secs = M.parseDuration(inp.value);
        if (!secs) {
          inw.classList.add("cpx-bad");
          CPX.ui._.tap(inw);
          err.textContent = CPX.t("mod.fly.bad");
          err.hidden = false;
          inp.focus();
          return;
        }
        pick(secs)();
      };
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          apply();
        }
      });
      inp.addEventListener("input", () => {
        inw.classList.remove("cpx-bad");
        err.hidden = true;
      });
      go.addEventListener("click", apply);
      const box = CPX.el("div", { class: "cpx-mfly cpx-mfly--custom" }, [inw, go]);
      if (pop) pop.setContent(CPX.el("div", null, [box, err]));
      setTimeout(() => inp.focus({ preventScroll: true }), 0);
    });

    const line = ctx.el && ctx.el.line;
    const rec = { pop: null, ctx, anchor, release: M.holdList(), closed: false };
    if (line) line.classList.add("cpx-mod-target");

    if (anchor) {
      anchor.classList.add("cpx-mod-b--open");
      delete anchor.dataset.cpxTip;
    }
    if (CPX.tip && typeof CPX.tip.hide === "function") CPX.tip.hide();
    const cleanup = () => {
      if (rec.closed) return;
      rec.closed = true;
      document.removeEventListener("keydown", onKey, true);
      if (line) line.classList.remove("cpx-mod-target");
      if (anchor) anchor.classList.remove("cpx-mod-b--open");
      rec.release();
      if (open === rec) open = null;
    };
    try {
      pop = CPX.ui.popover({
        anchor,
        content: row,
        side: "top",
        align: "center",
        arrow: true,
        offset: 9,
        kind: "cpx-mod-fly",
        className: "cpx-mfly-pop",
        cell: 4,
        label: CPX.t("mod.fly.label", { login }),
        onClose: cleanup,
      });
    } catch (e) {
      cleanup();
      CPX.report("mod:flyout", e);
      return null;
    }

    if (rec.closed || !pop || !pop.open) {
      cleanup();
      return null;
    }
    rec.pop = pop;
    open = rec;
    return pop;
  };

  CPX.chat.on("detach", () => open && open.pop.close("detach"));
  M.on("mode", (e) => !e.on && open && open.pop.close("mode"));
}
