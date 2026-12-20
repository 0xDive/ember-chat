export default function pagesModEditor(CPX) {
  CPX.i18n.add({
    ru: {
      "pages.mod.mode": "Способ модерации",
      "pages.mod.m.slider": "Ползунок",
      "pages.mod.m.sliderHint": "Тяните ручку у сообщения: чем дальше, тем строже",
      "pages.mod.m.buttons": "Кнопки",
      "pages.mod.m.buttonsHint": "Бан и мут со сроками у ника, плюс свои кнопки",
      "pages.mod.m.classic": "Классика",
      "pages.mod.m.classicHint": "Только свои кнопки",
      "pages.mod.noteSlider":
        "<b>Ползунок</b> — у каждого сообщения слева: тяните вправо — удалить, мут, бан; влево — разбан. Передумали — верните назад, нажмите Esc или уведите мышь вверх или вниз. <b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — включить или выключить ползунки.",
      "pages.mod.noteClassic":
        "<b>Классика</b> — ваши кнопки у каждого сообщения. <b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — кнопки у сообщений.",
      "pages.mod.try": "Попробуйте",
      "pages.mod.tryReset": "Сбросить пример",
      "pages.mod.tryHint": "Ширина, шрифт и тема — как в вашем чате. Здесь ничего никуда не отправляется.",
      "pages.mod.tryHintDef":
        "Ширина и шрифт — как в чате Twitch по умолчанию; откройте настройки из чата, и пример повторит ваш. Здесь ничего никуда не отправляется.",
      "pages.mod.pv.t1": "стример, а когда следующий стрим?",
      "pages.mod.pv.t2": "заходи на мой канал, там раздача!!!",
      "pages.mod.pv.t3": "чат, кто смотрит с телефона? у меня всё лагает",
      "pages.mod.pv.t4": "раздача скинов, ссылка в профиле",
      "pages.mod.pv.delBy": "(Удалено модератором {mod})",
      "pages.mod.pv.toBy": "(Мут {n} с от {mod})",
      "pages.mod.pv.banBy": "(Бан от {mod})",
      "pages.mod.pv.del": "(удалено)",
      "pages.mod.pv.to": "(мут {d})",
      "pages.mod.pv.ban": "(бан)",
      "pages.mod.stops": "Сроки мута",
      "pages.mod.stopsHint":
        "Ползунок останавливается на каждом сроке по порядку — от короткого к длинному. До 15 сроков, от 1 секунды до 14 дней.",
      "pages.mod.stopsList": "Сроки ползунка",
      "pages.mod.stopRm": "Убрать срок {d}",
      "pages.mod.stopN": "Новый срок",
      "pages.mod.stopUnit": "Единица нового срока",
      "pages.mod.stopDup": "Срок {d} уже есть",
      "pages.mod.stopMax": "Не больше 15 сроков — уберите лишний",
      "pages.mod.stopBad": "Срок — от 1 секунды до 14 дней",
      "pages.mod.stopsEmpty": "Сроков нет — на ползунке останутся удаление и бан.",
      "pages.mod.resetStops": "Сроки возвращены к стандартным",
      "pages.mod.slDel": "Удаление сообщения в начале",
      "pages.mod.slDelHint": "Первая ступень — удалить только это сообщение",
      "pages.mod.slBan": "Бан в конце",
      "pages.mod.slBanHint": "Последняя ступень — за «стенкой» после самого долгого мута",
      "pages.mod.slStep": "Ход ползунка",
      "pages.mod.slStepHint": "Ширина одной ступени; в узком чате ступени сжимаются сами",
      "pages.mod.slStep.s": "Короткий",
      "pages.mod.slStep.m": "Обычный",
      "pages.mod.slStep.l": "Длинный",
      "pages.mod.note":
        "<b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — кнопки у сообщений. <b>Мут</b>: щелчок — лента сроков, Shift+щелчок — прошлый срок ({last}), правый щелчок — 10 минут.",
      "pages.mod.buttons": "Свои кнопки",
      "pages.mod.buttonsHint":
        "Подстановки: {subs}. Команды /ban /timeout /unban /delete выполняет Ember, остальные уходят в чат Twitch.",
      "pages.mod.live": "живая кнопка",
      "pages.mod.liveTip": "В новой системе вместо неё — живые «бан/разбан» и «мут»",
      "pages.mod.add": "Добавить",
      "pages.mod.reset": "По умолчанию",
      "pages.mod.empty": "Своих кнопок нет — у сообщений останутся только «бан» и «мут».",
      "pages.mod.icon": "Значок",
      "pages.mod.iconOf": "Значок кнопки {n}",
      "pages.mod.iconAuto": "Авто — по команде",
      "pages.mod.cmd": "Команда кнопки {n}",
      "pages.mod.up": "Выше",
      "pages.mod.down": "Ниже",
      "pages.mod.remove": "Убрать кнопку",
      "pages.mod.ph": "/timeout {user.name} 300",
      "pages.mod.durs": "Лента мута",
      "pages.mod.dursCard": "Сроки мута в карточке",
      "pages.mod.dursCardHint":
        "Кнопки мута в карточке пользователя, слева направо. Дни — до 14, недели — до 2 (предел Twitch).",
      "pages.mod.dursHint": "8 сроков слева направо. Дни — до 14, недели — до 2 (предел Twitch).",
      "pages.mod.dur": "Срок {n}",
      "pages.mod.unit": "Единица срока {n}",
      "pages.mod.bad": "Срок {n}: число 1–99, дни — до 14, недели — до 2",
      "pages.mod.saveErr": "Не сохранилось — расширение перезагружается? Попробуйте ещё раз",
      "pages.mod.resetActs": "Кнопки возвращены к стандартным",
      "pages.mod.resetDurs": "Сроки ленты возвращены к стандартным",
      "pages.mod.undo": "Вернуть",
      "pages.mod.u.s": "с",
      "pages.mod.u.m": "м",
      "pages.mod.u.h": "ч",
      "pages.mod.u.d": "д",
      "pages.mod.u.w": "н",
      "pages.mod.ut.s": "секунды",
      "pages.mod.ut.m": "минуты",
      "pages.mod.ut.h": "часы",
      "pages.mod.ut.d": "дни (до 14)",
      "pages.mod.ut.w": "недели (до 2)",
      "pages.mod.w.s": ({ n }) => n + " " + CPX.i18n.plural(n, ["секунду", "секунды", "секунд"]),
      "pages.mod.w.m": ({ n }) => n + " " + CPX.i18n.plural(n, ["минуту", "минуты", "минут"]),
      "pages.mod.w.h": ({ n }) => n + " " + CPX.i18n.plural(n, ["час", "часа", "часов"]),
      "pages.mod.w.d": ({ n }) => n + " " + CPX.i18n.plural(n, ["день", "дня", "дней"]),
      "pages.mod.w.w": ({ n }) => n + " " + CPX.i18n.plural(n, ["неделю", "недели", "недель"]),
      "pages.mod.ic.trash": "Корзина",
      "pages.mod.ic.eye": "Глаз",
      "pages.mod.ic.warning": "Предупреждение",
      "pages.mod.ic.shield": "Щит",
      "pages.mod.ic.pin": "Закреп",
      "pages.mod.ic.message": "Сообщение",
      "pages.mod.ic.user": "Человек",
      "pages.mod.ic.clock": "Часы",
      "pages.mod.ic.ban": "Кирпич",
      "pages.mod.ic.check": "Галочка",
      "pages.mod.ic.info": "Инфо",
      "pages.mod.ic.link": "Ссылка",
      "pages.mod.ic.copy": "Копия",
      "pages.mod.ic.smile": "Смайлик",
      "pages.mod.ic.refresh": "Обновить",
      "pages.mod.ic.history": "История",
    },
    en: {
      "pages.mod.mode": "Moderation style",
      "pages.mod.m.slider": "Slider",
      "pages.mod.m.sliderHint": "Drag the handle on a message: the farther, the harsher",
      "pages.mod.m.buttons": "Buttons",
      "pages.mod.m.buttonsHint": "Ban and timeout with durations by the name, plus your buttons",
      "pages.mod.m.classic": "Classic",
      "pages.mod.m.classicHint": "Only your own buttons",
      "pages.mod.noteSlider":
        "<b>Slider</b> — on the left of every message: drag right — delete, timeout, ban; left — unban. Changed your mind — drag back, press Esc or move the mouse up or down. <b>Sword</b> under the chat input: click — Twitch mod view, right-click — turn the sliders on or off.",
      "pages.mod.noteClassic":
        "<b>Classic</b> — your buttons on every message. <b>Sword</b> under the chat input: click — Twitch mod view, right-click — message buttons.",
      "pages.mod.try": "Try it",
      "pages.mod.tryReset": "Reset example",
      "pages.mod.tryHint": "Width, font and theme match your chat. Nothing is sent anywhere from here.",
      "pages.mod.tryHintDef":
        "Width and font match the default Twitch chat; open settings from the chat and the example will match yours. Nothing is sent anywhere from here.",
      "pages.mod.pv.t1": "streamer, when is the next stream?",
      "pages.mod.pv.t2": "come to my channel, giveaway inside!!!",
      "pages.mod.pv.t3": "chat, who is watching on mobile? everything lags for me",
      "pages.mod.pv.t4": "free skins, link in my profile",
      "pages.mod.pv.delBy": "(Deleted by {mod})",
      "pages.mod.pv.toBy": "({n}s Timeout by {mod})",
      "pages.mod.pv.banBy": "(Banned by {mod})",
      "pages.mod.pv.del": "(Deleted)",
      "pages.mod.pv.to": "(Timeout {d})",
      "pages.mod.pv.ban": "(Banned)",
      "pages.mod.stops": "Timeout durations",
      "pages.mod.stopsHint":
        "The slider stops at every duration in order — from the shortest to the longest. Up to 15, from 1 second to 14 days.",
      "pages.mod.stopsList": "Slider durations",
      "pages.mod.stopRm": "Remove duration {d}",
      "pages.mod.stopN": "New duration",
      "pages.mod.stopUnit": "Unit of the new duration",
      "pages.mod.stopDup": "{d} is already there",
      "pages.mod.stopMax": "No more than 15 durations — remove one",
      "pages.mod.stopBad": "Duration — from 1 second to 14 days",
      "pages.mod.stopsEmpty": "No durations — the slider keeps only delete and ban.",
      "pages.mod.resetStops": "Durations reset to defaults",
      "pages.mod.slDel": "Delete message first",
      "pages.mod.slDelHint": "The first step deletes just this message",
      "pages.mod.slBan": "Ban at the end",
      "pages.mod.slBanHint": "The last step — behind a “wall” after the longest timeout",
      "pages.mod.slStep": "Slider travel",
      "pages.mod.slStepHint": "Width of one step; in a narrow chat steps shrink by themselves",
      "pages.mod.slStep.s": "Short",
      "pages.mod.slStep.m": "Normal",
      "pages.mod.slStep.l": "Long",
      "pages.mod.note":
        "<b>Sword</b> under the chat input: click — Twitch mod view, right-click — message buttons. <b>Timeout</b>: click — duration strip, Shift+click — last duration ({last}), right-click — 10 minutes.",
      "pages.mod.buttons": "Custom buttons",
      "pages.mod.buttonsHint":
        "Placeholders: {subs}. /ban /timeout /unban /delete run in Ember, other commands go to Twitch chat.",
      "pages.mod.live": "live button",
      "pages.mod.liveTip": "In the new system the live “ban/unban” and “timeout” replace it",
      "pages.mod.add": "Add",
      "pages.mod.reset": "Defaults",
      "pages.mod.empty": "No custom buttons — messages keep only “ban” and “timeout”.",
      "pages.mod.icon": "Icon",
      "pages.mod.iconOf": "Icon of button {n}",
      "pages.mod.iconAuto": "Auto — by command",
      "pages.mod.cmd": "Command of button {n}",
      "pages.mod.up": "Move up",
      "pages.mod.down": "Move down",
      "pages.mod.remove": "Remove button",
      "pages.mod.ph": "/timeout {user.name} 300",
      "pages.mod.durs": "Timeout strip",
      "pages.mod.dursCard": "Timeouts in the user card",
      "pages.mod.dursCardHint":
        "Timeout buttons in the user card, left to right. Days — up to 14, weeks — up to 2 (Twitch limit).",
      "pages.mod.dursHint": "8 durations, left to right. Days — up to 14, weeks — up to 2 (Twitch limit).",
      "pages.mod.dur": "Duration {n}",
      "pages.mod.unit": "Unit of duration {n}",
      "pages.mod.bad": "Duration {n}: number 1–99, days up to 14, weeks up to 2",
      "pages.mod.saveErr": "Not saved — is the extension reloading? Try again",
      "pages.mod.resetActs": "Buttons reset to defaults",
      "pages.mod.resetDurs": "Timeout durations reset to defaults",
      "pages.mod.undo": "Undo",
      "pages.mod.u.s": "s",
      "pages.mod.u.m": "m",
      "pages.mod.u.h": "h",
      "pages.mod.u.d": "d",
      "pages.mod.u.w": "w",
      "pages.mod.ut.s": "seconds",
      "pages.mod.ut.m": "minutes",
      "pages.mod.ut.h": "hours",
      "pages.mod.ut.d": "days (up to 14)",
      "pages.mod.ut.w": "weeks (up to 2)",
      "pages.mod.w.s": ({ n }) => n + (n === 1 ? " second" : " seconds"),
      "pages.mod.w.m": ({ n }) => n + (n === 1 ? " minute" : " minutes"),
      "pages.mod.w.h": ({ n }) => n + (n === 1 ? " hour" : " hours"),
      "pages.mod.w.d": ({ n }) => n + (n === 1 ? " day" : " days"),
      "pages.mod.w.w": ({ n }) => n + (n === 1 ? " week" : " weeks"),
      "pages.mod.ic.trash": "Trash",
      "pages.mod.ic.eye": "Eye",
      "pages.mod.ic.warning": "Warning",
      "pages.mod.ic.shield": "Shield",
      "pages.mod.ic.pin": "Pin",
      "pages.mod.ic.message": "Message",
      "pages.mod.ic.user": "Person",
      "pages.mod.ic.clock": "Clock",
      "pages.mod.ic.ban": "No entry",
      "pages.mod.ic.check": "Check",
      "pages.mod.ic.info": "Info",
      "pages.mod.ic.link": "Link",
      "pages.mod.ic.copy": "Copy",
      "pages.mod.ic.smile": "Smile",
      "pages.mod.ic.refresh": "Refresh",
      "pages.mod.ic.history": "History",
    },
  });

  const t = CPX.t;

  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  const PICK = [
    "trash",
    "eye",
    "warning",
    "shield",
    "pin",
    "message",
    "user",
    "clock",
    "ban",
    "check",
    "info",
    "link",
    "copy",
    "smile",
    "refresh",
    "history",
  ];
  const SUBS = ["{user.name}", "{user.id}", "{msg.id}", "{msg.text}", "{channel.name}", "{channel.id}", "{my.name}"];
  const UNITS = ["s", "m", "h", "d", "w"];
  const PICK_COLS = 8;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const RING = "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z";
  const ICONS = {
    close: "M5.5 5.5l9 9M14.5 5.5l-9 9",
    check: "M4.5 10.5l3.6 3.6L15.5 6.5",
    plus: "M10 4.5v11M4.5 10h11",
    chevronDown: "M5.5 8l4.5 4.5L14.5 8",
    chevronUp: "M5.5 12l4.5-4.5 4.5 4.5",
    clock: [RING, "M10 6.2V10l2.8 1.8"],
    ban: [RING, "M5.05 5.05l9.9 9.9"],
    checkCircle: [RING, "M6.8 10.2l2.2 2.2 4.3-4.6"],
    trash: [
      "M3.8 5.6h12.4",
      "M8 5.6V3.8h4v1.8",
      "M5.4 5.6l.9 10.6h7.4l.9-10.6",
      "M8.3 8.6v4.8M10 8.6v4.8M11.7 8.6v4.8",
    ],
    pin: ["M6.5 3.2h7", "M8 3.2v4.4L5.3 11.2h9.4L12 7.6V3.2", "M10 11.2v5.6"],
    sword: ["M16.5 3.5l-.7 3.3-6.9 6.9-2.6-2.6 6.9-6.9z", "M4.6 10.6l4.8 4.8", "M6.4 13.6l-2.9 2.9"],
    warning: ["M10 3.3l7.4 13H2.6z", "M10 8.2v3.6", "M10 14.1v.1"],
    info: [RING, "M10 9.2v4.6", "M10 6.4v.1"],
    copy: ["M7.2 7.2h8.3v9.3H7.2z", "M12.8 7.2V3.5H4.5v9.3h2.7"],
    smile: [RING, "M7 11.6c.8 1.3 1.8 1.9 3 1.9s2.2-.6 3-1.9", "M7.6 7.9v.3M12.4 7.9v.3"],
    user: ["M13 6.8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M4.2 16.5c.7-2.8 3-4.3 5.8-4.3s5.1 1.5 5.8 4.3"],
    history: ["M3.6 10a6.4 6.4 0 1 0 1.9-4.5", "M3.4 3.8v3h3", "M10 6.6V10l2.4 1.5"],
    refresh: ["M16 10a6 6 0 1 1-1.8-4.3", "M16.2 3.6v3.5h-3.5"],
    eye: [
      "M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z",
      "M12.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z",
    ],
    link: [
      "M8.6 11.4l2.8-2.8",
      "M9.3 6.3l1.2-1.2a3 3 0 0 1 4.3 4.3l-1.2 1.2",
      "M10.7 13.7l-1.2 1.2a3 3 0 0 1-4.3-4.3l1.2-1.2",
    ],
    message: ["M4.2 4.2h11.6a1 1 0 0 1 1 1v7.6a1 1 0 0 1-1 1H9.2l-4 3v-3h-1a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1z"],
    sliders: [
      "M3.8 6h6.2M14.8 6h1.4M3.8 14h1.4M9.8 14h6.4",
      "M14.6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9.6 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
    ],
    calendar: ["M4 5.5h12v10.7H4z", "M4 8.8h12", "M7.2 3.6v3.4M12.8 3.6v3.4"],
    shield: ["M10 3.2l6 2.3v4.2c0 3.6-2.6 6-6 7.1-3.4-1.1-6-3.5-6-7.1V5.5z"],
  };
  function icon(name, size) {
    const s = document.createElementNS(SVG_NS, "svg");
    s.setAttribute("width", size || 16);
    s.setAttribute("height", size || 16);
    s.setAttribute("viewBox", "0 0 20 20");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("focusable", "false");
    s.setAttribute("class", "ico");
    const def = ICONS[name] || ICONS.close;
    for (const d of Array.isArray(def) ? def : [def]) {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      s.appendChild(p);
    }
    return s;
  }

  const UNIT_SEC = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

  function validPair(p) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const u = String(p[0]).toLowerCase();
    const n = Number(p[1]);
    if (!UNIT_SEC[u] || !Number.isInteger(n) || n < 1 || n > 99) return null;
    if ((u === "d" && n > 14) || (u === "w" && n > 2)) return null;
    return [u, n];
  }

  const ICON_NAMES = [
    "trash",
    "eye",
    "warning",
    "shield",
    "pin",
    "message",
    "user",
    "clock",
    "ban",
    "check",
    "checkCircle",
    "info",
    "link",
    "copy",
    "smile",
    "refresh",
    "history",
    "sword",
    "sliders",
    "calendar",
  ];
  const QRC = { visible: "eye", trashcan: "trash", ban: "ban", unban: "ban", mod: "shield", vip: "user", pin: "pin" };

  function parseAction(pattern) {
    const tm = /^[./]timeout.* (\d+)([mhdw]?)/.exec(pattern);
    if (tm) {
      const sec = Number(tm[1]) * (UNIT_SEC[tm[2]] || 1);
      let l1;
      let l2;
      if (sec < 60) ((l1 = String(sec)), (l2 = "s"));
      else if (sec < 3600) ((l1 = String(Math.floor(sec / 60))), (l2 = "m"));
      else if (sec < 86400) ((l1 = String(Math.floor(sec / 3600))), (l2 = "h"));
      else if (sec < 604800) ((l1 = String(Math.floor(sec / 86400))), (l2 = "d"));
      else ((l1 = sec > 2 * 604800 ? ">2" : String(Math.floor(sec / 604800))), (l2 = "w"));
      return { type: "timeout", line1: l1, line2: l2 };
    }
    if (pattern.startsWith("/ban ")) return { type: "ban", line1: "", line2: "" };
    if (pattern.startsWith("/delete ")) return { type: "delete", line1: "", line2: "" };
    const x = pattern.replace(/[!/.]/g, "");
    return { type: "custom", line1: x.slice(0, 2), line2: x.slice(2, 4) };
  }
  function normIcon(ic) {
    ic = String(ic || "").trim();
    if (!ic) return "";
    const q = /^qrc:\/*buttons\/([a-z]+)\.(?:png|svg)$/i.exec(ic);
    if (q) return QRC[q[1].toLowerCase()] || "";
    if (ICON_NAMES.includes(ic)) return ic;
    return CPX.safe.imgUrl(ic) || "";
  }
  function normAction(a) {
    if (!a || typeof a !== "object") return null;
    const pattern = String(a.pattern == null ? "" : a.pattern)
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, 500);
    if (!pattern) return null;
    return Object.assign({ pattern, icon: normIcon(a.icon) }, parseAction(pattern));
  }

  const LIVE_RE = /^[./](?:ban\s+\{user\.name\}|timeout\s+\{user\.name\}\s+600s?)$/i;
  const liveReplaced = (n) => !!n && (n.type === "ban" || n.type === "timeout") && LIVE_RE.test(n.pattern);
  function durationWords(sec) {
    sec = Math.round(Number(sec) || 0);
    for (const u of ["w", "d", "h", "m"])
      if (sec >= UNIT_SEC[u] && sec % UNIT_SEC[u] === 0) return t("pages.mod.w." + u, { n: sec / UNIT_SEC[u] });
    return t("pages.mod.w.s", { n: sec });
  }

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const def = (key) => CPX.settingsDefs.get(key).def;

  function rich(text, cls) {
    const box = el("p", { class: cls });
    for (const part of String(text).split(/(<b>[^<]*<\/b>)/)) {
      const m = /^<b>([^<]*)<\/b>$/.exec(part);
      box.appendChild(m ? el("b", { text: m[1] }) : document.createTextNode(part));
    }
    return box;
  }

  const LOOK_KEY = "cpx-chat-look";
  const COLOR_RE = /^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.,%\s/]+\))$/i;
  function lookOf(raw) {
    const L = raw && typeof raw === "object" ? raw : {};
    const num = (v, a, z, d) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= a && n <= z ? n : d;
    };
    const light = L.known ? L.light === true : document.documentElement.classList.contains("cpx-light");
    const c = L.known && L.c && typeof L.c === "object" ? L.c : {};
    const col = (v, d) => (typeof v === "string" && COLOR_RE.test(v.trim()) ? v.trim() : d);
    return {
      known: L.known === true,
      w: Math.round(num(L.w, 200, 1600, 340)),
      fs: num(L.fs, 9, 32, 13),
      lh: num(L.lh, 12, 48, 20),
      light,
      ts: L.ts === true,
      me: typeof L.me === "string" ? L.me.slice(0, 25) : "",
      c: {
        bg: col(c.bg, light ? "#ffffff" : "#18181b"),
        text: col(c.text, light ? "#0e0e10" : "#efeff1"),
        alt: col(c.alt, light ? "#323239" : "#dedee3"),
        alt2: col(c.alt2, light ? "#53535f" : "#adadb8"),
        hover: col(c.hover, light ? "rgba(0, 0, 0, 0.05)" : "rgba(255, 255, 255, 0.06)"),
      },
    };
  }
  function storedLook() {
    if (CPX.pages.look) return CPX.pages.look;
    try {
      return JSON.parse(localStorage.getItem(LOOK_KEY) || "null");
    } catch (_) {
      return null;
    }
  }
  let lookSink = null;
  CPX.pages.onLook((raw) => {
    if (raw && raw.known) {
      try {
        localStorage.setItem(LOOK_KEY, JSON.stringify(lookOf(raw)));
      } catch (_) {}
    }
    if (lookSink) lookSink(raw);
  });

  CPX.pages.groupBlock("mod", () => {
    const S = CPX.pages.settings || {};
    const MODES = ["slider", "buttons", "classic"];
    const modeOf = (all) =>
      all["mod.classic"] ? "classic" : MODES.includes(all["mod.mode"]) ? all["mod.mode"] : "slider";
    let mode = modeOf(S);
    let classic = mode === "classic";
    let lastTimeout = CPX.safe.num(S["mod.lastTimeout"], 1, 1209600, 600) | 0;

    let acts = [];
    let durs = [];
    let dirty = false;
    const inflight = { acts: 0, durs: 0, sl: 0, mode: 0 };
    const loadActs = (raw) => {
      acts = (Array.isArray(raw) ? raw : [])
        .map(normAction)
        .filter(Boolean)
        .map((a) => ({ pattern: a.pattern, icon: a.icon }));
    };
    const loadDurs = (raw) => {
      const d = def("mod.timeouts");
      durs = [];
      for (let i = 0; i < 8; i++) durs.push(validPair(Array.isArray(raw) ? raw[i] : null) || d[i].slice());
    };
    loadActs(S["mod.actions"]);
    loadDurs(S["mod.timeouts"]);
    const cleanActs = () =>
      acts.filter((a) => a.pattern.trim()).map((a) => ({ pattern: a.pattern.trim(), icon: a.icon || "" }));

    const status = () => el("p", { class: "error", role: "alert", hidden: true });
    const say = (box, text) => {
      box.textContent = text || "";
      box.hidden = !text;
    };
    const actErr = status();
    const durErr = status();

    function send(kind, changes, errBox) {
      inflight[kind]++;
      return CPX.ext
        .call("settings.set", { changes })
        .catch(() => say(errBox, t("pages.mod.saveErr")))
        .finally(() => inflight[kind]--);
    }
    function commitActs() {
      dirty = false;
      say(actErr, "");
      actUndo.hide();
      return send("acts", { "mod.actions": cleanActs() }, actErr);
    }
    function commitDurs() {
      durUndo.hide();
      return send("durs", { "mod.timeouts": durs.map((p) => [p[0], p[1]]) }, durErr);
    }

    window.addEventListener("pagehide", () => dirty && commitActs());

    function undoBar() {
      const text = el("span");
      const btn = el("button", { type: "button", class: "linkbtn", text: t("pages.mod.undo") });
      const bar = el("span", { class: "mod-undo", role: "status", hidden: true }, [text, btn]);
      let timer = 0;
      let restore = null;
      btn.addEventListener("click", () => {
        const fn = restore;
        bar.hide();
        if (fn) fn();
      });
      bar.show = (msg, fn) => {
        text.textContent = msg + " · ";
        restore = fn;
        bar.hidden = false;
        clearTimeout(timer);
        timer = setTimeout(() => bar.hide(), 15000);
      };
      bar.hide = () => {
        clearTimeout(timer);
        restore = null;

        const had = document.activeElement === btn;
        bar.hidden = true;
        if (had && bar.parentNode) {
          const first = bar.parentNode.querySelector("button");
          if (first) first.focus();
        }
      };
      return bar;
    }
    const actUndo = undoBar();
    const durUndo = undoBar();

    function iconNode(a) {
      const n = normAction(a) || { type: "custom", line1: "", line2: "", icon: "" };
      if (n.icon && /^https:/.test(n.icon)) return el("img", { src: n.icon, alt: "" });
      if (n.icon) return icon(n.icon, 16);
      if (n.type === "delete") return icon("trash", 16);
      if (n.type === "ban") return icon("ban", 16);
      return el("span", { class: "mod-txt" }, [el("span", { text: n.line1 }), el("span", { text: n.line2 })]);
    }

    let picker = null;
    function openPicker(a, wrap, prev, sync) {
      if (picker) {
        const again = picker.prev === prev;
        picker.close(false);
        if (again) return;
      }
      const cap = el("div", { class: "mod-icons__cap", "aria-hidden": "true" });
      const items = [];
      const opt = (id, label, kids, cls) => {
        const b = el(
          "button",
          {
            type: "button",
            class: cls + " cpx-mz cpx-k1",
            role: "menuitemradio",
            "aria-checked": String((a.icon || "") === id),
            "aria-label": label,
            "data-pg-tip": label,
          },
          kids,
        );
        b.addEventListener("click", () => {
          a.icon = id;
          commitActs();
          sync();
          close(true);
        });
        const show = () => (cap.textContent = label);
        b.addEventListener("mouseenter", show);
        b.addEventListener("focus", show);
        items.push(b);
        return b;
      };
      const auto = opt(
        "",
        t("pages.mod.iconAuto"),
        [el("span", { text: t("pages.mod.iconAuto") }), icon("check", 14)],
        "mod-icons__auto",
      );
      const grid = el(
        "div",
        { class: "mod-icons__grid", role: "group" },
        PICK.map((n) => opt(n, t("pages.mod.ic." + n), [icon(n, 18)], "mod-icons__it")),
      );

      const box = el(
        "div",
        { class: "mod-icons cpx-mz cpx-k2 cpx-t-tip", role: "menu", "aria-label": t("pages.mod.icon") },
        [auto, grid, cap],
      );
      const cur = items.find((b) => b.getAttribute("aria-checked") === "true");
      cap.textContent = cur ? cur.getAttribute("aria-label") : "";
      box.addEventListener("mouseleave", () => (cap.textContent = cur ? cur.getAttribute("aria-label") : ""));

      box.addEventListener("keydown", (e) => {
        const i = items.indexOf(document.activeElement);
        let j = -1;
        if (e.key === "Escape") j = -2;
        else if (e.key === "ArrowRight") j = Math.min(items.length - 1, i + 1);
        else if (e.key === "ArrowLeft") j = Math.max(0, i - 1);
        else if (e.key === "ArrowDown") j = i <= 0 ? 1 : Math.min(items.length - 1, i + PICK_COLS);
        else if (e.key === "ArrowUp") j = i <= PICK_COLS ? 0 : i - PICK_COLS;
        else if (e.key === "Home") j = 0;
        else if (e.key === "End") j = items.length - 1;
        else return;
        e.preventDefault();
        e.stopPropagation();
        if (j === -2) close(true);
        else items[j].focus();
      });
      const outside = (e) => !wrap.contains(e.target) && close(false);
      const leave = (e) => e.relatedTarget && !wrap.contains(e.relatedTarget) && close(false);
      function close(refocus) {
        if (picker !== me) return;
        picker = null;
        document.removeEventListener("pointerdown", outside, true);
        wrap.removeEventListener("focusout", leave);
        box.remove();
        prev.setAttribute("aria-expanded", "false");
        if (refocus) prev.focus();
      }
      const me = { prev, close };
      picker = me;
      wrap.appendChild(box);
      prev.setAttribute("aria-expanded", "true");
      document.addEventListener("pointerdown", outside, true);
      wrap.addEventListener("focusout", leave);
      (cur || auto).focus();
    }

    const list = el("div", { class: "mod-list", role: "list" });
    let rows = [];
    function actionRow(a, i) {
      const prev = el("button", {
        type: "button",
        class: "mod-prev cpx-mz cpx-mzb cpx-k1 cpx-t-field",
        title: t("pages.mod.icon"),
        "aria-label": t("pages.mod.iconOf", { n: i + 1 }),
        "aria-haspopup": "menu",
        "aria-expanded": "false",
      });
      const wrap = el("div", { class: "mod-pick" }, [prev]);
      const tag = el("span", {
        class: "mod-tag cpx-mz cpx-k1 cpx-t-raised",
        text: t("pages.mod.live"),
        title: t("pages.mod.liveTip"),
      });
      const field = el("input", {
        type: "text",
        class: "mod-cmd",
        maxlength: 500,
        spellcheck: "false",
        autocomplete: "off",
        placeholder: t("pages.mod.ph"),
        "aria-label": t("pages.mod.cmd", { n: i + 1 }),
      });
      field.value = a.pattern;
      const row = el("div", { class: "mod-act", role: "listitem" });

      const sync = () => {
        const n = normAction(a);
        const live = !classic && liveReplaced(n);
        prev.replaceChildren(iconNode(a));
        tag.hidden = !live;
        row.classList.toggle("mod-act--off", live);
      };
      field.addEventListener("input", () => {
        a.pattern = field.value;
        dirty = true;
      });
      field.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        commitActs();
        sync();
      });
      field.addEventListener("change", () => {
        if (!dirty) return;
        commitActs();
        sync();
      });
      prev.addEventListener("click", () => openPicker(a, wrap, prev, sync));
      const iconBtn = (name, label, cls, disabled, onClick) => {
        const b = el(
          "button",
          { type: "button", class: "ibtn cpx-mz cpx-mzb cpx-k1" + (cls ? " " + cls : ""), "aria-label": label },
          [icon(name, 16)],
        );
        b.disabled = !!disabled;
        b.addEventListener("click", onClick);
        return b;
      };
      const mv = (d, which) => () => {
        const j = i + d;
        if (j < 0 || j >= acts.length) return;
        [acts[i], acts[j]] = [acts[j], acts[i]];
        commitActs();
        renderList();

        const r = rows[j];
        const b = r && (r[which].disabled ? r[which === "up" ? "down" : "up"] : r[which]);
        if (b && !b.disabled) b.focus();
      };
      const up = iconBtn("chevronUp", t("pages.mod.up"), "", i === 0, mv(-1, "up"));
      const down = iconBtn("chevronDown", t("pages.mod.down"), "", i === acts.length - 1, mv(1, "down"));
      const del = iconBtn("close", t("pages.mod.remove"), "ibtn-danger", false, () => {
        acts.splice(i, 1);
        commitActs();
        renderList();
        const r = rows[Math.min(i, rows.length - 1)];
        const f = r ? r.del : addBtn;
        if (f) f.focus();
      });

      row.append(
        wrap,
        el("span", { class: "fld mod-cmdw cpx-mz cpx-k1 cpx-t-field" }, [field]),
        tag,
        el("span", { class: "mod-act__ctl" }, [up, down, del]),
      );
      sync();
      return { el: row, sync, up, down, del, field };
    }
    function renderList() {
      if (picker) picker.close(false);
      rows = acts.map((a, i) => actionRow(a, i));
      list.replaceChildren(...rows.map((r) => r.el));
      if (!rows.length) list.appendChild(el("p", { class: "mod-empty", text: t("pages.mod.empty") }));
    }

    const addBtn = el("button", { type: "button", class: "btn" }, [icon("plus", 16), t("pages.mod.add")]);
    addBtn.addEventListener("click", () => {
      acts.push({ pattern: "/timeout {user.name} 300", icon: "" });
      commitActs();
      renderList();
      const r = rows[rows.length - 1];
      if (r) r.field.focus();
    });
    const resetActs = el("button", { type: "button", class: "btn btn-ghost", text: t("pages.mod.reset") });
    resetActs.addEventListener("click", () => {
      const before = cleanActs();
      const d = def("mod.actions").map((a) => ({ pattern: a.pattern, icon: a.icon }));
      if (same(before, d)) return;
      acts = d;
      commitActs();
      renderList();
      actUndo.show(t("pages.mod.resetActs"), () => {
        acts = before.map((a) => Object.assign({}, a));
        commitActs();
        renderList();
      });
    });
    const subsHint = el("p", { class: "hint" });

    const [hA, hB] = t("pages.mod.buttonsHint").split("{subs}");
    subsHint.append(hA || "");
    SUBS.forEach((s, k) => subsHint.append(k ? " " : "", el("code", { text: s })));
    subsHint.append(hB || "");
    renderList();
    const actsBox = el("div", { class: "sub mod-sec", id: "mod-actions" }, [
      el("h3", { text: t("pages.mod.buttons") }),
      list,
      actErr,
      el("div", { class: "actions" }, [addBtn, resetActs, actUndo]),
      subsHint,
    ]);

    const grid = el("div", { class: "mod-durs" });
    const bad = new Set();
    const showBad = () => say(durErr, bad.size ? t("pages.mod.bad", { n: Math.min(...bad) + 1 }) : "");
    function durCell(i) {
      const p = durs[i];
      const num = el("input", {
        class: "mod-dur__n",
        type: "number",
        min: "1",
        max: "99",
        step: "1",
        inputmode: "numeric",
        "aria-label": t("pages.mod.dur", { n: i + 1 }),
      });
      num.value = String(p[1]);
      const numw = el("span", { class: "fld mod-dur__w cpx-mz cpx-k1 cpx-t-field" }, [num]);
      let unit = p[0];
      const check = () => {
        const wrong = !validPair([unit, Number(num.value)]);
        numw.classList.toggle("bad", wrong);
        num.setAttribute("aria-invalid", String(wrong));
        if (wrong) bad.add(i);
        else bad.delete(i);
        return wrong;
      };
      const save = () => {
        const wrong = check();
        showBad();
        if (wrong) return;
        const next = [unit, Number(num.value)];
        if (durs[i][0] === next[0] && durs[i][1] === next[1]) return;
        durs[i] = next;
        commitDurs();
      };
      num.addEventListener("change", save);
      num.addEventListener("keydown", (e) => e.key === "Enter" && save());
      num.addEventListener("input", check);

      const seg = el("div", { class: "seg", role: "radiogroup", "aria-label": t("pages.mod.unit", { n: i + 1 }) });
      const btns = UNITS.map((u) => {
        const b = el("button", {
          type: "button",
          role: "radio",
          class: "cpx-mz cpx-k1",
          title: t("pages.mod.ut." + u),
          "aria-label": t("pages.mod.ut." + u),
          text: t("pages.mod.u." + u),
        });
        b.addEventListener("click", () => pickUnit(u));
        return b;
      });
      const paintSeg = () =>
        btns.forEach((b, k) => {
          const on = UNITS[k] === unit;
          b.setAttribute("aria-checked", String(on));
          b.tabIndex = on ? 0 : -1;
        });
      function pickUnit(u, focus) {
        unit = u;
        paintSeg();
        if (focus) btns[UNITS.indexOf(u)].focus();
        save();
      }
      seg.addEventListener("keydown", (e) => {
        const k = UNITS.indexOf(unit);
        let j = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (k + 1) % UNITS.length;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (k + UNITS.length - 1) % UNITS.length;
        else return;
        e.preventDefault();
        pickUnit(UNITS[j], true);
      });
      seg.append(...btns);
      paintSeg();
      return el("div", { class: "mod-dur" }, [
        el("span", { class: "mod-dur__cap", "aria-hidden": "true", text: String(i + 1) }),
        numw,
        seg,
      ]);
    }
    function renderDurs() {
      bad.clear();
      showBad();
      grid.replaceChildren(...durs.map((_, i) => durCell(i)));
    }
    const resetDurs = el("button", { type: "button", class: "btn btn-ghost", text: t("pages.mod.reset") });
    resetDurs.addEventListener("click", () => {
      const before = durs.map((p) => p.slice());
      const d = def("mod.timeouts").map((p) => p.slice());
      if (same(before, d)) return renderDurs();
      durs = d;
      commitDurs();
      renderDurs();
      durUndo.show(t("pages.mod.resetDurs"), () => {
        durs = before.map((p) => p.slice());
        commitDurs();
        renderDurs();
      });
    });
    renderDurs();

    const dursTitle = el("h3", { text: t("pages.mod.durs") });
    const dursHint = el("p", { class: "hint", text: t("pages.mod.dursHint") });
    const dursBox = el("div", { class: "sub mod-sec", id: "mod-timeouts" }, [
      dursTitle,
      grid,
      durErr,
      el("div", { class: "actions" }, [resetDurs, durUndo]),
      dursHint,
    ]);

    const MS = CPX.modSlider;
    const STEPS = ["s", "m", "l"];
    const slFrom = (all) => ({
      stops: MS.stops(all["mod.slider"]),
      del: all["mod.sliderDel"] !== false,
      ban: all["mod.sliderBan"] !== false,
      step: STEPS.includes(all["mod.sliderStep"]) ? all["mod.sliderStep"] : "m",
    });
    let sl = slFrom(S);
    const stopErr = status();
    const stopUndo = undoBar();
    function commitSl(changes) {
      if ("mod.slider" in changes) stopUndo.hide();
      return send("sl", changes, stopErr);
    }

    const stopList = el("div", { class: "mod-stops", role: "group", "aria-label": t("pages.mod.stopsList") });
    let stopBtns = [];

    function renderStops(focusAt) {
      stopBtns = sl.stops.map((secs, i) => {
        const label = t("pages.mod.stopRm", { d: MS.short(secs) });
        const b = el("button", { type: "button", class: "mod-stop cpx-mz cpx-k1 cpx-t-raised", "aria-label": label }, [
          el("span", { text: MS.short(secs) }),
          icon("close", 12),
        ]);
        b.addEventListener("click", () => {
          sl.stops = sl.stops.filter((x) => x !== secs);
          say(stopErr, "");
          commitSl({ "mod.slider": sl.stops.slice() });
          renderStops(i);
        });
        return b;
      });
      stopList.replaceChildren(...stopBtns);
      if (!stopBtns.length) stopList.appendChild(el("p", { class: "mod-empty", text: t("pages.mod.stopsEmpty") }));
      if (focusAt != null) (stopBtns[Math.min(focusAt, stopBtns.length - 1)] || addN).focus();
    }

    const AU = ["s", "m", "h", "d"];
    const AUK = { s: 1, m: 60, h: 3600, d: 86400 };
    const addN = el("input", {
      class: "mod-dur__n",
      type: "number",
      min: "1",
      max: "999",
      step: "1",
      inputmode: "numeric",
      placeholder: "15",
      "aria-label": t("pages.mod.stopN"),
    });
    const addNw = el("span", { class: "fld mod-dur__w cpx-mz cpx-k1 cpx-t-field" }, [addN]);
    let addU = "m";
    const addUBtns = AU.map((u) => {
      const b = el("button", { type: "button", role: "radio", class: "cpx-mz cpx-k1", text: CPX.t("msl.u." + u) });
      b.addEventListener("click", () => pickAddU(u));
      return b;
    });
    const addSeg = el(
      "div",
      { class: "seg seg--wide", role: "radiogroup", "aria-label": t("pages.mod.stopUnit") },
      addUBtns,
    );
    function pickAddU(u, focus) {
      addU = u;
      addUBtns.forEach((b, k) => {
        const on = AU[k] === u;
        b.setAttribute("aria-checked", String(on));
        b.tabIndex = on ? 0 : -1;
      });
      if (focus) addUBtns[AU.indexOf(u)].focus();
    }
    addSeg.addEventListener("keydown", (e) => {
      const k = AU.indexOf(addU);
      let j = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (k + 1) % AU.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (k + AU.length - 1) % AU.length;
      else return;
      e.preventDefault();
      pickAddU(AU[j], true);
    });
    pickAddU("m");
    const addStopBtn = el("button", { type: "button", class: "btn" }, [icon("plus", 16), t("pages.mod.add")]);
    function addStop() {
      const n = Number(addN.value);
      const secs = n * AUK[addU];
      if (!addN.value || !Number.isInteger(n) || n < 1 || secs > MS.MAX) {
        addNw.classList.add("bad");
        addN.focus();
        return say(stopErr, t("pages.mod.stopBad"));
      }
      if (sl.stops.includes(secs)) return say(stopErr, t("pages.mod.stopDup", { d: MS.short(secs) }));
      if (sl.stops.length >= MS.MAX_STOPS) return say(stopErr, t("pages.mod.stopMax"));
      say(stopErr, "");
      sl.stops = MS.stops(sl.stops.concat(secs));
      commitSl({ "mod.slider": sl.stops.slice() });
      addN.value = "";
      renderStops();
      const nb = stopBtns[sl.stops.indexOf(secs)];
      if (nb) {
        nb.classList.add("mod-stop--new");
        setTimeout(() => nb.classList.remove("mod-stop--new"), 1200);
      }
      addN.focus();
    }
    addStopBtn.addEventListener("click", addStop);
    addN.addEventListener("keydown", (e) => e.key === "Enter" && addStop());
    addN.addEventListener("input", () => {
      addNw.classList.remove("bad");
      say(stopErr, "");
    });
    const resetStops = el("button", { type: "button", class: "btn btn-ghost", text: t("pages.mod.reset") });
    resetStops.addEventListener("click", () => {
      const before = sl.stops.slice();
      const d = MS.DEF.slice();
      if (same(before, d)) return;
      sl.stops = d;
      say(stopErr, "");
      commitSl({ "mod.slider": d.slice() });
      renderStops();
      stopUndo.show(t("pages.mod.resetStops"), () => {
        sl.stops = before.slice();
        commitSl({ "mod.slider": before.slice() });
        renderStops();
      });
    });
    renderStops();
    const stopsBox = el("div", { class: "sub mod-sec", id: "mod-stops" }, [
      el("h3", { text: t("pages.mod.stops") }),
      stopList,
      el("div", { class: "mod-stop-add" }, [addNw, addSeg, addStopBtn]),
      stopErr,
      el("div", { class: "actions" }, [resetStops, stopUndo]),
      el("p", { class: "hint", text: t("pages.mod.stopsHint") }),
    ]);

    function switchRow(key, prop, label) {
      const id = "s-" + key.replace(/\./g, "-");
      const input = el("input", { type: "checkbox", class: "switch", id });
      input.checked = sl[prop];
      input.addEventListener("change", () => {
        sl[prop] = input.checked;
        commitSl({ [key]: input.checked });
      });
      const row = el("label", { class: "srow", for: id }, [
        el("span", { class: "srow__text" }, [
          el("span", { class: "srow__label", text: t(label) }),
          el("span", { class: "srow__hint", text: t(label + "Hint") }),
        ]),
        input,
      ]);
      return { row, sync: () => (input.checked = sl[prop]) };
    }
    const delRow = switchRow("mod.sliderDel", "del", "pages.mod.slDel");
    const banRow = switchRow("mod.sliderBan", "ban", "pages.mod.slBan");
    const stepBtns = STEPS.map((k) => {
      const b = el("button", {
        type: "button",
        role: "radio",
        class: "cpx-mz cpx-k1",
        text: t("pages.mod.slStep." + k),
      });
      b.addEventListener("click", () => pickStep(k));
      return b;
    });
    const stepSeg = el(
      "div",
      { class: "seg seg--wide", role: "radiogroup", "aria-label": t("pages.mod.slStep") },
      stepBtns,
    );
    const paintStep = () =>
      stepBtns.forEach((b, i) => {
        const on = STEPS[i] === sl.step;
        b.setAttribute("aria-checked", String(on));
        b.tabIndex = on ? 0 : -1;
      });
    function pickStep(k, focus) {
      if (focus) stepBtns[STEPS.indexOf(k)].focus();
      if (k === sl.step) return;
      sl.step = k;
      paintStep();
      commitSl({ "mod.sliderStep": k });
    }
    stepSeg.addEventListener("keydown", (e) => {
      const i = STEPS.indexOf(sl.step);
      let j = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = Math.min(STEPS.length - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = Math.max(0, i - 1);
      else return;
      e.preventDefault();
      pickStep(STEPS[j], true);
    });
    paintStep();
    const stepRow = el("div", { class: "srow srow--static" }, [
      el("span", { class: "srow__text" }, [
        el("span", { class: "srow__label", text: t("pages.mod.slStep") }),
        el("span", { class: "srow__hint", text: t("pages.mod.slStepHint") }),
      ]),
      stepSeg,
    ]);

    let look = lookOf(storedLook());
    const pvList = CPX.el("div", { class: "mod-pv__list" });
    const pv = CPX.el("div", { class: "mod-pv" }, [pvList]);
    const tryHint = el("p", { class: "hint" });
    const tryReset = el("button", { type: "button", class: "linkbtn", text: t("pages.mod.tryReset"), hidden: true });
    tryReset.addEventListener("click", () => pvBuild());
    const tryBox = el("div", { class: "sub mod-sec mod-try", id: "mod-try" }, [
      el("div", { class: "mod-try__head" }, [el("h3", { text: t("pages.mod.try") }), tryReset]),
      pv,
      tryHint,
    ]);
    const dimDeleted = S["chat.deletedDim"] !== false;
    const SAMPLES = [
      ["mila_v", "var(--sample-pink)", "t1"],
      ["spam_bot_3000", "var(--sample-green)", "t2"],
      ["kotik_228", "var(--sample-blue)", "t3"],
      ["spam_bot_3000", "var(--sample-green)", "t4"],
    ];
    let pvCtxs = [];

    function pvLine(user, color, text, ts) {
      const mod = CPX.el("span", { class: "cpx-mod cpx-mod--sl" });
      const body = CPX.el("span", { class: "cpx-body", text });
      const name = CPX.el("span", { class: "cpx-name", style: { color } }, [
        CPX.el("span", { class: "cpx-name__dn", text: user.login }),
      ]);
      const main = CPX.el("span", { class: "cpx-msg__main" }, [
        CPX.el("span", { class: "cpx-ts", text: ts }),
        mod,
        CPX.el("span", { class: "cpx-user" }, [CPX.el("span", { class: "cpx-badges" }), name]),
        CPX.el("span", { class: "cpx-colon", text: ": ", "aria-hidden": "true" }),
        body,
      ]);
      const line = CPX.el("div", { class: "cpx-msg" }, [CPX.el("div", { class: "cpx-msg__in" }, [main])]);
      const ctx = { user, text, deleted: null, el: { line, mod, body } };
      line._pv = ctx;
      return ctx;
    }
    function pvBuild() {
      for (const c of pvCtxs) clearTimeout(c.user.timer);
      const users = new Map();
      const now = Date.now();
      pvCtxs = SAMPLES.map(([login, color, key], i) => {
        if (!users.has(login)) users.set(login, { login, banned: false, timer: 0 });
        const ts = new Date(now - (SAMPLES.length - i) * 47000).toLocaleTimeString(CPX.i18n.lang, {
          hour: "2-digit",
          minute: "2-digit",
        });
        return pvLine(users.get(login), color, t("pages.mod.pv." + key), ts);
      });
      pvList.replaceChildren(...pvCtxs.map((c) => c.el.line));
      pvCtxs.forEach(pvHandle);
      tryReset.hidden = true;
    }
    const pvHandle = (c) => c.el.mod.replaceChildren(MS.handle({ banned: c.user.banned }));
    const pvPaintUser = (u) => pvCtxs.forEach((c) => c.user === u && pvHandle(c));

    function pvMark(c, info) {
      c.deleted = info;
      const me = look.me;
      const tag =
        info.action === "ban"
          ? me
            ? t("pages.mod.pv.banBy", { mod: me })
            : t("pages.mod.pv.ban")
          : info.action === "timeout"
            ? me
              ? t("pages.mod.pv.toBy", { n: info.secs, mod: me })
              : t("pages.mod.pv.to", { d: MS.short(info.secs) })
            : me
              ? t("pages.mod.pv.delBy", { mod: me })
              : t("pages.mod.pv.del");
      const body = c.el.body;
      body.textContent = "";
      if (dimDeleted) {
        c.el.line.classList.add("cpx-del");
        body.append(c.text, CPX.el("span", { class: "cpx-del-tag", text: tag }));
      } else
        body.append(
          CPX.el("span", { class: "cpx-del-detailed", text: c.text }),
          CPX.el("span", { class: "cpx-del-by", text: tag }),
        );
      c.el.line.classList.add("cpx-mod-dim");
    }
    MS.attach(pvList, {
      ctx: (line) => line._pv || null,
      plan: (c) => MS.plan({ stops: sl.stops, del: sl.del && !c.deleted, ban: sl.ban, unban: c.user.banned }),
      step: () => MS.STEP[sl.step] || MS.STEP.m,
      apply(c, step) {
        const u = c.user;
        tryReset.hidden = false;
        if (step.kind === "del") return pvMark(c, { action: "delete" });
        clearTimeout(u.timer);
        if (step.kind === "unban") u.banned = false;
        else {
          u.banned = true;
          const info = step.kind === "ban" ? { action: "ban" } : { action: "timeout", secs: step.secs };
          for (const x of pvCtxs) if (x.user === u) pvMark(x, info);

          if (step.kind === "to" && step.secs <= 60) {
            u.timer = setTimeout(() => {
              u.banned = false;
              pvPaintUser(u);
            }, step.secs * 1000);
          }
        }
        pvPaintUser(u);
      },
    });
    function applyLook() {
      pv.classList.toggle("tw-root--theme-light", look.light);
      pv.classList.toggle("tw-root--theme-dark", !look.light);
      pvList.classList.toggle("cpx-ts-on", look.ts);
      const st = pv.style;
      st.width = look.w + "px";
      st.fontSize = look.fs + "px";
      st.lineHeight = look.lh + "px";
      st.setProperty("--color-background-base", look.c.bg);
      st.setProperty("--color-text-base", look.c.text);
      st.setProperty("--color-text-alt", look.c.alt);
      st.setProperty("--color-text-alt-2", look.c.alt2);
      st.setProperty("--color-background-interactable-alpha-hover", look.c.hover);
      tryHint.textContent = t(look.known ? "pages.mod.tryHint" : "pages.mod.tryHintDef");
    }
    applyLook();
    pvBuild();

    lookSink = (raw) => {
      look = lookOf(raw);
      applyLook();
    };

    const modeRaw = { "mod.mode": S["mod.mode"], "mod.classic": !!S["mod.classic"] };
    const modeErr = status();
    const tileEls = MODES.map((m) => {
      const b = el("button", { type: "button", role: "radio", class: "mod-mode cpx-mz cpx-k1" }, [
        el("span", { class: "mod-mode__t", text: t("pages.mod.m." + m) }),
        el("span", { class: "mod-mode__h", text: t("pages.mod.m." + m + "Hint") }),
      ]);
      b.addEventListener("click", () => pickMode(m));
      return b;
    });
    const tiles = el("div", { class: "mod-modes", role: "radiogroup", "aria-label": t("pages.mod.mode") }, tileEls);
    tiles.addEventListener("keydown", (e) => {
      const k = MODES.indexOf(mode);
      let j = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (k + 1) % MODES.length;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (k + MODES.length - 1) % MODES.length;
      else return;
      e.preventDefault();
      pickMode(MODES[j]);
      tileEls[j].focus();
    });
    const paintTiles = () =>
      tileEls.forEach((b, k) => {
        const on = MODES[k] === mode;
        b.setAttribute("aria-checked", String(on));
        b.tabIndex = on ? 0 : -1;
      });
    function pickMode(m) {
      if (m === mode) return;
      modeRaw["mod.mode"] = m;
      modeRaw["mod.classic"] = false;
      setMode(m);
      say(modeErr, "");
      send("mode", { "mod.mode": m, "mod.classic": false, "mod.modeChosen": true }, modeErr);
    }
    function setMode(m) {
      mode = m;
      classic = m === "classic";
      paintTiles();
      paintNote();
      paintTail();
      rows.forEach((r) => r.sync());
    }
    const noteBox = el("div", { class: "mod-notew" });
    function paintNote() {
      const key =
        mode === "slider" ? "pages.mod.noteSlider" : mode === "classic" ? "pages.mod.noteClassic" : "pages.mod.note";
      noteBox.replaceChildren(rich(t(key, { last: durationWords(lastTimeout) }), "mod-note cpx-mz cpx-k1 cpx-t-well"));
    }
    const tail = el("div", { class: "mod-ed" });
    const sliderBox = el("div", { class: "mod-slider" }, [
      tryBox,
      stopsBox,
      el("div", { class: "mod-slopts" }, [delRow.row, banRow.row, stepRow]),
    ]);
    function paintTail() {
      const card = mode !== "buttons";
      dursTitle.textContent = t(card ? "pages.mod.dursCard" : "pages.mod.durs");
      dursHint.textContent = t(card ? "pages.mod.dursCardHint" : "pages.mod.dursHint");
      tail.replaceChildren(...(mode === "slider" ? [sliderBox, dursBox] : [actsBox, dursBox]));
    }
    paintTiles();
    paintNote();
    paintTail();

    function external(ch) {
      if ("mod.mode" in ch || "mod.classic" in ch) {
        if ("mod.mode" in ch) modeRaw["mod.mode"] = ch["mod.mode"];
        if ("mod.classic" in ch) modeRaw["mod.classic"] = !!ch["mod.classic"];
        const m = modeOf(modeRaw);
        if (m !== mode) setMode(m);
      }
      if (!inflight.sl) {
        const was = sl;
        sl = slFrom(
          Object.assign(
            { "mod.slider": was.stops, "mod.sliderDel": was.del, "mod.sliderBan": was.ban, "mod.sliderStep": was.step },
            ch,
          ),
        );
        if (!same(was.stops, sl.stops)) {
          stopUndo.hide();
          renderStops();
        }
        if (was.del !== sl.del) delRow.sync();
        if (was.ban !== sl.ban) banRow.sync();
        if (was.step !== sl.step) paintStep();
      }
      if ("mod.lastTimeout" in ch) {
        lastTimeout = CPX.safe.num(ch["mod.lastTimeout"], 1, 1209600, 600) | 0;
        paintNote();
      }
      if ("mod.actions" in ch && !inflight.acts && !dirty && !same(ch["mod.actions"], cleanActs())) {
        loadActs(ch["mod.actions"]);
        actUndo.hide();
        renderList();
      }
      if ("mod.timeouts" in ch && !inflight.durs) {
        const was = durs;
        loadDurs(ch["mod.timeouts"]);
        if (!same(was, durs)) {
          durUndo.hide();
          renderDurs();
        }
      }
    }
    CPX.ext.on("settings.changed", (d) => d && d.changes && CPX.safely("page:mod:sync", () => external(d.changes)));

    CPX.ext.on("ext:reconnect", () =>
      CPX.ext
        .call("settings.getAll")
        .then((all) => CPX.safely("page:mod:sync", () => external(all)))
        .catch(() => {}),
    );

    return { head: el("div", { class: "mod-head" }, [tiles, modeErr, noteBox]), tail };
  });
}
