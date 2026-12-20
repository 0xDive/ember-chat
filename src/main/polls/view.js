export default function mainPollsView(CPX) {
  const P = CPX.polls;
  const log = CPX.log("polls:view");
  const el = CPX.el;
  const t = (k, v) => CPX.t(k, v);
  const plural = CPX.i18n.plural;
  const fmt = (n) => P.fmtNum(n);

  CPX.i18n.add({
    ru: {
      "polls.button": "Опросы и прогнозы",
      "polls.buttonTip": "Опросы и прогнозы",
      "polls.tab.poll": "Опрос",
      "polls.tab.prediction": "Прогноз",
      "polls.tab.live": "идёт",
      "polls.history": "История",
      "polls.f.question": "Вопрос",
      "polls.f.ph.poll": "Например: во что играем дальше?",
      "polls.f.ph.prediction": "Например: пройдём босса сразу?",
      "polls.f.options": "Варианты",
      "polls.f.outcomes": "Исходы",
      "polls.f.range": "от {min} до {max}",
      "polls.f.option": "Вариант {n}",
      "polls.f.outcome": "Исход {n}",
      "polls.f.remove": "Убрать",
      "polls.f.duration": "Длительность",
      "polls.f.window": "Приём ставок",
      "polls.f.create.poll": "Создать опрос",
      "polls.f.create.prediction": "Создать прогноз",
      "polls.f.keys": "Enter — следующее поле · Ctrl+Enter — создать",
      "polls.f.noPoints": "На канале выключены баллы канала — прогнозы недоступны.",
      "polls.ok.poll": "Опрос запущен: «{t}»",
      "polls.ok.prediction": "Прогноз запущен: «{t}»",
      "polls.kind.poll": "Опрос",
      "polls.kind.prediction": "Прогноз",
      "polls.st.poll": "идёт",
      "polls.st.ACTIVE": "приём ставок",
      "polls.st.LOCKED": "ставки закрыты",
      "polls.st.RESOLVE_PENDING": "подводим итоги",
      "polls.st.CANCEL_PENDING": "отменяется",
      "polls.n.votes": (v) => fmt(v.n) + " " + plural(v.n, ["голос", "голоса", "голосов"]),
      "polls.n.people": (v) => fmt(v.n) + " " + plural(v.n, ["участник", "участника", "участников"]),
      "polls.n.points": (v) => fmt(v.n) + " " + plural(v.n, ["балл", "балла", "баллов"]),
      "polls.total": "Всего: {a} · {b}",
      "polls.act.end": "Завершить",
      "polls.act.endTip": "Остановить голосование и показать итоги",
      "polls.act.archive": "Отменить",
      "polls.act.archiveTip": "Остановить голосование и скрыть итоги",
      "polls.act.lock": "Закрыть приём",
      "polls.act.lockTip": "Закрыть приём ставок — останется выбрать итог",
      "polls.act.pick": "Выберите победителя",
      "polls.act.pickHint": "Щёлкните по исходу, который сбылся",
      "polls.act.unpickHint": "Щёлкните ещё раз — снять выбор",
      "polls.act.resolve": "Победил «{t}»",
      "polls.act.cancel": "Отменить",
      "polls.act.cancelTip": "Отменить прогноз и вернуть баллы всем участникам",
      "polls.cf.resolve": "Победитель — «{t}». Баллы получат {n}. Изменить итог потом будет нельзя.",
      "polls.cf.resolveYes": "Да, победил «{t}»",
      "polls.cf.cancel": "Прогноз отменится, все баллы вернутся участникам.",
      "polls.cf.cancelYes": "Отменить и вернуть баллы",
      "polls.cf.back": "Назад",
      "polls.ok.end": "Опрос завершён",
      "polls.ok.archive": "Опрос отменён",
      "polls.ok.lock": "Приём ставок закрыт",
      "polls.ok.resolve": "Итог выбран: «{t}»",
      "polls.ok.cancel": "Прогноз отменён, баллы возвращены",
      "polls.selfBet":
        "Вы сделали ставку в этом прогнозе\u00a0— Twitch не даст вам им управлять: закрыть приём, выбрать итог или отменить.",
      "polls.pending": "Twitch подводит итоги — пара секунд…",
      "polls.h.title.poll": "Недавние опросы",
      "polls.h.title.prediction": "Недавние прогнозы",
      "polls.h.back.poll": "Новый опрос",
      "polls.h.back.prediction": "Новый прогноз",
      "polls.h.empty.poll": "Пока пусто. Созданные опросы появятся здесь\u00a0— любой можно повторить в один щелчок.",
      "polls.h.empty.prediction":
        "Пока пусто. Созданные прогнозы появятся здесь\u00a0— любой можно повторить в один щелчок.",
      "polls.h.repeat": "Запустить снова",
      "polls.h.edit": "Изменить перед запуском",
      "polls.h.busy.poll": "Сейчас идёт опрос\u00a0— сначала завершите его",
      "polls.h.busy.prediction": "Сейчас идёт прогноз\u00a0— сначала завершите его",
      "polls.h.loading": "Подтягиваем прошлые с Twitch…",
    },
    en: {
      "polls.button": "Polls & predictions",
      "polls.buttonTip": "Polls & predictions",
      "polls.tab.poll": "Poll",
      "polls.tab.prediction": "Prediction",
      "polls.tab.live": "live",
      "polls.history": "History",
      "polls.f.question": "Question",
      "polls.f.ph.poll": "E.g. What should we play next?",
      "polls.f.ph.prediction": "E.g. Will we beat the boss first try?",
      "polls.f.options": "Choices",
      "polls.f.outcomes": "Outcomes",
      "polls.f.range": "{min} to {max}",
      "polls.f.option": "Choice {n}",
      "polls.f.outcome": "Outcome {n}",
      "polls.f.remove": "Remove",
      "polls.f.duration": "Duration",
      "polls.f.window": "Prediction window",
      "polls.f.create.poll": "Start poll",
      "polls.f.create.prediction": "Start prediction",
      "polls.f.keys": "Enter — next field · Ctrl+Enter — start",
      "polls.f.noPoints": "Channel Points are turned off — predictions aren't available.",
      "polls.ok.poll": "Poll started: “{t}”",
      "polls.ok.prediction": "Prediction started: “{t}”",
      "polls.kind.poll": "Poll",
      "polls.kind.prediction": "Prediction",
      "polls.st.poll": "live",
      "polls.st.ACTIVE": "open",
      "polls.st.LOCKED": "locked",
      "polls.st.RESOLVE_PENDING": "paying out",
      "polls.st.CANCEL_PENDING": "canceling",
      "polls.n.votes": (v) => fmt(v.n) + (v.n === 1 ? " vote" : " votes"),
      "polls.n.people": (v) => fmt(v.n) + (v.n === 1 ? " participant" : " participants"),
      "polls.n.points": (v) => fmt(v.n) + (v.n === 1 ? " point" : " points"),
      "polls.total": "Total: {a} · {b}",
      "polls.act.end": "End poll",
      "polls.act.endTip": "Stop voting and show the results",
      "polls.act.archive": "Cancel",
      "polls.act.archiveTip": "Stop voting and hide the results",
      "polls.act.lock": "Lock",
      "polls.act.lockTip": "Stop taking predictions — then pick the outcome",
      "polls.act.pick": "Pick the winner",
      "polls.act.pickHint": "Click the outcome that happened",
      "polls.act.unpickHint": "Click again to clear the choice",
      "polls.act.resolve": "“{t}” won",
      "polls.act.cancel": "Cancel",
      "polls.act.cancelTip": "Cancel the prediction and refund everyone's points",
      "polls.cf.resolve": "Winner: “{t}”. Points go to {n}. The result can't be changed later.",
      "polls.cf.resolveYes": "Yes, “{t}” won",
      "polls.cf.cancel": "The prediction will be canceled and all points refunded.",
      "polls.cf.cancelYes": "Cancel and refund",
      "polls.cf.back": "Back",
      "polls.ok.end": "Poll ended",
      "polls.ok.archive": "Poll canceled",
      "polls.ok.lock": "Predictions locked",
      "polls.ok.resolve": "Result set: “{t}”",
      "polls.ok.cancel": "Prediction canceled, points refunded",
      "polls.selfBet": "You made a prediction here — Twitch won't let you manage it: lock, pick the result or cancel.",
      "polls.pending": "Twitch is paying out — a couple of seconds…",
      "polls.h.title.poll": "Recent polls",
      "polls.h.title.prediction": "Recent predictions",
      "polls.h.back.poll": "New poll",
      "polls.h.back.prediction": "New prediction",
      "polls.h.empty.poll": "Nothing yet. Polls you start will show up here\u00a0— repeat any in one click.",
      "polls.h.empty.prediction":
        "Nothing yet. Predictions you start will show up here\u00a0— repeat any in one click.",
      "polls.h.repeat": "Start again",
      "polls.h.edit": "Edit before starting",
      "polls.h.busy.poll": "A poll is running — end it first",
      "polls.h.busy.prediction": "A prediction is running — end it first",
      "polls.h.loading": "Fetching past ones from Twitch…",
    },
  });

  const KINDS = ["poll", "prediction"];
  const LIVE_PRED = new Set(["ACTIVE", "LOCKED", "RESOLVE_PENDING", "CANCEL_PENDING"]);
  const REFRESH_LIVE = 5000;
  const REFRESH_IDLE = 20000;

  const drafts = new Map();
  let lastTab = "poll";

  function draftOf(kind) {
    const s = CPX.chat.state;
    const key = ((s && s.login) || "") + "|" + kind;
    let d = drafts.get(key);
    if (!d) {
      d = { title: "", options: ["", ""], duration: P.LIMITS[kind].def };
      drafts.set(key, d);
    }
    return d;
  }
  function resetDraft(kind) {
    const d = draftOf(kind);
    d.title = "";
    d.options = ["", ""];
    d.duration = P.LIMITS[kind].def;
  }

  function liveOf(kind, snap) {
    if (!snap) return null;
    if (kind === "poll") {
      const p = snap.poll;
      return p && p.status === "ACTIVE" && !(p.endsAt > 0 && p.endsAt <= Date.now()) ? p : null;
    }
    return snap.prediction && LIVE_PRED.has(snap.prediction.status) ? snap.prediction : null;
  }

  const COLOR = { BLUE: "blue", PINK: "pink", GREEN: "green", ORANGE: "orange", GREY: "grey", PURPLE: "purple" };
  const colorCls = (c) => "cpx-pp--c-" + (COLOR[c] || "blue");

  let btn = null;
  let pan = null;

  function panelWidth() {
    const r = CPX.ui.chatRect();
    return Math.round(Math.min(380, Math.max(320, r.width - 16)));
  }

  function open(trigger, tab, view) {
    if (pan) pan.close();
    if (!P.canManage()) return;
    const snap = P.snapshot();

    let first = tab && KINDS.includes(tab) ? tab : lastTab;
    if (!tab) {
      if (liveOf("poll", snap) && !liveOf("prediction", snap)) first = "poll";
      else if (liveOf("prediction", snap) && !liveOf("poll", snap)) first = "prediction";
    }
    const st = {
      tab: first,
      view: { poll: "form", prediction: "form" },
      shown: "",
      liveId: "",
      autofocus: true,
      sel: "",
      confirm: "",
      busy: false,
      err: "",
      live: null,
      timer: 0,
      refresh: 0,
      closed: false,
      offs: [],
    };
    if (view && tab) st.view[tab] = view;

    const root = el("div", { class: "cpx-pp" });
    const head = el("div", { class: "cpx-pp__head" });
    const tabsBox = el("div", { class: "cpx-pp__tabs", role: "tablist", "aria-label": t("polls.button") });
    const tabs = {};
    for (const k of KINDS) {
      const b = el("button", { type: "button", class: "cpx-pp__tab cpx-mz cpx-k1", role: "tab", "data-kind": k }, [
        CPX.ui.icon(k === "poll" ? "poll" : "prediction", 16),
        el("span", { class: "cpx-pp__tab-label", text: t("polls.tab." + k) }),
        el("span", { class: "cpx-pp__tab-live", "aria-hidden": "true" }),
      ]);
      b.addEventListener("click", () => switchTab(k));
      tabs[k] = b;
      tabsBox.appendChild(b);
    }

    tabsBox.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = st.tab === "poll" ? "prediction" : "poll";
      switchTab(next);
      tabs[next].focus();
    });
    const histBtn = CPX.ui.iconButton({
      icon: "history",
      label: t("polls.history"),
      tipSide: "top",
      onClick: () => toggleHistory(),
    });
    const closeBtn = CPX.ui.iconButton({
      icon: "close",
      label: CPX.t("ui.close"),
      kind: "danger",
      tip: false,
      onClick: () => pan && pan.close(),
    });
    head.append(tabsBox, el("div", { class: "cpx-pp__head-actions" }, [histBtn, closeBtn]));
    const scroll = el("div", { class: "cpx-pp__scroll" });
    const foot = el("div", { class: "cpx-pp__foot" });
    root.append(head, scroll, foot);
    root.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.isComposing && st.submit) {
        e.preventDefault();
        st.submit();
      }
    });

    function fitHeight() {
      const a = CPX.ui.inputAnchor();
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const avail = a ? a.top - 8 - 12 : vh - 24;
      root.style.maxHeight = Math.max(240, Math.min(avail, vh - 24)) + "px";
    }
    fitHeight();

    let self = null;
    const pop = CPX.ui.popover({
      anchor: CPX.ui.inputAnchor,
      side: "top",
      align: "end",
      offset: 8,
      width: panelWidth(),
      className: "cpx-pp-pop",
      kind: "cpx-polls",
      tone: "panel",
      label: t("polls.button"),
      trigger: trigger || (btn && btn.el) || null,
      content: root,
      onClose: () => {
        st.closed = true;
        clearInterval(st.timer);
        clearTimeout(st.refresh);
        for (const off of st.offs) off();
        if (self && pan === self) pan = null;
        if (btn) btn.setActive(false);
        armWatch();
      },
    });
    if (!pop.open) return null;
    self = { pop, root, st, close: () => pop.close(), render: () => render() };
    pan = self;
    if (btn) btn.setActive(true);
    armWatch();

    const onResize = CPX.throttle(fitHeight, 100);
    window.addEventListener("resize", onResize);
    st.offs.push(() => window.removeEventListener("resize", onResize));
    st.offs.push(P.on("state", () => render()));
    st.offs.push(P.on("history", () => st.shown.startsWith("history:") && render(true)));
    const onVis = () => document.visibilityState === "visible" && scheduleRefresh(0);
    document.addEventListener("visibilitychange", onVis);
    st.offs.push(() => document.removeEventListener("visibilitychange", onVis));

    st.timer = setInterval(() => st.live && st.live.tick && st.live.tick(), 1000);

    function switchTab(k) {
      if (st.tab === k) return;
      st.tab = k;
      lastTab = k;
      st.confirm = "";
      st.err = "";

      st.autofocus = false;
      render();
    }
    function toggleHistory() {
      const k = st.tab;
      st.view[k] = st.view[k] === "history" ? "form" : "history";
      st.confirm = "";
      st.err = "";
      render();
    }

    function scheduleRefresh(ms) {
      clearTimeout(st.refresh);
      if (st.closed) return;
      st.refresh = setTimeout(() => {
        if (st.closed) return;
        if (document.visibilityState !== "visible") return;
        P.fetch({ maxAge: 1500 })
          .catch((e) => log.debug("состояние не прочитано:", e && e.message))
          .finally(() => scheduleRefresh(anyLive() ? REFRESH_LIVE : REFRESH_IDLE));
      }, ms);
    }
    const anyLive = () => {
      const s = P.snapshot();
      return !!(liveOf("poll", s) || liveOf("prediction", s));
    };

    function render(force) {
      if (st.closed) return;
      const snap = P.snapshot();
      for (const k of KINDS) {
        const on = st.tab === k;
        tabs[k].setAttribute("aria-selected", on ? "true" : "false");
        tabs[k].tabIndex = on ? 0 : -1;
        tabs[k].classList.toggle("cpx-pp__tab--live", !!liveOf(k, snap));
      }
      const kind = st.tab;
      const live = liveOf(kind, snap);
      let view = st.view[kind];
      if (view !== "history" && live) view = "live";
      histBtn.setActive(view === "history");

      const key =
        view === "live" ? "live:" + liveKey(live) : view + ":" + kind + (view === "history" && live ? ":busy" : "");
      if (key === st.shown && !force) {
        if (st.live && st.live.update) st.live.update(live, snap);
        return;
      }

      const liveId = view === "live" ? live.id : "";
      if (liveId !== st.liveId) st.sel = "";
      st.liveId = liveId;
      st.confirm = "";

      if (key !== st.shown) st.err = "";
      const wasFocus = focusKey();
      const changed = !!st.shown && key !== st.shown;
      st.shown = key;
      st.live = null;
      st.submit = null;
      scroll.textContent = "";
      foot.textContent = "";
      const pane = el("div", { class: "cpx-pp__view" });
      scroll.appendChild(pane);
      if (view === "live") buildLive(kind, live, snap, pane);
      else if (view === "history") buildHistory(kind, snap, pane);
      else buildForm(kind, snap, pane);

      if (changed) CPX.ui._.appear(pane);
      scroll.scrollTop = 0;
      restoreFocus(wasFocus);
    }
    const liveKey = (x) =>
      [x.kind, x.id, x.status, x.kind === "prediction" ? x.outcomes.length : x.choices.length, x.selfBet ? 1 : 0].join(
        "|",
      );

    function focusKey() {
      const rn = root.getRootNode();
      const a = rn && rn.activeElement;
      return a && root.contains(a) && a.dataset ? a.dataset.ppKey || "" : "";
    }
    function restoreFocus(k) {
      if (!k) return;
      const n = root.querySelector('[data-pp-key="' + CPX.safe.ident(k) + '"]');
      if (n) n.focus();
    }

    function errLine() {
      const n = el("div", { class: "cpx-pp__err cpx-mz cpx-k1 cpx-t-bad", role: "alert" });
      const set = (msg) => {
        st.err = msg || "";
        n.textContent = st.err;
        n.hidden = !st.err;
      };
      set(st.err);
      n.set = set;
      return n;
    }
    function fieldLabel(text, extra) {
      return el("div", { class: "cpx-pp__label" }, [
        el("span", { text }),
        extra ? el("span", { class: "cpx-pp__label-hint", text: extra }) : null,
      ]);
    }

    function buildForm(kind, snap, pane) {
      const L = P.LIMITS[kind];
      const d = draftOf(kind);
      const pred = kind === "prediction";
      const title = CPX.ui.input({
        label: t("polls.f.question"),
        placeholder: t("polls.f.ph." + kind),
        maxLength: L.title,
        counter: true,
        value: d.title,
        onInput: (v) => {
          d.title = v;
          err.set("");
        },
        onEnter: () => focusRow(0),
      });
      title.input.dataset.ppKey = "title";
      const rows = el("div", { class: "cpx-pp__opts" });
      const optErr = el("div", { class: "cpx-pp__field-err", role: "alert", hidden: true });
      const optBox = el("div", { class: "cpx-pp__group" }, [
        fieldLabel(t(pred ? "polls.f.outcomes" : "polls.f.options"), t("polls.f.range", { min: L.min, max: L.max })),
        rows,
        optErr,
      ]);
      const dur = CPX.ui.chips({
        items: L.durations.map((s) => ({ value: s, label: P.fmtDuration(s) })),
        value: L.durations.includes(d.duration) ? d.duration : L.def,
        size: "sm",
        label: t(pred ? "polls.f.window" : "polls.f.duration"),
        onChange: (v) => (d.duration = v),
      });
      const durBox = el("div", { class: "cpx-pp__group" }, [
        fieldLabel(t(pred ? "polls.f.window" : "polls.f.duration")),
        dur,
      ]);
      const err = errLine();
      const noPoints = pred && snap && snap.points === false;
      CPX.el.append(pane, [
        title,
        optBox,
        durBox,
        noPoints
          ? el("div", { class: "cpx-pp__note cpx-mz cpx-k1 cpx-t-well cpx-pp__note--warn" }, [
              CPX.ui.icon("warning", 16),
              el("span", { text: t("polls.f.noPoints") }),
            ])
          : null,
        err,
      ]);

      const inputs = [];
      function paintRows() {
        const filled = d.options.map((o) => !!String(o || "").trim());
        const n = filled.filter(Boolean).length;
        let j = 0;
        inputs.forEach((f, i) => {
          if (f.swatch) {
            const idx = filled[i] ? j++ : -1;
            f.swatch.className =
              "cpx-pp__swatch " +
              (idx < 0 ? "cpx-pp__swatch--empty" : n === 2 && idx === 1 ? "cpx-pp--c-pink" : "cpx-pp--c-blue");
          }
          f.rm.setDisabled(d.options.length <= L.min);
        });
      }
      function addRow(i) {
        const swatch = pred ? el("span", { class: "cpx-pp__swatch", "aria-hidden": "true" }) : null;
        const f = CPX.ui.input({
          placeholder: t(pred ? "polls.f.outcome" : "polls.f.option", { n: i + 1 }),
          maxLength: L.option,
          value: d.options[i] || "",
          onInput: (v) => {
            d.options[i] = v;
            optErr.hidden = true;
            err.set("");

            if (i === d.options.length - 1 && v.trim() && d.options.length < L.max) {
              d.options.push("");
              addRow(d.options.length - 1);
            }
            paintRows();
          },
          onEnter: (v) => {
            if (i + 1 < d.options.length) focusRow(i + 1);
            else submit();
          },
        });
        f.classList.add("cpx-pp__opt-field");
        f.input.dataset.ppKey = "opt" + i;
        const rm = CPX.ui.iconButton({
          icon: "close",
          size: "sm",
          label: t("polls.f.remove"),
          tip: false,
          onClick: () => {
            if (d.options.length <= L.min) return;
            d.options.splice(i, 1);
            rebuildRows();
            focusRow(Math.min(i, d.options.length - 1));
          },
        });
        const row = el("div", { class: "cpx-pp__opt" }, [swatch, f, rm]);
        inputs[i] = { f, rm, swatch };
        rows.appendChild(row);
      }
      function rebuildRows() {
        rows.textContent = "";
        inputs.length = 0;

        while (d.options.length < L.min) d.options.push("");
        if (d.options.length > L.max) d.options.length = L.max;
        const last = d.options[d.options.length - 1];
        if (String(last || "").trim() && d.options.length < L.max) d.options.push("");
        d.options.forEach((_, i) => addRow(i));
        paintRows();
      }
      function focusRow(i) {
        const f = inputs[i] && inputs[i].f;
        if (f) f.focus();
      }
      rebuildRows();

      async function submit() {
        if (st.busy) return;
        const v = P.validate(kind, d);
        title.setError(v.errors.title || null);
        optErr.textContent = v.errors.options || "";
        optErr.hidden = !v.errors.options;
        if (!v.ok) {
          if (v.errors.title) title.focus();
          else if (v.dupe >= 0) focusRow(v.dupe);
          else {
            const empty = d.options.findIndex((o) => !String(o || "").trim());
            focusRow(empty >= 0 ? empty : 0);
          }
          return;
        }
        err.set("");
        st.busy = true;
        create.setLoading(true);
        try {
          await P.create(kind, d);
          resetDraft(kind);
          CPX.ui.toast.ok(t("polls.ok." + kind, { t: v.title }));
          if (pan === self) pan.close();
        } catch (e) {
          if (e && e.code === "invalid") return;
          err.set(P.describe(e));
          log.warn("не создан " + kind + ":", e && (e.mutationCode || e.message));
        } finally {
          st.busy = false;
          if (create.isConnected) create.setLoading(false);
        }
      }
      st.submit = submit;
      const create = CPX.ui.button({
        label: t("polls.f.create." + kind),
        icon: pred ? "prediction" : "poll",
        kind: "primary",
        full: true,
        disabled: !!noPoints,
        onClick: () => submit(),
      });
      create.dataset.ppKey = "create";
      foot.append(create, el("div", { class: "cpx-pp__keys", text: t("polls.f.keys") }));

      if (st.autofocus) {
        st.autofocus = false;
        const target = !d.title.trim() ? title : null;
        setTimeout(() => {
          if (st.closed || !root.isConnected) return;
          if (target) target.focus();
          else
            focusRow(
              Math.max(
                0,
                d.options.findIndex((o) => !String(o || "").trim()),
              ),
            );
        }, 30);
      }
    }

    function buildLive(kind, x, snap, pane) {
      const pred = kind === "prediction";
      const kindLbl = el("span", { class: "cpx-pp__kind" }, [
        el("span", { class: "cpx-pp__dot" + (pred ? " cpx-pp--c-blue" : "") }),
        pred ? el("span", { class: "cpx-pp__dot cpx-pp__dot--2 cpx-pp--c-pink" }) : null,
        el("span", { class: "cpx-pp__kind-text" }),
      ]);
      const clock = el("span", { class: "cpx-pp__clock", "aria-live": "off" }, [
        CPX.ui.icon("clock", 14),
        el("span", { class: "cpx-pp__clock-n" }),
      ]);
      const status = el("div", { class: "cpx-pp__status" }, [kindLbl, clock]);
      const titleEl = el("div", { class: "cpx-pp__title", text: x.title });
      const bar = el("div", { class: "cpx-pp__time" }, el("span", { class: "cpx-pp__time-fill" }));
      const list = el("div", { class: "cpx-pp__res", role: pred ? "radiogroup" : "list", "aria-label": x.title });
      const total = el("div", { class: "cpx-pp__total" });
      const note = el("div", { class: "cpx-pp__note cpx-mz cpx-k1 cpx-t-well" });
      const err = errLine();
      pane.append(status, titleEl, bar, list, total, note, err);

      const items = pred ? x.outcomes : x.choices;
      const rowsById = new Map();
      items.forEach((it, i) => {
        const r = el(pred ? "button" : "div", {
          class: "cpx-pp__row cpx-mz cpx-k1 cpx-t-well" + (pred ? " " + colorCls(it.color) : ""),
          type: pred ? "button" : null,
          role: pred ? "radio" : "listitem",
          "data-pp-key": "o" + i,
        });
        const name = el("span", { class: "cpx-pp__row-name" }, [
          pred ? el("span", { class: "cpx-pp__swatch", "aria-hidden": "true" }) : null,
          el("span", { class: "cpx-pp__row-title", text: it.title }),
          pred ? CPX.ui.icon("check", 14) : null,
        ]);
        const pct = el("span", { class: "cpx-pp__row-pct" });
        const fill = el("span", { class: "cpx-pp__row-fill" });
        const delta = el("span", { class: "cpx-pp__row-delta", "aria-hidden": "true" });
        const sub = el("span", { class: "cpx-pp__row-sub" });
        r.append(
          el("span", { class: "cpx-pp__row-top" }, [name, pct]),
          el("span", { class: "cpx-pp__row-bar" }, [fill, delta]),
          sub,
        );
        if (pred)
          r.addEventListener("click", () => {
            if (!canResolve()) return;
            st.sel = st.sel === it.id ? "" : it.id;
            st.confirm = "";
            paintSel();
            paintNote();
            paintFoot();
          });
        rowsById.set(it.id, { r, pct, fill, delta, sub, it, prev: null });
        list.appendChild(r);
      });

      let cur = x;
      const canResolve = () => pred && !cur.selfBet && (cur.status === "ACTIVE" || cur.status === "LOCKED");
      function paintSel() {
        for (const [id, o] of rowsById) {
          const on = id === st.sel;
          o.r.classList.toggle("cpx-pp__row--sel", on);
          if (pred) o.r.setAttribute("aria-checked", on ? "true" : "false");
        }
        list.classList.toggle("cpx-pp__res--pick", canResolve());
      }

      function update(nx) {
        if (!nx) return;
        cur = nx;
        const its = pred ? nx.outcomes : nx.choices;
        const sum = its.reduce((a, o) => a + (pred ? o.points : o.votes), 0);
        let best = -1;
        for (const o of its) best = Math.max(best, pred ? o.points : o.votes);
        for (const o of its) {
          const row = rowsById.get(o.id);
          if (!row) continue;
          const v = pred ? o.points : o.votes;
          const share = sum > 0 ? v / sum : 0;
          row.pct.textContent = Math.round(share * 100) + "%";

          row.fill.style.setProperty("--f", share.toFixed(4));
          if (row.prev != null && Math.abs(share - row.prev) > 0.0005) {
            row.delta.style.setProperty("--dl", Math.min(share, row.prev).toFixed(4));
            row.delta.style.setProperty("--dw", Math.abs(share - row.prev).toFixed(4));
            row.delta.classList.remove("cpx-on");
            void row.delta.offsetWidth;
            row.delta.classList.add("cpx-on");
          }
          row.prev = share;
          row.sub.textContent = pred
            ? t("polls.n.points", { n: o.points }) + " · " + t("polls.n.people", { n: o.users })
            : t("polls.n.votes", { n: o.votes });
          row.r.classList.toggle("cpx-pp__row--lead", sum > 0 && v === best);
        }
        if (pred) {
          const users = its.reduce((a, o) => a + o.users, 0);
          total.textContent = t("polls.total", {
            a: t("polls.n.points", { n: sum }),
            b: t("polls.n.people", { n: users }),
          });
        } else {
          total.textContent = t("polls.total", {
            a: t("polls.n.votes", { n: sum }),
            b: t("polls.n.people", { n: nx.voters }),
          });
        }
        kindLbl.lastChild.textContent =
          t("polls.kind." + kind) + " · " + t(pred ? "polls.st." + nx.status : "polls.st.poll");
        if (st.sel && !rowsById.has(st.sel)) st.sel = "";
        paintSel();
        paintNote();
        tick();
      }
      let noteSig = null;
      function paintNote() {
        const pending = pred && (cur.status === "RESOLVE_PENDING" || cur.status === "CANCEL_PENDING");

        const what =
          pred && cur.selfBet ? "self" : pending ? "pending" : canResolve() ? (st.sel ? "unpick" : "pick") : "";
        if (what === noteSig) return;
        noteSig = what;
        note.className = "cpx-pp__note cpx-mz cpx-k1 cpx-t-well" + (what === "self" ? " cpx-pp__note--warn" : "");
        note.textContent = "";
        if (what === "self") note.append(CPX.ui.icon("warning", 16), el("span", { text: t("polls.selfBet") }));
        else if (what === "pending") note.append(CPX.ui.spinner(14), el("span", { text: t("polls.pending") }));
        else if (what === "pick") note.append(CPX.ui.icon("info", 16), el("span", { text: t("polls.act.pickHint") }));
        else if (what === "unpick")
          note.append(CPX.ui.icon("info", 16), el("span", { text: t("polls.act.unpickHint") }));
        note.hidden = !what;
      }
      function tick() {
        let left = cur.endsAt ? cur.endsAt - Date.now() : 0;

        if (pred && cur.status === "ACTIVE" && cur.endsAt > 0 && left <= 0) {
          cur = Object.assign({}, cur, { status: "LOCKED" });
          kindLbl.lastChild.textContent = t("polls.kind." + kind) + " · " + t("polls.st.LOCKED");
          if (!st.confirm) paintFoot();
          left = 0;
        }
        const running = cur.status === "ACTIVE";
        const show = running && cur.endsAt > 0 && cur.totalMs > 0;
        clock.hidden = !show;
        bar.hidden = !show;
        if (!show) return;
        clock.lastChild.textContent = P.fmtClock(left);
        const frac = Math.max(0, Math.min(1, left / cur.totalMs));
        bar.firstChild.style.setProperty("--f", frac.toFixed(4));
        const soon = left <= Math.min(10000, cur.totalMs * 0.2);
        clock.classList.toggle("cpx-pp--soon", soon);
        bar.classList.toggle("cpx-pp--soon", soon);

        if (left <= 0 && !st.expired) {
          st.expired = true;
          scheduleRefresh(1200);
        }
      }
      st.expired = false;

      function paintFoot() {
        foot.textContent = "";

        if (st.confirm === "resolve" && !(st.sel && rowsById.has(st.sel))) st.confirm = "";
        if (st.confirm) return foot.appendChild(confirmBox());
        if (!pred) {
          foot.appendChild(
            el("div", { class: "cpx-pp__btns" }, [
              act({
                key: "end",
                label: t("polls.act.end"),
                tip: t("polls.act.endTip"),
                icon: "ppStop",
                kind: "secondary",
                run: () => P.endPoll(cur.id),
                ok: t("polls.ok.end"),
                close: true,
              }),
              act({
                key: "archive",
                label: t("polls.act.archive"),
                tip: t("polls.act.archiveTip"),
                icon: "close",
                kind: "danger-soft",
                run: () => P.endPoll(cur.id, { archive: true }),
                ok: t("polls.ok.archive"),
                close: true,
              }),
            ]),
          );
          return;
        }
        if (cur.status === "RESOLVE_PENDING" || cur.status === "CANCEL_PENDING") return;
        const selIt = st.sel && rowsById.get(st.sel) ? rowsById.get(st.sel).it : null;
        const resolve = CPX.ui.button({
          label: selIt ? t("polls.act.resolve", { t: selIt.title }) : t("polls.act.pick"),
          icon: "ppTrophy",
          kind: "primary",
          full: true,
          disabled: !selIt || !canResolve() || st.busy,
          onClick: () => {
            st.confirm = "resolve";
            paintFoot();
          },
        });
        resolve.dataset.ppKey = "resolve";
        const row = [];
        if (cur.status === "ACTIVE")
          row.push(
            act({
              key: "lock",
              label: t("polls.act.lock"),
              tip: t("polls.act.lockTip"),
              icon: "ppLock",
              kind: "secondary",
              run: () => P.lockPrediction(cur.id),
              ok: t("polls.ok.lock"),
              close: false,
              disabled: cur.selfBet,
            }),
          );
        const cancel = CPX.ui.button({
          label: t("polls.act.cancel"),
          icon: "ppUndo",
          kind: "danger-soft",
          tip: t("polls.act.cancelTip"),
          disabled: cur.selfBet || st.busy,
          onClick: () => {
            st.confirm = "cancel";
            paintFoot();
          },
        });
        cancel.dataset.ppKey = "cancel";
        row.push(cancel);
        foot.append(resolve, el("div", { class: "cpx-pp__btns" }, row));
      }
      function act(o) {
        const b = CPX.ui.button({
          label: o.label,
          icon: o.icon,
          kind: o.kind,
          tip: o.tip,
          disabled: o.disabled || st.busy,
          onClick: () => runAct(o, b),
        });
        b.dataset.ppKey = o.key;
        return b;
      }
      async function runAct(o, b) {
        if (st.busy) return;
        st.busy = true;
        err.set("");
        for (const x2 of foot.querySelectorAll("button")) if (x2 !== b) x2.disabled = true;
        if (b) b.setLoading(true);
        try {
          await o.run();
          CPX.ui.toast.ok(o.ok);
          if (o.close) {
            if (pan === self) pan.close();
            return;
          }
          st.confirm = "";
          st.busy = false;
          P.fetch().catch(() => {});
        } catch (e) {
          err.set(P.describe(e));
          log.warn("действие не выполнено:", e && (e.mutationCode || e.message));
        } finally {
          st.busy = false;
          if (!st.closed && st.live === handle) paintFoot();
        }
      }
      function confirmBox() {
        const selIt = st.sel && rowsById.get(st.sel) ? rowsById.get(st.sel).it : null;
        const isResolve = st.confirm === "resolve" && !!selIt;
        const text = isResolve
          ? t("polls.cf.resolve", { t: selIt.title, n: t("polls.n.people", { n: selIt.users }) })
          : t("polls.cf.cancel");
        const yes = act(
          isResolve
            ? {
                key: "yes",
                label: t("polls.cf.resolveYes", { t: selIt.title }),
                icon: "ppTrophy",
                kind: "primary",
                run: () => P.resolvePrediction(cur.id, selIt.id),
                ok: t("polls.ok.resolve", { t: selIt.title }),
                close: true,
              }
            : {
                key: "yes",
                label: t("polls.cf.cancelYes"),
                icon: "ppUndo",
                kind: "danger",
                run: () => P.cancelPrediction(cur.id),
                ok: t("polls.ok.cancel"),
                close: true,
              },
        );
        yes.classList.add("cpx-btn--full");
        const back = CPX.ui.button({
          label: t("polls.cf.back"),
          kind: "ghost",
          full: true,
          onClick: () => {
            st.confirm = "";
            paintFoot();
          },
        });
        back.dataset.ppKey = "back";
        const box = el(
          "div",
          {
            class:
              "cpx-pp__confirm cpx-mz cpx-k1 cpx-mz-in " +
              (isResolve ? "cpx-t-acc" : "cpx-t-bad cpx-pp__confirm--danger"),
            role: "alertdialog",
            tabindex: "-1",
            "aria-label": text,
          },
          [
            el("div", { class: "cpx-pp__confirm-text" }, [
              CPX.ui.icon(isResolve ? "ppTrophy" : "warning", 16),
              el("span", { text }),
            ]),
            el("div", { class: "cpx-pp__confirm-btns" }, [yes, back]),
          ],
        );
        setTimeout(() => !st.closed && box.isConnected && box.focus(), 20);
        return box;
      }

      const handle = { update: (nx) => update(nx), tick };
      st.live = handle;
      update(x);
      paintFoot();
    }

    function buildHistory(kind, snap, pane) {
      const back = CPX.ui.button({
        label: t("polls.h.back." + kind),
        icon: "chevronLeft",
        kind: "ghost",
        size: "sm",
        onClick: () => {
          st.view[kind] = "form";
          render();
        },
      });
      back.dataset.ppKey = "back";
      pane.appendChild(
        el("div", { class: "cpx-pp__hhead" }, [
          back,
          el("span", { class: "cpx-pp__hname", text: t("polls.h.title." + kind) }),
        ]),
      );
      const items = P.history(kind);
      const busy = !!liveOf(kind, snap);
      const loading = el("div", { class: "cpx-pp__hload" }, [
        CPX.ui.spinner(12),
        el("span", { text: t("polls.h.loading") }),
      ]);
      loading.hidden = true;
      if (!items.length) {
        pane.appendChild(
          el("div", { class: "cpx-pp__empty" }, [
            CPX.ui.icon("history", 22),
            el("span", { text: t("polls.h.empty." + kind) }),
          ]),
        );
      }
      const list = el("div", { class: "cpx-pp__hlist" });
      items.forEach((r, i) => list.appendChild(histCard(kind, r, i, busy)));
      pane.append(list, loading);
      const err = errLine();
      pane.appendChild(err);
      st.histErr = err;

      let done = false;
      P.loadHistory().then(() => (done = true));
      setTimeout(() => {
        if (!done && loading.isConnected) loading.hidden = false;
      }, 250);
    }

    function histCard(kind, r, i, busy) {
      const chips = el("div", { class: "cpx-pp__hchips" });
      const shown = r.options.slice(0, 6);
      shown.forEach((o, j) =>
        chips.appendChild(
          el("span", {
            class:
              "cpx-pp__hchip cpx-k1" +
              (kind === "prediction"
                ? " " + (r.options.length === 2 && j === 1 ? "cpx-pp--c-pink" : "cpx-pp--c-blue")
                : ""),
            text: o,
          }),
        ),
      );
      if (r.options.length > shown.length)
        chips.appendChild(
          el("span", {
            class: "cpx-pp__hchip cpx-k1 cpx-pp__hchip--more",
            text: "+" + (r.options.length - shown.length),
          }),
        );
      const card = el(
        "div",
        {
          class: "cpx-pp__hcard cpx-mz cpx-k1 cpx-t-raised",
          role: "button",
          tabindex: "0",
          "data-pp-key": "h" + i,
          "data-cpx-tip": t("polls.h.edit"),
          "data-cpx-tip-side": "top",
        },
        [
          el("div", { class: "cpx-pp__htop" }, [
            el("span", { class: "cpx-pp__htitle", text: r.title }),
            r.durationSec ? el("span", { class: "cpx-pp__hdur", text: P.fmtDuration(r.durationSec) }) : null,
          ]),
          chips,
        ],
      );
      const L = P.LIMITS[kind];
      const fill = () => {
        const d = draftOf(kind);
        d.title = r.title;
        d.options = r.options.slice(0, L.max);
        d.duration = L.durations.includes(r.durationSec) ? r.durationSec : nearest(L.durations, r.durationSec) || L.def;
        st.view[kind] = "form";
        st.err = "";
        st.autofocus = true;
        render(true);
      };
      card.addEventListener("click", (e) => {
        if (e.target instanceof Element && e.target.closest(".cpx-pp__hplay")) return;
        fill();
      });
      card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target === card) {
          e.preventDefault();
          fill();
        }
      });
      const play = CPX.ui.iconButton({
        icon: "ppPlay",
        kind: "accent",
        label: busy ? t("polls.h.busy." + kind) : t("polls.h.repeat"),
        tipSide: "top",
        className: "cpx-pp__hplay",
        disabled: busy,
        onClick: async () => {
          if (st.busy) return;
          st.busy = true;
          play.classList.add("cpx-pp--busy");
          play.setDisabled(true);
          if (st.histErr) st.histErr.set("");
          try {
            await P.create(kind, {
              title: r.title,
              options: r.options,
              duration: L.durations.includes(r.durationSec)
                ? r.durationSec
                : nearest(L.durations, r.durationSec) || L.def,
            });
            CPX.ui.toast.ok(t("polls.ok." + kind, { t: r.title }));
            if (pan === self) pan.close();
          } catch (e) {
            if (st.histErr) st.histErr.set(P.describe(e));
            log.warn("повтор не запущен:", e && (e.mutationCode || e.message));
          } finally {
            st.busy = false;
            if (play.isConnected) {
              play.classList.remove("cpx-pp--busy");
              play.setDisabled(false);
            }
          }
        },
      });
      play.dataset.ppKey = "hp" + i;
      card.appendChild(play);
      return card;
    }

    render();

    st.autofocus = false;

    scheduleRefresh(0);
    return self;
  }

  function nearest(list, sec) {
    if (!sec) return 0;
    let best = list[0];
    for (const v of list) if (Math.abs(v - sec) < Math.abs(best - sec)) best = v;
    return best;
  }

  const visible = () => CPX.settings.get("polls.button") !== false && P.canManage();
  const pollsOn = () => visible() && P.eligible() !== false;

  function choose(trigger) {
    if (pan) {
      pan.close();
      return;
    }
    if (!pollsOn()) return;
    CPX.ui.menu({
      anchor: trigger,
      trigger,
      side: "top",
      align: "start",
      minWidth: 180,
      label: t("polls.buttonTip"),
      items: [
        { label: t("polls.tab.poll"), icon: "poll", onClick: () => open(trigger, "poll") },
        { label: t("polls.tab.prediction"), icon: "ppTrophy", onClick: () => open(trigger, "prediction") },
      ],
    });
  }

  const lit = (s) => !!(liveOf("poll", s) || liveOf("prediction", s));

  function paintButton() {
    if (!btn) return;
    btn.el.classList.toggle("cpx-pp-ib--live", lit(P.snapshot()));
  }

  const WATCH_MAX = 60000;
  const WATCH_SOON = 10000;
  const WATCH_GRACE = 2000;
  let watchTimer = 0;

  function watchDelay(s) {
    const now = Date.now();
    const due = (at) => (at > 0 ? (at + WATCH_GRACE > now ? at + WATCH_GRACE - now : WATCH_SOON) : WATCH_MAX);
    const poll = liveOf("poll", s);
    const pred = liveOf("prediction", s);
    let ms = Infinity;
    if (poll) ms = Math.min(ms, due(poll.endsAt));
    if (pred)
      ms = Math.min(
        ms,
        pred.status === "ACTIVE" ? due(pred.endsAt) : pred.status === "LOCKED" ? WATCH_MAX : WATCH_SOON,
      );
    return ms === Infinity ? 0 : Math.max(1000, Math.min(WATCH_MAX, ms));
  }

  function armWatch() {
    clearTimeout(watchTimer);
    watchTimer = 0;
    if (!btn || pan || !pollsOn() || document.visibilityState !== "visible") return;
    const ms = watchDelay(P.snapshot());
    if (!ms) return;
    watchTimer = setTimeout(() => {
      watchTimer = 0;
      paintButton();
      if (pan || !pollsOn() || document.visibilityState !== "visible") return;
      P.fetch({ maxAge: 1500 })
        .catch((e) => log.debug("состояние для точки не прочитано:", e && e.message))
        .finally(() => armWatch());
    }, ms);
  }

  function onVisible() {
    if (document.visibilityState !== "visible") {
      clearTimeout(watchTimer);
      watchTimer = 0;
      return;
    }
    paintButton();
    const s = P.snapshot();
    if (!pan && btn && pollsOn() && lit(s) && Date.now() - s.at > WATCH_SOON)
      P.fetch()
        .catch((e) => log.debug("состояние для точки не прочитано:", e && e.message))
        .finally(() => armWatch());
    else armWatch();
  }

  CPX.boot.add(
    "polls:view",
    () => {
      CPX.ui.addIcon("ppLock", ["M5.6 9h8.8v7.3H5.6z", "M7.4 9V7a2.6 2.6 0 0 1 5.2 0v2"]);
      CPX.ui.addIcon("ppStop", ["M6 6h8v8H6z"]);
      CPX.ui.addIcon("ppPlay", ["M7.2 5.2l7.4 4.8-7.4 4.8z"]);
      CPX.ui.addIcon("ppUndo", ["M7.6 5.2L4.2 8.6 7.6 12", "M4.6 8.6h7.2a4 4 0 0 1 0 8H9"]);
      CPX.ui.addIcon("ppGift", [
        "M4.4 8.2h11.2v3H4.4z",
        "M5.4 11.2h9.2v5.2H5.4z",
        "M10 8.2v8.2",
        "M10 8.2C8.6 5.4 6 5 6 6.6c0 1.2 2 1.6 4 1.6",
        "M10 8.2c1.4-2.8 4-3.2 4-1.6 0 1.2-2 1.6-4 1.6",
      ]);
      CPX.ui.addIcon("ppTrophy", [
        "M6.6 3.8h6.8v3.6a3.4 3.4 0 0 1-6.8 0z",
        "M6.6 5.4H4.3v.8a2.6 2.6 0 0 0 2.5 2.6",
        "M13.4 5.4h2.3v.8a2.6 2.6 0 0 1-2.5 2.6",
        "M10 10.8v3",
        "M7 16.3h6",
        "M8.3 13.8h3.4",
      ]);

      btn = CPX.ui.inputButton({
        id: "cpx-polls",
        order: 20,
        icon: "poll",
        title: t("polls.buttonTip"),
        visible: pollsOn,
        onClick: (e, b) => choose(b),

        menu: { label: () => t("polls.buttonTip"), icon: "poll" },
      });
      btn.el.classList.add("cpx-pp-ib");
      const sync = () => {
        btn.update();
        paintButton();
        if (pan && !pollsOn()) pan.close();
        armWatch();
      };
      P.on("state", sync);
      document.addEventListener("visibilitychange", onVisible);
      CPX.settings.on("polls.button", sync);

      CPX.chat.on("attach", () => pan && pan.close());
      CPX.chat.on("detach", () => pan && pan.close());
      CPX.chat.on("change", sync);
      CPX.settings.on("general.lang", () => {
        btn.setTitle(t("polls.buttonTip"));
        if (pan) {
          const tab = pan.st.tab;
          pan.close();
          open(btn.el, tab);
        }
      });
      sync();
    },
    87,
  );

  CPX.diag.add("pollsView", () => ({
    button: !!(btn && btn.el.isConnected),
    live: !!(btn && btn.el.classList.contains("cpx-pp-ib--live")),
    watch: !!watchTimer,
    open: !!pan,
    tab: pan ? pan.st.tab : null,
    shown: pan ? pan.st.shown.split("|")[0] : null,
  }));
}
