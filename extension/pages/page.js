/* Ember */
(() => {
"use strict";
const CPX = Object.create(null);
// ── src/common/00_core.js ──


CPX.version = "0.0.1";
CPX.world = "page";
CPX.dev = false;

/* ── Журнал ──────────────────────────────────────────────────────────────────
 * Кольцо последних записей — для диагностики (popup «Скопировать журнал», стенд
 * проверки). В консоль пишем тихо: на Twitch консоль и так шумная, поэтому info —
 * через console.debug (видно только с уровнем Verbose), warn/error — как есть.
 */
(() => {
  const RING_MAX = 500;
  const ring = [];

  function fmt(a) {
    if (a instanceof Error) return a.name + ": " + a.message;
    if (typeof a === "string") return a;
    try {
      return JSON.stringify(a);
    } catch (_) {
      return String(a);
    }
  }

  function push(level, scope, args) {
    const entry = { t: Date.now(), level, scope, msg: args.map(fmt).join(" ").slice(0, 2000) };
    ring.push(entry);
    if (ring.length > RING_MAX) ring.shift();
    const tag = "[C+ " + scope + "]";
    if (level === "error") console.error(tag, ...args);
    else if (level === "warn") console.warn(tag, ...args);
    else if (level === "info" || CPX.dev) console.debug(tag, ...args);
  }

  CPX.log = function (scope) {
    return {
      debug: (...a) => push("debug", scope, a),
      info: (...a) => push("info", scope, a),
      warn: (...a) => push("warn", scope, a),
      error: (...a) => push("error", scope, a),
    };
  };
  CPX.log.ring = () => ring.slice();
})();

/* ── Защита от падений ────────────────────────────────────────────────────────
 * Всё, что трогает внутренности Twitch или данные извне, заворачивается в guard:
 * ошибка ломает только эту функцию, пишется в журнал ОДИН раз на вид ошибки
 * (иначе ошибка в обработчике строки заспамит журнал на людном канале).
 */
(() => {
  const seen = new Map();
  const log = CPX.log("guard");

  CPX.report = function (scope, err) {
    const key = scope + "|" + (err && err.message);
    const n = (seen.get(key) || 0) + 1;
    seen.set(key, n);
    if (seen.size > 500) seen.clear();
    if (n === 1 || n === 100 || n === 10000) {
      log.error(scope + (n > 1 ? " (×" + n + ")" : ""), err && err.stack ? err.stack.split("\n").slice(0, 4).join(" | ") : err);
    }
  };

  CPX.guard = function (scope, fn) {
    return function (...args) {
      try {
        const r = fn.apply(this, args);
        if (r && typeof r.then === "function") return r.catch((e) => CPX.report(scope, e));
        return r;
      } catch (e) {
        CPX.report(scope, e);
        return undefined;
      }
    };
  };

  /** Выполнить один раз сразу, с защитой. */
  CPX.safely = function (scope, fn) {
    return CPX.guard(scope, fn)();
  };
})();

/* ── Мелкие утилиты ─────────────────────────────────────────────────────────── */

CPX.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

CPX.debounce = function (fn, ms) {
  let t = 0;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
};

CPX.throttle = function (fn, ms) {
  let last = 0;
  let t = 0;
  let pendingArgs = null;
  return function (...args) {
    const now = Date.now();
    const left = last + ms - now;
    if (left <= 0) {
      last = now;
      fn.apply(this, args);
    } else {
      pendingArgs = args;
      if (!t) {
        t = setTimeout(() => {
          t = 0;
          last = Date.now();
          const a = pendingArgs;
          pendingArgs = null;
          fn.apply(this, a);
        }, left);
      }
    }
  };
};

/** Случайный идентификатор (не для криптографии). */
CPX.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Ограниченный кэш «последних использованных». */
CPX.LRU = class {
  constructor(max) {
    this.max = max;
    this.map = new Map();
  }
  get(k) {
    if (!this.map.has(k)) return undefined;
    const v = this.map.get(k);
    this.map.delete(k);
    this.map.set(k, v);
    return v;
  }
  has(k) {
    return this.map.has(k);
  }
  set(k, v) {
    if (this.map.has(k)) this.map.delete(k);
    this.map.set(k, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
    return this;
  }
  delete(k) {
    return this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
  get size() {
    return this.map.size;
  }
};

// ── src/common/05_emitter.js ──
/* Маленький источник событий: on/once/off/emit. on() возвращает функцию отписки.
 * Ошибка одного подписчика не мешает остальным (guard). */

CPX.Emitter = class {
  constructor() {
    this._h = new Map();
  }

  on(name, fn) {
    let set = this._h.get(name);
    if (!set) this._h.set(name, (set = new Set()));
    set.add(fn);
    return () => this.off(name, fn);
  }

  once(name, fn) {
    const off = this.on(name, (...a) => {
      off();
      fn(...a);
    });
    return off;
  }

  off(name, fn) {
    const set = this._h.get(name);
    if (set) {
      set.delete(fn);
      if (!set.size) this._h.delete(name);
    }
  }

  emit(name, ...args) {
    const set = this._h.get(name);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(...args);
      } catch (e) {
        CPX.report("emit:" + name, e);
      }
    }
  }
};

// ── src/common/06_clock.js ──
/* Часы серверов: «серверное сейчас» у человека со сбитыми часами компьютера.
 *
 * Зачем (клиент 5.4.1, 03.10.2026): время С СЕРВЕРА — метки сообщений Twitch, createdAt/expiresAt из
 * GraphQL, сроки пропусков и подписки с нашего сервера — нельзя сравнивать с часами компьютера: у людей
 * они сбиты на секунды (Windows без службы времени), минуты и часы («подведённые руками»). Спешащие часы
 * считали свежий мут истёкшим (кнопка «бан» вместо «разбан»), закрывали ставки прогноза раньше времени;
 * отстающие — не дочитывали свежее в ленте карточки и держали протухший пропуск.
 *
 * Как (образец — клиент, src/util/ServerClock): на каждую серверную метку ЖИВОГО события запоминаем
 * «время сервера − часы компьютера в миг приёма». Сеть только задерживает — оценка = НАИБОЛЬШЕЕ из этих
 * значений за 10 минут. Серверное «сейчас» = часы компьютера + оценка. Часы компьютера перевели или машина
 * спала (Date.now() − performance.now() скакнуло больше чем на 2 с) — замеры сброшены. Замеров нет —
 * оценка 0: всё как раньше, по часам компьютера. Серверы Twitch и наш сверены по NTP — одна оценка годится
 * для любых серверных времён.
 *
 * Источники: мир страницы — метки живых чужих сообщений чата (main/31_clock.js; сверено 03.10: m.timestamp
 * Twitch — время сервера, от часов страницы не зависит); фон — заголовок Date ответов chat.offline.invalid и
 * gql.twitch.tv (bg/29_clock.js, точность — секунда). Мир страницы без своих замеров (тихий чат) берёт
 * оценку фона (hint).
 *
 * Сравнения местного с местным (паузы, тайм-ауты, «сколько провисело», сроки, отсчитанные от Date.now())
 * остаются на Date.now() — их сбитые часы не задевают.
 *
 * API (CPX.clock):
 *   now() — серверное «сейчас» (мс); toLocal(серверные мс) → тот же миг по часам компьютера (для таймеров
 *   и сравнения с Date.now(); 0/не число — как есть); offset() — оценка (мс, сервер − компьютер);
 *   sample(серверные мс, приём по Date.now()) — замер; hint(оценка | null) — оценка извне, пока своих
 *   замеров нет; on(fn(оценка)) → отписка — оценка изменилась на 250 мс и больше (или сброс); state().
 */

CPX.clock = (() => {
  const WINDOW = 10 * 60000; // замеры старше — не в счёт
  const JUMP = 2000; // скачок часов компьютера — сброс
  const NOTIFY = 250; // о меньших сдвигах оценки не объявляем
  const ev = new CPX.Emitter();
  const perf = typeof performance === "object" && performance && typeof performance.now === "function" ? performance : null;
  const base = () => (perf ? Date.now() - perf.now() : 0);
  let samples = []; // [приём (Date.now), значение]; соседние в пределах секунды слиты (наибольшее)
  let est = null; // наибольшее за окно; null — своих замеров нет
  let hinted = null;
  let anchor = base();
  let told = 0;
  let resets = 0;

  function recompute() {
    est = null;
    for (const s of samples) if (est == null || s[1] > est) est = s[1];
  }

  function checkJump() {
    if (!perf) return;
    const b = base();
    if (Math.abs(b - anchor) <= JUMP) return;
    anchor = b;
    if (!samples.length && hinted == null) return;
    samples = [];
    est = null;
    hinted = null;
    resets++;
    announce(true);
  }

  function offset() {
    checkJump();
    if (samples.length && samples[0][0] < Date.now() - WINDOW) {
      const lim = Date.now() - WINDOW;
      while (samples.length && samples[0][0] < lim) samples.shift();
      recompute();
    }
    if (est != null) return est;
    return hinted != null ? hinted : 0;
  }

  function announce(force) {
    const o = offset();
    if (!force && Math.abs(o - told) < NOTIFY) return;
    told = o;
    ev.emit("change", o);
  }

  function sample(serverMs, recvAt) {
    if (!(serverMs > 1e12) || !(recvAt > 1e12)) return;
    checkJump();
    const v = serverMs - recvAt;
    if (!Number.isFinite(v)) return;
    const last = samples[samples.length - 1];
    if (last && recvAt - last[0] < 1000) {
      if (v > last[1]) last[1] = v;
    } else samples.push([recvAt, v]);
    if (est == null || v > est) est = v;
    if (samples.length > 1200) {
      samples.shift();
      recompute();
    }
    announce(false);
  }

  return {
    now: () => Date.now() + offset(),
    toLocal: (ms) => (ms > 0 ? ms - offset() : ms),
    offset,
    sample,
    hint(o) {
      checkJump();
      hinted = Number.isFinite(o) ? o : null;
      announce(false);
    },
    on: (fn) => ev.on("change", fn),
    state: () => ({ offset: Math.round(offset()), own: est != null, samples: samples.length, hinted: hinted != null ? Math.round(hinted) : null, resets }),
  };
})();

// ── src/common/07_glyphs.js ──


CPX.glyphs = (() => {
  const g = {
    close: [".......", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "......."],
    check: [".......", "......#", ".....#.", "#...#..", ".#.#...", "..#....", "......."],
    checkCircle: ["..###..", ".#...#.", "#....##", "#.#.#.#", "#..#..#", ".#...#.", "..###.."],
    plus: [".......", "...#...", "...#...", ".#####.", "...#...", "...#...", "......."],
    minus: [".......", ".......", ".......", ".#####.", ".......", ".......", "......."],
    chevronDown: [".......", ".......", ".#...#.", "..#.#..", "...#...", ".......", "......."],
    chevronUp: [".......", ".......", "...#...", "..#.#..", ".#...#.", ".......", "......."],
    chevronRight: [".......", "..#....", "...#...", "....#..", "...#...", "..#....", "......."],
    chevronLeft: [".......", "....#..", "...#...", "..#....", "...#...", "....#..", "......."],
    arrowDown: ["...#...", "...#...", "...#...", ".#.#.#.", "..###..", "...#...", "......."],
    arrowUp: [".......", "...#...", "..###..", ".#.#.#.", "...#...", "...#...", "...#..."],
    arrowLeft: [".......", "..#....", ".#.....", "#######", ".#.....", "..#....", "......."],
    arrowRight: [".......", "....#..", ".....#.", "#######", ".....#.", "....#..", "......."],
    kebab: ["...#...", ".......", ".......", "...#...", ".......", ".......", "...#..."],
    dots: [".......", ".......", ".......", "#..#..#", ".......", ".......", "......."],
    search: [".###...", "#...#..", "#...#..", "#...#..", ".###...", "....##.", ".....##"],
    clock: ["..###..", ".#...#.", "#..#..#", "#..##.#", "#.....#", ".#...#.", "..###.."],
    ban: ["..###..", ".#...#.", "#.#...#", "#..#..#", "#...#.#", ".#...#.", "..###.."],
    unban: ["..###..", ".#...#.", "#.#...#", "#..#..#", "#...#.#", ".#...#.", "..###.."],
    trash: ["..###..", "#######", ".#...#.", ".#.#.#.", ".#.#.#.", ".#...#.", "..###.."],
    pin: ["..###..", "..#.#..", "..#.#..", ".#####.", "...#...", "...#...", "...#..."],
    pinFilled: ["..###..", "..###..", "..###..", ".#####.", "...#...", "...#...", "...#..."],
    sword: ["......#", ".....#.", "....#..", ".#.#...", "..#....", ".#.#...", "#......"],
    warning: ["...#...", "..#.#..", "..#.#..", ".#.#.#.", ".#...#.", "#..#..#", "#######"],
    info: ["..###..", ".#.#.#.", "#.....#", "#..#..#", "#..#..#", ".#...#.", "..###.."],
    copy: ["####...", "#..#...", "#.#####", "###...#", "..#...#", "..#...#", "..#####"],
    external: ["...####", ".....##", "#...#.#", "#..#...", "#......", "#......", "#####.."],
    smile: ["..###..", ".#...#.", "#.#.#.#", "#.....#", "#.###.#", ".#...#.", "..###.."],
    poll: [".......", "#####..", ".......", "#######", ".......", "###....", "......."],
    prediction: [".#...#.", "###..#.", ".#...#.", ".#...#.", ".#...#.", ".#..###", ".#...#."],
    user: ["..###..", ".#...#.", ".#...#.", "..###..", ".......", ".#####.", "#.....#"],
    history: ["..###..", "##...#.", "##.#..#", "...##.#", "#.....#", ".#...#.", "..###.."],
    refresh: ["..##.#.", ".#...##", "#...###", "#......", "#.....#", ".#...#.", "..###.."],
    eye: [".......", "..###..", ".#...#.", "#..#..#", ".#...#.", "..###..", "......."],
    // offline.invalid (13.10): размытый кадр карточки, кадр аудио и файла без картинки.
    eyeOff: ["#......", ".####..", ".##..#.", "#..#..#", ".#..##.", "..####.", "......#"],
    // упоминания (23.10): «Уведомлять снова» / «Не уведомлять» в меню карточки
    bell: ["...#...", "..###..", ".#####.", ".#####.", ".#####.", "#######", "...#..."],
    bellOff: ["#..#...", "..###..", ".#.###.", ".##.##.", ".###.#.", "#####.#", "...#..#"],
    note: ["...##..", "...#.#.", "...#..#", "...#...", ".###...", "####...", ".##...."],
    doc: ["####...", "#..##..", "#...##.", "#....#.", "#.##.#.", "#....#.", "######."],
    link: ["....##.", "...#..#", "...#.#.", "..#.#..", ".#.#...", "#..#...", ".##...."],
    at: [".#####.", "#.....#", "#.###.#", "#.#.#.#", "#.####.", "#......", ".#####."], // «@» — раздел «Упоминания»
    message: ["#######", "#.....#", "#.#.#.#", "#.....#", "#######", ".#.....", "#......"],
    sliders: [".#.....", "#######", ".#.....", ".......", "....#..", "#######", "....#.."],
    calendar: [".#...#.", "#######", "#.....#", "#######", "#.#.#.#", "#.....#", "#######"],
    // разделы настроек (страницы расширения): поле ввода, плеер, канал, интерфейс
    kbd: [".......", "#######", "#.#.#.#", "#.....#", "#.###.#", "#######", "......."],
    playBox: ["#######", "#.....#", "#.#...#", "#.##..#", "#.#...#", "#.....#", "#######"],
    tv: ["#######", "#.....#", "#.....#", "#.....#", "#######", "...#...", "..###.."],
    presencePc: ["#####..", "#...#.#", "#...#.#", "#####.#", "..#...#", ".###..#", "......."],
    presenceWeb: ["#######", "#.#...#", "#######", "#.....#", "#.....#", "#.....#", "#######"],
    presenceIos: [".#####.", ".##.##.", ".#...#.", ".#...#.", ".#...#.", ".##.##.", ".#####."],
    presenceAndroid: ["#.....#", ".#...#.", "#######", "##.#.##", "#######", "#######", "......."],
    presenceOnline: [".......", "..###..", ".#####.", ".#####.", ".#####.", "..###..", "......."],
    sound: ["...#...", "..##.#.", "####..#", "####..#", "####..#", "..##.#.", "...#..."], // динамик и волна — «Только звук»
    ambi: ["#..#..#", ".#####.", ".#...#.", "##...##", ".#...#.", ".#####.", "#..#..#"], // экран и свет вокруг — «Ambilight»
    layout: ["#######", "#.....#", "#######", "#.#...#", "#.#...#", "#.#...#", "#######"],
    flask: [".#####.", "..#.#..", "..#.#..", ".#...#.", "#.....#", "#.###.#", "#######"],
    shield: ["#######", "#.....#", "#.....#", "#.....#", ".#...#.", "..#.#..", "...#..."],
    // модули (их линейные пути — в addIcon самих модулей)
    pencil: [".....#.", "....#.#", "...#.#.", "..#.#..", ".#.#...", "##.....", "#......"],
    emmChannel: ["#######", "#.....#", "#.....#", "#.....#", "#######", "...#...", ".#####."],
    emmTwitch: ["######.", "#.....#", "#.#.#.#", "#.#.#.#", "#....#.", "###.#..", "..#...."],
    emmGlobe: ["..###..", ".#.#.#.", "#..#..#", "#######", "#..#..#", ".#.#.#.", "..###.."],
    emmSparkle: ["...#...", "...#...", "..#.#..", "##...##", "..#.#..", "...#...", "...#..."],
    emmLock: ["..###..", ".#...#.", ".#...#.", "#######", "#..#..#", "#..#..#", "#######"],
    emmUnlock: ["..###..", ".#...#.", ".#.....", "#######", "#..#..#", "#..#..#", "#######"],
    emmStar: [".......", ".#####.", ".#####.", ".#####.", ".#####.", ".#####.", "......."],
    emmBolt: ["....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##...."],
    emmCrown: [".......", "#..#..#", "##.#.##", "#######", "#######", ".......", "#######"],
    emmEmoji: ["..###..", ".#...#.", "#.#.#.#", "#.....#", "#.###.#", ".#...#.", "..###.."],
    emmGif: ["#######", "#.#.#.#", "#######", "#.....#", "#######", "#.#.#.#", "#######"],
    gifStar: [".......", ".#####.", ".#####.", ".#####.", ".#####.", ".#####.", "......."],
    gifImage: ["#######", "#.....#", "#.##..#", "#.....#", "#...#.#", "#.#####", "#######"],
    gifLock: ["..###..", ".#...#.", ".#...#.", "#######", "#..#..#", "#..#..#", "#######"],
    cardHeart: [".......", ".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
    cardStar: ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"],
    ppLock: ["..###..", ".#...#.", ".#...#.", "#######", "#..#..#", "#..#..#", "#######"],
    ppStop: [".......", ".#####.", ".#####.", ".#####.", ".#####.", ".#####.", "......."],
    ppPlay: [".#.....", ".##....", ".###...", ".####..", ".###...", ".##....", ".#....."],
    ppUndo: ["..#....", ".#.....", "#####..", ".#...#.", "..#..#.", ".....#.", "..###.."],
    ppTrophy: ["#######", "#.###.#", ".#####.", "..###..", "...#...", "..###..", ".#####."],
    // значки состояний (образец, раздел 5) и пр.
    ff: ["#...#..", "##..##.", "###.###", "##..##.", "#...#.."],
    wait: [".##.##.", ".##.##.", ".##.##.", ".##.##.", ".##.##."],
    done: [".....##", "....##.", "#..##..", "####...", ".##...."],
    gauge: [".###.", "#...#", "#.#.#", "#..##", ".###."],
    warn: [".#.", ".#.", ".#.", "...", ".#."],
    ok: ["..#", ".##", "##."],
    chev: ["#...#", ".#.#.", "..#.."],
    sbTri: ["...#...", "..###..", "..#.#..", ".##.##.", ".#####.", "###.###", "#######"],
    pinG: [".###.", ".###.", ".###.", "#####", "..#..", "..#.."],
    // значки строк-событий чата (42_list_ev_kit.js; звезда, корона, сердце, часы, смайлик — выше; 7TV — настоящий
    // логотип, CPX.ui.icon("logo7tv"))
    evGift: [".#...#.", "..#.#..", "#######", "#..#..#", "#..#..#", "#..#..#", "#######"],
    evRaid: ["#..#...", ".#..#..", "..#..#.", "...#..#", "..#..#.", ".#..#..", "#..#..."],
    evNeq: [".....#.", "....#..", "#######", "...#...", "#######", ".#.....", "#......"],
    evPlug: [".#...#.", ".#...#.", "#######", "#######", ".#####.", "...#...", "...#..."],
    evMega: [".....##", "...####", "##.####", "#######", "##.####", "...####", ".....##"],
    evBits: ["...#...", "..###..", ".#####.", "#######", ".#####.", "..###..", "...#..."],
  };
  return g;
})();

/** Клеточный значок → <svg> (или null). size — желаемый размер в px; o.gap — просвет между клетками,
 *  o.cell — размер клетки (по умолчанию — от размера). */
CPX.glyph = (() => {
  const NS = "http://www.w3.org/2000/svg";
  return function (name, size, o) {
    const rows = CPX.glyphs[name];
    if (!rows || typeof document === "undefined") return null;
    o = o || {};
    size = size || 16;
    const n = Math.max(rows.length, rows[0].length);
    // Клетка — целая доля размера (не меньше 2 px): 7×7 → 14–20 px по 2, 21–27 по 3, 28+ по 4…
    const gap = o.gap || 0;
    const cell = o.cell || Math.max(2, Math.floor((size + gap) / n) - gap);
    const pitch = cell + gap;
    const w = rows[0].length * pitch - gap;
    const h = rows.length * pitch - gap;
    // Коробка — не меньше просимого размера; поля — чётные (по целым пикселям, без размытия).
    let box = Math.max(size, n * pitch - gap);
    if ((box - w) % 2) box++;
    let boxH = box;
    if ((boxH - h) % 2) boxH++;
    const ox = (box - w) / 2;
    const oy = (boxH - h) / 2;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", box);
    svg.setAttribute("height", boxH);
    svg.setAttribute("viewBox", "0 0 " + box + " " + boxH);
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "cpx-ico cpx-ico--cell cpx-ico--" + String(name).replace(/[^\w-]/g, ""));
    const paths = {};
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        let ch = row[x];
        if (ch === ".") continue;
        paths[ch] = (paths[ch] || "") + "M" + (ox + x * pitch) + " " + (oy + y * pitch) + "h" + cell + "v" + cell + "h-" + cell + "z";
      }
    });
    for (const ch in paths) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", paths[ch]);
      p.setAttribute("fill", "currentColor");
      svg.appendChild(p);
    }
    return svg;
  };
})();

// ── src/common/08_mz.js ──
/* «Мозаика»: появление / уход / нажатие маской из клеток для элементов ВНЕ теневого слоя окон
 * (подсказки ленты чата и вставки в документе Twitch, страницы расширения). Кадры и классы
 * (cpx-mz-in 170 мс, cpx-mz-out 140 мс, cpx-mz-tap 120 мс) — styles/_mosaic.css; в слое окон — свой
 * путь ядра (U.appear / U.vanish, 95_ui.js, с animationend).
 *
 * CPX.mz.in(el) — класс ставится сразу (зови в той же задаче, где элемент становится видимым: первый
 *   отрисованный кадр уже замаскирован), снимается по таймеру; повторный вызов во время ухода
 *   отменяет уход (жетон).
 * CPX.mz.out(el, done) — маска ухода, затем done() (спрятать/удалить): последний кадр держится до done —
 *   пустого кадра нет.
 * CPX.mz.tap(el) — «нажатие». «Меньше движения» — всё мгновенно.
 * CPX.mz.setOff(v) / off() — настройка «Отключить анимации появления» (general.noAppear): всё мгновенно, как при
 *   «меньше движения», и класс cpx-no-appear на <html> (стили гасят и то, что ставится без CPX.mz, —
 *   styles/_mosaic.css). Ставят миры, где есть наш вид: страница Twitch (95_ui.js), страницы расширения
 *   (pages/10_ext.js). reduced() — только системное «меньше движения» (им же пользуются не-появления:
 *   перебор цифр, превращение значка догона).
 */

CPX.mz = (() => {
  const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reduced = () => !!(mq && mq.matches);
  let off = false;
  const still = () => off || reduced();
  function restart(el, name) {
    el.classList.add(name);
  }
  return {
    reduced,
    off: () => off,
    setOff(v) {
      off = !!v;
      if (typeof document !== "undefined" && document.documentElement) document.documentElement.classList.toggle("cpx-no-appear", off);
    },
    in(el) {
      if (!el) return;
      el._cpxMzOut = null;
      el.classList.remove("cpx-mz-out");
      if (still()) return;
      const tok = (el._cpxMzIn = {});
      restart(el, "cpx-mz-in");
      setTimeout(() => el._cpxMzIn === tok && el.classList.remove("cpx-mz-in"), 130);
    },
    out(el, done) {
      if (!el) return done && done();
      el._cpxMzIn = null;
      el.classList.remove("cpx-mz-in");
      if (still() || !el.isConnected) return done && done();
      const tok = (el._cpxMzOut = {});
      restart(el, "cpx-mz-out");
      setTimeout(() => {
        if (el._cpxMzOut !== tok) return;
        el.classList.remove("cpx-mz-out");
        if (done) done();
      }, 95);
    },
    tap() {},
  };
})();

// Static surfaces need no per-window resize observers or polygon generation.
CPX.mzj = (() => {
  const hash = (s) => {
    let h = 2166136261;
    for (const ch of String(s || "")) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return h >>> 0;
  };
  return { hash, poly: () => null, attach(el) { el.classList.add("cpx-mzj"); }, detach() {}, reshape() {} };
})();

// ── src/common/10_safe.js ──
/* Безопасность данных извне: адреса картинок, цвета, построение DOM.
 *
 * ПРАВИЛА (из экранного чата OBS, проверены атакой):
 *  • текст людей — только textContent / текстовые узлы; innerHTML — только для
 *    своих констант;
 *  • картинки — только https с доменов из списка IMG_HOSTS, без кавычек, скобок,
 *    пробелов и обратной косой (адрес может попасть в CSS url(...));
 *  • цвета — только #rrggbb / #rrggbbaa после разбора.
 */

CPX.safe = (() => {
  // Домены картинок (и их поддомены). Новый источник картинок — добавить сюда.
  const IMG_HOSTS = [
    "jtvnw.net", // Twitch: смайлики, бейджи, аватарки
    "twitchcdn.net",
    "twitch.tv",
    "7tv.app", // 7TV: cdn.7tv.app
    "7tv.io",
    "betterttv.net", // BTTV: cdn.betterttv.net
    "frankerfacez.com", // FFZ: cdn.frankerfacez.com
    "ffzap.com", // FFZ:AP
    "d3aqoihi2n8ty8.cloudfront.net", // битсы Twitch
    "giphy.com",
    "files.kick.com", // Kick: свои смайлики Kick в строках, которые рисуем сами (src/kick, 15.11)
  ];

  const BAD_CHARS = /["'()\\\s<>`]/;

  function hostAllowed(host) {
    host = host.toLowerCase();
    return IMG_HOSTS.some((h) => host === h || host.endsWith("." + h));
  }

  /** Адрес картинки или "" если он не годится. */
  function imgUrl(url) {
    if (typeof url !== "string" || url.length > 2048 || BAD_CHARS.test(url)) return "";
    if (url.startsWith("//")) url = "https:" + url;
    let u;
    try {
      u = new URL(url);
    } catch (_) {
      return "";
    }
    if (u.protocol !== "https:" || !hostAllowed(u.hostname)) return "";
    return u.href;
  }

  const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

  /** Цвет в виде #rrggbb(aa) или "" если строка не цвет. */
  function hex(c) {
    if (typeof c !== "string") return "";
    const m = HEX_RE.exec(c.trim());
    if (!m) return "";
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return "#" + h;
  }

  /** Число в пределах [lo, hi], иначе def. */
  function num(v, lo, hi, def) {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.min(hi, Math.max(lo, n));
  }

  /** Имя/идентификатор для классов и атрибутов: только [A-Za-z0-9_-]. */
  function ident(s, max = 64) {
    return String(s == null ? "" : s).replace(/[^A-Za-z0-9_-]/g, "").slice(0, max);
  }


  const DOORS = ["https://ws.chat.offline.invalid", "https://chat.offline.invalid", "https://ws.relay.invalid"];
  const DOOR_RE = /^(https:\/\/(?:ws\.chat\.offline\.invalid|chat\.offline\.invalid|ws\.relay\.invalid))(\/[^\s"'()<>\\`]*)$/;

  /** Тот же путь через остальные двери по порядку — [] для чужих адресов. Картинка нашего сервера не загрузилась по
   *  ссылке сервера — следующая попытка через следующую (значки и пейнты PLUS, аватарки, карточка, значок ивента). */
  function doors(url) {
    const m = DOOR_RE.exec(String(url || ""));
    return m ? DOORS.filter((d) => d !== m[1]).map((d) => d + m[2]) : [];
  }

  /** Тот же путь через дверь адреса ref (у значка 1x/2x/4x и крупной картинки подсказки дверь одна) — или "". */
  function atDoor(url, ref) {
    const m = DOOR_RE.exec(String(url || ""));
    const r = DOOR_RE.exec(String(ref || ""));
    return m && r ? r[1] + m[2] : "";
  }

  return { IMG_HOSTS, imgUrl, hex, num, ident, hostAllowed, DOORS, doors, atDoor };
})();

/* Построение DOM: el("div", {class: "a", title: t, onclick: fn}, [детей...]).
 * Строки-дети становятся текстовыми узлами (никакого HTML). Атрибут style —
 * только объектом {свойство: значение}. Есть только там, где есть document. */
if (typeof document !== "undefined") {
  CPX.el = function el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === "class") n.className = v;
        else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
        else if (k === "text") n.textContent = v;
        else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
        else if (k === "dataset" && typeof v === "object") Object.assign(n.dataset, v);
        else n.setAttribute(k, v === true ? "" : String(v));
      }
    }
    if (children != null) CPX.el.append(n, children);
    return n;
  };
  CPX.el.append = function (parent, children) {
    if (!Array.isArray(children)) children = [children];
    for (const c of children) {
      if (c == null || c === false) continue;
      parent.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    }
    return parent;
  };
  /** Своя разметка из доверенной константы (НИКОГДА не из данных извне). */
  CPX.el.trusted = function (markup) {
    const xml = '<svg xmlns="http://www.w3.org/2000/svg">' + markup + '</svg>';
    const root = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
    const icon = root.firstElementChild;
    if (root.localName !== "svg" || icon?.localName !== "svg") throw Error("Invalid Ember icon");
    return document.importNode(icon, true);
  };
}

// ── src/common/11_off_page.js ──


CPX.offPage = (() => {
  const HOSTS = new Set(["www.twitch.tv", "twitch.tv"]);
  const LIST = new Set(["annual-recap"]);
  return (loc) => {
    if (!loc || !HOSTS.has(String(loc.hostname || "").toLowerCase())) return false;
    let seg = String(loc.pathname || "").split("/")[1] || "";
    try {
      seg = decodeURIComponent(seg);
    } catch (_) {
      /* битая кодировка — как есть */
    }
    seg = seg.toLowerCase();
    return seg !== "" && (LIST.has(seg) || !/^[a-z0-9_]+$/.test(seg));
  };
})();

// ── src/common/12_sound.js ──


CPX.sound = (() => {
  const C = typeof AudioContext === "function" ? AudioContext : null;
  const NOTES = [
    [1318.51, 0, 0.4, 0.8], // ми: частота, сдвиг (с), громкость, яркость призвуков
    [1975.53, 0.085, 0.3, 0.65], // си — квинта выше
  ];
  let ac = null;
  let main = null; // {out, noise} контекста ac
  let idleT = 0;

  /** Выход: громкость → скругление пиков (tanh) → колонки; эхо комнаты примешано тихо. */
  function graph(a) {
    const out = a.createGain();
    out.gain.value = 0.9;
    const clip = a.createWaveShaper();
    const N = 2049;
    const curve = new Float32Array(N);
    for (let i = 0; i < N; i++) curve[i] = Math.tanh((i / (N - 1)) * 2 - 1);
    clip.curve = curve;
    clip.oversample = "2x";
    out.connect(clip);
    clip.connect(a.destination);
    if (a.createConvolver) {
      const sr = a.sampleRate;
      const len = Math.floor(sr * 0.45);
      const ir = a.createBuffer(2, len, sr);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          lp += (Math.random() * 2 - 1 - lp) * 0.3;
          d[i] = lp * Math.exp(-t / 0.07) * Math.min(1, t / 0.006);
        }
      }
      const cv = a.createConvolver();
      const wet = a.createGain();
      cv.buffer = ir;
      wet.gain.value = 0.6;
      out.connect(cv);
      cv.connect(wet);
      wet.connect(clip);
    }
    const len = Math.floor(a.sampleRate * 0.012);
    const noise = a.createBuffer(1, len, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    return { out, noise };
  }

  function tink(a, g, t, hz, gain, bright, vol) {
    const bus = a.createGain();
    bus.gain.value = gain * vol;
    bus.connect(g.out);
    for (const [ratio, amp, dur] of [
      [1, 1, 0.36],
      [2.76, 0.3 * bright, 0.16],
      [5.4, 0.13 * bright, 0.09],
      [8.93, 0.05 * bright, 0.05],
    ]) {
      if (hz * ratio > a.sampleRate * 0.45) continue; // выше предела звуковой карты — свист, пропускаем
      const osc = a.createOscillator();
      const env = a.createGain();
      osc.frequency.value = hz * ratio;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(amp, t + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.003 + dur);
      osc.connect(env);
      env.connect(bus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    const ns = a.createBufferSource();
    const hp = a.createBiquadFilter();
    const ng = a.createGain();
    ns.buffer = g.noise;
    hp.type = "highpass";
    hp.frequency.value = 5200;
    ng.gain.value = 0.09 * bright;
    ns.connect(hp);
    hp.connect(ng);
    ng.connect(bus);
    ns.start(t);
  }

  function draw(a, t, g, vol) {
    g = g || graph(a);
    const v = vol == null ? 1 : Math.max(0, Math.min(1, vol));
    for (const [hz, dt, gain, bright] of NOTES) tink(a, g, t + dt, hz, gain, bright, v);
  }

  function ctx() {
    if (!C) return null;
    if (!ac) {
      try {
        ac = new C();
        main = graph(ac);
      } catch (_) {
        ac = null;
        return null;
      }
    }
    return ac;
  }
  function sleepAfter(ms) {
    clearTimeout(idleT);
    idleT = setTimeout(() => ac && ac.state === "running" && ac.suspend().catch(() => {}), ms);
  }
  /** Сыграть, если звук открыт (или откроется тут же — разрешение уже есть); закрыт — пропустить. */
  function run(fn, ms) {
    const a = ctx();
    if (!a) return false;
    const go = () => {
      fn(a);
      sleepAfter(ms);
    };
    if (a.state === "running") {
      go();
      return true;
    }
    const at = performance.now();
    a.resume().then(
      () => a.state === "running" && performance.now() - at < 400 && go(),
      () => {}
    );
    return true;
  }

  return {
    glass: (vol) => (vol === 0 ? false : run((a) => draw(a, a.currentTime + 0.01, main, vol), 3000)),
    play: (buf, vol) =>
      !!buf &&
      vol !== 0 &&
      run((a) => {
        const s = a.createBufferSource();
        s.buffer = buf;
        if (vol == null || vol >= 1) s.connect(a.destination);
        else {
          const g = a.createGain();
          g.gain.value = Math.max(0, vol);
          s.connect(g);
          g.connect(a.destination);
        }
        s.start();
      }, Math.max(3000, buf.duration * 1000 + 500)),
    decode(ab) {
      const a = ctx();
      return a ? a.decodeAudioData(ab.slice(0)) : Promise.reject(new Error("нет звука"));
    },
    toB64(ab) {
      const u = new Uint8Array(ab);
      let s = "";
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return btoa(s);
    },
    fromB64(b64) {
      const s = atob(b64);
      const u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return u.buffer;
    },
    unlock() {
      const a = ctx();
      if (a && a.state !== "running") a.resume().then(() => sleepAfter(3000), () => {});
    },
    _draw: draw,
  };
})();

// ── src/common/20_i18n.js ──
/* Перевод интерфейса: русский и английский.
 *
 * Каждый модуль регистрирует свои строки сам — рядом со своим кодом:
 *     CPX.i18n.add({ ru: { "card.ban": "Бан" }, en: { "card.ban": "Ban" } });
 * и пользуется ими: CPX.t("card.ban"), CPX.t("card.bans", { n: 3 }).
 * Подстановки — {имя}. Не нашлось в текущем языке — берём английский, потом ключ.
 *
 * Язык: настройка lang ("auto" | "ru" | "en"); auto — по языку браузера.
 * chrome.i18n в мире страницы недоступен, поэтому свой словарь (а _locales —
 * только для названия и описания в магазине).
 */

CPX.i18n = (() => {
  const dict = { ru: Object.create(null), en: Object.create(null) };
  let lang = detect("auto");

  function detect(pref) {
    if (pref === "ru" || pref === "en") return pref;
    const nav = (typeof navigator !== "undefined" && (navigator.language || "")) || "";
    return /^(ru|uk|be|kk)\b/i.test(nav) ? "ru" : "en";
  }

  function add(tables) {
    for (const l in tables) {
      if (!dict[l]) continue;
      Object.assign(dict[l], tables[l]);
    }
  }

  function t(key, vars) {
    let s = dict[lang][key];
    if (s == null) s = dict.en[key];
    if (s == null) return key;
    if (typeof s === "function") return s(vars || {});
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    return s;
  }

  /** Русское склонение по числу: plural(5, ["смайлик", "смайлика", "смайликов"]). */
  function plural(n, forms) {
    n = Math.abs(n) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }

  return {
    add,
    t,
    plural,
    setLang(pref) {
      lang = detect(pref);
    },
    get lang() {
      return lang;
    },
  };
})();

CPX.t = CPX.i18n.t;

// ── src/common/30_color.js ──
/* Цвета: разбор, смешивание, читаемость ника на фоне чата. */

CPX.color = (() => {
  function parse(c) {
    const h = CPX.safe.hex(c);
    if (!h) return null;
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16),
      a: h.length === 9 ? parseInt(h.slice(7, 9), 16) / 255 : 1,
    };
  }

  const to2 = (v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");

  function hex(c) {
    return "#" + to2(c.r) + to2(c.g) + to2(c.b) + (c.a != null && c.a < 1 ? to2(c.a * 255) : "");
  }

  function mix(a, b, t) {
    const x = typeof a === "string" ? parse(a) : a;
    const y = typeof b === "string" ? parse(b) : b;
    if (!x || !y) return "";
    return hex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
  }

  /** Относительная яркость по WCAG. */
  function luminance(c) {
    const x = typeof c === "string" ? parse(c) : c;
    if (!x) return 0;
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(x.r) + 0.7152 * f(x.g) + 0.0722 * f(x.b);
  }

  function contrast(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  /** Сделать цвет ника читаемым на фоне bg (как «читаемые цвета» Twitch/клиента):
   * тёмный фон — осветляем, светлый — затемняем, пока контраст не станет ≥ min. */
  function readable(color, bg, min = 4.5) {
    const c = parse(color);
    const b = parse(bg);
    if (!c || !b) return color;
    if (contrast(c, b) >= min) return hex(c);
    const toward = luminance(b) < 0.5 ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const m = { r: c.r + (toward.r - c.r) * mid, g: c.g + (toward.g - c.g) * mid, b: c.b + (toward.b - c.b) * mid };
      if (contrast(m, b) >= min) hi = mid;
      else lo = mid;
    }
    return hex({ r: c.r + (toward.r - c.r) * hi, g: c.g + (toward.g - c.g) * hi, b: c.b + (toward.b - c.b) * hi });
  }

  return { parse, hex, mix, luminance, contrast, readable };
})();

// ── src/common/39_mod_slider.js ──


CPX.modSlider = (() => {
  CPX.i18n.add({
    ru: {
      "msl.del": "Удалить",
      "msl.ban": "Бан",
      "msl.unban": "Разбан",
      "msl.unrestrict": "Снять ограничения",
      "msl.cancel": "Отмена",
      "msl.u.d": "д",
      "msl.u.h": "ч",
      "msl.u.m": "мин",
      "msl.u.s": "с",
    },
    en: {
      "msl.del": "Delete",
      "msl.ban": "Ban",
      "msl.unban": "Unban",
      "msl.unrestrict": "Unrestrict",
      "msl.cancel": "Cancel",
      "msl.u.d": "d",
      "msl.u.h": "h",
      "msl.u.m": "min",
      "msl.u.s": "s",
    },
  });

  const MAX = 1209600; // 2 недели — предел Twitch
  const DEF = [1, 30, 60, 600, 1800, 3600, 86400, 604800, 1209600];
  const STEP = { s: 16, m: 22, l: 30 };
  const MAX_STOPS = 15;
  const DZ = 16; // мёртвая зона от точки захвата, px
  const START = 4; // порог начала перетаскивания
  const HYST = 3; // гистерезис на границах ступеней
  const MAGNET = 0.3; // внутри ступени строка идёт за рукой на 30 %
  const V_OUT = 56; // ушли по вертикали дальше — «Отмена»
  const V_IN = 40; // вернулись ближе — снова действует
  const BAN_GAP = 0.6; // «стенка» перед баном — доля ступени
  const UNBAN_W = 1.5; // зона разбана — в ступенях

  function stops(raw) {
    const out = [];
    for (const v of Array.isArray(raw) ? raw : []) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 1 && n <= MAX && !out.includes(n)) out.push(n);
    }
    out.sort((a, b) => a - b);
    return out.slice(0, MAX_STOPS);
  }

  const UNITS = [
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
    ["s", 1],
  ];
  /** Секунды → «10 мин», «1 ч 30 мин», «14 д» (все части — подпись совпадает с тем, что уйдёт). */
  function short(secs) {
    let r = Math.round(Number(secs) || 0);
    const out = [];
    for (const [u, k] of UNITS) {
      if (r < k) continue;
      const n = Math.floor(r / k);
      r -= n * k;
      out.push(n + " " + CPX.t("msl.u." + u));
    }
    return out.join(" ") || "0 " + CPX.t("msl.u.s");
  }

  function plan(o) {
    o = o || {};
    const right = [];
    if (o.del) right.push({ kind: "del" });
    const st = stops(o.stops);
    st.forEach((secs, j) => right.push({ kind: "to", secs, sev: st.length > 1 ? j / (st.length - 1) : 0.5 }));
    if (o.ban) right.push({ kind: "ban" });
    return { right, left: o.unban ? [{ kind: "unban" }] : o.unrestrict ? [{ kind: "unrestrict" }] : [] };
  }

  function label(s) {
    if (!s) return "";
    if (s === "cancel") return CPX.t("msl.cancel");
    if (s.kind === "to") return short(s.secs);
    return CPX.t("msl." + s.kind);
  }

  /** Цвет шага — палитра «Мозаики» [тёмная тема Twitch, светлая]: удалить — светло-серый, мут — от лаванды
   *  через розовый к красному по тяжести срока, бан — красный, разбан — зелёный (как кнопка разбана),
   *  отмена и мёртвая зона — приглушённый серый. */
  function paint(s) {
    if (!s || s === "cancel") return ["#8d8a99", "#6b6878"];
    if (s.kind === "del") return ["#c9c8d2", "#55535f"];
    if (s.kind === "to") {
      const h = Math.round(254 + 100 * s.sev);
      return ["hsl(" + h + ", 80%, 79%)", "hsl(" + h + ", 52%, 46%)"];
    }
    if (s.kind === "ban") return ["#f24d5c", "#c42b3a"];
    return ["#3fb950", "#2b8a39"];
  }

  // Удаление — значок корзины, не слово: первая ступень узкая (~25 px), «Удалить» налезало бы на ник.
  let TRASH = null;
  function trash() {
    if (!TRASH) {
      const NS = "http://www.w3.org/2000/svg";
      TRASH = document.createElementNS(NS, "svg");
      TRASH.setAttribute("viewBox", "0 0 16 16");
      TRASH.setAttribute("width", "14");
      TRASH.setAttribute("height", "14");
      TRASH.setAttribute("aria-hidden", "true");
      TRASH.setAttribute("class", "cpx-sl-ico");
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", "M2.4 4.16H13.6M6.4 4.16V2.4H9.6V4.16M3.84 4.64L4.64 13.44H11.36L12.16 4.64M6.4 5.92L6.72 12.16M8 5.92V12.16M9.6 5.92L9.28 12.16");
      TRASH.appendChild(p);
    }
    return TRASH.cloneNode(true);
  }

  function handle(o) {
    const h = document.createElement("span");
    h.className = "cpx-sl" + (o && o.banned ? " cpx-sl--banned" : "") + (o && o.busy ? " cpx-sl--busy" : "") + (o && o.soft ? " cpx-sl--soft" : "");
    h.setAttribute("aria-hidden", "true");
    h.appendChild(document.createElement("i"));
    if (ro) {
      ro.observe(h);
      watched.add(h);
      if (++made % 300 === 0) sweep();
    }
    return h;
  }
  /** Снять наблюдение (ручку убирают из строки). */
  function release(h) {
    if (ro && watched.delete(h)) ro.unobserve(h);
  }
  // Ручка, ни разу не отрисованная (скрытая строка), уведомления «ушла» не получит, а Firefox держит
  // наблюдаемое сильно — поэтому список и редкая чистка ушедших из документа.
  const watched = new Set();
  let made = 0;
  function sweep() {
    for (const h of watched) if (!h.isConnected) release(h);
  }


  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
  function place(entries) {
    const put = [];
    for (const en of entries) {
      const h = en.target;
      if (!h.isConnected) {
        release(h); // строка ушла из чата
        continue;
      }
      const line = h.closest(".cpx-msg");
      const main = h.closest(".cpx-msg__main");
      const name = main && main.querySelector(".cpx-name");
      if (!line || !name || line.classList.contains("cpx-msg--inline")) continue;
      const hr = h.getBoundingClientRect();
      const nr = name.getBoundingClientRect();
      if (!hr.height || !nr.height) continue;
      // Вторая линия есть, если кусок текста сообщения начинается ниже ника.
      const body = main.querySelector(".cpx-body");
      const rs = body ? body.getClientRects() : [];
      const last = rs.length ? rs[rs.length - 1] : null;
      if (last && last.top >= nr.bottom - 0.5) {
        const mr = main.getBoundingClientRect();
        put.push([h, Math.round(mr.top - hr.top + 2), Math.round(hr.bottom - mr.bottom + 2)]);
      } else put.push([h, Math.round((nr.top + nr.bottom) / 2 - hr.top - 5), null]);
    }
    for (const [h, a, b] of put) {
      h.classList.toggle("cpx-sl--tall", b !== null);
      if (b === null) h.style.setProperty("--sl-gy", a + "px");
      else {
        h.style.setProperty("--sl-gt", a + "px");
        h.style.setProperty("--sl-gb", b + "px");
      }
    }
  }

  /* ── ступени: b[k] — начало зоны шага k (вправо); индекс -1 — мёртвая зона, -2 — разбан ───── */
  function geom(p, W, room) {
    const n = p.right.length;
    const ban = n > 1 && p.right[n - 1].kind === "ban";
    let w = W;
    const need = DZ + (n + (ban ? BAN_GAP : 0)) * w;
    if (room > 0 && need > room) w = Math.max(10, (room - DZ) / (n + (ban ? BAN_GAP : 0)));
    const b = [DZ];
    for (let k = 1; k < n; k++) b.push(b[k - 1] + w + (ban && k === n - 1 ? w * BAN_GAP : 0));
    return { n, w, b, ban, left: p.left.length > 0 };
  }
  const lo = (g, i) => (i === -2 ? -Infinity : i === -1 ? (g.left ? -DZ : -Infinity) : g.b[i]);
  const hi = (g, i) => (i === -2 ? -DZ : i === -1 ? (g.n ? DZ : Infinity) : i === g.n - 1 ? Infinity : g.b[i + 1]);
  function raw(g, dx) {
    if (g.left && dx < -DZ) return -2;
    if (!g.n || dx < DZ) return -1;
    let i = g.n - 1;
    while (i > 0 && dx < g.b[i]) i--;
    return i;
  }
  function pick(g, dx, cur) {
    const i = raw(g, dx);
    if (i > cur && dx < hi(g, cur) + HYST) return cur;
    if (i < cur && dx > lo(g, cur) - HYST) return cur;
    return i;
  }
  const clamp = (v, a, z) => Math.min(z, Math.max(a, v));
  /** Где стоит строка при руке в dx: в мёртвой зоне — «резинка» вполовину, в ступени — у её середины. */
  function visual(g, dx, i) {
    if (i === -1) return clamp(dx * 0.5, g.left ? -DZ / 2 : -6, g.n ? DZ / 2 : 6);
    let a;
    let z;
    if (i === -2) {
      a = -DZ - g.w * UNBAN_W;
      z = -DZ;
    } else {
      a = g.b[i];
      z = i === g.n - 1 ? a + g.w : g.b[i + 1];
    }
    const c = (a + z) / 2;
    return clamp(c + (dx - c) * MAGNET, a, z);
  }
  const at = (p, i) => (i >= 0 ? p.right[i] : i === -2 ? p.left[0] : null);

  /* ── перетаскивание ─────────────────────────────────────────────────────────── */
  function attach(root, host) {
    let d = null; // текущее перетаскивание
    let back = null; // строка, которая возвращается на место: { s, timer }
    let swallowAt = 0;
    const div = (cls) => {
      const n = document.createElement("div");
      n.className = cls;
      return n;
    };

    function onDown(e) {
      const h = e.target instanceof Element ? e.target.closest(".cpx-sl") : null;
      if (!h || !root.contains(h)) return;
      // Ни выделения текста, ни фокуса, ни родных обработчиков строки (карточка по щелчку и т. п.).
      e.preventDefault();
      e.stopPropagation();
      if (d || e.button !== 0 || !e.isPrimary) return;
      const line = h.closest(".cpx-msg");
      const ctx = line ? host.ctx(line) : null;
      if (!ctx) return;
      settle();
      d = { id: e.pointerId, type: e.pointerType, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, line, ctx, h, started: false, idx: -1, out: false, shown: undefined, right: true };
      try {
        root.setPointerCapture(e.pointerId);
      } catch (_) {
        /* без захвата — по событиям окна */
      }
      listen(true);
    }

    function listen(on) {
      const f = on ? "addEventListener" : "removeEventListener";
      window[f]("pointermove", onMove, true);
      window[f]("pointerup", onUp, true);
      window[f]("pointercancel", onCancel, true);
      window[f]("keydown", onKey, true);
      window[f]("contextmenu", onMenu, true);
      window[f]("blur", onCancel);
      root[f]("lostpointercapture", onLost);
    }

    function onMove(e) {
      if (!d || e.pointerId !== d.id) return;
      // Кнопку отпустили там, откуда событие не пришло (за окном без захвата), — отмена.
      if (e.pointerType === "mouse" && !(e.buttons & 1)) return finish(false);
      d.dx = e.clientX - d.x0;
      d.dy = e.clientY - d.y0;
      if (!d.started) {
        if (Math.abs(d.dx) < START && Math.abs(d.dy) < START) return;
        if (!begin()) return finish(false);
      }
      e.preventDefault();
      draw();
    }
    function onUp(e) {
      if (!d || e.pointerId !== d.id) return;
      if (d.started) e.preventDefault();
      finish(true);
    }
    function onCancel(e) {
      if (d && (e.type === "blur" || e.pointerId === d.id)) finish(false);
    }
    function onLost(e) {
      if (d && e.pointerId === d.id) finish(false);
    }
    function onKey(e) {
      if (!d || e.key !== "Escape") return;
      // Esc здесь — отмена ползунка, а не закрытие окна настроек или чего-то на странице.
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    }
    function onMenu(e) {
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    }

    function begin() {
      const line = d.line;
      const inner = line.isConnected ? line.querySelector(":scope > .cpx-msg__in") : null;
      if (!inner || host.ctx(line) !== d.ctx) return false;
      const p = host.plan(d.ctx, line);
      if (!p || (!p.right.length && !p.left.length)) return false;
      const lr = line.getBoundingClientRect();
      const hr = d.h.isConnected ? d.h.getBoundingClientRect() : lr;
      d.started = true;
      d.plan = p;
      d.inner = inner;
      d.lw = lr.width;
      d.hx = Math.max(0, hr.left - lr.left);
      d.g = geom(p, host.step ? host.step() : STEP.m, lr.width - d.hx - 28);
      // Середина ника (первая линия) — по ней подпись и отметки; ручка теперь во всю высоту строки.
      const nm = line.querySelector(".cpx-msg__main .cpx-name");
      const nr = nm ? nm.getBoundingClientRect() : null;
      const y = (nr && nr.height ? nr.top + nr.height / 2 : hr.top + Math.min(hr.height, 28) / 2) - lr.top;
      d.strip = div("cpx-sl-strip");
      d.strip.style.setProperty("--sl-y", y.toFixed(1) + "px");
      for (let k = 1; k < d.g.n; k++) {
        const t = div("cpx-sl-tick" + (d.g.ban && k === d.g.n - 1 ? " cpx-sl-tick--wall" : ""));
        t.style.left = (d.hx + d.g.b[k]).toFixed(1) + "px";
        d.strip.appendChild(t);
      }
      d.pill = div("cpx-sl-pill");
      d.pill.style.top = (y - 9).toFixed(1) + "px";
      line.append(d.strip, d.pill);
      line.classList.add("cpx-sl-on");
      root.classList.add("cpx-sl-drag");
      d.release = host.hold ? host.hold() : null;
      if (host.start) CPX.safely("modslider:start", () => host.start(d.ctx));
      return true;
    }

    function show(step) {
      d.shown = step;
      const [cd, cl] = paint(step);
      for (const n of [d.strip, d.pill]) {
        n.style.setProperty("--sl-cd", cd);
        n.style.setProperty("--sl-cl", cl);
      }
      const text = label(step);
      d.pill.textContent = step && step.kind === "del" ? "" : text;
      if (step && step.kind === "del") d.pill.appendChild(trash());
      d.pill.setAttribute("aria-label", text);
      d.pill.classList.toggle("cpx-sl-pill--ico", !!step && step.kind === "del");
      d.pill.classList.toggle("cpx-sl-pill--on", !!text);
      d.pw = text ? d.pill.offsetWidth : 0;
      if (text) {
        // «щелчок» на смене ступени — подпись чуть вспыхивает
        d.pill.classList.remove("cpx-sl-pop");
        void d.pill.offsetWidth;
        d.pill.classList.add("cpx-sl-pop");
      }
    }

    function draw() {
      const ay = Math.abs(d.dy);
      if (!d.out && ay > V_OUT) d.out = true;
      else if (d.out && ay < V_IN) d.out = false;
      const i = pick(d.g, d.dx, d.idx);
      d.idx = i;
      const v = visual(d.g, d.dx, i);
      d.inner.style.transform = "translate3d(" + v.toFixed(1) + "px,0,0)";
      const step = d.out ? "cancel" : at(d.plan, i);
      if (step !== d.shown) show(step);
      const right = v >= 0;
      if (right !== d.right) {
        d.right = right;
        d.strip.classList.toggle("cpx-sl-strip--r", !right);
      }
      // Влево полоса не уже подписи «Снять бан» (иначе подпись торчала бы из неё на текст).
      d.strip.style.width = (right ? d.hx + v : Math.max(12 - v, d.pw ? d.pw + 12 : 0)).toFixed(1) + "px";
      const x = right ? Math.max(3, d.hx + v - d.pw - 5) : d.lw - d.pw - 6;
      d.pill.style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)";
    }

    function finish(ok) {
      const s = d;
      d = null;
      listen(false);
      try {
        if (root.hasPointerCapture(s.id)) root.releasePointerCapture(s.id);
      } catch (_) {
        /* уже отпущен */
      }
      if (!s.started) {
        if (ok && s.h.isConnected) {
          nudge(s.h);
          if (host.tap) CPX.safely("modslider:tap", () => host.tap(s.h, s.type));
        }
        return;
      }
      swallowAt = performance.now();
      root.classList.remove("cpx-sl-drag");
      const step = ok && !s.out ? at(s.plan, s.idx) : null;
      const live = s.line.isConnected && host.ctx(s.line) === s.ctx;
      if (step && live) {
        s.pill.classList.add("cpx-sl-pill--done");
        CPX.safely("modslider:apply", () => host.apply(s.ctx, step, s.plan, s.line));
        goBack(s, 160);
      } else goBack(s, 0);
    }

    function nudge(h) {
      h.classList.remove("cpx-sl--nudge");
      void h.offsetWidth;
      h.classList.add("cpx-sl--nudge");
      setTimeout(() => h.classList.remove("cpx-sl--nudge"), 500);
    }

    function goBack(s, delay) {
      back = { s, timer: 0 };
      const me = back;
      const run = () => {
        if (back !== me) return;
        const ease = "220ms cubic-bezier(.25,.8,.3,1)";
        s.inner.style.transition = "transform " + ease;
        s.inner.style.transform = "translate3d(0,0,0)";
        s.strip.style.transition = "width " + ease;
        s.strip.style.width = (s.right ? s.hx : 0) + "px";
        s.pill.classList.add("cpx-sl-pill--out");
        me.timer = setTimeout(settle, 240);
      };
      if (delay) me.timer = setTimeout(run, delay);
      else run();
    }
    /** Убрать следы прошлого перетаскивания сразу (новое началось раньше, чем строка доехала). */
    function settle() {
      if (!back) return;
      const s = back.s;
      clearTimeout(back.timer);
      back = null;
      s.strip.remove();
      s.pill.remove();
      s.inner.style.transition = "";
      s.inner.style.transform = "";
      s.line.classList.remove("cpx-sl-on");
      if (s.release) s.release();
    }

    // Щелчок, пришедший после перетаскивания (на корень — из-за захвата), и щелчки по самой ручке —
    // не строке: родные действия по щелчку (карточка, ответ) тут ни при чём.
    function onClick(e) {
      const onHandle = e.target instanceof Element && e.target.closest(".cpx-sl");
      if (!onHandle && performance.now() - swallowAt > 350) return;
      swallowAt = 0;
      e.preventDefault();
      e.stopPropagation();
    }

    root.addEventListener("pointerdown", onDown, true);
    root.addEventListener("click", onClick, true);
    return function detach() {
      root.removeEventListener("pointerdown", onDown, true);
      root.removeEventListener("click", onClick, true);
      if (d) finish(false);
      settle();
    };
  }

  return { DEF, STEP, MAX, MAX_STOPS, stops, plan, label, short, paint, handle, release, attach, _: { geom, pick, visual, DZ } };
})();

// ── src/common/40_settings_defs.js ──
/* Описание настроек — одно на все миры.
 *
 * Хранит и записывает настройки ТОЛЬКО фон (chrome.storage.local, ключ "settings").
 * Мир страницы получает их копию и события изменений (CPX.settings в main).
 * Страница настроек строит форму по этим описаниям.
 *
 * Каждая область объявляет свои настройки своим файлом src/common/4x_settings_<область>.js:
 *     CPX.defineSettings("chat", [
 *       { key: "chat.timestamps", type: "bool", def: false,
 *         label: { ru: "Время у сообщений", en: "Message timestamps" } },
 *     ]);
 * Типы: bool | int | range (min,max,step) | select (options:[{v, ru, en}]) | text | color | list (массив).
 * Ключ — «область.имя», латиницей. Значение по умолчанию обязательно.
 * hidden: true — не показывать на странице настроек (служебные и личные списки).
 * pageWritable: true — ЕДИНСТВЕННОЕ, что мир страницы Twitch может менять (белый список фона,
 *   ревью безопасности 01.10): там же работают чужие скрипты, а все прочие настройки (свои кнопки
 *   модерации, согласие, включение функций…) меняются только со страниц расширения. Ставить тем,
 *   что пишет src/main: недавние/избранные смайлики, эмодзи и GIF, история опросов, срок мута,
 *   mod.off, sharedbans.mbExcluded, быстрые ссылки, player.extShown.
 * Списки (type "list"): не больше maxItems элементов (по умолчанию 2000) и LIST_MAX_BYTES в JSON —
 *   иначе запись отвергается (страница могла бы забить всё хранилище одной настройкой).
 * extOnly: true — менять только со страниц расширения (согласие, вход).
 * reset: true — общий сброс на странице настроек возвращает и это, хоть оно скрытое или список
 *   (способ модерации, ползунок, сроки мута).
 */

CPX.settingsDefs = new Map();
// These settings require the upstream service. Keep the schema for backup compatibility.
const disabledServiceSettings = new Map([
  ["chat.hideReferrals", false], ["mirror.hintOff", true], ["general.consent", false], ["eblo.previews", false], ["eblo.upload", false],
  ["sharedbans.show", "off"], ["sharedbans.selfCheck", false], ["mod.typing", false],
  ["native.watching", false], ["channel.nowPlaying", false], ["chat.raiders", false]
]);
CPX.LIST_MAX_BYTES = 64 * 1024;
CPX.settingsGroups = [];

CPX.defineSettings = function (group, defs) {
  if (!CPX.settingsGroups.includes(group)) CPX.settingsGroups.push(group);
  for (const d of defs) {
    if (!d.key || !("def" in d)) throw new Error("настройка без key/def: " + JSON.stringify(d));
    if (disabledServiceSettings.has(d.key)) Object.assign(d, { hidden: true, def: disabledServiceSettings.get(d.key) });
    CPX.settingsDefs.set(d.key, Object.assign({ group }, d));
  }
};

CPX.settingsDefaults = function () {
  const out = {};
  for (const [k, d] of CPX.settingsDefs) out[k] = d.def;
  return out;
};

/** Привести значение к описанию (тип, пределы, варианты). Неизвестное — undefined.
 *  stored: значение из СВОЕГО хранилища — потолки списков не применяем (их ставили на запись со
 *  страницы; уже сохранённое прежней версией не стирать). */
CPX.settingsCoerce = function (key, v, stored) {
  if (disabledServiceSettings.has(key)) return disabledServiceSettings.get(key);
  const d = CPX.settingsDefs.get(key);
  if (!d) return undefined;
  switch (d.type) {
    case "bool":
      return !!v;
    case "int":
    case "range": {
      let n = Math.round(Number(v) / (d.step || 1)) * (d.step || 1);
      if (!Number.isFinite(n)) return d.def;
      // Шаг с дробью (0,05): 22·0,05 = 1,1000000000000001 — округлить до знаков шага.
      const dec = (String(d.step || 1).split(".")[1] || "").length;
      if (dec) n = Number(n.toFixed(dec));
      return Math.min(d.max != null ? d.max : Infinity, Math.max(d.min != null ? d.min : -Infinity, n));
    }
    case "select":
      return d.options.some((o) => o.v === v) ? v : d.def;
    case "color":
      return CPX.safe.hex(v) || d.def;
    case "list": {
      if (!Array.isArray(v)) return d.def;
      if (stored) return v;
      if (v.length > (d.maxItems || 2000)) return undefined;
      let size = 0;
      try {
        size = JSON.stringify(v).length;
      } catch (_) {
        return undefined;
      }
      return size > (d.maxBytes || CPX.LIST_MAX_BYTES) ? undefined : v;
    }
    case "text":
      return typeof v === "string" ? v.slice(0, d.max || 500) : d.def;
    default:
      return v;
  }
};


CPX.DATA_COLLECTION = ["personallyIdentifyingInfo", "authenticationInfo", "websiteActivity", "websiteContent"];

/* Общие настройки. */
CPX.defineSettings("general", [
  {
    key: "general.lang",
    type: "select",
    def: "auto",
    options: [
      { v: "auto", ru: "Как в браузере", en: "Browser language" },
      { v: "ru", ru: "Русский", en: "Русский" },
      { v: "en", ru: "English", en: "English" },
    ],
    label: { ru: "Язык", en: "Language" },
  },
  {
    key: "general.theme",
    type: "select",
    def: "auto",
    options: [
      { v: "auto", ru: "Как на Twitch", en: "Match Twitch" },
      { v: "dark", ru: "Тёмная", en: "Dark" },
      { v: "light", ru: "Светлая", en: "Light" },
    ],
    label: { ru: "Тема Ember", en: "Ember theme" },
    hint: { ru: "Окна, меню смайликов, подсказки и настройки расширения", en: "Extension windows, emote menus, tooltips and settings" },
  },
  {

    // «нажатие»; ступенчатые проявления в карточке) — по желанию мгновенно. Вспышки при наведении нет с 05.11.
    // Миры: страница Twitch — 95_ui.js (CPX.mz.setOff + корни слоёв), страницы расширения — pages/10_ext.js.
    key: "general.noAppear",
    type: "bool",
    def: false,
    label: { ru: "Отключить анимации появления", en: "Disable appearance animations" },
    hint: {
      ru: "Окна, подсказки и кнопки Ember появляются и исчезают сразу",
      en: "Ember windows, tooltips and buttons appear and disappear instantly",
    },
  },
  {
    // Согласие с отправкой данных на сервер Ember (экран при установке).
    // Без него расширение не говорит с нашим сервером ни о чём, кроме публичных списков.
    key: "general.consent",
    type: "bool",
    def: false,
    hidden: true,
    label: { ru: "Согласие на отправку данных", en: "Data consent" },
  },
  {

    // новым окном. Пишет страница Twitch; «сбросить всё» не трогает (скрытая).
    key: "general.conflictsSeen",
    type: "list",
    def: [],
    maxItems: 20,
    hidden: true,
    pageWritable: true,
    label: { ru: "Показанные мешающие расширения", en: "Shown conflicting extensions" },
  },
]);

// ── src/common/41_settings_chat.js ──
/* Настройки области «chat»: свой список чата вместо стокового (src/main/40_*–49_*).
 *
 * Вид строк и поведение паузы берутся из настроек самого Twitch (время у сообщений,
 * пауза при наведении/Alt, показ удалённых, высокий контраст ников) — здесь только то,
 * чего у Twitch нет: сам список, плавность доезда, задержка канала, приглушённые удалённые
 * (при них вид удалённых Twitch не действует) и сколько строк держать.
 */

CPX.defineSettings("chat", [
  {
    key: "chat.ownList",
    type: "bool",
    def: true,
    label: { ru: "Свой список чата", en: "Own chat list" },
    hint: { ru: "Если выключить — обычный чат Twitch", en: "If off — the regular Twitch chat" },
  },
  {
    // 0 — новые сообщения появляются сразу (как у Twitch), 10 — очень плавный доезд.
    key: "chat.smooth",
    type: "range",
    min: 0,
    max: 10,
    step: 1,
    def: 5,
    label: { ru: "Плавность прокрутки", en: "Scroll smoothness" },
    hint: { ru: "0 — сразу, 10 — очень плавно", en: "0 — instant, 10 — very smooth" },
  },
  {

    // включать раньше») строки встают порциями раз в 0,2 с, как у Twitch, сразу на место (с 12.10 — без доезда:
    // «мелкие анимации всплывающих сообщений»); текст между порциями стоит. Действует и при плавности 0.
    key: "chat.smoothAuto",
    type: "bool",
    def: true,
    label: { ru: "Плавность — по скорости чата", en: "Smoothness adapts to chat speed" },
    hint: { ru: "В быстром чате строки встают порциями, как у Twitch: текст не плывёт, а стоит и читается", en: "In a fast chat, lines arrive in small batches like on Twitch: text stays still and readable instead of drifting" },
  },
  {

    // pageWritable — её пишет ручка у края чата на странице Twitch (src/main/93_chat_width.js).
    key: "chat.width",
    type: "range",
    min: 300,
    max: 700,
    step: 10,
    def: 380,
    unit: "px",
    pageWritable: true,
    label: { ru: "Ширина чата", en: "Chat width" },
    hint: { ru: "На странице канала. Можно потянуть край чата мышью; 340 — как у Twitch", en: "On channel pages. You can also drag the chat's edge; 340 is Twitch's default" },
  },
  {

    key: "chat.left",
    type: "bool",
    def: false,
    label: { ru: "Чат слева", en: "Chat on the left" },
    hint: { ru: "Чат — у левого края страницы, панель каналов Twitch — справа. И в режиме кинотеатра", en: "The chat sits at the left edge of the page and Twitch's channel list moves to the right. Theatre mode too" },
  },
  {
    // Пожелание пользователей 10.10 («чат в полоску, как в 7TV»): строки через одну чуть светлее (на светлой
    // теме — чуть темнее). Выключено по умолчанию, как у 7TV и FFZ.
    key: "chat.stripes",
    type: "bool",
    def: false,
    label: { ru: "Чат в полоску", en: "Alternating lines" },
    hint: { ru: "Сообщения через одно — чуть другим фоном, легче следить за строкой", en: "Every other message gets a slightly different background — easier to follow lines" },
  },
  {

    // Twitch (смайлики, значки, GIF, плашки — вместе с текстом). "0" — как у Twitch (его «Размер шрифта» в настройках чата).
    key: "chat.fontSize",
    type: "select",
    def: "0",
    options: [
      { v: "0", ru: "Как у Twitch", en: "Same as Twitch" },
      ...[10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24].map((n) => ({ v: String(n), ru: n + " px", en: n + " px" })),
    ],
    label: { ru: "Размер шрифта", en: "Font size" },
    hint: {
      ru: "Смайлики, значки и картинки в чате меняются вместе с текстом. «Как у Twitch» — по его настройке размера шрифта",
      en: "Emotes, badges and pictures in chat scale along with the text. “Same as Twitch” follows Twitch's own font size setting",
    },
  },
  {

    key: "chat.lineGap",
    type: "range",
    min: 0,
    max: 10,
    step: 1,
    def: 4,
    unit: "px",
    label: { ru: "Отступ между сообщениями", en: "Space between messages" },
    hint: { ru: "Сверху и снизу у каждого сообщения. Меньше — больше сообщений в окне чата; 4 — как у Twitch", en: "Above and below each message. Less fits more messages in the chat; 4 is Twitch's" },
  },
  {

    // Меньше нуля — смайлик заходит на соседние строки, строка со смайликом не выше обычной.
    key: "chat.emoteGap",
    type: "range",
    min: -10,
    max: 10,
    step: 1,
    def: 0,
    unit: "px",
    label: { ru: "Отступ смайликов", en: "Emote spacing" },
    hint: {
      ru: "Сверху и снизу. Меньше нуля — смайлики чуть заходят на соседние строки, и сообщения со смайликами почти не выше обычных; 0 — как у Twitch",
      en: "Above and below. Below zero, emotes slightly overlap neighbouring lines so messages with emotes are barely taller than plain ones; 0 is Twitch's",
    },
  },
  {


    // и без него.
    key: "chat.autoReconnect",
    type: "bool",
    def: false,
    label: { ru: "Переподключать чат, если он замолчал", en: "Reconnect chat when it goes silent" },
    hint: {
      ru: "После сна компьютера или смены сети чат Twitch иногда «зависает» до перезагрузки страницы — Ember проверит связь и переподключит. Вручную: /reconnect, /refresh",
      en: "After sleep or a network change Twitch chat sometimes freezes until a page reload — Ember checks the connection and reconnects. Manually: /reconnect, /refresh",
    },
  },
  {


    key: "chat.speed",
    type: "bool",
    def: true,
    label: { ru: "Скорость чата в шапке", en: "Chat speed in the header" },
    hint: { ru: "Сколько сообщений в секунду — вместо «Чат трансляции»", en: "Messages per second — instead of “Stream Chat”" },
  },
  {
    // Задержку включает стример (2–6 с у многих крупных каналов), чтобы модераторы успевали

    key: "chat.channelDelay",
    type: "bool",
    def: false,
    label: { ru: "Задержка от стримера", en: "Streamer's chat delay" },
    hint: { ru: "Если стример включил задержку чата — показывать сообщения с ней, как Twitch", en: "If the streamer set a chat delay, show messages with it, like Twitch" },
  },
  {

    // Выключено — как Twitch (зрителю «сообщение удалено», модератору — по его настройке Twitch).
    key: "chat.deletedDim",
    type: "bool",
    def: true,
    label: { ru: "Удалённые сообщения — приглушать", en: "Dim deleted messages" },
    hint: { ru: "Сообщение остаётся в чате бледным, с пометкой «удалено». Если выключить — как у Twitch", en: "The message stays in chat, faded, marked as deleted. If off — like Twitch" },
  },
  {

    // по желанию не показывать вовсе (по умолчанию выключено — как Twitch).
    key: "chat.hideBlocked",
    type: "bool",
    def: false,
    label: { ru: "Скрывать сообщения заблокированных", en: "Hide messages from blocked users" },
    hint: { ru: "Тех, кого вы заблокировали на Twitch, в чате не видно совсем — даже заглушкой «Пользователь скрыт»", en: "People you blocked on Twitch don't show up in chat at all — not even as a «hidden user» placeholder" },
  },
  {

    // щелчок показывает его (src/main/46_list_referral.js). Только лента чата, свои — как есть. Без PLUS не действует;
    // plus: true — пометка PLUS у названия на странице настроек.
    key: "chat.hideReferrals",
    type: "bool",
    def: true,
    label: { ru: "Скрывать рефералки Ember", en: "Hide Ember referral links" },
    hint: { ru: "Для подписчиков PLUS. Вместо сообщения со ссылкой-приглашением в Ember — надпись «рефералка Ember», щелчок показывает его целиком. Свои сообщения — как есть", en: "For PLUS subscribers. A message with a Ember invite link shows as “Ember referral”; click it to see the whole message. Your own messages stay as they are" },
  },
  {

    // У остальных отображаемое имя — тот же логин (разница только в заглавных), их не трогаем.
    key: "chat.loginOnly",
    type: "bool",
    def: false,
    label: { ru: "Отображать только ник", en: "Show login name only" },
    hint: { ru: "У кого имя на другом языке — только ник латиницей, без имени и скобок", en: "Users with a localized name show only their login, without the name and brackets" },
  },
  {

    key: "chat.vodNoTime",
    type: "bool",
    def: false,
    label: { ru: "Скрывать время сообщений в чате записи", en: "Hide message times in video chat" },
    hint: { ru: "Время слева у каждой строки чата под записью", en: "The time to the left of each chat line on videos" },
  },
  {

    key: "chat.nameRightClick",
    type: "select",
    def: "mention",
    options: [
      { v: "mention", ru: "Упомянуть в поле ввода", en: "Mention in the chat box" },
      { v: "reply", ru: "Ответить на сообщение", en: "Reply to the message" },
      { v: "off", ru: "Ничего (меню браузера)", en: "Nothing (browser menu)", off: true },
    ],
    label: { ru: "Правый щелчок по нику", en: "Right-click on a name" },
    hint: { ru: "«@ник» встаёт туда, где стоит курсор в поле ввода. Меню браузера при этом не открывается", en: "«@name» goes where the cursor is in the chat box. The browser menu doesn't open" },
  },
  {

    key: "chat.replyButton",
    type: "bool",
    def: true,
    label: { ru: "Кнопка «Ответить» у сообщения", en: "«Reply» button on messages" },
    hint: { ru: "Появляется при наведении на сообщение", en: "Shows up when you hover a message" },
  },
  {
    key: "chat.copyButton",
    type: "bool",
    def: true,
    label: { ru: "Кнопка «Копировать» у сообщения", en: "«Copy» button on messages" },
    hint: { ru: "Копирует текст сообщения; на своих сообщениях её нет", en: "Copies the message text; not shown on your own messages" },
  },
  {

    // rgba(127, 63, 73, .5): в настройке сам цвет, прозрачность 50 % накладывает список), без звука.
    key: "chat.mentionHighlight",
    type: "bool",
    def: true,
    label: { ru: "Подсвечивать упоминания меня", en: "Highlight mentions of me" },
    hint: { ru: "Сообщения с вашим ником — с @ или без — и ответы вам. Свои не подсвечиваются", en: "Messages with your name — with or without @ — and replies to you. Not your own" },
  },
  {
    key: "chat.mentionColor",
    type: "color",
    def: "#7f3f49",
    label: { ru: "Цвет подсветки", en: "Highlight color" },
    hint: { ru: "Ложится полупрозрачно — подходит к тёмной и светлой теме", en: "Applied semi-transparent — fits dark and light themes" },
  },
  {

    // сайта (CPX.sound) или свой файл (chat.mentionSoundFile); играет чат (46_list_mentions).
    key: "chat.mentionSound",
    type: "bool",
    def: false,
    label: { ru: "Звук, когда упоминают меня", en: "Sound when I'm mentioned" },
    hint: { ru: "Короткий звон — даже если вкладка Twitch в фоне. Не чаще раза в полторы секунды", en: "A short chime — even if the Twitch tab is in the background. At most once every 1.5 seconds" },
  },
  {

    // ровнее, когда громкость — квадрат доли (CPX.mentions.volume).
    key: "chat.mentionVolume",
    type: "range",
    def: 100,
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    label: { ru: "Громкость звука", en: "Sound volume" },
    hint: { ru: "Для ника и своих слов", en: "For your name and custom words" },
  },
  {

    // (pages/33_mentions.js).
    key: "chat.mentionMuteChannels",
    type: "list",
    def: [],
    maxItems: 200,
    label: { ru: "Каналы без звука", en: "Channels without sound" },
  },
  {

    // [{id, login}]; пишет и страница Twitch (карточка), поэтому pageWritable; таблица — в «Упоминаниях».
    key: "chat.mentionIgnoreUsers",
    type: "list",
    def: [],
    maxItems: 500,
    pageWritable: true,
    label: { ru: "Не уведомлять", en: "Don't notify" },
  },
  {
    // Свой звук: файл хранит фон (src/bg/24_sound.js), здесь — метка «<время>/<имя файла>»: по её смене чат перечитывает
    // файл; "" — стёклышко. Пишет только фон; общий сброс возвращает стёклышко.
    key: "chat.mentionSoundFile",
    type: "text",
    def: "",
    max: 200,
    hidden: true,
    extOnly: true,
    reset: true,
  },
  {

    // каждого. [{w: слово или фраза, s: со звуком}]; правит страница настроек (pages/33_mentions.js), проверяет при
    // чтении 46_list_mentions.
    key: "chat.highlightWords",
    type: "list",
    def: [],
    maxItems: 100,
    label: { ru: "Свои слова", en: "Custom words" },
  },
  {

    // Twitch выделяет первое сообщение рамкой и только модераторам, клиент — фоном строки всем (пометку

    // у нас — фирменный, пока человек не выберет свой); в настройке сам цвет, силу 60/255 (как у клиента)

    // первой) = #c466ff64: сиреневый с силой 100/255 — сила из самого цвета; выбранный человеком цвет без прозрачности —
    // по-прежнему 60/255.
    key: "chat.firstMsg",
    type: "bool",
    def: true,
    label: { ru: "Подсвечивать первое сообщение", en: "Highlight first messages" },
    hint: { ru: "Первое сообщение человека в этом чате — цветом строки, как в клиенте", en: "A person's first message in this chat gets a colored row, like in the client" },
  },
  {
    key: "chat.firstMsgColor",
    type: "color",
    def: "#c466ff64",
    label: { ru: "Цвет первого сообщения", en: "First message color" },
    hint: { ru: "Ложится полупрозрачно — подходит к тёмной и светлой теме", en: "Applied semi-transparent — fits dark and light themes" },
  },
  {

    // будет настроить, чтобы было слева».
    key: "chat.eventsCenter",
    type: "bool",
    def: true,
    label: { ru: "Подписки и события — по центру", en: "Subs and events centered" },
    hint: { ru: "Как в клиенте. Если выключить — все события по левому краю", en: "Like the client. If off — all events align left" },
  },
  {
    // Баннеры в углу чата (src/main/48_list_banners.js), как в клиенте: рейд, пачка подарков, отметка канала.
    key: "chat.bannerRaid",
    type: "bool",
    def: true,
    label: { ru: "Баннер рейда", en: "Raid banner" },
    hint: { ru: "Входящий рейд — лавандовым баннером в углу чата", en: "An incoming raid — a lavender banner in the chat corner" },
  },
  {

    // наш сервер, нужен вход в Ember). Модератору и стримеру — пометка «Рейдер», как у Twitch.
    key: "chat.raiders",
    type: "bool",
    def: true,
    label: { ru: "Отмечать рейдеров", en: "Mark raiders" },
    hint: {
      ru: "Первые 5 минут после рейда (модератору и стримеру — 10) у ника приехавшего — аватарка канала, с которого рейд. Нужен вход в Ember",
      en: "For 5 minutes after a raid (10 for moderators and the streamer), raiders get the source channel's avatar next to their name. Requires a Ember login",
    },
  },
  {

    // баннер подарков Twitch над чатом: для пачек, которые показываем мы, карточку Twitch прячем (48_list_banners);
    // выключен — Twitch показывает свой. Строка о пачке подарков в чате — всегда.
    key: "chat.bannerGifts",
    type: "bool",
    def: true,
    label: { ru: "Баннер подарочных подписок", en: "Gift subs banner" },
    hint: {
      ru: "Пачка от 5 подписок — зелёным баннером в углу чата вместо баннера Twitch над чатом",
      en: "A pack of 5+ gifted subs — a green banner in the chat corner instead of Twitch's banner above chat",
    },
  },
  {
    key: "chat.bannerShoutout",
    type: "bool",
    def: true,
    label: { ru: "Баннер отметки канала", en: "Shoutout banner" },
    hint: { ru: "Стример отметил канал — баннер в углу чата", en: "The streamer shouted out a channel — a banner in the chat corner" },
  },
  {
    key: "chat.maxLines",
    type: "int",
    min: 50,
    max: 1000,
    step: 10,
    def: 200,
    label: { ru: "Сколько сообщений хранить", en: "Messages to keep" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.chat": "Чат" },
  en: { "pages.group.chat": "Chat" },
});

// ── src/common/42_settings_emotes.js ──


CPX.defineSettings("emotes", [
  { key: "emotes.stv", type: "bool", def: true, label: { ru: "7TV", en: "7TV" } },
  { key: "emotes.bttv", type: "bool", def: true, label: { ru: "BetterTTV", en: "BetterTTV" } },
  { key: "emotes.ffz", type: "bool", def: true, label: { ru: "FrankerFaceZ", en: "FrankerFaceZ" } },
  {
    key: "emotes.effects",
    type: "bool",
    def: true,
    label: { ru: "Эффекты смайликов", en: "Emote effects" },
    hint: { ru: "Вращение, отражение и другие: w!, ffzSpin, +spin", en: "Spin, flip and more: w!, ffzSpin, +spin" },
  },
  {

    // значений. Смайлики (Twitch, 7TV, BTTV, FFZ, Kick), эмодзи, наложенные и эффекты — в строках сообщений везде
    // (src/main/57_emote_render.js, 35_pipeline.js). Ключ — в области emotes: доходит и до вкладок Kick (SITE_SETTING).
    // На странице настроек — в «Размерах» раздела «Чат», рядом с размером шрифта.
    key: "emotes.size",
    type: "select",
    def: "1",
    options: [
      { v: "0.5", ru: "0,5×", en: "0.5x" },
      { v: "0.75", ru: "0,75×", en: "0.75x" },
      { v: "1", ru: "По умолчанию", en: "Default" },
      { v: "1.25", ru: "1,25×", en: "1.25x" },
      { v: "1.5", ru: "1,5×", en: "1.5x" },
      { v: "2", ru: "2×", en: "2x" },
    ],
    label: { ru: "Размер смайликов", en: "Emote size" },
    hint: { ru: "Смайлики и эмодзи в сообщениях чата — мельче или крупнее текста", en: "Emotes and emoji in chat messages — smaller or larger than the text" },
  },
  { key: "emotes.paints", type: "bool", def: true, label: { ru: "Пейнты ников", en: "Name paints" }, hint: { ru: "Цветные ники 7TV", en: "Colourful 7TV names" } },
  { key: "emotes.badges.stv", type: "bool", def: true, label: { ru: "7TV", en: "7TV" } },
  { key: "emotes.badges.bttv", type: "bool", def: true, label: { ru: "BetterTTV", en: "BetterTTV" } },
  {
    key: "emotes.badges.ffz",
    type: "bool",
    def: true,
    label: { ru: "FrankerFaceZ", en: "FrankerFaceZ" },
    hint: { ru: "И значки модераторов и VIP канала из FFZ", en: "Plus the channel's moderator and VIP badges from FFZ" },
  },
  { key: "emotes.badges.ffzap", type: "bool", def: false, label: { ru: "FFZ:AP", en: "FFZ:AP" } },
  {
    // Присутствие 7TV: 7TV рассылает мой пейнт/бейдж тем, кто сидит в том же чате.
    // Это отправка сведений обо мне (сторонней службе) — работает только после согласия.
    key: "emotes.stvPresence",
    type: "bool",
    def: true,
    label: { ru: "Показывать мой пейнт 7TV другим", en: "Show my 7TV paint to others" },
    hint: { ru: "Сообщает 7TV, в каком чате вы", en: "Tells 7TV which chat you are in" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.emotes": "Смайлики и оформление" },
  en: { "pages.group.emotes": "Emotes & cosmetics" },
});


CPX.defineSettings("eblo", [
  {
    key: "eblo.previews",
    type: "bool",
    def: true,
    label: { ru: "Карточки ссылок offline.invalid в чате", en: "offline.invalid link cards in chat" },
    hint: { ru: "Под сообщением со ссылкой на пост — кадр, автор и что внутри", en: "Under a message with a post link — a frame, the author and what’s inside" },
  },
  {
    key: "eblo.blur",
    type: "bool",
    def: true,
    label: { ru: "Размывать кадр", en: "Blur the frame" },
    hint: {
      ru: "Чтобы на стрим случайно не попало лишнее. Посты «не для стрима» размыты всегда",
      en: "So nothing unwanted slips onto the stream. “Not for stream” posts are always blurred",
    },
  },
  {
    key: "eblo.reveal",
    type: "select",
    def: "hover",
    options: [
      { v: "hover", ru: "при наведении мыши", en: "on mouse hover" },
      { v: "click", ru: "по первому щелчку", en: "on the first click" },
      { v: "open", ru: "только при открытии поста", en: "only when the post is opened" },
    ],
    label: { ru: "Показывать без размытия", en: "Show without blur" },
  },
  {
    key: "eblo.upload",
    type: "bool",
    def: true,
    label: { ru: "Загрузка файлов на offline.invalid", en: "Upload files to offline.invalid" },
    hint: {
      ru: "Перетащи файл в чат или вставь картинку (Ctrl+V): файл загрузится, ссылка встанет в поле ввода и скопируется. Отправляешь сам",
      en: "Drop a file into chat or paste an image (Ctrl+V): it uploads, the link goes into the chat box and to the clipboard. You send it yourself",
    },
  },
  {


    // отбрасывал запись скрытого ключа со страницы — громкость жила только до перезагрузки).
    key: "eblo.volume",
    type: "int",
    min: 0,
    max: 100,
    def: 100,
    hidden: true,
    pageWritable: true,
    label: { ru: "Громкость в окне поста offline.invalid", en: "offline.invalid post window volume" },
  },
]);

// ── src/common/44_settings_mirror.js ──


CPX.i18n.add({
  ru: {
    "mirror.hint.7tv": "7TV станет доступен при оформлении подписки PLUS",
    // Не вошёл в Ember — не знаем, подписчик ли он: может, подписка уже есть.
    "mirror.hint.7tv.login": "7TV станет доступен с подпиской PLUS. Уже есть? Войдите в Ember",
    "mirror.hint.cta": "Оформить PLUS",
    "mirror.hint.never": "Больше не показывать",
  },
  en: {
    "mirror.hint.7tv": "7TV will become available with a PLUS subscription",
    "mirror.hint.7tv.login": "7TV will become available with PLUS. Already subscribed? Sign in to Ember",
    "mirror.hint.cta": "Get PLUS",
    "mirror.hint.never": "Don't show again",
  },
});

CPX.defineSettings("general", [
  {
    key: "mirror.hintOff",
    type: "bool",
    def: false,
    hidden: true,
    pageWritable: true,
    label: { ru: "Не показывать подсказку про PLUS", en: "Don't show the PLUS hint" },
  },
]);

if (CPX.dev) {
  CPX.defineSettings("dev", [
    {
      key: "dev.mirrorBase",
      type: "text",
      def: "",
      max: 100,
      hidden: true,
      label: { ru: "Стенд: адрес заглушки зеркала", en: "Stand: mirror stub base" },
    },
  ]);
}

// ── src/common/45_settings_input.js ──
/* Настройки области «input»: поле ввода Twitch и наши добавки (src/main/75_*–77_*).
 *
 * Поле остаётся твичевым; здесь только то, что добавляем мы. Выправление записи эффектов
 * при отправке своей галочки не имеет — оно идёт вместе с «Эффектами смайликов» (как в клиенте:
 * отдельной галочки там нет, эффекты — часть смайликов).
 */

CPX.defineSettings("input", [
  {
    key: "input.emotes",
    type: "bool",
    def: true,
    label: { ru: "Смайлики 7TV, BTTV и FFZ в подсказках", en: "7TV, BTTV and FFZ emotes in suggestions" },
    hint: { ru: "Подсказки при наборе «:»", en: "Suggestions after typing “:”" },
  },
  {
    key: "input.tab",
    type: "bool",
    def: true,
    label: { ru: "Tab дополняет смайлики", en: "Tab completes emotes" },
    hint: {
      ru: "Ещё Tab — следующий похожий, Shift+Tab — назад; сначала смайлики, потом ники. Только ники — через @",
      en: "Tab again — the next match, Shift+Tab — back; emotes first, then names. Names only — with @",
    },
  },
  {

    // Twitch этого нет: его ↑ — только с Alt, перебор ответов). src/main/77_input_history.js.
    key: "input.history",
    type: "bool",
    def: true,
    label: { ru: "Прошлые сообщения стрелками ↑ ↓", en: "Previous messages with ↑ ↓" },
    hint: {
      ru: "↑ в начале поля — отправленное раньше, ↓ — обратно; набранное не теряется",
      en: "↑ at the start of the input — earlier sent messages, ↓ — back; what you typed is kept",
    },
  },
  {
    // Как «Quick Send» в 7TV (там тоже включено по умолчанию): повтор одного сообщения без набора заново.
    key: "input.ctrlKeep",
    type: "bool",
    def: true,
    label: { ru: "Ctrl+Enter — отправить и оставить текст", en: "Ctrl+Enter — send and keep the text" },
    hint: { ru: "Чтобы повторить сообщение ещё раз", en: "To send the same message again" },
  },
  {
    key: "input.allowRepeat",
    type: "bool",
    def: true,
    label: { ru: "Разрешить повтор сообщения", en: "Allow repeating a message" },
    hint: { ru: "Twitch не даёт отправить одно и то же дважды подряд — обходим", en: "Twitch blocks sending the same message twice in a row — we get around it" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.input": "Поле ввода" },
  en: { "pages.group.input": "Chat input" },
});

// ── src/common/46_settings_mod.js ──


CPX.defineSettings("mod", [
  {
    key: "mod.mode",
    reset: true, // общий сброс на странице настроек возвращает и это (скрытое/список — иначе пропускается)
    type: "select",
    def: "slider",
    hidden: true, // выбор — плитками в разделе «Модерация» (30_mod_editor.js)
    options: [
      { v: "slider", ru: "Ползунок", en: "Slider" },
      { v: "buttons", ru: "Кнопки", en: "Buttons" },
      { v: "classic", ru: "Классические кнопки", en: "Classic buttons" },
    ],
    label: { ru: "Способ модерации", en: "Moderation style" },
  },
  {
    // Способ выбран человеком (плитка в разделе «Модерация») или уже перенесён — разовый перенос в фоне
    // (bg/20_settings.js load: свои кнопки + способ не выбирал → «Кнопки») больше не нужен.
    key: "mod.modeChosen",
    type: "bool",
    def: false,
    hidden: true,
    label: { ru: "Способ модерации выбран", en: "Moderation style chosen" },
  },
  {
    // Прежняя галочка (до 04.10): true — классические кнопки. Сама в форме не показывается.
    key: "mod.classic",
    reset: true,
    type: "bool",
    def: false,
    hidden: true,
    label: { ru: "Классические кнопки", en: "Classic buttons" },
  },
  {
    // Сроки ползунка, секунды (1…1209600, до 15); проверяет CPX.modSlider.stops при чтении.
    key: "mod.slider",
    reset: true,
    type: "list",
    def: CPX.modSlider.DEF.slice(),
    maxItems: 15,
    label: { ru: "Сроки ползунка", en: "Slider durations" },
  },
  {
    key: "mod.sliderDel",
    reset: true,
    type: "bool",
    def: true,
    hidden: true,
    label: { ru: "Удаление сообщения в начале", en: "Delete message first" },
  },
  {
    key: "mod.sliderBan",
    reset: true,
    type: "bool",
    def: true,
    hidden: true,
    label: { ru: "Бан навсегда в конце", en: "Permanent ban at the end" },
  },
  {
    key: "mod.sliderStep",
    reset: true,
    type: "select",
    def: "m",
    hidden: true,
    options: [
      { v: "s", ru: "Короткий", en: "Short" },
      { v: "m", ru: "Обычный", en: "Normal" },
      { v: "l", ru: "Длинный", en: "Long" },
    ],
    label: { ru: "Ход ползунка", en: "Slider travel" },
  },
  {
    // Последний срок из ленты мута — для Shift+щелчка по муту (клиент: /moderation/lastTimeoutSeconds).
    key: "mod.lastTimeout",
    type: "int",
    pageWritable: true, // пишет страница Twitch (белый список фона)
    min: 1,
    max: 1209600,
    step: 1,
    def: 600,
    label: { ru: "Срок мута по Shift+щелчку, с", en: "Shift+click timeout, s" },
    hint: { ru: "Сам запоминает последний из ленты", en: "Remembers the last one picked in the strip" },
    // Только у способа «Кнопки» (страница настроек прячет строку у других — 20_pages.js: SHOW).
  },
  {
    key: "mod.actions",
    type: "list",
    def: [
      { pattern: "/delete {msg.id}", icon: "" },
      { pattern: "/timeout {user.name} 600", icon: "" },
      { pattern: "/ban {user.name}", icon: "" },
    ],
    label: { ru: "Свои кнопки модерации", en: "Custom moderation buttons" },
  },
  {
    key: "mod.timeouts",
    reset: true,
    type: "list",
    def: [
      ["s", 1],
      ["s", 30],
      ["m", 1],
      ["m", 5],
      ["m", 30],
      ["h", 1],
      ["d", 1],
      ["w", 1],
    ],
    label: { ru: "Сроки ленты мута", en: "Timeout strip durations" },
  },

  // остаётся пометка «(удалено)» / «(тайм-аут…)» — сами строки можно выключить по видам. Снятие тайм-аута, разбан и
  // «вас замутили» — всегда.
  {
    key: "mod.lineDelete",
    type: "bool",
    def: true,
    label: { ru: "Строки об удалении сообщений", en: "Lines about deleted messages" },
    hint: { ru: "«Модератор удалил сообщение от…»", en: "“Moderator deleted a message from…”" },
  },
  {
    key: "mod.lineTimeout",
    type: "bool",
    def: true,
    label: { ru: "Строки о тайм-аутах", en: "Lines about timeouts" },
    hint: { ru: "«Модератор замутил… на 10 мин.»", en: "“Moderator timed out… for 10 min.”" },
  },
  {
    key: "mod.lineBan",
    type: "bool",
    def: true,
    label: { ru: "Строки о банах", en: "Lines about bans" },
    hint: { ru: "Снятие тайм-аута и разбан видны всегда", en: "Untimeouts and unbans are always shown" },
  },
  {

    // вкл. Тексты — клиента (ru.json). Логика — src/bg/66_typing.js, строка под полем — src/main/77_input_typing.js.
    key: "mod.typing",
    type: "bool",
    def: true,
    label: { ru: "Показывать, кто из модераторов печатает", en: "Show which moderators are typing" },
    hint: {
      ru: "Если вы модератор или владелец канала — вы видите, кто из модераторов сейчас печатает сообщение (в пустом поле ввода, на месте «Отправить сообщение»).",
      en: "If you're a moderator or the broadcaster, you'll see which moderators are currently typing a message, shown in the empty message box in place of “Send a message”.",
    },
  },
  {
    // Каналы (ID), где модератор ВЫКЛЮЧИЛ режим модератора (меч). По умолчанию у модератора и

    key: "mod.off",
    type: "list",
    pageWritable: true, // пишет страница Twitch (белый список фона)
    def: [],
    label: { ru: "Каналы, где режим модератора выключен", en: "Channels with moderator mode turned off" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.mod": "Модерация" },
  en: { "pages.group.mod": "Moderation" },
});

// ── src/common/46_settings_spam.js ──


CPX.SPAM_BOTS = [
  "nightbot", "streamelements", "moobot", "fossabot", "wizebot", "streamlabs", "soundalerts", "botrix",
  "sery_bot", "supibot", "commanderroot", "pajbot", "own3d", "modboty1", "potatbotat", "jeetbot",
];

CPX.defineSettings("spam", [
  {
    key: "spam.enabled",
    type: "bool",
    def: true,
    label: { ru: "Отмечать спам", en: "Mark spam" },
    hint: {
      ru: "Один и тот же текст подряд — от одного человека (красным) или от нескольких (синим). В конце такого сообщения — «×N», сколько раз он повторился",
      en: "The same text again and again — from one person (red) or from several (blue). Such a message ends with “×N”, how many times it was repeated",
    },
  },
  {
    key: "spam.highlight",
    type: "bool",
    def: false,
    label: { ru: "Подсвечивать такие сообщения фоном", en: "Highlight such messages with a background" },
    hint: { ru: "Без этого спам отмечен только цветным «×N» в конце", en: "Without it spam is marked only by the colored “×N” at the end" },
  },
  {
    key: "spam.modOnly",
    type: "bool",
    def: true,
    label: { ru: "Только в режиме модератора", en: "Only in moderator mode" },
    hint: { ru: "Видно, когда включён меч модератора над чатом", en: "Shown while the moderator sword above the chat is on" },
  },
  {
    key: "spam.showCount",
    type: "bool",
    def: true,
    label: { ru: "Счётчик «×N» в конце сообщения", en: "“×N” counter at the end of the message" },
    hint: { ru: "Синий «×N» нажимается — окно со всеми, кто это отправил", en: "The blue “×N” is clickable — a window with everyone who sent it" },
  },
  {
    key: "spam.selfColor",
    type: "color",
    def: "#ff3030",
    label: { ru: "Фон: повторяет один человек", en: "Background: one person repeats" },
    hint: { ru: "Ложится полупрозрачно", en: "Applied semi-transparent" },
  },
  {
    key: "spam.multiColor",
    type: "color",
    def: "#3050ff",
    label: { ru: "Фон: один текст от разных людей", en: "Background: same text from different people" },
    hint: { ru: "Ложится полупрозрачно", en: "Applied semi-transparent" },
  },
  {
    key: "spam.countColorSelf",
    type: "color",
    def: "#ff6a6a",
    label: { ru: "Цвет «×N»: один человек", en: "“×N” color: one person" },
  },
  {
    key: "spam.countColorMulti",
    type: "color",
    def: "#5ab0ff",
    label: { ru: "Цвет «×N»: разные люди", en: "“×N” color: different people" },
  },
  {
    key: "spam.minLength",
    type: "int",
    min: 0,
    max: 500,
    def: 30,
    label: { ru: "Минимальная длина сообщения (символов)", en: "Minimum message length (characters)" },
    hint: { ru: "Короче — повтором не считается (смайлики тоже считаются)", en: "Shorter messages are not counted as repeats (emotes count too)" },
  },
  {
    key: "spam.repeatMin",
    type: "int",
    min: 2,
    max: 50,
    def: 2,
    label: { ru: "Со скольких одинаковых сообщений — спам", en: "Identical messages that make spam" },
  },
  {
    key: "spam.windowSec",
    type: "int",
    min: 5,
    max: 3600,
    step: 10,
    def: 120,
    label: { ru: "Сколько длится одна волна спама (секунд)", en: "How long one spam wave lasts (seconds)" },
    hint: { ru: "Повтор позже — уже новая волна, счёт заново", en: "A repeat after that starts a new wave" },
  },
  {
    key: "spam.memory",
    type: "int",
    min: 1,
    max: 100000,
    step: 100,
    def: 1000,
    label: { ru: "Сколько последних текстов помнить", en: "Recent texts to remember" },
  },
  {
    key: "spam.ignoreTrailing",
    type: "bool",
    def: true,
    label: { ru: "Не замечать цифры и знаки в конце", en: "Ignore trailing digits and punctuation" },
    hint: { ru: "Так обходят запрет Twitch на повтор: «текст 1», «текст 2»…", en: "That's how Twitch's duplicate check is bypassed: “text 1”, “text 2”…" },
  },
  {
    key: "spam.fuzzy",
    type: "bool",
    def: true,
    label: { ru: "Ловить похожие по словам", en: "Catch messages similar by words" },
    hint: { ru: "Слова те же, но переставлены или чуть отличаются", en: "Same words, reordered or slightly different" },
  },
  {
    key: "spam.fuzzyThreshold",
    type: "range",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
    def: 85,
    label: { ru: "Порог похожести", en: "Similarity threshold" },
  },
  {
    key: "spam.fuzzyWindow",
    type: "int",
    min: 1,
    max: 200,
    def: 30,
    label: { ru: "Со сколькими последними сообщениями сравнивать", en: "Recent messages to compare with" },
  },
  {
    key: "spam.symbolMin",
    type: "int",
    min: 1,
    max: 50,
    def: 4,
    label: { ru: "Со скольких смайликов в сообщении — спам", en: "Emotes in a message that make spam" },
    hint: { ru: "Смайлики Twitch, 7TV, BTTV, FFZ и эмодзи", en: "Twitch, 7TV, BTTV, FFZ emotes and emoji" },
  },
  {
    key: "spam.burstMin",
    type: "int",
    min: 1,
    max: 20,
    def: 2,
    label: { ru: "Сколько таких сообщений подряд — спам", en: "Such messages in a row that make spam" },
  },
  {
    key: "spam.burstWindowSec",
    type: "int",
    min: 1,
    max: 600,
    def: 20,
    label: { ru: "За сколько секунд", en: "Within (seconds)" },
  },
  {
    key: "spam.ignoreMods",
    type: "bool",
    def: true,
    label: { ru: "Не считать спамом модераторов", en: "Don't count moderators" },
  },
  {
    key: "spam.ignoreBroadcaster",
    type: "bool",
    def: true,
    label: { ru: "Не считать спамом стримера", en: "Don't count the broadcaster" },
  },
  {
    key: "spam.ignoreVips",
    type: "bool",
    def: false,
    label: { ru: "Не считать спамом VIP", en: "Don't count VIPs" },
  },
  {
    key: "spam.ignoreUsers",
    type: "text",
    rows: 3,
    max: 4000,
    def: CPX.SPAM_BOTS.join(" "),
    label: { ru: "Не считать спамом этих (боты и т. п.)", en: "Never count these (bots, etc.)" },
    hint: { ru: "Логины через пробел, запятую или с новой строки", en: "Logins separated by spaces, commas or new lines" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.spam": "Антиспам" },
  en: { "pages.group.spam": "Anti-spam" },
});

// ── src/common/47_settings_card.js ──


CPX.ROLE_DATA = ["personallyIdentifyingInfo", "websiteActivity", "websiteContent"];
CPX.defineSettings("card", [
  {
    key: "card.otherRoles",
    type: "bool",
    def: false,
    extOnly: true,
    label: { ru: "Другие роли в карточке", en: "Other roles on user cards" },
    hint: {
      ru: "Показывать, где человек модератор или VIP. При открытии карточки внешний сервис получит Twitch ID профиля и ваш IP-адрес. Списки каналов загружаются по нажатию",
      en: "See where someone is a moderator or VIP. Opening a card sends the profile’s Twitch ID and your IP address to an external service. Channel lists load on click",
    },
  },
  {
    key: "card.enabled",
    type: "bool",
    def: true,
    label: { ru: "Своя карточка пользователя", en: "Own user card" },
    hint: { ru: "По щелчку на ник. Карточка Twitch — Shift+щелчок", en: "On username click. Twitch's card — Shift+click" },
  },
  {

    key: "card.banReason",
    type: "bool",
    def: true,
    label: { ru: "Спрашивать причину бана", en: "Ask for a ban reason" },
    hint: { ru: "«Бан» в карточке (и «Забанить у канала» по правому щелчку) спрашивает причину. Можно не писать", en: "“Ban” in the card (and “Ban in channel” on right-click) asks for a reason. It's optional" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.card": "Карточка" },
  en: { "pages.group.card": "User card" },
});

// ── src/common/48_settings_sharedbans.js ──


CPX.defineSettings("sharedbans", [
  {
    key: "sharedbans.show",
    type: "select",
    def: "always",
    options: [
      { v: "always", ru: "Всегда", en: "Always" },
      { v: "mod", ru: "Только в режиме модератора", en: "Only in moderator mode" },
      { v: "off", ru: "Отключить в чате", en: "Never in chat", off: true },
    ],
    label: { ru: "Показывать значок в чате", en: "Show the badge in chat" },
    hint: { ru: "Треугольник у тех, кого банили на других каналах. Щелчок — где и за что", en: "A triangle next to people banned in other channels. Click — where and why" },
  },
  {
    key: "sharedbans.dimSeen",
    type: "bool",
    def: true,
    label: { ru: "Приглушать просмотренных", en: "Dim people you've checked" },
    hint: { ru: "Чью историю банов уже открывали", en: "Whose ban history you've already opened" },
  },
  {
    key: "sharedbans.place",
    type: "select",
    def: "right",
    options: [
      { v: "right", ru: "Справа от сообщения", en: "Right of the message" },
      { v: "badges", ru: "Перед значками пользователя", en: "Before user badges" },
      { v: "auto", ru: "Авто: новые справа, просмотренные у ника", en: "Auto: new on the right, checked by the name" },
    ],
    label: { ru: "Где значок", en: "Badge position" },
  },
  {
    key: "sharedbans.color1",
    type: "color",
    def: "#ffd54a",
    label: { ru: "Цвет значка для 1 бана", en: "Badge color for 1 ban" },
  },
  {
    key: "sharedbans.color2",
    type: "color",
    def: "#f0913a",
    label: { ru: "Цвет значка для 2–4 банов", en: "Badge color for 2–4 bans" },
  },
  {
    key: "sharedbans.color3",
    type: "color",
    def: "#e35d5d",
    label: { ru: "Цвет значка от 5 банов", en: "Badge color for 5+ bans" },
  },
  {
    key: "sharedbans.selfCheck",
    type: "bool",
    def: true,
    label: { ru: "Следить, не сняли ли с меня бан", en: "Watch whether my bans were lifted" },
    hint: { ru: "Только баны навсегда, проверка в фоне", en: "Permanent bans only, checked in the background" },
  },
  {
    key: "sharedbans.mbConfirm",
    type: "bool",
    def: true,
    label: { ru: "Подтверждать массовый бан", en: "Confirm multi-channel bans" },
  },
  {

    key: "sharedbans.mbAskReason",
    type: "bool",
    def: true,
    label: { ru: "Спрашивать причину массового бана", en: "Ask for a multi-channel ban reason" },
    hint: { ru: "Из карточки. Пусто — бан без причины", en: "From the user card. Empty — no reason" },
  },
  {
    key: "sharedbans.mbJoin",
    type: "bool",
    def: true,
    label: { ru: "Кнопка «Присоединиться»", en: "“Join” button" },
    hint: { ru: "Забанить того же на своих каналах", en: "Ban the same person on your channels" },
  },
  {
    key: "sharedbans.mbExcluded",
    type: "list",
    pageWritable: true, // пишет страница Twitch (белый список фона)
    def: [],
    label: { ru: "Каналы, исключённые из массового бана", en: "Channels excluded from multi-bans" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.sharedbans": "Общие баны" },
  en: { "pages.group.sharedbans": "Shared bans" },
});

// ── src/common/49_settings_channel.js ──


CPX.defineSettings("channel", [
  {

    // фон не подписывается на канал (np_watch не шлём).
    key: "channel.nowPlaying",
    type: "bool",
    def: true,
    label: { ru: "Показывать трек стримера", en: "Show the streamer’s track" },
    hint: { ru: "Что играет у стримера в Spotify или Яндекс Музыке — рядом с его ником", en: "What the streamer is playing on Spotify or Yandex Music — next to their name" },
  },
  {

    key: "channel.chatters",
    type: "bool",
    def: true,
    label: { ru: "Число «в чате» рядом со зрителями", en: "“In chat” count next to viewers" },
    hint: { ru: "Сколько зрителей подключены к чату", en: "How many viewers are connected to the chat" },
  },
  {

    key: "channel.uptimeStart",
    type: "bool",
    def: true,
    label: { ru: "Начало эфира при наведении на таймер", en: "Stream start time when hovering the timer" },
    hint: { ru: "Дата и время по вашим часам", en: "Date and time in your local time" },
  },
  {
    key: "channel.quickLinksOn",
    type: "bool",
    def: true,
    label: { ru: "Быстрые ссылки в «О себе»", en: "Quick links in “About”" },
    hint: { ru: "TwitchTracker и свои. Изменить — карандаш у ссылок", en: "TwitchTracker and your own. Edit — the pencil next to them" },
  },
  {
    // [{title, url}] — подпись до 30 знаков и адрес-шаблон https:// с подстановками {login} {id}
    // {name} (и %username% — как у Enhancer); до 10 ссылок. Проверяет и чистит 73_quick_links.js.
    key: "channel.quickLinks",
    type: "list",
    def: [

      { title: "TwitchTracker", url: "https://twitchtracker.com/{login}" },
    ],
    hidden: true,
    pageWritable: true,
    label: { ru: "Быстрые ссылки", en: "Quick links" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.channel": "Канал" },
  en: { "pages.group.channel": "Channel" },
});

// ── src/common/49_settings_emotemenu.js ──
/* Настройки меню смайликов Ember (src/main/78_*–79_emote_menu_*).
 *
 * Лежат в группе «input» (на странице настроек — раздел «Поле ввода»): меню — добавка к полю
 * ввода, отдельный раздел ради одной галочки был бы лишним.
 * Меню открывается РОДНОЙ кнопкой смайликов Twitch в поле ввода (Shift+щелчок — окно Twitch);
 * галочка выключена — всё как у Twitch.
 * «Недавние», «Избранное», недавние эмодзи и оттенок кожи — скрытые настройки с pageWritable:
 * так они общие для всех вкладок и переживают перезапуск браузера (хранит фон в chrome.storage),
 * на странице настроек их не видно и «сбросить всё» их не трогает. ⚠️Без pageWritable фон молча
 * отбрасывает запись скрытого ключа со страницы Twitch (src/bg/20_settings.js) — ничего бы не
 * сохранялось.
 */

CPX.defineSettings("input", [
  {
    key: "input.menu",
    type: "bool",
    def: true,
    label: { ru: "Меню смайликов Ember", en: "Ember emote menu" },
    hint: { ru: "Вместо окна Twitch. Окно Twitch — Shift+щелчок", en: "Instead of the Twitch one. Twitch's — Shift+click" },
  },
  {

    // (откреплённое окно — никогда). Выключено — как раньше: закрывается сразу, Shift — оставить.
    key: "input.menuKeep",
    type: "bool",
    def: true,
    label: { ru: "Не закрывать меню смайликов после выбора", en: "Keep the emote menu open after picking" },
    hint: {
      ru: "Закроется после отправки сообщения. Выключено — закрывается сразу, Shift+щелчок — оставить открытым",
      en: "It closes once the message is sent. Off — closes right away, Shift+click keeps it open",
    },
  },
  {
    // [{p, i, n}] — сервис, id и имя; самые свежие первыми (78_emote_menu_data.js).
    key: "input.menuRecent",
    type: "list",
    def: [],
    hidden: true,
    pageWritable: true,
    label: { ru: "Недавние смайлики", en: "Recent emotes" },
  },
  {
    // [{p, i, n}] — как недавние; порядок — в каком добавляли (78_emote_menu_data.js).
    key: "input.menuFav",
    type: "list",
    def: [],
    hidden: true,
    pageWritable: true,
    label: { ru: "Избранные смайлики", en: "Favorite emotes" },
  },
  {
    // ["😀", …] — эмодзи без оттенка кожи, самые свежие первыми (78_emoji_model.js).
    key: "input.emojiRecent",
    type: "list",
    def: [],
    hidden: true,
    pageWritable: true,
    label: { ru: "Недавние эмодзи", en: "Recent emoji" },
  },
  {
    // 0 — без оттенка (жёлтый), 1…5 — от светлого к тёмному.
    key: "input.emojiTone",
    type: "int",
    def: 0,
    min: 0,
    max: 5,
    hidden: true,
    pageWritable: true,
    label: { ru: "Оттенок кожи эмодзи", en: "Emoji skin tone" },
  },
]);

// ── src/common/49_settings_gif.js ──
/* Настройки вкладки GIF (Twitch и GIPHY) в меню смайликов (src/main/79_gif_*).
 *
 * Лежат в группе «input» (раздел «Поле ввода»), рядом с настройками меню смайликов.
 *
 * ⚠️Избранное — список БЕЗ пометки hidden, хотя на странице настроек его не видно: списки она
 * не рисует вовсе (20_pages.js: «списки и особые виды — в окнах своих модулей»), а скрытые
 * ключи фон НЕ даёт менять миру страницы (20_settings.js: fromPage && hidden → пропуск) —
 * с hidden звёздочка в меню молча ничего бы не сохраняла.
 */

CPX.defineSettings("input", [
  {
    key: "input.gifs",
    type: "bool",
    def: true,
    label: { ru: "Вкладка GIF", en: "GIF tab" },
    hint: { ru: "Поиск и отправка GIF из меню смайликов", en: "Search and send GIFs from the emote menu" },
  },
  {
    // [{i, t, u, p, s, w, h}] — id, подпись, оригинал (уходит в Twitch), превью, первый кадр,
    // размеры превью; свежие первыми (79_gif_core.js). Только у этого человека, на наш сервер
    // не уходит.
    key: "input.gifFavorites",
    type: "list",
    pageWritable: true, // пишет страница Twitch (белый список фона)
    // До 300 записей по три адреса GIPHY — общий потолок 64 КБ кончался на 110–230 (проверка 01.10).
    maxItems: 400,
    maxBytes: 320 * 1024,
    def: [],
    label: { ru: "Избранные GIF", en: "Favorite GIFs" },
  },
]);

// ── src/common/49_settings_interface.js ──


CPX.defineSettings("ui", [
  // Раскладка страницы
  {

    // всю ширину, описание — ниже прокруткой (src/main/93_chat_below.js). Включено по умолчанию.
    key: "ui.chatBelow",
    type: "bool",
    def: true,
    label: { ru: "Чат под плеером в узком окне", en: "Chat below the player in a narrow window" },
    hint: {
      ru: "Когда окно вытянуто вверх (например, браузер на половине экрана), чат переезжает под плеер — видео во всю ширину. Описание канала — ниже, прокруткой",
      en: "When the window is taller than it is wide (e.g. the browser on half of the screen), the chat moves below the player and the video gets the full width. Channel info is further down",
    },
  },
  // Верхняя панель
  {
    key: "ui.hidePrime",
    type: "bool",
    def: false,
    label: { ru: "Скрыть значок Prime", en: "Hide the Prime icon" },
    hint: { ru: "Предложения Prime в верхней панели", en: "Prime offers in the top bar" },
  },
  {
    key: "ui.hideGetBits",
    type: "bool",
    def: false,
    label: { ru: "Скрыть кнопку Bits вверху", en: "Hide the Bits button at the top" },
  },
  {
    key: "ui.hideTurbo",
    type: "bool",
    def: false,
    label: { ru: "Скрыть «Месяц без рекламы»", en: "Hide the «ad-free month» offer" },
    hint: { ru: "Реклама Turbo в верхней панели", en: "The Turbo offer in the top bar" },
  },
  // Левая панель
  {
    key: "ui.sideNoForYou",
    type: "bool",
    def: false,
    label: { ru: "Убрать заголовок «Для вас»", en: "Remove the «For You» heading" },
    hint: {
      ru: "На его место встаёт «Отслеживаемые каналы»; способ сортировки выбирается щелчком по этой надписи",
      en: "«Followed Channels» moves up in its place; click it to choose the sort order",
    },
  },
  {

    // (совместные эфиры «+1» разъезжались). Теперь порядок — всегда Twitch, способ — щелчком по заголовку, а подпись —
    // отдельно этой настройкой. Кто включал прежнюю — перенос в фоне (bg/20_settings: ui.sideSortMig).
    key: "ui.sideHideSortLabel",
    type: "bool",
    def: false,
    label: { ru: "Скрыть подпись способа сортировки", en: "Hide the sort order caption" },
    hint: {
      ru: "«Аудитория (по убыв.)» и другие под заголовком «Отслеживаемые каналы». Способ по-прежнему выбирается щелчком по заголовку",
      en: "«Viewers (High to Low)» and others under «Followed Channels». You can still choose the order by clicking the heading",
    },
  },
  // Разовый перенос прежней «по числу зрителей» (bg/20_settings): страница один раз ставит Twitch «Аудитория (по
  // убыв.)» (93_interface: sortOnce) и снимает пометку. pageWritable — пишет страница Twitch.
  { key: "ui.sideSortOnce", type: "bool", def: false, hidden: true, pageWritable: true },
  { key: "ui.sideSortMig", type: "int", def: 0, min: 0, max: 99, hidden: true },
  {
    key: "ui.sideShowAll",
    type: "bool",
    def: false,
    label: { ru: "Показывать всех отслеживаемых", en: "Show all followed channels" },
    hint: { ru: "Без «Показать ещё»", en: "No «Show more»" },
  },
  {

    key: "ui.sideHideOffline",
    type: "bool",
    def: false,
    label: { ru: "Скрывать каналы не в эфире", en: "Hide offline channels" },
    hint: { ru: "В «Отслеживаемых». Закреплённые остаются", en: "In «Followed». Pinned channels stay" },
  },
  {
    key: "ui.sidePin",
    type: "bool",
    def: false,
    label: { ru: "Закреплять каналы наверху", en: "Pin channels to the top" },
    hint: { ru: "Сначала эфиры, затем офлайн. Булавка поднимает канал в своей группе и не раскрывает список", en: "Live channels first, then offline. Pins move to the top of each group without expanding the list" },
  },
  {
    key: "ui.sideNoRecs",
    type: "bool",
    def: false,
    label: { ru: "Убрать рекомендации", en: "Remove recommendations" },
    hint: { ru: "«Активные каналы» и рекомендуемые категории", en: "Recommended channels and categories" },
  },
  {
    key: "ui.sideNoSimilar",
    type: "bool",
    def: false,
    label: { ru: "Убрать «Зрители … также смотрят»", en: "Remove «Viewers also watch»" },
  },
  {
    key: "ui.sideNoStories",
    type: "bool",
    def: false,
    label: { ru: "Убрать «Истории»", en: "Remove Stories" },
  },
  {

    key: "ui.sideNoStreak",
    type: "bool",
    def: false,
    label: { ru: "Убрать «Сохраните вашу серию»", en: "Remove «Save your streak»" },
    hint: { ru: "Напоминание о серии просмотров в левой панели", en: "The watch streak reminder in the side bar" },
  },
  {
    // Закреплённые каналы (логины). Пишет страница Twitch (булавка) — поэтому pageWritable.
    key: "ui.sidePins",
    type: "list",
    def: [],
    hidden: true,
    pageWritable: true,
    maxItems: 100,
    label: { ru: "Закреплённые каналы", en: "Pinned channels" },
  },
  // Страницы Twitch
  {

    key: "ui.hideRecaps",
    type: "bool",
    def: false,
    label: { ru: "Скрывать итоги трансляций", en: "Hide stream recaps" },
    hint: {
      ru: "Полки «Последние итоги трансляций» на страницах каналов и категорий и уведомления о них. Ссылка на итог открывает главную канала",
      en: "“Recent stream recaps” shelves on channel and category pages and notifications about them. A recap link opens the channel home",
    },
  },
  // В плеере
  {

    key: "ui.hideDisclosure",
    type: "bool",
    def: true,
    label: { ru: "Скрыть «Предназначено для определённой аудитории»", en: "Hide «Intended for certain audiences»" },
    hint: { ru: "Плашка слева сверху плеера", en: "The label in the top left corner of the player" },
  },
  // Под плеером
  {
    key: "ui.hideBitsOffer",
    type: "bool",
    def: false,
    label: { ru: "Скрыть «Bits: скидка»", en: "Hide «Bits: discount»" },
  },
  {
    key: "ui.hideSubUpgrade",
    type: "bool",
    def: false,
    label: { ru: "Скрыть «Повысить уровень подписки»", en: "Hide «Upgrade subscription»" },
  },
  {

    key: "ui.hideFollow",
    type: "bool",
    def: false,
    label: { ru: "Скрыть «Отслеживать» / «Перестать отслеживать»", en: "Hide «Follow» / «Unfollow»" },
    hint: { ru: "Кнопка с сердечком — и в кинорежиме", en: "The heart button — in theatre mode too" },
  },
  {
    key: "ui.hideNotify",
    type: "bool",
    def: false,
    label: { ru: "Скрыть настройки уведомлений канала", en: "Hide channel notification settings" },
    hint: { ru: "Кнопка с колокольчиком — и в кинорежиме", en: "The bell button — in theatre mode too" },
  },
  {
    key: "ui.hideGift",
    type: "bool",
    def: false,
    label: { ru: "Скрыть «Подарить подписку»", en: "Hide «Gift a Sub»" },
    hint: { ru: "И в кинорежиме", en: "In theatre mode too" },
  },
  // Чат
  {
    key: "ui.hideCheer",
    type: "bool",
    def: false,
    label: { ru: "Скрыть кнопку Cheer в поле ввода", en: "Hide the Cheer button in chat input" },
  },
  {
    key: "ui.hideBitsBalance",
    type: "bool",
    def: false,
    label: { ru: "Скрыть баланс Bits под полем ввода", en: "Hide the Bits balance under chat input" },
    hint: { ru: "Баллы канала остаются", en: "Channel points stay" },
  },
  {
    key: "ui.hideLeaderboard",
    type: "bool",
    def: false,
    label: { ru: "Скрыть таблицу лидеров над чатом", en: "Hide the leaderboard above chat" },
    hint: { ru: "Кто больше всех подарил подписок и Bits", en: "Top gifters and cheerers" },
  },

  {
    key: "ui.clipGrid",
    type: "bool",
    def: true,
    label: { ru: "Горизонтальные клипы 16:9", en: "Landscape clips (16:9)" },
    hint: { ru: "Сетка на вкладке «Клипы» канала. Выключите для обычного вида Twitch", en: "Use a landscape grid on the channel’s Clips tab. Turn off to use Twitch’s layout" },
  },
  {
    key: "ui.clipView",
    type: "bool",
    def: true,
    label: { ru: "Открывать клипы поверх страницы", en: "Open clips over the page" },
    hint: {
      ru: "Своё окно и своя громкость, звук страницы на это время выключается. Ctrl, Shift или средняя кнопка мыши — новая вкладка",
      en: "Own window and volume; the page sound is muted meanwhile. Ctrl, Shift or the middle mouse button — a new tab",
    },
  },
  {
    // Громкость окна клипов (своя, как у постов offline.invalid); −1 — ещё не выбрана: берём громкость плеера Twitch.
    key: "ui.clipVolume",
    type: "int",
    min: -1,
    max: 100,
    def: -1,
    hidden: true,
    pageWritable: true,
    label: { ru: "Громкость в окне клипов", en: "Clip window volume" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.ui": "Интерфейс" },
  en: { "pages.group.ui": "Interface" },
});

// ── src/common/49_settings_native.js ──


CPX.defineSettings("native", [
  {
    key: "native.watching",
    type: "bool",
    def: false,
    permission: "nativeMessaging",
    label: { ru: "Канал с Twitch — во вкладку /watching программы", en: "Twitch channel to the app’s /watching tab" },
    hint: {
      ru: "Канал, который вы смотрите в браузере, сразу открывается во вкладке /watching программы Ember",
      en: "The channel you watch in the browser opens right away in the /watching tab of the Ember app",
    },
  },
]);

// ── src/common/49_settings_player.js ──


CPX.CATCHUP_SAFE = 1.1; // скорость догона, выше которой — «может быть нестабильно» и уведомление над видео

CPX.defineSettings("player", [
  {
    key: "player.catchup",
    type: "bool",
    def: true,
    label: { ru: "Догонять эфир", en: "Catch up to live" },
    hint: {
      ru: "Отстали — видео со звуком чуть ускоряется, пока не догонит эфир. На плохой сети бережём запас видео, чтобы не было подвисаний",
      en: "Fell behind? Video and sound speed up slightly until caught up. On a bad network we keep a buffer to avoid stalls",
    },
  },
  {

    // стабильная возможность». «Авто» — как шёл эфир до сбоя (1,5…2,5 с). Цель на неровной сети поднимается сама
    // (не ниже повторившейся паузы загрузки + 0,9 с, 5 мин после повтора; разовый сбой не в счёт) —
    // src/main/74_player_catchup.js, «ЦЕЛЬ».
    key: "player.catchupTarget",
    type: "select",
    def: "auto",
    options: [
      { v: "auto", ru: "Авто (1,5–2,5 с)", en: "Auto (1.5–2.5 s)" },
      { v: "1.5", ru: "1,5 с", en: "1.5 s" },
      { v: "2", ru: "2 с", en: "2 s" },
      { v: "2.5", ru: "2,5 с", en: "2.5 s" },
      { v: "3", ru: "3 с", en: "3 s" },
      { v: "4", ru: "4 с", en: "4 s" },
    ],
    label: { ru: "Желаемая задержка", en: "Target delay" },
    hint: {
      ru: "Догоняем до неё, когда сеть спокойна. Сеть неровная — держим запас, чтобы не было подвисаний",
      en: "We catch up to it when the network is calm. On a bumpy network we keep a buffer to avoid stalls",
    },
  },
  {
    key: "player.catchupMaxRate",
    type: "range",
    def: 1.1,
    min: 1.05,
    max: 5,
    step: 0.05,
    unit: "×",
    warnAbove: CPX.CATCHUP_SAFE,
    warn: { ru: "Может быть нестабильно", en: "May be unstable" },
    label: { ru: "Скорость догона", en: "Catch-up speed" },
    hint: { ru: "1,1× почти незаметно. Быстрее — догоняет скорее, но звук ускоряется заметнее", en: "1.1× is barely noticeable. Faster catches up sooner, but the sound speeds up more noticeably" },
  },
  {
    key: "player.catchupNotice",
    type: "bool",
    def: false,
    label: { ru: "Уведомление над видео", en: "Notice over the video" },
    hint: {
      ru: "Значок, пока догоняем; наведите — скорость и сколько осталось. Выключено — догон видно по задержке у таймера",
      en: "An icon while catching up; hover for the speed and time left. Off — the delay next to the stream timer shows it",
    },
  },
  // Служебные (связка «уведомление ↔ скорость», bg/20_settings.js): человек сам выключал уведомление; уведомление
  // включено автоматически (из-за скорости выше 1,1×). Общий сброс возвращает и их.
  { key: "player.catchupNoticeOff", type: "bool", def: false, hidden: true, reset: true },
  { key: "player.catchupNoticeAuto", type: "bool", def: false, hidden: true, reset: true },
  // Разовый перенос настроек догона при обновлении (21.10) — сделан.
  { key: "player.catchupMig", type: "int", def: 0, min: 0, max: 99, hidden: true },

  // этот выбор не помнит — помним сами. Пишет страница Twitch (выбор в меню плеера).
  { key: "player.audioOnly", type: "bool", def: false, hidden: true, pageWritable: true },
  {

    // возврата скорости к 1,0; в новых браузерах её нет — по умолчанию выключено, включает, у кого она есть.
    // Работает только там, где ошибка есть (02.10: в Chromium перемотка давала подвисания) — поэтому в Chrome

    key: "player.catchupSyncFix",
    type: "bool",
    def: false,
    firefoxOnly: true,
    label: { ru: "Исправить рассинхрон звука после ускорения", en: "Fix audio desync after speed-up" },
    hint: {
      ru: "Для Firefox до 157 версии: звук опережает картинку после догона — изредка мгновенная перемотка на месте",
      en: "For Firefox before version 157: audio runs ahead of video after catching up — an occasional instant in-place seek",
    },
  },
]);


CPX.defineSettings("ambient", [
  {
    key: "player.ambient",
    type: "bool",
    def: true,
    pageWritable: true,
    label: { ru: "Подсветка вокруг плеера", en: "Ambient light around the player" },
    hint: {
      ru: "Мягкий свет цветами видео вокруг плеера — заходит и на панели Twitch, в режиме модератора — на соседние плитки; на Kick — под плеер и на чат. В кинорежиме и на весь экран подсвечиваются чёрные полосы",
      en: "Soft light in the video’s colours around the player — it spills onto Twitch’s side bars too, and onto nearby tiles in Mod View; on Kick — below the player and onto the chat. In theatre mode and fullscreen it fills the black bars",
    },
  },
  {
    key: "player.ambientLevel",
    type: "select",
    def: "normal",
    options: [
      { v: "soft", ru: "Мягкая", en: "Soft" },
      { v: "normal", ru: "Обычная", en: "Normal" },
      { v: "bright", ru: "Яркая", en: "Bright" },
    ],
    label: { ru: "Яркость подсветки", en: "Ambient brightness" },
  },
  {
    key: "player.ambientDim",
    type: "select",
    def: "little",
    options: [
      { v: "off", ru: "Нет", en: "Off" },
      { v: "little", ru: "Немного", en: "A little" },
      { v: "lot", ru: "Сильно", en: "A lot" },
    ],
    label: { ru: "Притушить интерфейс", en: "Dim the page" },
    hint: { ru: "Верхняя и левая панели — темнее, пока на них не навели. Чат не приглушается", en: "The top and side bars get darker until hovered. The chat is never dimmed" },
  },
  {
    key: "player.ambientResponse",
    type: "select",
    def: "fast",

    options: [
      { v: "eco", ru: "Экономный — для слабых компьютеров", en: "Economy — for slower PCs" },
      { v: "smooth", ru: "Плавный — бережёт компьютер", en: "Smooth — easy on your PC" },
      { v: "fast", ru: "Быстрый — 30 раз в секунду", en: "Fast — 30 times a second" },
      { v: "max", ru: "Максимальный — до 60 раз в секунду", en: "Maximum — up to 60 times a second" },
    ],
    label: { ru: "Отклик подсветки", en: "Ambient response" },
    hint: {
      ru: "Как часто свет успевает за картинкой. Экономный обновляется 4 раза в секунду, максимальный — на каждом кадре видео",
      en: "How quickly the light follows the picture. Economy updates 4 times a second, Maximum on every video frame",
    },
  },
  {
    key: "player.ambientChat",
    type: "bool",
    def: true,
    label: { ru: "Свет на чате", en: "Light on the chat" },
    hint: { ru: "Свет заходит и на чат — у края рядом с плеером", en: "The light also reaches the chat, near the edge by the player" },
  },
  {
    key: "player.ambientButton",
    type: "bool",
    def: true,
    label: { ru: "Кнопка в плеере", en: "Button in the player" },
    hint: { ru: "Включает и выключает подсветку — рядом с «Режимом кинотеатра»", en: "Turns the ambient light on and off — next to Theatre mode" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.player": "Плеер", "pages.group.ambient": "Ambilight" },
  en: { "pages.group.player": "Player", "pages.group.ambient": "Ambilight" },
});


CPX.defineSettings("player", [
  {
    key: "player.extHide",
    type: "bool",
    def: false,
    label: { ru: "Скрывать расширения стримера поверх видео", en: "Hide streamer extensions over the video" },
    hint: { ru: "Вернуть — тумблер «Видимость» в меню расширения", en: "Bring one back with the “Visible” switch in its menu" },
  },
  {
    // ["<ID канала>:<ID расширения>"] — где зритель сам включил видимость; до 300 (старые — вон).
    key: "player.extShown",
    type: "list",
    def: [],
    hidden: true,
    pageWritable: true,
    label: { ru: "Расширения, которые зритель включил", en: "Extensions the viewer turned on" },
  },
]);

/* Волна 6: задержка эфира у таймера (src/main/74_player_latency.js) и перезагрузка проигрывателя
 * (src/main/74_player_reset.js); 03.10 — кнопка скриншота (src/main/74_player_shot.js); 05.11 — «Картинка в картинке»
 * (src/main/74_player_pip.js, только Chromium). Всё включено по умолчанию. */
CPX.defineSettings("player", [
  {

    key: "player.latency",
    type: "bool",
    def: true,
    label: { ru: "Задержка эфира у таймера", en: "Stream delay next to the timer" },
    hint: { ru: "На сколько секунд вы отстаёте от стримера", en: "How many seconds you are behind the streamer" },
  },
  {
    key: "player.resetButton",
    type: "bool",
    def: true,
    label: { ru: "Кнопка перезагрузки плеера", en: "Reload player button" },
    hint: { ru: "Если видео зависло. Громкость и качество сохраняются", en: "For a frozen video. Volume and quality are kept" },
  },
  {
    key: "player.shotButton",
    type: "bool",
    def: true,
    label: { ru: "Кнопка скриншота", en: "Screenshot button" },
    hint: { ru: "Кадр эфира в буфер обмена — в углу плеера, после «Клипа»", en: "Copies the current frame to the clipboard — next to «Clip» in the player" },
  },
  {

    // вызову страницы (document.pictureInPictureEnabled; Chromium, Firefox 159; где нет — у Firefox своя плашка на видео).
    key: "player.pipButton",
    type: "bool",
    def: true,
    pipApi: true,
    label: { ru: "Кнопка «Картинка в картинке»", en: "Picture-in-picture button" },
    hint: { ru: "Видео в маленьком окне поверх всех окон — в углу плеера, рядом с «На весь экран»", en: "Video in a small window on top of all windows — next to «Fullscreen» in the player" },
  },
  {
    key: "player.autoReset",
    type: "bool",
    def: true,
    label: { ru: "Перезапускать плеер после ошибки", en: "Restart the player after an error" },
    hint: { ru: "Сам, не чаще 5 раз за 10 минут", en: "Automatically, at most 5 times in 10 minutes" },
  },
]);


CPX.defineSettings("player", [
  {
    key: "player.compressor",
    type: "bool",
    def: true,
    label: { ru: "Компрессор звука в плеере", en: "Audio compressor in the player" },
    hint: {
      ru: "Кнопка после громкости: тихое громче, громкое тише — голос и громкая игра выравниваются",
      en: "A button next to the volume: quiet sounds louder, loud ones quieter — voice and loud game even out",
    },
  },
  {
    key: "player.compStrength",
    type: "select",
    def: "medium",
    options: [
      { v: "soft", ru: "Мягко", en: "Soft" },
      { v: "medium", ru: "Средне", en: "Medium" },
      { v: "strong", ru: "Сильно", en: "Strong" },
    ],
    label: { ru: "Сила компрессора", en: "Compressor strength" },
    hint: { ru: "Сильнее — ровнее громкость, но и тихий фон громче", en: "Stronger — more even volume, but quiet background gets louder too" },
  },
  {

    key: "player.compAll",
    type: "bool",
    def: false,
    label: { ru: "Включить компрессор на всех каналах", en: "Turn the compressor on for all channels" },
    hint: {
      ru: "Включается сам на каждом канале. Выключили кнопкой в плеере — только до ухода с канала",
      en: "Turns on by itself on every channel. Turned off with the player button — only until you leave the channel",
    },
  },
  {
    // Логины каналов, где кнопкой включён компрессор (на остальных выключен); до 500 — старые уходят.
    key: "player.compChannels",
    type: "list",
    def: [],
    maxItems: 500,
    hidden: true,
    pageWritable: true,
    label: { ru: "Каналы с включённым компрессором", en: "Channels with the compressor on" },
  },
]);


CPX.defineSettings("player", [
  {
    key: "player.skipMature",
    type: "bool",
    def: false,
    label: { ru: "Пропускать предупреждение «для взрослых»", en: "Skip the “mature audiences” warning" },
    hint: { ru: "Видео начинается сразу, без «Начать просмотр»", en: "The video starts right away, without “Start Watching”" },
  },
  {
    key: "player.pauseHome",
    type: "bool",
    def: false,
    label: { ru: "Не запускать видео на главной Twitch", en: "Don't autoplay video on the Twitch home page" },
    hint: { ru: "Трансляция наверху главной стоит на паузе, пока не нажмёте", en: "The stream at the top of the home page waits until you press play" },
  },
  {
    key: "player.pauseOffline",
    type: "bool",
    def: false,
    label: { ru: "Не запускать видео у канала не в эфире", en: "Don't autoplay video on offline channels" },
    hint: { ru: "Запись или клип на странице канала стоит на паузе, пока не нажмёте", en: "The video or clip on the channel page waits until you press play" },
  },
  {
    key: "player.raidPause",
    type: "select",
    def: "twitch",
    options: [
      { v: "twitch", ru: "Как на Twitch", en: "Match Twitch" },
      { v: "pause", ru: "Перейти и сохранить паузу", en: "Follow the raid and stay paused" },
      { v: "stay", ru: "Остаться на канале", en: "Stay on this channel" },
    ],
    label: { ru: "Рейд во время паузы", en: "Raids while paused" },
    hint: {
      ru: "Только если вы сами поставили эфир на паузу. Во время просмотра рейды работают как обычно",
      en: "Only applies when you pause the stream yourself. Raids work as usual while playing",
    },
    caution: {
      ru: "Оставаться на канале не рекомендуется — можно пропустить новый эфир",
      en: "Staying on the channel isn’t recommended. You may miss the next stream",
    },
  },
  {
    key: "player.vodClock",
    type: "bool",
    def: true,
    label: { ru: "Реальное время на записях", en: "Real time on videos" },
    hint: { ru: "Когда шёл этот момент эфира — по вашим часам, рядом со временем записи", en: "When this moment was live — in your local time, next to the video time" },
  },
  {
    key: "player.vodClockDate",
    type: "bool",
    def: true,
    label: { ru: "Вместе с датой", en: "With the date" },
  },
]);


CPX.defineSettings("player", [
  {
    key: "player.noShade",
    type: "bool",
    def: true,
    label: { ru: "Убрать затемнение сверху и снизу плеера", en: "Remove the dark shading at the top and bottom of the player" },
    hint: {
      ru: "Тени, которые Twitch показывает вместе с кнопками плеера. Время у полосы перемотки — на тёмных плашках, круг при наведении на кнопку — тёмный",
      en: "The shadows Twitch shows together with the player buttons. Times by the seek bar sit on dark pills, the hover circle on buttons is dark",
    },
  },
]);

// ── src/common/49_settings_points.js ──


CPX.defineSettings("channel", [
  {
    key: "points.autoClaim",
    type: "bool",
    def: false,
    label: { ru: "Сбор баллов", en: "Points collection" },
    hint: { ru: "Нажимает кнопку бонуса за вас", en: "Presses the bonus button for you" },
  },
]);

// ── src/common/49_settings_polls.js ──


CPX.defineSettings("polls", [
  {
    key: "polls.button",
    type: "bool",
    def: true,
    label: { ru: "Кнопка «Опросы и розыгрыши»", en: "“Polls & giveaways” button" },
    hint: { ru: "Для стримера и модераторов: опрос и прогноз (у компаньонов и партнёров) и розыгрыш", en: "For the streamer and moderators: polls and predictions (affiliates and partners) and giveaways" },
  },
  {
    key: "polls.history",
    type: "list",
    pageWritable: true, // пишет страница Twitch (белый список фона)
    def: [],
    label: { ru: "История опросов и прогнозов", en: "Poll and prediction history" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.polls": "Опросы и прогнозы" },
  en: { "pages.group.polls": "Polls and predictions" },
});

// ── src/common/49_settings_sidenav.js ──


CPX.defineSettings("sidenav", [
  {
    key: "sidenav.preview",
    type: "select",
    def: "frame",
    options: [
      { v: "off", ru: "Выключен", en: "Off", off: true },
      { v: "frame", ru: "Только кадр", en: "Thumbnail only" },
      { v: "video", ru: "Кадр, а сразу за ним — видео", en: "Thumbnail, then live video right away" },
    ],
    label: { ru: "Предпросмотр канала", en: "Channel preview" },
    hint: { ru: "При наведении на канал в левой панели", en: "When hovering a channel in the side bar" },
  },
  {
    key: "sidenav.previewSize",
    type: "select",
    def: "320",
    options: [
      { v: "240", ru: "Маленький", en: "Small" },
      { v: "320", ru: "Средний", en: "Medium" },
      { v: "440", ru: "Большой", en: "Large" },
    ],
    label: { ru: "Размер предпросмотра", en: "Preview size" },
  },
]);

CPX.i18n.add({
  ru: { "pages.group.sidenav": "Левая панель" },
  en: { "pages.group.sidenav": "Side bar" },
});

// ── src/common/50_boot.js ──
/* Запуск частей и диагностика — общий механизм для всех миров.
 *
 * Модуль регистрирует свой запуск:  CPX.boot.add("emotes", () => {...}, 50);
 * мир в конце (99_start.js) вызывает CPX.boot.run(). Порядок — по числу (меньше —
 * раньше), ошибка одной части не мешает другим.
 *
 * Диагностика для стенда проверки и popup: CPX.diag.add("emotes", () => ({...}));
 * CPX.diag() собирает всё в один объект.
 */

CPX.boot = (() => {
  const items = [];
  const started = [];
  const failed = [];
  return {
    add(name, fn, order = 50) {
      items.push({ name, fn, order });
    },
    async run() {
      items.sort((a, b) => a.order - b.order);
      for (const it of items) {
        try {
          await it.fn();
          started.push(it.name);
        } catch (e) {
          failed.push(it.name);
          CPX.report("boot:" + it.name, e);
        }
      }
    },
    get started() {
      return started.slice();
    },
    get failed() {
      return failed.slice();
    },
  };
})();

CPX.diag = (() => {
  const providers = new Map();
  function diag() {
    const out = {
      version: CPX.version,
      world: CPX.world,
      dev: CPX.dev,
      started: CPX.boot.started,
      failed: CPX.boot.failed,
      errors: CPX.log.ring().filter((e) => e.level === "error").length,
    };
    for (const [name, fn] of providers) {
      try {
        out[name] = fn();
      } catch (e) {
        out[name] = { error: String(e && e.message) };
      }
    }
    return out;
  }
  diag.add = (name, fn) => providers.set(name, fn);
  return diag;
})();

// ── src/pages/10_ext.js ──


CPX.ext = (() => {
  const ev = new CPX.Emitter();
  let port = null;

  let everUp = false;
  function connect() {
    port = chrome.runtime.connect({ name: "cpx-ext" });
    port.onMessage.addListener((m) => m && m.t === "evt" && ev.emit(m.e, m.d));
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      port = null;
      setTimeout(connect, 500);
    });
    // Фон засыпал и проснулся заново — события могли потеряться: пусть страница перечитает.
    if (everUp) setTimeout(() => ev.emit("ext:reconnect"), 100);
    everUp = true;
  }
  connect();

  function call(m, p) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ cpxCall: 1, m, p: p == null ? null : p }, (res) => {
        const err = chrome.runtime.lastError;
        if (err) return reject(new Error(err.message));
        if (!res) return reject(new Error("нет ответа фона"));
        if (res.ok) resolve(res.r);
        else reject(Object.assign(new Error(res.e), { code: res.code }));
      });
    });
  }

  return { call, on: (e, fn) => ev.on(e, fn) };
})();

CPX.pages = (() => {
  const inits = new Map();
  const tone = (c) =>
    c.contains("btn-accent") ? "cpx-k21 cpx-t-acc" : c.contains("btn-ghost") ? "cpx-k1 cpx-t-ghost" : c.contains("btn-danger") ? "cpx-k1 cpx-t-bads" : "cpx-k1 cpx-t-raised";
  function mz(n) {
    const c = n && n.classList;
    if (!c || c.contains("cpx-mz")) return n;
    let add = "";
    if (c.contains("btn")) add = "cpx-mz cpx-mzb " + tone(c);
    else if ((c.contains("card") && !c.contains("card-flat") && !c.contains("sheet")) || c.contains("set-card")) add = "cpx-mz cpx-k2 cpx-t-well";
    else if (c.contains("chip")) add = "cpx-mz cpx-k1 cpx-t-raised";
    else if (c.contains("plus-mark") || c.contains("never")) add = "cpx-mz cpx-k1";
    else if (c.contains("error")) add = "cpx-mz cpx-k1 cpx-t-bad";
    else if (c.contains("avatar")) add = "cpx-k1";
    if (add) c.add(...add.split(" "));
    return n;
  }
  /** Окно с выбоинами (лист согласия, оболочка настроек): тон panel, форма CPX.mzj. */
  function shell(n, kind, body) {
    n.classList.add("cpx-mz", "cpx-t-panel");
    CPX.mzj.attach(n, { kind, bites: 0.07, body: body || null });
  }
  /* ── простая подсказка страниц ── */
  const TIP = { box: null, text: null, anchor: null, timer: 0, shown: false };
  function tipShow(a) {
    clearTimeout(TIP.timer);
    TIP.anchor = a;
    TIP.timer = setTimeout(() => {
      if (TIP.anchor !== a || !a.isConnected) return;
      if (!TIP.box) {
        TIP.text = CPX.el("span");
        TIP.box = CPX.el("div", { class: "pg-tip cpx-mz cpx-k1 cpx-t-tip", role: "tooltip" }, [
          TIP.text,
          CPX.el("i", { class: "cpx-mz-tail", "aria-hidden": "true" }),
        ]);
        document.body.appendChild(TIP.box);
      }
      const b = TIP.box;
      TIP.text.textContent = a.dataset.pgTip || "";
      b.hidden = false;
      const r = a.getBoundingClientRect();
      const w = b.offsetWidth;
      const h = b.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const left = Math.round(Math.max(6, Math.min(vw - w - 6, r.left + r.width / 2 - w / 2)));
      const up = r.top - h - 10 >= 4;
      b.dataset.side = up ? "top" : "bottom";
      b.style.left = left + "px";
      b.style.top = Math.round(up ? r.top - h - 8 : r.bottom + 8) + "px";
      b.style.setProperty("--tail-x", Math.round(Math.max(6, Math.min(w - 18, r.left + r.width / 2 - left - 6))) + "px");
      if (!TIP.shown) CPX.mz.in(b);
      TIP.shown = true;
    }, TIP.shown ? 0 : 250);
  }
  function tipHide() {
    clearTimeout(TIP.timer);
    TIP.anchor = null;
    if (!TIP.box || !TIP.shown) return;
    TIP.shown = false;
    const b = TIP.box;
    CPX.mz.out(b, () => !TIP.shown && (b.hidden = true));
  }
  const tipOf = (t) => (t && t.closest ? t.closest("[data-pg-tip]") : null);
  document.addEventListener("mouseover", (e) => {
    const a = tipOf(e.target);
    if (a && a !== TIP.anchor) tipShow(a);
    else if (!a && TIP.anchor) tipHide();
  });
  document.addEventListener("focusin", (e) => {
    const a = tipOf(e.target);
    if (a && a.matches(":focus-visible")) tipShow(a);
  });
  document.addEventListener("focusout", () => TIP.anchor && tipHide());
  document.addEventListener("pointerdown", () => TIP.anchor && tipHide(), true);

  // У фрейма всегда приоритет своей вкладки. Для popup и отдельной страницы — последняя
  // видимая тема Twitch. Ручной выбор живёт в настройках и не перезаписывается сайтом.
  const framed = window !== window.top;
  let siteLight = framed && new URLSearchParams(location.search).get("light") === "1";
  let theme = "auto";
  let receivedLight = false;
  function applyTheme() {
    document.documentElement.classList.toggle("cpx-light", theme === "light" || (theme === "auto" && siteLight));
  }
  function setSiteLight(light) {
    receivedLight = true;
    siteLight = light;
    applyTheme();
  }
  if (!framed) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes["cpx.siteLight"]) setSiteLight(changes["cpx.siteLight"].newValue === true);
    });
  }

  return {
    mz,
    setSiteLight,
    shell,
    add(name, fn) {
      inits.set(name, fn);
    },
    async start() {
      const name = document.body.dataset.page;
      const saved = !framed && chrome.storage.local.get("cpx.siteLight").catch(() => ({}));
      try {
        // Поверх своих умолчаний — как мир страницы Twitch (main/08_settings.js). Фон после обновления может
        // ещё работать прежней версией, без новых ключей: страница показывала пустое (сроки ползунка у тестера
        // 05.10), а чат — умолчания.
        const all = Object.assign(CPX.settingsDefaults(), await CPX.ext.call("settings.getAll"));
        CPX.i18n.setLang(all["general.lang"]);
        CPX.pages.settings = all;
      } catch (_) {
        CPX.pages.settings = CPX.settingsDefaults();
      }
      theme = CPX.pages.settings["general.theme"] || "auto";
      const initialLight = saved && (await saved)["cpx.siteLight"] === true;
      if (!framed && !receivedLight) siteLight = initialLight;
      applyTheme();
      CPX.ext.on("settings.changed", (d) => {
        if (d?.changes?.["general.theme"]) {
          theme = d.changes["general.theme"];
          applyTheme();
        }
      });
      // «Отключить анимации появления» — и на страницах расширения (подсказки, окно настроек поверх Twitch).
      CPX.mz.setOff(!!CPX.pages.settings["general.noAppear"]);
      CPX.ext.on("settings.changed", (d) => d && d.changes && "general.noAppear" in d.changes && CPX.mz.setOff(!!d.changes["general.noAppear"]));
      document.documentElement.lang = CPX.i18n.lang;
      // Подписи в разметке: data-t="ключ" → textContent.
      for (const n of document.querySelectorAll("[data-t]")) n.textContent = CPX.t(n.dataset.t);
      // «Мозаика»: поверхности разметки.
      for (const n of document.querySelectorAll(".btn, .card, .set-card, .chip, .plus-mark, .never, .error, .avatar")) mz(n);
      const sheet = document.querySelector(".sheet");
      if (sheet) shell(sheet, "welcome");
      const fn = inits.get(name);
      if (fn) await CPX.safely("page:" + name, fn);
    },
  };
})();

// ── src/pages/20_pages.js ──
/* Страницы расширения: popup (значок), настройки, согласие (при установке).
 *
 * Общие блоки (сервер, вход, PLUS) рисуются одинаково в popup и в настройках и обновляются
 * вживую по событиям фона: "auth.changed", "plus.changed", "ws.changed", "settings.changed".
 * Секретов здесь нет и быть не может: фон отдаёт страницам только публичное состояние.
 * Текст — только через textContent (CPX.el); ссылки на наш сайт — только https на наш домен
 * (фон их уже проверил, здесь — второй раз).
 */

CPX.i18n.add({
  ru: {
    "pages.version": "Версия {v}",
    "pages.less": "Меньше",
    "pages.more": "Больше",
    "pages.openSettings": "Настройки",
    "pages.settingsTitle": "Настройки Ember",

    "pages.sites.title": "Kick",
    "pages.sites.text": "Смайлики 7TV, пейнты и значки — и в чате kick.com. Браузер спросит доступ к сайту kick.com.",
    "pages.site.on": "Включить на {site}",
    "pages.site.off": "Выключить",
    "pages.site.onState": "Включено",
    "pages.site.dev": "Включено в сборке для проверки",
    "pages.site.onHint": "Работает. Открытые вкладки подхватят сами; если нет — обновите страницу.",
    "pages.site.kick.hint": "Смайлики 7TV, пейнты и значки в чате kick.com, смайлики 7TV в поле ввода, подсветка плеера. Браузер спросит доступ к kick.com.",
    "pages.server.title": "Сервер Ember",
    "pages.server.off": "Связь выключена",
    "pages.server.noTabs": "Включится, когда откроете Twitch",
    "pages.server.connecting": "Подключаемся…",
    "pages.server.open": "На связи",
    "pages.server.openVerified": "На связи · вход подтверждён",
    "pages.server.openPublic": "На связи · без входа",
    "pages.server.viaCf": "через запасной адрес",
    "pages.server.wait": "Нет связи — пробуем снова",
    "pages.server.waitIn": "Нет связи — повтор через {s} с",

    "pages.consent.offTitle": "Связь с сервером выключена",
    "pages.consent.offText":
      "Смайлики 7TV, BetterTTV, FrankerFaceZ и чужие пейнты уже работают. Для входа, подписки PLUS и общих банов включите связь с сервером Ember.",
    "pages.consent.read": "Прочитать и включить",
    "pages.consent.toggle": "Связь с сервером Ember",
    "pages.consent.toggleHint": "Нужна для входа, PLUS и общих банов. Выключено — о вас ничего не отправляется.",
    "pages.consent.what": "Что отправляется",

    "pages.account.title": "Вход в Ember",
    "pages.account.noTwitch": "Войдите в аккаунт на twitch.tv (в любой вкладке) — затем здесь появится кнопка входа.",
    "pages.account.twitchAs": "На twitch.tv вы — {login}",
    "pages.account.login": "Войти через Twitch",
    "pages.account.loginHint": "Откроется страница Twitch: подтвердите вход как {login}. Пароль и токен Twitch к нам не попадают.",
    "pages.account.pending": "Ждём подтверждения на странице Twitch…",
    "pages.account.pendingHint": "Подтвердите вход как {login} во вкладке, которая открылась. Вкладка закроется сама.",
    "pages.account.cancel": "Отмена",
    "pages.account.signedAs": "Вы вошли как",
    "pages.account.logout": "Выйти",
    "pages.account.logoutSure": "Выйти из Ember?",
    "pages.account.logoutYes": "Да, выйти",
    "pages.account.relogin": "Войти заново",
    "pages.account.others": "Вход есть у: {list}. На twitch.tv сейчас другой аккаунт — для него войдите отдельно.",
    "pages.account.err.consent": "Сначала включите связь с сервером Ember.",
    "pages.account.err.no-twitch": "Сначала войдите в аккаунт на twitch.tv.",
    "pages.account.err.server-off": "Вход временно не работает на сервере — попробуйте позже.",
    "pages.account.err.network": "Сервер Ember не отвечает — проверьте интернет и попробуйте ещё раз.",
    "pages.account.err.bad-reply": "Сервер прислал странный ответ — попробуйте позже.",
    "pages.account.err.denied": "На странице Twitch подтвердили другой аккаунт ({got}). Подтверждать нужно тот, под которым вы на twitch.tv.",
    "pages.account.err.expired": "Время на подтверждение вышло — попробуйте ещё раз.",
    "pages.account.err.cancelled": "Вход отменён.",
    "pages.account.err.cancelled.account": "Вход отменён: на twitch.tv сменился аккаунт.",
    "pages.account.err.cancelled.tab": "Вход отменён: вкладку входа закрыли.",
    "pages.account.err.cancelled.consent": "Вход отменён: связь с сервером выключена.",
    "pages.account.err.relogin": "Вход устарел — войдите снова.",
    "pages.account.err.unknown": "Не получилось. Попробуйте ещё раз.",

    "pages.plus.title": "Подписка PLUS",
    "pages.plus.needLogin": "Войдите, чтобы увидеть статус подписки.",
    "pages.plus.waitTwitch": "Статус появится, когда откроете Twitch.",
    "pages.plus.waitServer": "Статус появится после подключения к серверу.",
    "pages.plus.waitVerify": "Статус появится, когда сервер подтвердит вход.",
    "pages.plus.unavailable": "Статус подписки сейчас недоступен — загляните позже.",
    "pages.plus.active": "Активна",
    "pages.plus.until": "до {date}",
    "pages.plus.months": "{n} {w} с нами",
    "pages.plus.due": "Нужна оплата",
    "pages.plus.cancelled": "Продление отменено",
    "pages.plus.none": "Не оформлена",
    "pages.plus.noneText": "Пейнт и бейдж, которые видят все, эффекты +spin, «в сети» в карточке и резервная загрузка смайликов 7TV через сервер Ember.",
    "pages.plus.subscribe": "Оформить",
    "pages.ev.tag": "Ивент",
    "pages.ev.until": "до {date}",
    "pages.ev.badge": "Бейдж «{title}»",
    "pages.ev.plus": "PLUS активен",
    "pages.ev.plusNeed": "Нужен PLUS",
    "pages.ev.plusNeedText": "Значок ивента получают подписчики PLUS.",
    "pages.ev.plusLogin": "Войди и оформи PLUS",
    "pages.ev.plusGet": "Оформить PLUS",
    "pages.ev.kick": "Kick привязан",
    "pages.ev.kickNeed": "Привяжи Kick",
    "pages.ev.kickNeedText": "Значок за сообщение на Kick получает привязанный к подписке Kick-аккаунт — привязка в кабинете.",
    "pages.ev.kickLink": "Привязать",
    "pages.ev.chat": "Напиши в чат",
    "pages.ev.chatCat": "Одно сообщение в чате любого стрима в категории «{cat}»",
    "pages.ev.chatChan": "Одно сообщение в чате канала {ch}",
    "pages.ev.chatChans": "Одно сообщение в чате одного из каналов: {list}",
    "pages.ev.chatChanCat": "Одно сообщение в чате канала {ch}, когда стрим в категории «{cat}»",
    "pages.ev.onKick": " на Kick",
    "pages.ev.live": ", пока идёт эфир",
    "pages.ev.openCat": "Открыть категорию",
    "pages.ev.openChan": "Открыть канал",
    // ивент «Подари подписки» (задание основного чата 08.12; тексты — как в кабинете и на главной)
    "pages.ev.gift1": "Подари {n} подписку PLUS",
    "pages.ev.gift2": "Подари {n} подписки PLUS",
    "pages.ev.gift5": "Подари {n} подписок PLUS",
    "pages.ev.giftText": "Тем, у кого её сейчас нет",
    "pages.ev.giftMonths": ", каждую — от {m} {w}",
    "pages.ev.giftBtn": "Подарить",
    "pages.ev.got": "Значок получен",
    "pages.ev.gotText": "Он уже в твоей коллекции — надеть его можно в кабинете.",
    "pages.ev.steps": "{done} из {all}",
    "pages.plus.renew": "Продлить",
    "pages.plus.cabinet": "Кабинет",
    "pages.plus.offline": "по данным последнего подключения",
    "pages.plus.showBadge": "Показывать мой бейдж PLUS",
    "pages.plus.showOnline": "Показывать, что я в сети",
    "pages.plus.hideSb": "Скрыть мой значок общих банов",

    "pages.welcomeTitle": "Ember установлен",
    "pages.welcomeText": "Для входа, PLUS и общих банов нужна связь с сервером Ember. Туда уходит:",
    "pages.consentItems":
      "Ваш ник и Twitch ID — только после входа в Ember|Какие каналы Twitch открыты — для общих банов и трека стримера (Spotify, Яндекс Музыка)|Ники и Twitch ID авторов сообщений в чате — для пейнтов и бейджей|Ваши действия нашими кнопками модерации и пультом музыки стримера — их видят другие модераторы и стример|Сообщения, задержанные AutoMod, — только если вы модератор канала, для досье общих банов|Есть аккаунт 7TV — 7TV узнаёт, в каком вы чате, чтобы показать ваш пейнт (отключается в настройках)",
    "pages.consentNever": "Никогда не уходят: пароль и токен Twitch, переписка и история просмотров.",
    "pages.consentAgree": "Согласен, включить",
    "pages.mirrorHint.cta": "Оформить PLUS",
    "pages.consentLater": "Не сейчас",
    "pages.consentRevoke": "Отозвать согласие",
    "pages.consentGiven": "Согласие дано — связь с сервером включена.",
    "pages.consentDone": "Связь включена. Войти в Ember можно значком расширения в браузере.",
    "pages.consentLogin": "Открываем вход через Twitch…",
    "pages.consentTwitch": "Войдите в аккаунт на открывшейся странице Twitch — вход в Ember начнётся сам.",
    "pages.consentWait": "Подтвердите вход на странице Twitch.",
    "pages.consentSigned": "Готово — вы вошли как {name}.",
    "pages.consentOff": "Без согласия работают смайлики 7TV, BTTV, FFZ и чужие пейнты — о вас ничего не уходит. Включить можно позже в настройках.",
    "pages.consentRevoked": "Согласие отозвано — о вас ничего не отправляется.",
    "pages.consentError": "Не удалось сохранить: расширение не ответило. Попробуйте ещё раз.",
    "pages.errWhy": "Причина: {why}",
    "pages.consentDenied": "Firefox не разрешил отправку данных — связь с сервером не включена.",

    "pages.group.general": "Общие",
    "pages.group.account": "Аккаунт",
  },
  en: {
    "pages.version": "Version {v}",
    "pages.less": "Less",
    "pages.more": "More",
    "pages.openSettings": "Settings",
    "pages.settingsTitle": "Ember settings",

    "pages.sites.title": "Kick",
    "pages.sites.text": "7TV emotes, paints, badges — in kick.com chat too. Your browser will ask for access to kick.com.",
    "pages.site.on": "Turn on for {site}",
    "pages.site.off": "Turn off",
    "pages.site.onState": "On",
    "pages.site.dev": "On in the test build",
    "pages.site.onHint": "Working. Open tabs pick it up by themselves; if not, reload the page.",
    "pages.site.kick.hint": "7TV emotes, paints, badges in kick.com chat, 7TV emotes in the chat box, ambient light. Your browser will ask for access to kick.com.",
    "pages.server.title": "Ember server",
    "pages.server.off": "Connection is off",
    "pages.server.noTabs": "Connects when you open Twitch",
    "pages.server.connecting": "Connecting…",
    "pages.server.open": "Connected",
    "pages.server.openVerified": "Connected · signed in",
    "pages.server.openPublic": "Connected · not signed in",
    "pages.server.viaCf": "via the backup address",
    "pages.server.wait": "No connection — retrying",
    "pages.server.waitIn": "No connection — retrying in {s} s",

    "pages.consent.offTitle": "Server connection is off",
    "pages.consent.offText":
      "7TV, BetterTTV and FrankerFaceZ emotes and other people's paints already work. To sign in, use PLUS and shared bans, turn on the Ember server connection.",
    "pages.consent.read": "Read and turn on",
    "pages.consent.toggle": "Ember server connection",
    "pages.consent.toggleHint": "Needed for sign-in, PLUS and shared bans. Off — nothing about you is sent.",
    "pages.consent.what": "What is sent",

    "pages.account.title": "Ember sign-in",
    "pages.account.noTwitch": "Sign in to twitch.tv (in any tab) — then the sign-in button will appear here.",
    "pages.account.twitchAs": "On twitch.tv you are {login}",
    "pages.account.login": "Sign in with Twitch",
    "pages.account.loginHint": "A Twitch page will open: confirm the sign-in as {login}. Your Twitch password and token never reach us.",
    "pages.account.pending": "Waiting for confirmation on the Twitch page…",
    "pages.account.pendingHint": "Confirm the sign-in as {login} in the tab that opened. It will close by itself.",
    "pages.account.cancel": "Cancel",
    "pages.account.signedAs": "Signed in as",
    "pages.account.logout": "Sign out",
    "pages.account.logoutSure": "Sign out of Ember?",
    "pages.account.logoutYes": "Yes, sign out",
    "pages.account.relogin": "Sign in again",
    "pages.account.others": "Signed in: {list}. Another account is on twitch.tv now — sign in for it separately.",
    "pages.account.err.consent": "Turn on the Ember server connection first.",
    "pages.account.err.no-twitch": "Sign in to twitch.tv first.",
    "pages.account.err.server-off": "Sign-in is temporarily unavailable on the server — try again later.",
    "pages.account.err.network": "The Ember server is not responding — check your connection and try again.",
    "pages.account.err.bad-reply": "The server sent an odd reply — try again later.",
    "pages.account.err.denied": "Another account ({got}) was confirmed on the Twitch page. Confirm the one you use on twitch.tv.",
    "pages.account.err.expired": "The confirmation time ran out — please try again.",
    "pages.account.err.cancelled": "Sign-in cancelled.",
    "pages.account.err.cancelled.account": "Sign-in cancelled: the twitch.tv account changed.",
    "pages.account.err.cancelled.tab": "Sign-in cancelled: the sign-in tab was closed.",
    "pages.account.err.cancelled.consent": "Sign-in cancelled: the server connection was turned off.",
    "pages.account.err.relogin": "Your sign-in expired — please sign in again.",
    "pages.account.err.unknown": "Something went wrong. Please try again.",

    "pages.plus.title": "PLUS subscription",
    "pages.plus.needLogin": "Sign in to see your subscription status.",
    "pages.plus.waitTwitch": "The status will appear once you open Twitch.",
    "pages.plus.waitServer": "The status will appear once the server is connected.",
    "pages.plus.waitVerify": "The status will appear once the server confirms your sign-in.",
    "pages.plus.unavailable": "Subscription status is unavailable right now — check back later.",
    "pages.plus.active": "Active",
    "pages.plus.until": "until {date}",
    "pages.plus.months": "{n} {w} with us",
    "pages.plus.due": "Payment needed",
    "pages.plus.cancelled": "Renewal cancelled",
    "pages.plus.none": "Not subscribed",
    "pages.plus.noneText": "A paint and badge everyone sees, +spin effects, “online” in the user card and backup loading of 7TV emotes through the Ember server.",
    "pages.plus.subscribe": "Subscribe",
    "pages.ev.tag": "Event",
    "pages.ev.until": "until {date}",
    "pages.ev.badge": "“{title}” badge",
    "pages.ev.plus": "PLUS active",
    "pages.ev.plusNeed": "PLUS required",
    "pages.ev.plusNeedText": "Event badges go to PLUS subscribers.",
    "pages.ev.plusLogin": "Sign in and get PLUS",
    "pages.ev.plusGet": "Get PLUS",
    "pages.ev.kick": "Kick linked",
    "pages.ev.kickNeed": "Link Kick",
    "pages.ev.kickNeedText": "A message on Kick counts for the Kick account linked to your subscription — link it on your account page.",
    "pages.ev.kickLink": "Link",
    "pages.ev.chat": "Write in chat",
    "pages.ev.chatCat": "One message in the chat of any stream in the “{cat}” category",
    "pages.ev.chatChan": "One message in the chat of {ch}",
    "pages.ev.chatChans": "One message in the chat of one of: {list}",
    "pages.ev.chatChanCat": "One message in the chat of {ch} while the stream is in “{cat}”",
    "pages.ev.onKick": " on Kick",
    "pages.ev.live": " while live",
    "pages.ev.openCat": "Open category",
    "pages.ev.openChan": "Open channel",
    "pages.ev.gift1": "Gift {n} PLUS subscription",
    "pages.ev.gift2": "Gift {n} PLUS subscriptions",
    "pages.ev.gift5": "Gift {n} PLUS subscriptions",
    "pages.ev.giftText": "To people who don't have it yet",
    "pages.ev.giftMonths": ", each at least {m} months",
    "pages.ev.giftBtn": "Gift",
    "pages.ev.got": "Badge received",
    "pages.ev.gotText": "It is already in your collection — wear it on your account page.",
    "pages.ev.steps": "{done} of {all}",
    "pages.plus.renew": "Renew",
    "pages.plus.cabinet": "Account page",
    "pages.plus.offline": "as of the last connection",
    "pages.plus.showBadge": "Show my PLUS badge",
    "pages.plus.showOnline": "Show that I'm online",
    "pages.plus.hideSb": "Hide my shared-ban badge",

    "pages.welcomeTitle": "Ember is installed",
    "pages.welcomeText": "Sign-in, PLUS and shared bans need a connection to the Ember server. It receives:",
    "pages.consentItems":
      "Your login and Twitch ID — only after you sign in to Ember|Which Twitch channels you have open — for shared bans and the streamer’s track (Spotify, Yandex Music)|Names and Twitch IDs of message authors in the chat — for paints and badges|Your actions with our moderation buttons and the streamer’s music controls — other moderators and the streamer see them|Messages held by AutoMod — only if you moderate the channel, for the shared-ban history|Have a 7TV account — 7TV learns which chat you're in to show your paint (can be turned off in settings)",
    "pages.consentNever": "Never sent: your Twitch password and token, private messages and watch history.",
    "pages.consentAgree": "I agree, turn on",
    "pages.mirrorHint.cta": "Get PLUS",
    "pages.consentLater": "Not now",
    "pages.consentRevoke": "Withdraw consent",
    "pages.consentGiven": "Consent given — the server connection is on.",
    "pages.consentDone": "The connection is on. You can sign in to Ember with the extension icon in your browser.",
    "pages.consentLogin": "Opening sign-in with Twitch…",
    "pages.consentTwitch": "Sign in on the Twitch page that opened — Ember sign-in will start by itself.",
    "pages.consentWait": "Confirm the sign-in on the Twitch page.",
    "pages.consentSigned": "Done — you're signed in as {name}.",
    "pages.consentOff": "Without consent, 7TV, BTTV and FFZ emotes and other people's paints work — nothing about you is sent. You can turn it on later in settings.",
    "pages.consentRevoked": "Consent withdrawn — nothing about you is sent.",
    "pages.consentError": "Couldn't save: the extension didn't respond. Please try again.",
    "pages.errWhy": "Reason: {why}",
    "pages.consentDenied": "Firefox didn't allow sending data — the server connection stays off.",

    "pages.group.general": "General",
    "pages.group.account": "Account",
  },
});

(() => {
  /* ── Общее состояние и живые обновления ─────────────────────────────────── */

  const PG = {
    auth: null,
    plus: null,
    ws: null,
    awards: null, // ивент (bg/46_awards): полоса на первой странице настроек
    renderers: new Set(),
    render() {
      for (const fn of this.renderers) CPX.safely("page:render", fn);
    },
    async refresh() {
      PG.render();
    },
    started: false,
    start() {
      if (this.started) return this.refresh();
      this.started = true;
      CPX.ext.on("auth.changed", (a) => {
        PG.auth = a;
        PG.render();
      });
      CPX.ext.on("plus.changed", (p) => {
        PG.plus = p;
        PG.render();
      });
      CPX.ext.on("ws.changed", (w) => {
        PG.ws = w;
        PG.render();
      });
      CPX.ext.on("settings.changed", (d) => {
        Object.assign(CPX.pages.settings, (d && d.changes) || {});
        if (d && d.changes && "general.consent" in d.changes) PG.refresh();
        else PG.render();
      });
      CPX.ext.on("awards.state", (aw) => {
        PG.awards = aw;
        PG.render();
      });
      CPX.ext.on("ext:reconnect", () => PG.refresh());
      return this.refresh();
    },
  };

  // «Мозаика»: созданные узлы сразу получают классы поверхностей по своему виду (10_ext.js: CPX.pages.mz).
  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  /** Дети parent → ровно nodes по порядку; уже стоящие на месте не трогаем (полоса связи живёт, её
   * анимация и пульс не перезапускаются — перерисовка по каждому событию фона, задание §5.3). */
  function setKids(parent, nodes) {
    nodes = nodes.filter(Boolean);
    const keep = new Set(nodes);
    for (const c of [...parent.childNodes]) if (!keep.has(c)) c.remove();
    let ref = parent.firstChild;
    for (const n of nodes) {
      if (n === ref) ref = ref.nextSibling;
      else parent.insertBefore(n, ref);
    }
  }
  const consentOn = () => !!(CPX.pages.settings && CPX.pages.settings["general.consent"]);


  const whyOf = (e) => String((e && e.message) || e || "").trim().slice(0, 200);
  const whyEl = (why) => (why ? el("span", { class: "err-why", text: CPX.t("pages.errWhy", { why }) }) : null);

  /* Согласие ↔ разрешение Firefox на сбор данных (Firefox 140+, блокер AMO — ревью 01.10).
   * Необязательные виды данных манифеста (CPX.DATA_COLLECTION) включаются только запросом
   * permissions.request в обработчике действия человека, ДО любого ожидания — поэтому поддержку
   * узнаём заранее. Chrome и старый Firefox (нет data_collection в getAll) — только своё согласие. */
  const DC = { supported: false };
  try {
    Promise.resolve(chrome.permissions.getAll()).then(
      (p) => (DC.supported = !!(p && Array.isArray(p.data_collection))),
      () => {}
    );
  } catch (_) {
    /* нет permissions API — без разрешения браузера */
  }
  /** Звать синхронно из обработчика щелчка. → Promise<bool>: разрешено ли. */
  function askDataCollection() {
    if (!DC.supported) return Promise.resolve(true);
    try {
      return Promise.resolve(chrome.permissions.request({ data_collection: CPX.DATA_COLLECTION })).then(
        (ok) => !!ok,
        () => false
      );
    } catch (_) {
      return Promise.resolve(false);
    }
  }
  /** Включение настройки, которой нужно необязательное разрешение браузера (permission в описании, сейчас — только
   *  nativeMessaging для native.watching): спросить СИНХРОННО в обработчике щелчка (иначе Firefox не покажет запрос);
   *  отказ — тумблер обратно. Окно поверх Twitch разрешение не спросит — открываем настройки вкладкой. */
  function askPermission(perm, input, ok) {

    // запрос обязательного отвечает ошибкой).
    if ((chrome.runtime.getManifest().permissions || []).includes(perm)) return ok();
    if (document.body.classList.contains("embed")) {
      input.checked = false;
      CPX.ext.call("native.openSettings").catch(() => {});
      return;
    }
    let p;
    try {
      p = chrome.permissions.request({ permissions: [perm] });
    } catch (_) {
      p = Promise.resolve(false);
    }
    Promise.resolve(p).then(
      (granted) => (granted ? ok() : (input.checked = false)),
      () => (input.checked = false)
    );
  }


  const SITE_UI = {
    kick: { title: "Kick", origins: ["https://kick.com/*"] },
  };
  const SITES = { on: { kick: null }, redraw: null }; // redraw — перерисовка открытого раздела настроек
  const siteKnown = () => Object.values(SITES.on).every((v) => v !== null);
  const siteRequired = (s) => (chrome.runtime.getManifest().host_permissions || []).includes(SITE_UI[s].origins[0]); // dev-сборка
  function sitesRefresh() {
    CPX.ext
      .call("sites.state")
      .then((st) => {
        let changed = false;
        for (const s of Object.keys(SITE_UI)) {
          const on = !!(st && st[s] && st[s].on);
          if (on !== SITES.on[s]) {
            SITES.on[s] = on;
            changed = true;
          }
        }
        if (!changed) return;
        PG.render();
        if (SITES.redraw) CPX.safely("sites:redraw", SITES.redraw);
      })
      .catch(() => {});
  }
  if (chrome.permissions && chrome.permissions.onAdded) {
    chrome.permissions.onAdded.addListener(sitesRefresh);
    chrome.permissions.onRemoved.addListener(sitesRefresh);
  }
  function siteToggle(site, want) {
    if (document.body.classList.contains("embed")) {
      chrome.runtime.openOptionsPage();
      return;
    }
    let p;
    try {
      const o = { origins: SITE_UI[site].origins };
      p = want ? chrome.permissions.request(o) : chrome.permissions.remove(o);
    } catch (_) {
      p = Promise.resolve(false);
    }
    Promise.resolve(p).then(sitesRefresh, sitesRefresh);
  }
  /** Кнопки сайта: выключено — «Включить на …»; включено — отметка и «Выключить» (в dev-сборке право обязательное). */
  function siteButtons(site, wide) {
    const on = SITES.on[site];
    if (on === null) return [];
    if (!on) {
      const b = el("button", { type: "button", class: "btn btn-accent" + (wide ? " btn-wide" : ""), text: CPX.t("pages.site.on", { site: SITE_UI[site].title }) });
      b.addEventListener("click", () => siteToggle(site, true));
      return [b];
    }
    const chip = el("span", { class: "chip chip-ok", text: CPX.t(siteRequired(site) ? "pages.site.dev" : "pages.site.onState") });
    if (siteRequired(site)) return [chip];
    const off = el("button", { type: "button", class: "btn btn-ghost", text: CPX.t("pages.site.off") });
    off.addEventListener("click", () => siteToggle(site, false));
    return [chip, off];
  }
  /** Карточки сайтов для окна значка: невключённые — одной заметной карточкой с кнопками; включённые — строками. */
  function siteCards() {
    if (!siteKnown()) return { off: null, on: null };
    const all = Object.keys(SITE_UI);
    const offs = all.filter((s) => !SITES.on[s]);
    const ons = all.filter((s) => SITES.on[s]);
    const off = offs.length
      ? el("section", { class: "card card-kick" }, [
          el("h2", { text: offs.length === all.length ? CPX.t("pages.sites.title") : SITE_UI[offs[0]].title }),
          el("p", { class: "muted small", text: offs.length === all.length ? CPX.t("pages.sites.text") : CPX.t("pages.site." + offs[0] + ".hint") }),
          ...offs.flatMap((s) => siteButtons(s, true)),
        ])
      : null;
    const on = ons.length ? el("section", { class: "card card-flat" }, ons.map((s) => el("div", { class: "row-line" }, [el("h2", { text: SITE_UI[s].title }), ...siteButtons(s, false)]))) : null;
    return { off, on };
  }

  CPX.pages.add("popup", async () => {
    document.getElementById("ver").textContent = "v" + CPX.version;
    document.getElementById("open-settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
    const main = document.getElementById("main");
    sitesRefresh();
    PG.renderers.add(() => {
      const parts = [];

      // Kick: окно значка открыли со вкладки сайта (метка на значке) — невключённый первым.
      const sc = siteCards();
      if (sc.off) parts.push(sc.off);
      if (sc.on) parts.push(sc.on);
      setKids(main, parts);
    });
    await PG.start();
  });


  CPX.i18n.add({
    ru: {
      "set.search": "Поиск настроек",
      "set.nothing": "Ничего не нашлось",
      "set.cat.account": "Аккаунт",
      "set.cat.chat": "Чат",
      "set.cat.mentions": "Упоминания",
      "set.cat.lab": "Эксперименты",
      "set.cat.emotes": "Смайлики",
      "set.cat.input": "Поле ввода",
      "set.cat.mod": "Модерация",
      "set.cat.sharedbans": "Общие баны",
      "set.cat.player": "Плеер",
      "set.cat.ambient": "Ambilight",
      "set.cat.channel": "Канал",
      "set.cat.ui": "Интерфейс",
      "set.cat.eblo": "offline.invalid",
      "set.cat.general": "Основное",
      "set.desc.account": "Вход, подписка PLUS и связь с сервером Ember",
      "set.desc.chat": "Свой список сообщений: плавнее и со смайликами 7TV, BTTV и FFZ",
      "set.desc.mentions": "Подсветка и звук, когда вас упоминают в чате, и свои слова",
      "set.desc.lab": "Новое и ещё обкатывается — может меняться",
      "set.desc.emotes": "Смайлики, пейнты и бейджи сторонних сервисов",
      "set.desc.input": "Меню смайликов, GIF и подсказки при наборе",
      "set.desc.mod": "Ползунок или кнопки у сообщений, опросы и прогнозы",
      "set.desc.sharedbans": "Кого банили на других каналах. Работает после входа в Ember",
      "set.desc.player": "Задержка эфира и управление плеером",
      "set.desc.ambient": "Свет цветами эфира вокруг плеера Twitch и Kick",
      "set.desc.channel": "Страница канала",
      "set.desc.ui": "Убрать лишнее со страницы Twitch. Всё выключено, пока не включите",
      "set.desc.eblo": "Хостинг картинок, видео и файлов: карточки постов в чате и загрузка прямо из чата",
      "set.desc.general": "Язык, вид, сброс и сведения о расширении",
      "set.sec.mentions": "Подсветка",
      "set.sec.sizes": "Размеры",
      "set.sec.msgActions": "Ник и кнопки сообщений",
      "set.sec.mentionSound": "Звук",
      "set.sec.mentionMute": "Каналы без звука",
      "set.sec.mentionIgnore": "Не уведомлять",
      "set.sec.words": "Свои слова",
      "set.sec.card": "Карточка пользователя",
      "set.sec.sources": "Смайлики",
      "set.sec.names": "Ники",
      "set.sec.badges": "Бейджи",
      "set.sec.modButtons": "Модерация в чате",
      "set.openBlock": "Открыть раздел",
      "set.sec.polls": "Опросы и прогнозы",
      "set.sec.modLines": "Строки модерации в чате",
      "set.sec.modTyping": "Кто печатает",
      "set.sec.spam": "Антиспам",
      "set.sec.events": "События",
      "set.sec.spamText": "Антиспам: повторы текста",
      "set.sec.spamEmotes": "Антиспам: смайлики",
      "set.sec.spamIgnore": "Антиспам: кого не считать",
      "set.sec.sbBadge": "Значок",
      "set.sec.massban": "Массовый бан",
      "set.sec.catchup": "Догон эфира",
      "set.sec.playerMore": "Плеер",
      "set.sec.comp": "Компрессор звука",
      "set.sec.autoplay": "Запуск видео",
      "set.sec.vod": "Записи",
      "set.sec.playerLook": "Вид плеера",
      "set.sec.page": "Страница канала",
      "set.sec.sidenav": "Левая панель",
      "set.sec.native": "Программа Ember",
      "set.sec.chatLink": "Связь с чатом",
      "set.sec.layout": "Раскладка страницы",
      "set.sec.topnav": "Верхняя панель",
      "set.sec.inPlayer": "В плеере",
      "set.sec.clips": "Клипы",
      "set.sec.twPages": "Страницы Twitch",
      "set.sec.underPlayer": "Под плеером",
      "set.sec.chatUi": "Чат",
      "set.sec.server": "Связь с сервером",
      "set.sec.signin": "Вход",
      "set.sec.plus": "Подписка",
      "set.sec.lang": "Язык",
      "set.sec.look": "Вид",
      "set.sec.reset": "Сброс",
      "set.sec.about": "О расширении",
      "set.colors": "Цвет значка",
      "set.colors.hint": "1 бан · 2–4 бана · от 5 банов",
      "set.reset": "Вернуть настройки по умолчанию",
      "set.reset.hint": "Настройки всех разделов вернутся к исходным значениям. Ваши кнопки модерации и избранное сохранятся.",
      "set.reset.btn": "Сбросить",
      "set.reset.sure": "Точно сбросить?",
      "set.reset.yes": "Да, сбросить",
      "set.reset.no": "Отмена",
      "set.reset.done": "Готово — настройки по умолчанию",
      "set.version": "Версия {v}",
      "set.site": "Сайт Ember",
      "set.what": "Что отправляется на сервер",
    },
    en: {
      "set.search": "Search settings",
      "set.nothing": "Nothing found",
      "set.cat.account": "Account",
      "set.cat.chat": "Chat",
      "set.cat.mentions": "Mentions",
      "set.cat.lab": "Experiments",
      "set.cat.emotes": "Emotes",
      "set.cat.input": "Chat input",
      "set.cat.mod": "Moderation",
      "set.cat.sharedbans": "Shared bans",
      "set.cat.player": "Player",
      "set.cat.ambient": "Ambilight",
      "set.cat.channel": "Channel",
      "set.cat.ui": "Interface",
      "set.cat.eblo": "offline.invalid",
      "set.cat.general": "General",
      "set.desc.account": "Sign-in, PLUS subscription and the Ember server connection",
      "set.desc.chat": "Our own message list: smoother, with 7TV, BTTV and FFZ emotes",
      "set.desc.mentions": "Highlight and sound when you're mentioned in chat, and your own words",
      "set.desc.lab": "New and still being tested — may change",
      "set.desc.emotes": "Emotes, paints and badges from other services",
      "set.desc.input": "Emote menu, GIFs and suggestions while typing",
      "set.desc.mod": "Slider or message buttons, polls and predictions",
      "set.desc.sharedbans": "Who was banned in other channels. Works after you sign in to Ember",
      "set.desc.player": "Stream delay and player controls",
      "set.desc.ambient": "Light in the stream’s colours around the Twitch and Kick player",
      "set.desc.channel": "Channel page",
      "set.desc.ui": "Remove clutter from the Twitch page. All off until you turn it on",
      "set.desc.eblo": "Image, video and file hosting: post cards in chat and uploads right from chat",
      "set.desc.general": "Language, appearance, reset and about",
      "set.sec.mentions": "Highlights",
      "set.sec.sizes": "Sizes",
      "set.sec.msgActions": "Names and message buttons",
      "set.sec.mentionSound": "Sound",
      "set.sec.mentionMute": "Channels without sound",
      "set.sec.mentionIgnore": "Don't notify",
      "set.sec.words": "Custom words",
      "set.sec.card": "User card",
      "set.sec.sources": "Emotes",
      "set.sec.names": "Names",
      "set.sec.badges": "Badges",
      "set.sec.modButtons": "Moderation in chat",
      "set.openBlock": "Open section",
      "set.sec.polls": "Polls and predictions",
      "set.sec.modLines": "Moderation lines in chat",
      "set.sec.modTyping": "Who is typing",
      "set.sec.spam": "Anti-spam",
      "set.sec.events": "Events",
      "set.sec.spamText": "Anti-spam: repeated text",
      "set.sec.spamEmotes": "Anti-spam: emotes",
      "set.sec.spamIgnore": "Anti-spam: who is not counted",
      "set.sec.sbBadge": "Badge",
      "set.sec.massban": "Mass ban",
      "set.sec.catchup": "Catch up to live",
      "set.sec.playerMore": "Player",
      "set.sec.comp": "Audio compressor",
      "set.sec.autoplay": "Video start",
      "set.sec.vod": "Videos",
      "set.sec.playerLook": "Player look",
      "set.sec.page": "Channel page",
      "set.sec.sidenav": "Side bar",
      "set.sec.native": "Ember app",
      "set.sec.chatLink": "Chat connection",
      "set.sec.layout": "Page layout",
      "set.sec.topnav": "Top bar",
      "set.sec.inPlayer": "On the player",
      "set.sec.clips": "Clips",
      "set.sec.twPages": "Twitch pages",
      "set.sec.underPlayer": "Below the player",
      "set.sec.chatUi": "Chat",
      "set.sec.server": "Server connection",
      "set.sec.signin": "Sign-in",
      "set.sec.plus": "Subscription",
      "set.sec.lang": "Language",
      "set.sec.look": "Appearance",
      "set.sec.reset": "Reset",
      "set.sec.about": "About",
      "set.colors": "Badge colour",
      "set.colors.hint": "1 ban · 2–4 bans · 5+ bans",
      "set.reset": "Restore default settings",
      "set.reset.hint": "Reset all sections to their defaults. Your moderation buttons and favourites will be kept.",
      "set.reset.btn": "Reset",
      "set.reset.sure": "Reset everything?",
      "set.reset.yes": "Yes, reset",
      "set.reset.no": "Cancel",
      "set.reset.done": "Done — default settings restored",
      "set.version": "Version {v}",
      "set.site": "Ember website",
      "set.what": "What is sent to the server",
    },
  });

  // Разделы. sections: {title, keys} — порядок строк; {block} — особый блок области (CPX.pages.groupBlock);
  // {colors, label, hint} — несколько цветов одной строкой. Не названные настройки областей groups —
  // в последнюю группу раздела.
  const CATS = [
    {
      id: "chat",
      icon: "chat",
      groups: ["chat", "card"],
      sections: [
        { keys: ["chat.ownList", "chat.width", "chat.left", "chat.smooth", "chat.smoothAuto", "chat.stripes", "chat.speed", "chat.maxLines", "chat.channelDelay", "chat.deletedDim", "chat.hideBlocked", "chat.hideReferrals", "chat.loginOnly", "chat.vodNoTime"] },

        { title: "set.sec.sizes", keys: ["chat.fontSize", "emotes.size", "chat.lineGap", "chat.emoteGap"] },
        { title: "set.sec.msgActions", keys: ["chat.nameRightClick", "chat.replyButton", "chat.copyButton"] },
        { title: "set.sec.mentions", keys: ["chat.firstMsg", "chat.firstMsgColor"] },
        { title: "set.sec.events", keys: ["chat.eventsCenter", "chat.bannerRaid", "chat.raiders", "chat.bannerGifts", "chat.bannerShoutout"] },
        { title: "set.sec.card", keys: ["card.enabled", "card.banReason"] },
      ],
    },
    {

      // слова (особые блоки — pages/33_mentions.js).
      id: "mentions",
      icon: "at",
      groups: ["mentions"], // своих настроек у области нет — ключи из «Чата»; без groups раздел не ищется
      sections: [
        { keys: ["chat.mentionHighlight", "chat.mentionColor"] },
        { title: "set.sec.mentionSound", block: "mentionSound", keys: ["chat.mentionSound", "chat.mentionVolume"] },
        { title: "set.sec.words", block: "mentionWords", keys: [] },

        { title: "set.sec.mentionMute", block: "mentionMute", keys: [] },
        { title: "set.sec.mentionIgnore", block: "mentionIgnore", keys: [] },
      ],
    },
    {

      id: "lab",
      icon: "lab",
      groups: ["sidenav"],
      sections: [
        { keys: ["points.autoClaim", "card.otherRoles"] },
        { title: "set.sec.sidenav", keys: ["sidenav.preview", "sidenav.previewSize"] },

        { title: "set.sec.chatLink", keys: ["chat.autoReconnect"] },
      ],
    },
    {
      id: "emotes",
      icon: "smile",
      groups: ["emotes"],
      sections: [
        { keys: ["emotes.stv", "emotes.bttv", "emotes.ffz", "emotes.effects"] },
        { title: "set.sec.names", keys: ["emotes.paints", "emotes.stvPresence"] },
        {
          title: "set.sec.badges",
          keys: ["emotes.badges.stv", "emotes.badges.bttv", "emotes.badges.ffz", "emotes.badges.ffzap"],
        },
      ],
    },
    { id: "input", icon: "keyboard", groups: ["input"], sections: [{ keys: ["input.menu", "input.menuKeep", "input.gifs", "input.emotes", "input.tab", "input.history", "input.ctrlKeep", "input.allowRepeat"] }] },
    {
      id: "mod",
      icon: "sword",
      groups: ["mod", "spam", "polls"],
      sections: [
        { title: "set.sec.modButtons", block: "mod", keys: ["mod.lastTimeout"] },
        { title: "set.sec.modLines", keys: ["mod.lineDelete", "mod.lineTimeout", "mod.lineBan"] },
        { title: "set.sec.modTyping", keys: ["mod.typing"] },
        { title: "set.sec.spam", keys: ["spam.enabled", "spam.modOnly", "spam.showCount", "spam.countColorSelf", "spam.countColorMulti", "spam.highlight", "spam.selfColor", "spam.multiColor"] },
        { title: "set.sec.spamText", keys: ["spam.minLength", "spam.repeatMin", "spam.windowSec", "spam.memory", "spam.ignoreTrailing", "spam.fuzzy", "spam.fuzzyThreshold", "spam.fuzzyWindow"] },
        { title: "set.sec.spamEmotes", keys: ["spam.symbolMin", "spam.burstMin", "spam.burstWindowSec"] },
        { title: "set.sec.spamIgnore", keys: ["spam.ignoreMods", "spam.ignoreBroadcaster", "spam.ignoreVips", "spam.ignoreUsers"] },
        { title: "set.sec.polls", keys: ["polls.button"] },
      ],
    },
    {
      id: "player",
      icon: "play",
      groups: ["player"],
      sections: [{ title: "set.sec.catchup", keys: ["player.catchup", "player.catchupTarget", "player.catchupMaxRate", "player.catchupNotice", "player.catchupSyncFix"] }, { title: "set.sec.playerMore", keys: ["player.resetButton", "player.shotButton", "player.pipButton", "player.autoReset", "player.extHide"] }, { title: "set.sec.comp", keys: ["player.compressor", "player.compStrength", "player.compAll"] }, { title: "set.sec.autoplay", keys: ["player.skipMature", "player.pauseHome", "player.pauseOffline", "player.raidPause"] }, { title: "set.sec.vod", keys: ["player.vodClock", "player.vodClockDate"] }, { title: "set.sec.playerLook", keys: ["player.noShade"] }],
    },

    { id: "ambient", icon: "ambi", groups: ["ambient"], sections: [{ keys: ["player.ambient", "player.ambientLevel", "player.ambientResponse", "player.ambientChat", "player.ambientDim", "player.ambientButton"] }] },
    {
      id: "channel",
      icon: "tv",
      groups: ["channel"],
      sections: [{ title: "set.sec.page", keys: ["channel.nowPlaying", "channel.uptimeStart", "channel.quickLinksOn"] }],
    },


    {

      id: "ui",
      icon: "layout",
      groups: ["ui"],
      sections: [

        { title: "set.sec.layout", keys: ["ui.chatBelow"] },
        { title: "set.sec.topnav", keys: ["ui.hidePrime", "ui.hideGetBits", "ui.hideTurbo"] },
        { title: "set.sec.sidenav", keys: ["ui.sideNoForYou", "ui.sideHideSortLabel", "ui.sideShowAll", "ui.sideHideOffline", "ui.sidePin", "ui.sideNoRecs", "ui.sideNoSimilar", "ui.sideNoStories", "ui.sideNoStreak"] },
        { title: "set.sec.inPlayer", keys: ["ui.hideDisclosure"] },

        { title: "set.sec.twPages", keys: ["ui.hideRecaps"] },

        { title: "set.sec.underPlayer", keys: ["channel.chatters", "player.latency", "ui.hideFollow", "ui.hideNotify", "ui.hideBitsOffer", "ui.hideGift", "ui.hideSubUpgrade"] },
        { title: "set.sec.chatUi", keys: ["ui.hideCheer", "ui.hideBitsBalance", "ui.hideLeaderboard"] },
        { title: "set.sec.clips", keys: ["ui.clipGrid", "ui.clipView"] },
      ],
    },
    // search — что из своей страницы раздела (renderGeneral) находит поиск (письмо 13.11: «аним» не находило ничего).
    { id: "general", icon: "sliders", view: "general", search: [{ title: "set.sec.lang", keys: ["general.lang"] }, { title: "set.sec.look", keys: ["general.theme", "general.noAppear"] }, { title: "bk.sec", block: "backup", keys: [] }] },
  ];

  // Строка зависит от другой настройки: выключена главная — строка бледнеет и не меняется.
  const DEPS = {
    "chat.smooth": "chat.ownList",
    "chat.smoothAuto": "chat.ownList", // порции быстрого чата — и при плавности 0 (12.10)
    "chat.stripes": "chat.ownList", // полоски — только у своего списка
    "chat.fontSize": "chat.ownList",
    "chat.lineGap": "chat.ownList",
    "chat.emoteGap": "chat.ownList",
    "player.compStrength": "player.compressor",
    "player.compAll": "player.compressor",
    "player.vodClockDate": "player.vodClock",
    "chat.maxLines": "chat.ownList",
    "chat.channelDelay": "chat.ownList",
    "chat.deletedDim": "chat.ownList",
    "chat.hideBlocked": "chat.ownList",
    "chat.hideReferrals": "chat.ownList", // прячет только свой список
    "chat.nameRightClick": "chat.ownList",
    "chat.replyButton": "chat.ownList",
    "chat.copyButton": "chat.ownList",
    "chat.loginOnly": "chat.ownList", // имя рисует только свой список
    "chat.mentionHighlight": "chat.ownList", // подсвечивает только свой список
    "chat.mentionColor": (v) => v["chat.ownList"] !== false && v["chat.mentionHighlight"] !== false,
    "chat.mentionSound": "chat.ownList", // звенит только свой список
    "chat.firstMsg": "chat.ownList", // подсвечивает только свой список
    "chat.firstMsgColor": (v) => v["chat.ownList"] !== false && v["chat.firstMsg"] !== false,
    // События и баннеры — только в своём списке.
    "chat.eventsCenter": "chat.ownList",
    "chat.bannerRaid": "chat.ownList",
    "chat.raiders": "chat.ownList",
    "chat.bannerGifts": "chat.ownList",
    "chat.bannerShoutout": "chat.ownList",
    // «Антиспам» помечает строки только своего списка; все его пункты — при включённой функции.
    "spam.enabled": "chat.ownList",
    ...Object.fromEntries(
      ["modOnly", "showCount", "highlight", "selfColor", "multiColor", "countColorSelf", "countColorMulti", "minLength", "repeatMin", "windowSec", "memory", "ignoreTrailing", "fuzzy", "fuzzyWindow", "symbolMin", "burstMin", "burstWindowSec", "ignoreMods", "ignoreBroadcaster", "ignoreVips", "ignoreUsers"].map((k) => [
        "spam." + k,
        (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false,
      ])
    ),
    "spam.selfColor": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.highlight"] === true,
    "spam.multiColor": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.highlight"] === true,
    "spam.countColorSelf": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.showCount"] !== false,
    "spam.countColorMulti": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.showCount"] !== false,
    "spam.fuzzyThreshold": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.fuzzy"] !== false,
    "spam.fuzzyWindow": (v) => v["chat.ownList"] !== false && v["spam.enabled"] !== false && v["spam.fuzzy"] !== false,
    "card.banReason": "card.enabled",
    "input.gifs": "input.menu",
    "input.menuKeep": "input.menu",
    "player.catchupTarget": "player.catchup",
    "player.catchupMaxRate": "player.catchup",
    "player.catchupNotice": "player.catchup",
    "player.catchupSyncFix": "player.catchup",
    "player.ambientLevel": "player.ambient",
    "player.ambientResponse": "player.ambient",
    "player.ambientDim": "player.ambient",
    "player.ambientChat": "player.ambient",
    "sidenav.previewSize": (v) => v["sidenav.preview"] !== "off",
    "sharedbans.place": (v) => v["sharedbans.show"] !== "off",
    "sharedbans.dimSeen": (v) => v["sharedbans.show"] !== "off",
    "eblo.blur": "eblo.previews",
    "eblo.reveal": (v) => v["eblo.previews"] !== false && v["eblo.blur"] !== false,
  };
  // Строка нужна только при условии — иначе скрыта целиком (срок Shift+щелчка — только у способа «Кнопки»).
  const SHOW = {
    "mod.lastTimeout": (v) => !v["mod.classic"] && v["mod.mode"] === "buttons",
  };

  // Значки разделов — клеточные (CPX.glyphs, «Мозаика» §4.8): 7×7 по 2 px в коробке 18 px.
  const ICONS = { lab: "flask", user: "user", chat: "message", at: "at", smile: "smile", keyboard: "kbd", sword: "sword", warn: "warning", play: "playBox", ambi: "ambi", tv: "tv", sliders: "sliders", layout: "layout", search: "search" };
  // offline.invalid — знак сайта картинкой (его логотип, не клеточный).
  const paths = {
    minus: "M5 12h14",
    plus: "M5 12h14M12 5v14",
    chev: "M5 9l7 6 7-6",
    chat: "M3 6Q3 4 5 4H19Q21 4 21 6V15Q21 17 19 17H10L5 21V17Q3 17 3 15ZM8 9H16M8 13H13",
    at: "M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12ZM16 8V14C16 18 21 16 21 12A9 9 0 1 0 16 20",
    lab: "M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16",
    smile: "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM8 14Q12 19 16 14M9 9V10M15 9V10",
    keyboard: "M4 5H20Q22 5 22 7V17Q22 19 20 19H4Q2 19 2 17V7Q2 5 4 5ZM6 9H6.3M10 9H10.3M14 9H14.3M18 9H18.3M6 12H6.3M10 12H10.3M14 12H14.3M18 12H18.3M9 15H15",
    sword: "M3 21L9 15M5 11L13 19M7 13L17 3H21V7L11 17",
    play: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM10 8l6 4-6 4Z",
    ambi: "M6 7H18V17H6ZM2 8V3H7M17 3H22V8M2 16V21H7M17 21H22V16",
    tv: "M5 6H19Q21 6 21 8V17Q21 19 19 19H5Q3 19 3 17V8Q3 6 5 6ZM8 2L12 6L16 2M8 22H16",
    layout: "M4 4h16v16H4Zm0 5h16M10 9v11",
    sliders: "M3 7H7M12 7H21M3 17H12M17 17H21M12 7A2.5 2.5 0 1 1 7 7A2.5 2.5 0 1 1 12 7ZM17 17A2.5 2.5 0 1 1 12 17A2.5 2.5 0 1 1 17 17Z",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  };
  function icon(name, size = 18) {
    if (!paths[name]) return CPX.glyph(ICONS[name] || "dots", size);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[name]);
    for (const [k,v] of Object.entries({width:size,height:size,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":1.7,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":true})) svg.setAttribute(k,v);
    svg.appendChild(path);
    return svg;
  }

  /* Особые блоки разделов — списки и свои виды, которых форма по описаниям не рисует (settingInput
   * их пропускает). Файл области регистрирует: CPX.pages.groupBlock("mod", () => ({ head, tail })):
   * head встаёт в начало группы раздела, tail — после её строк. */
  const groupBlocks = new Map();
  CPX.pages.groupBlock = (group, fn) => groupBlocks.set(group, fn);
  /* Вид чата Twitch, из которого открыто окно настроек (присылает 94_settings_panel.js): CPX.pages.look —
   * последний (сырой, проверяет получатель), onLook(fn) — подписка. */
  const lookFns = new Set();
  CPX.pages.look = null;
  CPX.pages.onLook = (fn) => {
    lookFns.add(fn);
    return () => lookFns.delete(fn);
  };

  // Поле не трогаем, пока человек в нём печатает: иначе чужая правка затёрла бы набранное.
  const typing = (n) => document.activeElement === n;

  /** Поле «Мозаики»: обёртка-поверхность field k1 (у <select>/<input> псевдоэлементов нет). */
  const fld = (kids, cls) => el("span", { class: "fld cpx-mz cpx-k1 cpx-t-field" + (cls ? " " + cls : "") }, kids);

  function settingInput(d, values, lang) {
    const set = (v) => {
      values[d.key] = v;
      applyDeps();
      return CPX.ext.call("settings.set", { changes: { [d.key]: v } });
    };
    let input;
    let focusEl = null;
    // sync(v) — показать значение, пришедшее из другого места (Twitch, другая вкладка настроек).
    let sync = (v) => !typing(input) && (input.value = v);
    if (d.type === "bool") {
      input = el("input", { type: "checkbox", class: "switch" });
      input.checked = !!values[d.key];
      input.addEventListener("change", async () => {
        if (d.key === "card.otherRoles" && input.checked) {
          input.checked = false;
          // Встроенные настройки внутри Twitch не могут запросить право на другой сайт.
          if (document.body.classList.contains("embed")) return chrome.runtime.openOptionsPage();
          input.disabled = true;
          const access = { origins: ["https://roles.tv/*"] };
          if (DC.supported) access.data_collection = CPX.ROLE_DATA;
          try {
            if (await chrome.permissions.request(access)) {
              await set(true);
              input.checked = true;
            }
          } catch (_) {
            input.checked = false;
          } finally {
            input.disabled = false;
          }
          return;
        }
        if (d.permission && input.checked) return askPermission(d.permission, input, () => set(true));
        set(input.checked);
      });
      sync = (v) => (input.checked = !!v);
    } else if (d.type === "select") {
      // Закрытый вид — свой (поле k1 и шеврон клетками), раскрывающийся список — системный.
      const s = el(
        "select",
        null,
        d.options.map((o) => el("option", { value: o.v, text: o[lang] || o.en || String(o.v) }))
      );
      s.value = values[d.key];
      s.addEventListener("change", async () => {
        await set(s.value);
        if (d.key === "general.lang") location.reload();
      });
      input = fld([s, el("span", { class: "fld__chev", "aria-hidden": "true" }, [icon("chev", 15)])], "fld--sel");
      focusEl = s;
      // Выбран вариант «выключено» (off в описании) — строка серая, как у выключенного тумблера (CSS по data-off).
      const offV = new Set(d.options.filter((o) => o.off).map((o) => String(o.v)));
      const markOff = () => input.toggleAttribute("data-off", offV.has(String(s.value)));
      s.addEventListener("change", markOff);
      markOff();
      sync = (v) => {
        if (!typing(s)) s.value = v;
        markOff();
      };
    } else if (d.type === "range") {
      // «1,1×» по-русски, «1.1×» по-английски; знак «×» — вплотную, прочие единицы — через пробел.
      const show = (v) => (lang === "ru" ? String(v).replace(".", ",") : String(v)) + (d.unit ? (d.unit === "×" ? "×" : " " + d.unit) : "");
      const out = el("output", { class: "range-val", text: show(values[d.key]) });
      const r = el("input", { type: "range", min: d.min, max: d.max, step: d.step || 1 });
      r.value = values[d.key];
      const box = el("span", { class: "range" }, [r, out]);

      // Меняется сразу при перетаскивании, а не после отпускания.
      const warn = d.warnAbove != null ? el("span", { class: "range-warn", text: txt(d.warn, lang), hidden: true }) : null;
      const mark = (v) => {
        box.style.setProperty("--progress", ((Number(r.value) - d.min) / (d.max - d.min || 1)) * 100 + "%");
        r.setAttribute("aria-valuetext", out.textContent);
        if (!warn) return;
        const on = Number(v) > d.warnAbove + 1e-9;
        input.classList.toggle("range--warn", on);
        warn.hidden = !on;
      };
      r.addEventListener("input", () => {
        out.textContent = show(r.value);
        mark(r.value);
      });
      r.addEventListener("change", () => set(Number(r.value)));
      input = warn ? el("span", { class: "range-col" }, [box, warn]) : box;
      focusEl = r;
      mark(values[d.key]);
      sync = (v) => {
        if (typing(r)) return;
        r.value = v;
        out.textContent = show(v);
        mark(v);
      };
    } else if (d.type === "int") {
      // step "any": шаг считаем сами (bump), как settingsCoerce — кратно шагу от нуля. У браузера шаг идёт от
      // нижнего предела, и где предел ему не кратен (5 при шаге 10, 1 при шаге 100) «−» с 460 давал 455, а
      // сохранение округляло обратно в 460 — кнопка «не работала» (отзыв 05.11; у spam.memory так стоял «+»).
      const f = el("input", { type: "number", min: d.min, max: d.max, step: "any" });
      f.value = values[d.key];
      // Сразу привести к пределам и показать то, что сохранится (фон обрезал молча — в поле оставалось
      // «3000» при сохранённых 1000; пустое поле — умолчание).
      f.addEventListener("change", () => {
        const v = CPX.settingsCoerce(d.key, f.value === "" ? d.def : Number(f.value));
        f.value = v;
        set(v);
      });
      const bump = (dir) => {
        if (f.disabled) return;
        const cur = CPX.settingsCoerce(d.key, f.value === "" ? values[d.key] : Number(f.value));
        f.value = CPX.settingsCoerce(d.key, cur + dir * (d.step || 1));
        f.dispatchEvent(new Event("change", { bubbles: true }));
      };
      // Стрелки клавиатуры — тот же шаг, что у кнопок.
      f.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        bump(e.key === "ArrowUp" ? 1 : -1);
      });
      // Системные стрелки скрыты — свои «−/+» (тот же шаг и то же сохранение, что по change).
      const step = (dir, label, g) => {
        const b = el("button", { type: "button", class: "fld__step", "aria-label": CPX.t(label) }, [icon(g, 17)]);
        b.addEventListener("click", (e) => {
          e.preventDefault();
          bump(dir);
        });
        return b;
      };
      input = fld([step(-1, "pages.less", "minus"), f, step(1, "pages.more", "plus")], "fld--num");
      focusEl = f;
      sync = (v) => !typing(f) && (f.value = v);
    } else if (d.type === "color") {
      input = el("input", { type: "color", class: "cpx-k1" });
      input.value = CPX.safe.hex(values[d.key]).slice(0, 7) || "#000000";
      // Поле браузера — только #rrggbb: прозрачность нынешнего цвета (#rrggbbaa) сохраняем, меняется только сам цвет.
      input.addEventListener("change", () => set(input.value + CPX.safe.hex(values[d.key]).slice(7)));
      sync = (v) => (input.value = CPX.safe.hex(v).slice(0, 7) || "#000000");
    } else if (d.type === "text") {
      // rows — многострочное поле во всю ширину строки (логины-исключения «Антиспама»).
      const f = d.rows ? el("textarea", { rows: d.rows, maxlength: d.max || 500, spellcheck: "false" }) : el("input", { type: "text", maxlength: d.max || 500 });
      f.value = values[d.key];
      f.addEventListener("change", () => set(f.value));
      input = fld([f], d.rows ? "fld--area" : "");
      focusEl = f;
      sync = (v) => !typing(f) && (f.value = v);
    } else {
      return null; // списки и особые виды — блоками своих областей (CPX.pages.groupBlock) или в окнах модулей
    }
    input.cpxSync = sync;
    input.cpxFocus = focusEl || input;
    return input;
  }

  const txt = (o, lang) => (o && (o[lang] || o.en)) || "";
  // Настройка показывается: не скрытая и не «только для Firefox» в другом браузере (рассинхрон звука — ошибка

  // там, где браузер не умеет окно по вызову страницы (pipApi, 05.11; у такого Firefox своя плашка на видео).
  const GECKO = /\bFirefox\/\d/.test(navigator.userAgent);
  const shown = (d) => !!d && !d.hidden && !(d.firefoxOnly && !GECKO) && !(d.pipApi && document.pictureInPictureEnabled !== true);
  const norm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е");

  // Отрисованные строки текущего вида: ключ → {row, input} (живое обновление и зависимости).
  let live = new Map();
  let values = {};

  function applyDeps() {
    for (const [key, r] of live) {
      if (SHOW[key] && r.row) r.row.hidden = !SHOW[key](values);
      const dep = DEPS[key];
      if (!dep) continue;
      const on = typeof dep === "function" ? dep(values) : !!values[dep];
      r.row.classList.toggle("is-off", !on);
      r.input.cpxFocus.disabled = !on;
    }
  }

  function settingRow(d) {
    const lang = CPX.i18n.lang;
    const input = settingInput(d, values, lang);
    if (!input) return null;
    const label = txt(d.label, lang) || d.key;
    const hint = txt(d.hint, lang);
    const id = "s-" + CPX.safe.ident(d.key.replace(/\./g, "-"));
    input.cpxFocus.id = id;
    const row = el("label", { class: "srow", for: id }, [
      el("span", { class: "srow__text" }, [
        el("span", { class: "srow__label" }, [label, d.plus ? el("span", { class: "plus-mark srow__plus", text: "PLUS" }) : null]),
        hint ? el("span", { class: "srow__hint", text: hint }) : null,
        d.caution ? el("span", { class: "srow__hint srow__caution", text: txt(d.caution, lang) }) : null,
      ]),
      input,
    ]);
    live.set(d.key, { row, input });
    return row;
  }

  function colorsRow(keys, lang) {
    const inputs = [];
    for (const k of keys) {
      const d = CPX.settingsDefs.get(k);
      if (!d) continue;
      const input = settingInput(d, values, lang);
      if (!input) continue;
      input.setAttribute("aria-label", txt(d.label, lang));
      input.title = txt(d.label, lang);
      live.set(k, { row: null, input });
      inputs.push(input);
    }
    if (!inputs.length) return null;
    return el("div", { class: "srow srow--static" }, [
      el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text: CPX.t("set.colors") }), el("span", { class: "srow__hint", text: CPX.t("set.colors.hint") })]),
      el("span", { class: "srow__colors" }, inputs),
    ]);
  }

  /** Видимые настройки раздела по группам: порядок из sections, остальное — в последнюю группу. Названная в
   * ЛЮБОМ разделе остатком не идёт (иначе перенесённая — «Эксперименты» — задвоилась бы в разделе своей группы). */
  let namedAll = null;
  function catSections(cat) {
    if (!namedAll) {
      namedAll = new Set();
      for (const c of CATS) for (const s of c.sections || []) for (const k of [...(s.keys || []), ...(s.colors || [])]) namedAll.add(k);
    }
    const rest = [...CPX.settingsDefs.values()].filter((d) => (cat.groups || []).includes(d.group) && shown(d) && !namedAll.has(d.key) && d.type !== "list").map((d) => d.key);
    const out = (cat.sections || []).map((s) => Object.assign({}, s, { keys: (s.keys || []).slice() }));
    if (rest.length && out.length) out[out.length - 1].keys.push(...rest);
    return out;
  }

  /** Группа строк в карточке; title — ключ перевода (или готовый текст при raw). */
  function sectionEl(title, kids, raw) {
    const card = el("div", { class: "set-card" }, kids.filter(Boolean));
    if (!card.childNodes.length) return null;
    return el("section", { class: "set-sec" }, [title ? el("h2", { text: raw ? title : CPX.t(title) }) : null, card]);
  }

  function renderSettingsCat(cat) {
    const lang = CPX.i18n.lang;
    const parts = [];
    for (const s of catSections(cat)) {
      const kids = [];
      let block = null;
      if (s.block && groupBlocks.has(s.block)) block = CPX.safely("page:block:" + s.block, groupBlocks.get(s.block)) || null;
      if (block && block.head) kids.push(el("div", { class: "set-block" }, [block.head]));
      for (const k of s.keys) {
        const d = CPX.settingsDefs.get(k);
        if (shown(d)) kids.push(settingRow(d));
      }
      if (s.colors) kids.push(colorsRow(s.colors, lang));
      if (block && block.tail) kids.push(el("div", { class: "set-block" }, [block.tail]));
      const sec = sectionEl(s.title, kids);
      if (sec) parts.push(sec);
    }
    return parts;
  }

  let resetAsk = false;
  let resetNote = "";
  function renderGeneral(redraw) {
    const lang = CPX.i18n.lang;
    const langDef = CPX.settingsDefs.get("general.lang");
    const themeDef = CPX.settingsDefs.get("general.theme");
    const appearDef = CPX.settingsDefs.get("general.noAppear");
    const parts = [sectionEl("set.sec.lang", [langDef ? settingRow(langDef) : null]), sectionEl("set.sec.look", [themeDef ? settingRow(themeDef) : null, appearDef ? settingRow(appearDef) : null])];
    SITES.redraw = redraw;
    if (!siteKnown()) sitesRefresh();
    parts.push(
      sectionEl(
        CPX.t("pages.sites.title"),
        Object.keys(SITE_UI).map((s) =>
          el("div", { class: "srow srow--static" }, [
            el("span", { class: "srow__text" }, [
              el("span", { class: "srow__label", text: SITE_UI[s].title }),
              el("span", { class: "srow__hint", text: CPX.t(SITES.on[s] ? "pages.site.onHint" : "pages.site." + s + ".hint") }),
            ]),
            el("span", { class: "srow__btns" }, siteButtons(s, false)),
          ])
        ),
        true
      )
    );
    // Сброс: галочки и выборы (не списки, не скрытые, не согласие) и помеченное reset — способ модерации,
    // ползунок, сроки мута (ревью 05.10: обещали «во всех разделах», а это оставалось). Свои кнопки модерации,
    // избранное и вход остаются. Подтверждение — строкой (alert/confirm во фрейме на чужой странице
    // браузер не покажет).
    const resetKeys = [...CPX.settingsDefs.values()].filter((d) => (d.reset || (!d.hidden && d.type !== "list")) && !d.extOnly && d.key !== "general.lang").map((d) => d.key);
    const btns = [];
    if (!resetAsk) {
      const b = el("button", { class: "btn", type: "button", text: CPX.t("set.reset.btn") });
      b.addEventListener("click", () => {
        resetAsk = true;
        resetNote = "";
        redraw();
      });
      btns.push(b);
    } else {
      const yes = el("button", { class: "btn btn-danger", type: "button", text: CPX.t("set.reset.yes") });
      const no = el("button", { class: "btn btn-ghost", type: "button", text: CPX.t("set.reset.no") });
      yes.addEventListener("click", async () => {
        yes.disabled = true;
        try {
          // Свои кнопки модерации есть — способ («Кнопки»/«Классика») не трогаем: на «Ползунке» их не видно,
          // а подсказка обещает, что свои кнопки остаются (ревью 05.10).
          const own = JSON.stringify(CPX.pages.settings["mod.actions"]) !== JSON.stringify(CPX.settingsDefs.get("mod.actions").def);
          const keys = own ? resetKeys.filter((k) => k !== "mod.mode" && k !== "mod.classic") : resetKeys;
          await CPX.ext.call("settings.reset", { keys });
          const all = await CPX.ext.call("settings.getAll");
          Object.assign(CPX.pages.settings, all);
          resetNote = CPX.t("set.reset.done");
        } catch (e) {
          resetNote = CPX.t("pages.consentError") + " " + CPX.t("pages.errWhy", { why: whyOf(e) });
        }
        resetAsk = false;
        redraw();
      });
      no.addEventListener("click", () => {
        resetAsk = false;
        redraw();
      });
      btns.push(el("span", { class: "srow__ask", text: CPX.t("set.reset.sure") }), yes, no);
    }

    if (typeof CPX.pages.backupBlock === "function") parts.push(sectionEl(CPX.t("bk.sec"), [CPX.pages.backupBlock()], true));
    parts.push(
      sectionEl("set.sec.reset", [
        el("div", { class: "srow srow--static" }, [
          el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text: CPX.t("set.reset") }), el("span", { class: "srow__hint", text: resetNote || CPX.t("set.reset.hint") })]),
          el("span", { class: "srow__btns" }, btns),
        ]),
      ])
    );
    parts.push(
      sectionEl("set.sec.about", [
        el("div", { class: "srow srow--static" }, [
          el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text: "Ember" }), el("span", { class: "srow__hint", text: CPX.t("set.version", { v: CPX.version }) })]),
        ]),
      ])
    );
    void lang;
    return parts;
  }

  /* ── Поиск ───────────────────────────────────────────────────────────────── */

  // Особые блоки (своя разметка вместо строк формы) — по словам: в поиске ссылка «Открыть», иначе ползунок
  // и сроки мута поиском было не найти (ревью 05.10).
  const BLOCK_WORDS = {
    backup: ["экспорт", "импорт", "перенос настроек", "резервная копия", "export", "import", "move settings", "transfer settings", "backup", "restore settings"],
    mod: ["ползун", "мут", "тайм", "срок", "бан", "модер", "кнопк", "удал", "slider", "timeout", "ban", "moder", "button", "delete"],
    mentionSound: ["звук", "звон", "стекл", "файл", "sound", "chime", "file"],
    mentionWords: ["слов", "фраз", "упомин", "ник", "word", "phrase", "mention", "nick"],
  };
  /** open(id раздела) — перейти в раздел (сбросив поиск). */
  function searchResults(q, open) {
    const lang = CPX.i18n.lang;
    const nq = norm(q);
    const parts = [];
    for (const cat of CATS) {
      // Раздел со своей страницей (view) — только то, что он назвал в search: иначе поиск его пропускал целиком.
      const secs = cat.groups ? catSections(cat) : cat.search || [];
      if (!secs.length) continue;
      const catTitle = CPX.t("set.cat." + cat.id);
      for (const s of secs) {
        // Подпись группы — «Раздел · Группа»: короткие подписи («7TV») без неё были бы двусмысленны.
        const where = catTitle + (s.title ? " · " + CPX.t(s.title) : "");
        const rows = [];
        const words = (s.block && BLOCK_WORDS[s.block]) || [];
        if (open && nq.length >= 3 && words.some((w) => nq.includes(w) || w.includes(nq))) {
          const b = el("button", { class: "btn", type: "button", text: CPX.t("set.openBlock") });
          b.addEventListener("click", () => open(cat.id, s.block));
          rows.push(b);
        }
        for (const k of s.keys) {
          const d = CPX.settingsDefs.get(k);
          if (!shown(d) || (SHOW[k] && !SHOW[k](values))) continue; // скрытая у этого способа — не в выдачу
          if (!norm(txt(d.label, lang) + " " + txt(d.hint, lang) + " " + where).includes(nq)) continue;
          rows.push(settingRow(d));
        }
        if (rows.some(Boolean)) parts.push(sectionEl(where, rows, true));
      }
    }
    if (!parts.length) parts.push(el("div", { class: "set-empty" }, [CPX.glyph("search", 28), el("span", { text: CPX.t("set.nothing") })]));
    return parts;
  }

  /* ── Каркас ──────────────────────────────────────────────────────────────── */

  CPX.pages.add("options", async () => {
    // Во фрейме — по самому окну: адрес фрейма (и ?embed) выбирает тот, кто его вставил, — чужой
    // скрипт вставил бы без ?embed и получил согласие и выход одним щелчком (проверка 01.10).
    let framed = true;
    try {
      framed = window.top !== window;
    } catch (_) {
      /* чужое верхнее окно — тоже фрейм */
    }
    const embed = framed || new URLSearchParams(location.search).has("embed");
    document.body.classList.toggle("embed", embed);
    // Вкладка — своя оболочка с выбоинами; во фрейме оболочку даёт окно ядра на Twitch.
    if (!embed) CPX.pages.shell(document.querySelector(".set-shell"), "settings", document.querySelector(".set-shell__in"));
    values = CPX.pages.settings;
    const ver = document.getElementById("ver");
    if (ver) ver.textContent = CPX.t("pages.version", { v: CPX.version });

    const fromHash = () => {
      let h = "";
      try {
        h = decodeURIComponent((location.hash || "").slice(1)).replace(/^group-/, "");
      } catch (_) {
        return null; // испорченный адрес — раздел по умолчанию
      }
      return CATS.some((c) => c.id === h) ? h : null;
    };
    let current = fromHash() || "chat";
    let query = "";

    const nav = document.getElementById("set-cats");
    const main = document.getElementById("settings");
    const q = document.getElementById("set-q");
    q.placeholder = CPX.t("set.search");
    q.setAttribute("aria-label", CPX.t("set.search"));
    document.getElementById("set-q-icon").replaceChildren(icon("search", 14));
    const navVer = document.getElementById("set-ver");
    if (navVer) navVer.textContent = "v" + CPX.version;

    const btns = new Map();
    for (const cat of CATS) {
      const label = CPX.t("set.cat." + cat.id);
      const b = el("button", { class: "set-cat cpx-mz cpx-k1", type: "button", role: "tab", "aria-selected": "false", "aria-label": label }, [icon(cat.icon), el("span", { text: label })]);
      // Подпись раздела видна рядом — всплывающая не нужна; в узком окне (только значки, pages-20-settings.css)

      b.addEventListener("click", () => {
        query = "";
        q.value = "";
        show(cat.id);
        main.focus({ preventScroll: true });
      });
      btns.set(cat.id, b);
      nav.appendChild(b);
    }
    const narrowMq = window.matchMedia ? matchMedia("(max-width: 640px)") : null;
    function syncNavTips() {
      const narrow = !!(narrowMq && narrowMq.matches);
      for (const cat of CATS) {
        const b = btns.get(cat.id);
        if (narrow) b.dataset.pgTip = CPX.t("set.cat." + cat.id);
        else delete b.dataset.pgTip;
      }
    }
    syncNavTips();
    if (narrowMq && narrowMq.addEventListener) narrowMq.addEventListener("change", syncNavTips);

    function draw() {
      live = new Map();
      const cat = CATS.find((c) => c.id === current) || CATS[0];
      for (const [id, b] of btns) b.setAttribute("aria-selected", String(!query && id === cat.id));
      const parts = [];
      if (query) {
        const open = (id, block) => {
          const term = norm(query);
          query = "";
          q.value = "";
          show(id);
          if (block === "backup") {
            const row = main.querySelector(".bk");
            const imp = /импорт|import|restore/.test(term);
            const button = row && (imp && row.querySelector(".btn-ghost:not([hidden])") || row.querySelector("button:not([hidden])"));
            if (button) {
              row.scrollIntoView({ block: "center" });
              button.focus({ preventScroll: true });
            }
          }
        };
        parts.push(el("header", { class: "set-head" }, [el("h1", { text: CPX.t("set.search") })]), ...searchResults(query, open));
      } else {
        const h1 = el("h1", { text: CPX.t("set.cat." + cat.id) });
        parts.push(el("header", { class: "set-head" }, [h1, el("p", { text: CPX.t("set.desc." + cat.id) })]));
        if (cat.view === "general") parts.push(...renderGeneral(draw));
        else parts.push(...renderSettingsCat(cat));
      }
      setKids(main, parts);
      applyDeps();
    }

    function show(id) {
      current = id;
      try {
        history.replaceState(null, "", location.pathname + location.search + "#" + id);
      } catch (_) {
        /* без адреса — не страшно */
      }
      main.scrollTop = 0;
      draw();
      // Окну поверх Twitch — какой раздел открыт (после перезагрузки фрейма вернётся он же).
      if (embed) {
        try {
          window.parent.postMessage({ cpxPanel: "section", id }, "*");
        } catch (_) {
          /* окна-родителя нет */
        }
      }
    }

    q.addEventListener("input", () => {
      query = q.value.trim();
      draw();
    });
    window.addEventListener("hashchange", () => {
      const h = fromHash();
      if (h && h !== current) show(h);
    });
    // Окно поверх Twitch: открыть раздел по его просьбе (только от родителя); вид его чата (ширина строки,
    // шрифт, тема — для живого примера ползунка, 30_mod_editor.js); сообщить, что загрузились.
    if (embed) {
      window.addEventListener("message", (e) => {
        const d = e.data;
        if (e.source !== window.parent || !d || typeof d !== "object") return;
        if (d.cpxPanel === "look" && d.look && typeof d.look === "object") {
          CPX.pages.look = d.look;
          if (typeof d.look.light === "boolean") CPX.pages.setSiteLight(d.look.light);
          for (const fn of lookFns) CPX.safely("page:look", () => fn(d.look));
          return;
        }
        if (d.cpxPanel !== "show" || typeof d.id !== "string") return;
        if (CATS.some((c) => c.id === d.id) && d.id !== current) {
          query = "";
          q.value = "";
          show(d.id);
        }
      });
      try {
        window.parent.postMessage({ cpxPanel: "hello" }, "*");
      } catch (_) {
        /* окна-родителя нет */
      }
    }
    // Окно поверх Twitch: Esc закрывает его (сначала — очищает поиск).
    if (embed) {
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        if (q.value) {
          q.value = "";
          query = "";
          draw();
          return;
        }
        // Недописанное поле (число, срок мута) сохраняется по уходу из поля — уйти до закрытия окна:
        // браузер сразу пошлёт change, запись уйдёт в фон раньше, чем окно уберёт фрейм.
        const a = document.activeElement;
        if (a && a !== document.body && typeof a.blur === "function") a.blur();
        try {
          window.parent.postMessage({ cpxPanel: "close" }, "*");
        } catch (_) {
          /* окна-родителя нет */
        }
      });
    }

    // Настройку поменяли на Twitch (срок мута из ленты, галочка) или в другой вкладке — показать сразу.
    CPX.ext.on("settings.changed", (d) => {
      const ch = (d && d.changes) || {};
      Object.assign(values, ch);
      for (const k in ch) {
        const r = live.get(k);
        if (r) CPX.safely("page:sync", () => r.input.cpxSync(ch[k]));
      }
      applyDeps();
    });
    // Вход, PLUS, связь — перерисовать вид «Аккаунт», если он открыт.
    PG.renderers.add(() => {
      if (!query && current === "account") draw();
    });

    show(current);
    await PG.start();
  });
})();

if (CPX.dev) window.__CPX__ = CPX; // только для стенда проверки

document.addEventListener("DOMContentLoaded", () => CPX.pages.start());

// ── src/pages/30_mod_editor.js ──


(() => {
  CPX.i18n.add({
    ru: {
      "pages.mod.mode": "Способ модерации",
      "pages.mod.m.slider": "Ползунок",
      "pages.mod.m.sliderHint": "Тяните ручку у сообщения: чем дальше, тем строже",
      "pages.mod.m.buttons": "Кнопки",
      "pages.mod.m.buttonsHint": "Бан и мут со сроками у ника, плюс свои кнопки",
      "pages.mod.m.classic": "Классика",
      "pages.mod.m.classicHint": "Только свои кнопки",
      "pages.mod.noteSlider": "<b>Ползунок</b> — у каждого сообщения слева: тяните вправо — удалить, мут, бан; влево — разбан. Передумали — верните назад, нажмите Esc или уведите мышь вверх или вниз. <b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — включить или выключить ползунки.",
      "pages.mod.noteClassic": "<b>Классика</b> — ваши кнопки у каждого сообщения. <b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — кнопки у сообщений.",
      "pages.mod.try": "Попробуйте",
      "pages.mod.tryReset": "Сбросить пример",
      "pages.mod.tryHint": "Ширина, шрифт и тема — как в вашем чате. Здесь ничего никуда не отправляется.",
      "pages.mod.tryHintDef": "Ширина и шрифт — как в чате Twitch по умолчанию; откройте настройки из чата, и пример повторит ваш. Здесь ничего никуда не отправляется.",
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
      "pages.mod.stopsHint": "Ползунок останавливается на каждом сроке по порядку — от короткого к длинному. До 15 сроков, от 1 секунды до 14 дней.",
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
      "pages.mod.note": "<b>Меч</b> под полем ввода: щелчок — режим модератора Twitch, правый щелчок — кнопки у сообщений. <b>Мут</b>: щелчок — лента сроков, Shift+щелчок — прошлый срок ({last}), правый щелчок — 10 минут.",
      "pages.mod.buttons": "Свои кнопки",
      "pages.mod.buttonsHint": "Подстановки: {subs}. Команды /ban /timeout /unban /delete выполняет Ember, остальные уходят в чат Twitch.",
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
      "pages.mod.dursCardHint": "Кнопки мута в карточке пользователя, слева направо. Дни — до 14, недели — до 2 (предел Twitch).",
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
      "pages.mod.noteSlider": "<b>Slider</b> — on the left of every message: drag right — delete, timeout, ban; left — unban. Changed your mind — drag back, press Esc or move the mouse up or down. <b>Sword</b> under the chat input: click — Twitch mod view, right-click — turn the sliders on or off.",
      "pages.mod.noteClassic": "<b>Classic</b> — your buttons on every message. <b>Sword</b> under the chat input: click — Twitch mod view, right-click — message buttons.",
      "pages.mod.try": "Try it",
      "pages.mod.tryReset": "Reset example",
      "pages.mod.tryHint": "Width, font and theme match your chat. Nothing is sent anywhere from here.",
      "pages.mod.tryHintDef": "Width and font match the default Twitch chat; open settings from the chat and the example will match yours. Nothing is sent anywhere from here.",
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
      "pages.mod.stopsHint": "The slider stops at every duration in order — from the shortest to the longest. Up to 15, from 1 second to 14 days.",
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
      "pages.mod.note": "<b>Sword</b> under the chat input: click — Twitch mod view, right-click — message buttons. <b>Timeout</b>: click — duration strip, Shift+click — last duration ({last}), right-click — 10 minutes.",
      "pages.mod.buttons": "Custom buttons",
      "pages.mod.buttonsHint": "Placeholders: {subs}. /ban /timeout /unban /delete run in Ember, other commands go to Twitch chat.",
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
      "pages.mod.dursCardHint": "Timeout buttons in the user card, left to right. Days — up to 14, weeks — up to 2 (Twitch limit).",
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
  // «Мозаика»: созданные узлы сразу получают классы поверхностей по своему виду (10_ext.js: CPX.pages.mz).
  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  const PICK = ["trash", "eye", "warning", "shield", "pin", "message", "user", "clock", "ban", "check", "info", "link", "copy", "smile", "refresh", "history"];
  const SUBS = ["{user.name}", "{user.id}", "{msg.id}", "{msg.text}", "{channel.name}", "{channel.id}", "{my.name}"];
  const UNITS = ["s", "m", "h", "d", "w"];
  const PICK_COLS = 8;

  /* ── значки: копия ICONS из src/main/95_ui.js (20×20, линия 1.6) ──────────────────────── */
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
    trash: ["M3.8 5.6h12.4", "M8 5.6V3.8h4v1.8", "M5.4 5.6l.9 10.6h7.4l.9-10.6", "M8.3 8.6v4.8M10 8.6v4.8M11.7 8.6v4.8"],
    pin: ["M6.5 3.2h7", "M8 3.2v4.4L5.3 11.2h9.4L12 7.6V3.2", "M10 11.2v5.6"],
    sword: ["M16.5 3.5l-.7 3.3-6.9 6.9-2.6-2.6 6.9-6.9z", "M4.6 10.6l4.8 4.8", "M6.4 13.6l-2.9 2.9"],
    warning: ["M10 3.3l7.4 13H2.6z", "M10 8.2v3.6", "M10 14.1v.1"],
    info: [RING, "M10 9.2v4.6", "M10 6.4v.1"],
    copy: ["M7.2 7.2h8.3v9.3H7.2z", "M12.8 7.2V3.5H4.5v9.3h2.7"],
    smile: [RING, "M7 11.6c.8 1.3 1.8 1.9 3 1.9s2.2-.6 3-1.9", "M7.6 7.9v.3M12.4 7.9v.3"],
    user: ["M13 6.8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "M4.2 16.5c.7-2.8 3-4.3 5.8-4.3s5.1 1.5 5.8 4.3"],
    history: ["M3.6 10a6.4 6.4 0 1 0 1.9-4.5", "M3.4 3.8v3h3", "M10 6.6V10l2.4 1.5"],
    refresh: ["M16 10a6 6 0 1 1-1.8-4.3", "M16.2 3.6v3.5h-3.5"],
    eye: ["M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z", "M12.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z"],
    link: ["M8.6 11.4l2.8-2.8", "M9.3 6.3l1.2-1.2a3 3 0 0 1 4.3 4.3l-1.2 1.2", "M10.7 13.7l-1.2 1.2a3 3 0 0 1-4.3-4.3l1.2-1.2"],
    message: ["M4.2 4.2h11.6a1 1 0 0 1 1 1v7.6a1 1 0 0 1-1 1H9.2l-4 3v-3h-1a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1z"],
    sliders: ["M3.8 6h6.2M14.8 6h1.4M3.8 14h1.4M9.8 14h6.4", "M14.6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9.6 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"],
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

  /* ── правила: копия из src/main/80_mod_core.js ────────────────────────────────────────── */
  const UNIT_SEC = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
  /** Пара [единица, число] клиента или null: число 1–99, дни ≤ 14, недели ≤ 2. */
  function validPair(p) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const u = String(p[0]).toLowerCase();
    const n = Number(p[1]);
    if (!UNIT_SEC[u] || !Number.isInteger(n) || n < 1 || n > 99) return null;
    if ((u === "d" && n > 14) || (u === "w" && n > 2)) return null;
    return [u, n];
  }
  // Значки своих кнопок: наши имена и пути клиента qrc:/buttons/….
  const ICON_NAMES = ["trash", "eye", "warning", "shield", "pin", "message", "user", "clock", "ban", "check", "checkCircle", "info", "link", "copy", "smile", "refresh", "history", "sword", "sliders", "calendar"];
  const QRC = { visible: "eye", trashcan: "trash", ban: "ban", unban: "ban", mod: "shield", vip: "user", pin: "pin" };
  /** Как клиент (ModerationAction.cpp): тип команды и две строки подписи для кнопки без значка. */
  function parseAction(pattern) {
    const tm = /^[./]timeout.* (\d+)([mhdw]?)/.exec(pattern);
    if (tm) {
      const sec = Number(tm[1]) * (UNIT_SEC[tm[2]] || 1);
      let l1;
      let l2;
      if (sec < 60) (l1 = String(sec)), (l2 = "s");
      else if (sec < 3600) (l1 = String(Math.floor(sec / 60))), (l2 = "m");
      else if (sec < 86400) (l1 = String(Math.floor(sec / 3600))), (l2 = "h");
      else if (sec < 604800) (l1 = String(Math.floor(sec / 86400))), (l2 = "d");
      else (l1 = sec > 2 * 604800 ? ">2" : String(Math.floor(sec / 604800))), (l2 = "w");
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
  // Копия правила 80_mod_core.js liveReplaced: в «Кнопках» живые бан/мут заменяют только стандартные команды.
  const LIVE_RE = /^[./](?:ban\s+\{user\.name\}|timeout\s+\{user\.name\}\s+600s?)$/i;
  const liveReplaced = (n) => !!n && (n.type === "ban" || n.type === "timeout") && LIVE_RE.test(n.pattern);
  function durationWords(sec) {
    sec = Math.round(Number(sec) || 0);
    for (const u of ["w", "d", "h", "m"]) if (sec >= UNIT_SEC[u] && sec % UNIT_SEC[u] === 0) return t("pages.mod.w." + u, { n: sec / UNIT_SEC[u] });
    return t("pages.mod.w.s", { n: sec });
  }

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const def = (key) => CPX.settingsDefs.get(key).def;
  /** Разметка из доверенной строки перевода: только <b>…</b>, всё прочее — текстом. */
  function rich(text, cls) {
    const box = el("p", { class: cls });
    for (const part of String(text).split(/(<b>[^<]*<\/b>)/)) {
      const m = /^<b>([^<]*)<\/b>$/.exec(part);
      box.appendChild(m ? el("b", { text: m[1] }) : document.createTextNode(part));
    }
    return box;
  }

  /* ── вид чата для живого примера ползунка ──────────────────────────────────────────────── */
  // Присылает окно поверх Twitch (94_settings_panel.js chatLook → 20_pages.js CPX.pages.onLook); копия —
  // в localStorage страниц расширения, чтобы и вкладка настроек вне Twitch рисовала пример как ваш чат.
  // Данные приходят из окна Twitch — всё проверяем (числа в пределах, цвета — только вида #… / rgb() / hsl()).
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
  let lookSink = null; // пример последней отрисовки раздела
  CPX.pages.onLook((raw) => {
    if (raw && raw.known) {
      try {
        localStorage.setItem(LOOK_KEY, JSON.stringify(lookOf(raw)));
      } catch (_) {
        /* без памяти — пример вне Twitch будет обычного вида */
      }
    }
    if (lookSink) lookSink(raw);
  });

  CPX.pages.groupBlock("mod", () => {
    const S = CPX.pages.settings || {};
    const MODES = ["slider", "buttons", "classic"];
    const modeOf = (all) => (all["mod.classic"] ? "classic" : MODES.includes(all["mod.mode"]) ? all["mod.mode"] : "slider");
    let mode = modeOf(S);
    let classic = mode === "classic";
    let lastTimeout = CPX.safe.num(S["mod.lastTimeout"], 1, 1209600, 600) | 0;

    // Рабочие копии: в acts могут быть пустые строки (человек стёр команду) — в настройки они не
    // попадают, а строка не пропадает у него из-под курсора.
    let acts = [];
    let durs = [];
    let dirty = false;
    const inflight = { acts: 0, durs: 0, sl: 0, mode: 0 };
    const loadActs = (raw) => {
      acts = (Array.isArray(raw) ? raw : []).map(normAction).filter(Boolean).map((a) => ({ pattern: a.pattern, icon: a.icon }));
    };
    const loadDurs = (raw) => {
      const d = def("mod.timeouts");
      durs = [];
      for (let i = 0; i < 8; i++) durs.push(validPair(Array.isArray(raw) ? raw[i] : null) || d[i].slice());
    };
    loadActs(S["mod.actions"]);
    loadDurs(S["mod.timeouts"]);
    const cleanActs = () => acts.filter((a) => a.pattern.trim()).map((a) => ({ pattern: a.pattern.trim(), icon: a.icon || "" }));

    const status = () => el("p", { class: "error", role: "alert", hidden: true });
    const say = (box, text) => {
      box.textContent = text || "";
      box.hidden = !text;
    };
    const actErr = status(); // ошибки своих кнопок — под их списком
    const durErr = status(); // ошибки сроков — под сеткой сроков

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
    // Недописанная команда (печатал и закрыл вкладку, не уходя из поля) — дописать.
    window.addEventListener("pagehide", () => dirty && commitActs());

    /** «Вернуть» рядом с «По умолчанию»: сразу после сброса и до следующей правки (15 с). */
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
        // Фокус был на «Вернуть» — не теряем его вместе с исчезающей кнопкой.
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

    /* ── значок кнопки (превью = выбор значка) ───────────────────────────────── */
    // Как кнопка у сообщения (81_mod_buttons.js): https — картинка, имя — наш значок, без значка —
    // корзина/кирпич по команде, иначе две строки текста клиента («10» над «m»).
    function iconNode(a) {
      const n = normAction(a) || { type: "custom", line1: "", line2: "", icon: "" };
      if (n.icon && /^https:/.test(n.icon)) return el("img", { src: n.icon, alt: "" });
      if (n.icon) return icon(n.icon, 16);
      if (n.type === "delete") return icon("trash", 16);
      if (n.type === "ban") return icon("ban", 16);
      return el("span", { class: "mod-txt" }, [el("span", { text: n.line1 }), el("span", { text: n.line2 })]);
    }

    let picker = null; // открытый выбор значка: { box, close }
    function openPicker(a, wrap, prev, sync) {
      if (picker) {
        const again = picker.prev === prev; // второй щелчок по тому же значку — просто закрыть
        picker.close(false);
        if (again) return;
      }
      const cap = el("div", { class: "mod-icons__cap", "aria-hidden": "true" });
      const items = [];
      const opt = (id, label, kids, cls) => {
        const b = el("button", { type: "button", class: cls + " cpx-mz cpx-k1", role: "menuitemradio", "aria-checked": String((a.icon || "") === id), "aria-label": label, "data-pg-tip": label }, kids);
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
      const auto = opt("", t("pages.mod.iconAuto"), [el("span", { text: t("pages.mod.iconAuto") }), icon("check", 14)], "mod-icons__auto");
      const grid = el("div", { class: "mod-icons__grid", role: "group" }, PICK.map((n) => opt(n, t("pages.mod.ic." + n), [icon(n, 18)], "mod-icons__it")));
      // Всплывашка tip k2.
      const box = el("div", { class: "mod-icons cpx-mz cpx-k2 cpx-t-tip", role: "menu", "aria-label": t("pages.mod.icon") }, [auto, grid, cap]);
      const cur = items.find((b) => b.getAttribute("aria-checked") === "true");
      cap.textContent = cur ? cur.getAttribute("aria-label") : "";
      box.addEventListener("mouseleave", () => (cap.textContent = cur ? cur.getAttribute("aria-label") : ""));
      // Стрелки: влево/вправо — по одному, вверх/вниз — рядом сетки; «Авто» — над первым рядом.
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

    /* ── свои кнопки ─────────────────────────────────────────────────────────── */
    const list = el("div", { class: "mod-list", role: "list" });
    let rows = [];
    function actionRow(a, i) {
      const prev = el("button", { type: "button", class: "mod-prev cpx-mz cpx-mzb cpx-k1 cpx-t-field", title: t("pages.mod.icon"), "aria-label": t("pages.mod.iconOf", { n: i + 1 }), "aria-haspopup": "menu", "aria-expanded": "false" });
      const wrap = el("div", { class: "mod-pick" }, [prev]);
      const tag = el("span", { class: "mod-tag cpx-mz cpx-k1 cpx-t-raised", text: t("pages.mod.live"), title: t("pages.mod.liveTip") });
      const field = el("input", { type: "text", class: "mod-cmd", maxlength: 500, spellcheck: "false", autocomplete: "off", placeholder: t("pages.mod.ph"), "aria-label": t("pages.mod.cmd", { n: i + 1 }) });
      field.value = a.pattern;
      const row = el("div", { class: "mod-act", role: "listitem" });
      // Тип команды мог смениться (значок «авто», метка «живая») — меняется только эта строка,
      // список не перестраивается: Tab из поля не теряет фокус.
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

        const b = el("button", { type: "button", class: "ibtn cpx-mz cpx-mzb cpx-k1" + (cls ? " " + cls : ""), "aria-label": label }, [icon(name, 16)]);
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
        // Фокус — на ту же стрелку переехавшей строки (или на соседнюю, если та стала неактивной).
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
      // Поле — на обёртке-поверхности field k1 (у <input> псевдоэлементов нет).
      row.append(wrap, el("span", { class: "fld mod-cmdw cpx-mz cpx-k1 cpx-t-field" }, [field]), tag, el("span", { class: "mod-act__ctl" }, [up, down, del]));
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
    // Подстановки — отдельными метками: строка перевода без vars сохраняет «{subs}» как есть.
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

    /* ── сроки ленты мута ────────────────────────────────────────────────────── */
    const grid = el("div", { class: "mod-durs" });
    const bad = new Set(); // номера неверных полей: сообщение — про первое из них
    const showBad = () => say(durErr, bad.size ? t("pages.mod.bad", { n: Math.min(...bad) + 1 }) : "");
    function durCell(i) {
      const p = durs[i];
      const num = el("input", { class: "mod-dur__n", type: "number", min: "1", max: "99", step: "1", inputmode: "numeric", "aria-label": t("pages.mod.dur", { n: i + 1 }) });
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
      // Единица — переключатель из 5 (как радиокнопки: стрелки двигают выбор, Tab — одна остановка).
      const seg = el("div", { class: "seg", role: "radiogroup", "aria-label": t("pages.mod.unit", { n: i + 1 }) });
      const btns = UNITS.map((u) => {
        const b = el("button", { type: "button", role: "radio", class: "cpx-mz cpx-k1", title: t("pages.mod.ut." + u), "aria-label": t("pages.mod.ut." + u), text: t("pages.mod.u." + u) });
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
      return el("div", { class: "mod-dur" }, [el("span", { class: "mod-dur__cap", "aria-hidden": "true", text: String(i + 1) }), numw, seg]);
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
      if (same(before, d)) return renderDurs(); // вернуть неверно набранное поле к сохранённому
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
    // Те же сроки — у кнопок мута в карточке (86_card_view ladderPairs) при ЛЮБОМ способе: в «Ползунке» и
    // «Классике» блок называется по карточке (ревью 05.10: прежде его было не найти, а в карточке — иные сроки).
    const dursTitle = el("h3", { text: t("pages.mod.durs") });
    const dursHint = el("p", { class: "hint", text: t("pages.mod.dursHint") });
    const dursBox = el("div", { class: "sub mod-sec", id: "mod-timeouts" }, [dursTitle, grid, durErr, el("div", { class: "actions" }, [resetDurs, durUndo]), dursHint]);

    /* ── ползунок: сроки, удаление и бан, ход ────────────────────────────────── */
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
    // Плашка срока = кнопка «убрать» (как у тегов): щелчок — срок уходит, фокус — на соседнюю.
    function renderStops(focusAt) {
      stopBtns = sl.stops.map((secs, i) => {
        const label = t("pages.mod.stopRm", { d: MS.short(secs) });
        const b = el("button", { type: "button", class: "mod-stop cpx-mz cpx-k1 cpx-t-raised", "aria-label": label }, [el("span", { text: MS.short(secs) }), icon("close", 12)]);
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

    // Новый срок: число + единица (с, мин, ч, д) → «Добавить» или Enter.
    const AU = ["s", "m", "h", "d"];
    const AUK = { s: 1, m: 60, h: 3600, d: 86400 };
    const addN = el("input", { class: "mod-dur__n", type: "number", min: "1", max: "999", step: "1", inputmode: "numeric", placeholder: "15", "aria-label": t("pages.mod.stopN") });
    const addNw = el("span", { class: "fld mod-dur__w cpx-mz cpx-k1 cpx-t-field" }, [addN]);
    let addU = "m";
    const addUBtns = AU.map((u) => {
      const b = el("button", { type: "button", role: "radio", class: "cpx-mz cpx-k1", text: CPX.t("msl.u." + u) });
      b.addEventListener("click", () => pickAddU(u));
      return b;
    });
    const addSeg = el("div", { class: "seg seg--wide", role: "radiogroup", "aria-label": t("pages.mod.stopUnit") }, addUBtns);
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

    // Удаление в начале и бан в конце — тумблеры строками формы; ход — три сегмента.
    function switchRow(key, prop, label) {
      const id = "s-" + key.replace(/\./g, "-");
      const input = el("input", { type: "checkbox", class: "switch", id });
      input.checked = sl[prop];
      input.addEventListener("change", () => {
        sl[prop] = input.checked;
        commitSl({ [key]: input.checked });
      });
      const row = el("label", { class: "srow", for: id }, [
        el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text: t(label) }), el("span", { class: "srow__hint", text: t(label + "Hint") })]),
        input,
      ]);
      return { row, sync: () => (input.checked = sl[prop]) };
    }
    const delRow = switchRow("mod.sliderDel", "del", "pages.mod.slDel");
    const banRow = switchRow("mod.sliderBan", "ban", "pages.mod.slBan");
    const stepBtns = STEPS.map((k) => {
      const b = el("button", { type: "button", role: "radio", class: "cpx-mz cpx-k1", text: t("pages.mod.slStep." + k) });
      b.addEventListener("click", () => pickStep(k));
      return b;
    });
    const stepSeg = el("div", { class: "seg seg--wide", role: "radiogroup", "aria-label": t("pages.mod.slStep") }, stepBtns);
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
      el("span", { class: "srow__text" }, [el("span", { class: "srow__label", text: t("pages.mod.slStep") }), el("span", { class: "srow__hint", text: t("pages.mod.slStepHint") })]),
      stepSeg,
    ]);

    /* ── живой пример ползунка (см. шапку) ───────────────────────────────────── */
    let look = lookOf(storedLook());
    const pvList = CPX.el("div", { class: "mod-pv__list" });
    const pv = CPX.el("div", { class: "mod-pv" }, [pvList]);
    const tryHint = el("p", { class: "hint" });
    const tryReset = el("button", { type: "button", class: "linkbtn", text: t("pages.mod.tryReset"), hidden: true });
    tryReset.addEventListener("click", () => pvBuild());
    const tryBox = el("div", { class: "sub mod-sec mod-try", id: "mod-try" }, [el("div", { class: "mod-try__head" }, [el("h3", { text: t("pages.mod.try") }), tryReset]), pv, tryHint]);
    const dimDeleted = S["chat.deletedDim"] !== false;
    const SAMPLES = [
      ["mila_v", "var(--sample-pink)", "t1"],
      ["spam_bot_3000", "var(--sample-green)", "t2"],
      ["kotik_228", "var(--sample-blue)", "t3"],
      ["spam_bot_3000", "var(--sample-green)", "t4"],
    ];
    let pvCtxs = [];
    /** Строка — как src/main/41_list_line.js (buildMessage): .cpx-msg > .cpx-msg__in > .cpx-msg__main. */
    function pvLine(user, color, text, ts) {
      const mod = CPX.el("span", { class: "cpx-mod cpx-mod--sl" });
      const body = CPX.el("span", { class: "cpx-body", text });
      const name = CPX.el("span", { class: "cpx-name", style: { color } }, [CPX.el("span", { class: "cpx-name__dn", text: user.login })]);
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
        const ts = new Date(now - (SAMPLES.length - i) * 47000).toLocaleTimeString(CPX.i18n.lang, { hour: "2-digit", minute: "2-digit" });
        return pvLine(users.get(login), color, t("pages.mod.pv." + key), ts);
      });
      pvList.replaceChildren(...pvCtxs.map((c) => c.el.line));
      pvCtxs.forEach(pvHandle);
      tryReset.hidden = true;
    }
    const pvHandle = (c) => c.el.mod.replaceChildren(MS.handle({ banned: c.user.banned }));
    const pvPaintUser = (u) => pvCtxs.forEach((c) => c.user === u && pvHandle(c));
    /** Наказанная строка — как в чате (41_list_line.js deletedBody + 81_mod_buttons.js): тусклая, с пометкой. */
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
      } else body.append(CPX.el("span", { class: "cpx-del-detailed", text: c.text }), CPX.el("span", { class: "cpx-del-by", text: tag }));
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
          // Короткий мут истекает и здесь — ручка снова серая, как в чате.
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
    // Окно поверх Twitch прислало вид чата (может прийти и после отрисовки раздела).
    lookSink = (raw) => {
      look = lookOf(raw);
      applyLook();
    };

    /* ── способ модерации: плитки и пояснение ─────────────────────────────────── */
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
      rows.forEach((r) => r.sync()); // метки «живая кнопка» — только у «Кнопок»
    }
    const noteBox = el("div", { class: "mod-notew" });
    function paintNote() {
      const key = mode === "slider" ? "pages.mod.noteSlider" : mode === "classic" ? "pages.mod.noteClassic" : "pages.mod.note";
      noteBox.replaceChildren(rich(t(key, { last: durationWords(lastTimeout) }), "mod-note cpx-mz cpx-k1 cpx-t-well"));
    }
    const tail = el("div", { class: "mod-ed" });
    const sliderBox = el("div", { class: "mod-slider" }, [tryBox, stopsBox, el("div", { class: "mod-slopts" }, [delRow.row, banRow.row, stepRow])]);
    function paintTail() {
      const card = mode !== "buttons";
      dursTitle.textContent = t(card ? "pages.mod.dursCard" : "pages.mod.durs");
      dursHint.textContent = t(card ? "pages.mod.dursCardHint" : "pages.mod.dursHint");
      tail.replaceChildren(...(mode === "slider" ? [sliderBox, dursBox] : [actsBox, dursBox]));
    }
    paintTiles();
    paintNote();
    paintTail();

    /* ── правки из других мест ───────────────────────────────────────────────── */
    function external(ch) {
      if ("mod.mode" in ch || "mod.classic" in ch) {
        if ("mod.mode" in ch) modeRaw["mod.mode"] = ch["mod.mode"];
        if ("mod.classic" in ch) modeRaw["mod.classic"] = !!ch["mod.classic"];
        const m = modeOf(modeRaw);
        if (m !== mode) setMode(m); // метки «живая» — на месте, фокус остаётся где был
      }
      if (!inflight.sl) {
        const was = sl;
        sl = slFrom(Object.assign({ "mod.slider": was.stops, "mod.sliderDel": was.del, "mod.sliderBan": was.ban, "mod.sliderStep": was.step }, ch));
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
    // Фон засыпал: события, пришедшие за это время, могли потеряться — перечитать.
    CPX.ext.on("ext:reconnect", () =>
      CPX.ext
        .call("settings.getAll")
        .then((all) => CPX.safely("page:mod:sync", () => external(all)))
        .catch(() => {})
    );

    return { head: el("div", { class: "mod-head" }, [tiles, modeErr, noteBox]), tail };
  });
})();

// ── src/pages/33_mentions.js ──


(() => {
  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  const t = CPX.t;
  const fld = (kids) => el("span", { class: "fld cpx-mz cpx-k1 cpx-t-field" }, kids);
  const S = () => CPX.pages.settings || {};

  CPX.i18n.add({
    ru: {
      "ms.glass": "Звук: стёклышко",
      "ms.custom": "Звук: {name}",
      "ms.hint": "Общий для ника и своих слов. Свой — файл MP3, OGG или WAV до 5 секунд",
      "ms.play": "Прослушать",
      "ms.pick": "Свой звук…",
      "ms.reset": "Вернуть стёклышко",
      "ms.big": "Файл больше 512 КБ — выберите поменьше",
      "ms.long": "Звук длиннее 5 секунд — выберите покороче",
      "ms.bad": "Не получилось прочитать звук — нужен файл MP3, OGG или WAV",
      "ms.fail": "Не удалось сохранить звук — попробуйте ещё раз",
      "mw.hint": "Сообщение с любым из этих слов подсвечивается, как упоминание вас, — например, с другими вариантами вашего ника. Слово ищется целиком, большие и маленькие буквы не важны",
      "mw.ph": "Слово или фраза",
      "mw.add": "Добавить",
      "mw.sound": "Звук",
      "mw.soundTip": "Звенеть, когда в чате это слово",
      "mw.del": "Убрать слово",
      "mw.dup": "Такое слово уже есть",
      "mw.max": "Больше 100 слов добавить нельзя",
      "mw.empty": "Слов пока нет",
      "mc.hint": "Здесь звук упоминаний не играет — подсветка остаётся",
      "mc.ph": "Канал: ник или ссылка",
      "mc.del": "Убрать канал",
      "mc.empty": "Каналов пока нет",
      "mc.bad": "Это не похоже на канал Twitch",
      "mc.dup": "Этот канал уже в списке",
      "mc.max": "Больше 200 каналов добавить нельзя",
      "mi.hint": "Упоминания от этих людей — без звука и подсветки (и по нику, и по своим словам). Добавить — «⋮» в карточке человека → «Не уведомлять», или здесь по нику",
      "mi.ph": "Ник",
      "mi.back": "Уведомлять снова",
      "mi.empty": "Никого",
      "mi.bad": "Это не похоже на ник Twitch",
      "mi.dup": "Этот человек уже в списке",
      "mi.max": "Больше 500 человек добавить нельзя",
    },
    en: {
      "ms.glass": "Sound: glass chime",
      "ms.custom": "Sound: {name}",
      "ms.hint": "Shared by your name and your words. Your own — an MP3, OGG or WAV file up to 5 seconds",
      "ms.play": "Play",
      "ms.pick": "Your sound…",
      "ms.reset": "Back to the chime",
      "ms.big": "The file is over 512 KB — pick a smaller one",
      "ms.long": "The sound is longer than 5 seconds — pick a shorter one",
      "ms.bad": "Couldn’t read the sound — use an MP3, OGG or WAV file",
      "ms.fail": "Couldn’t save the sound — try again",
      "mw.hint": "A message with any of these words is highlighted like a mention of you — e.g. other spellings of your name. Whole words only, case doesn’t matter",
      "mw.ph": "Word or phrase",
      "mw.add": "Add",
      "mw.sound": "Sound",
      "mw.soundTip": "Chime when this word shows up in chat",
      "mw.del": "Remove the word",
      "mw.dup": "This word is already there",
      "mw.max": "You can’t add more than 100 words",
      "mw.empty": "No words yet",
      "mc.hint": "No mention sound in these channels — the highlight stays",
      "mc.ph": "Channel: name or link",
      "mc.del": "Remove the channel",
      "mc.empty": "No channels yet",
      "mc.bad": "This doesn't look like a Twitch channel",
      "mc.dup": "This channel is already on the list",
      "mc.max": "You can't add more than 200 channels",
      "mi.hint": "Mentions from these people come without sound or highlight (both your name and custom words). Add — «⋮» in their user card → «Don't notify», or here by name",
      "mi.ph": "Name",
      "mi.back": "Notify again",
      "mi.empty": "Nobody",
      "mi.bad": "This doesn't look like a Twitch name",
      "mi.dup": "This person is already on the list",
      "mi.max": "You can't add more than 500 people",
    },
  });

  /* ── Звук ─────────────────────────────────────────────────────────────────── */
  const MAX_BYTES = 512 * 1024;
  const MAX_SEC = 5;
  let sbox = null;
  CPX.pages.groupBlock("mentionSound", () => {
    if (sbox) {
      sbox.paint();
      return { tail: sbox };
    }
    let note = ""; // ключ перевода — итог последней попытки
    let busy = false;
    let cache = { key: "", buf: null }; // свой звук, уже прочитанный
    const label = el("span", { class: "srow__label" });
    const hint = el("span", { class: "srow__hint" });
    const play = el("button", { type: "button", class: "btn btn-ghost" }, [CPX.glyph("ppPlay", 14), el("span", { text: t("ms.play") })]);
    const pick = el("button", { type: "button", class: "btn btn-ghost", text: t("ms.pick") });
    const reset = el("button", { type: "button", class: "btn btn-ghost", text: t("ms.reset") });
    const file = el("input", { type: "file", accept: "audio/*" });
    file.hidden = true;
    sbox = el("div", { class: "msnd" }, [el("span", { class: "srow__text" }, [label, hint]), el("span", { class: "srow__btns" }, [play, pick, reset]), file]);

    const key = () => String(S()["chat.mentionSoundFile"] || "");
    sbox.paint = () => {
      const k = key();
      label.textContent = k ? t("ms.custom", { name: k.slice(k.indexOf("/") + 1) }) : t("ms.glass");
      hint.textContent = note ? t(note) : t("ms.hint");
      sbox.dataset.state = note ? "error" : "ok";
      reset.hidden = !k;
      pick.disabled = reset.disabled = busy;
    };
    const done = (n) => {
      note = n || "";
      busy = false;
      sbox.paint();
    };

    async function current() {
      const k = key();
      if (!k) return null;
      if (cache.key === k) return cache.buf;
      let buf = null;
      try {
        const r = await CPX.ext.call("sound.get");
        if (r && r.b64) buf = await CPX.sound.decode(CPX.sound.fromB64(r.b64));
      } catch (_) {
        /* не прочитался — стёклышко */
      }
      cache = { key: k, buf };
      return buf;
    }

    // Громкость — как в чате (46_list_mentions volume): доля ползунка в квадрате; 0 — тишина.
    const vol = () => {
      const v = Number(S()["chat.mentionVolume"]);
      const f = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : 1;
      return f * f;
    };
    play.addEventListener("click", async () => {
      CPX.sound.unlock(); // щелчок человека — звук можно открыть
      const buf = await current();
      if (buf) CPX.sound.play(buf, vol());
      else CPX.sound.glass(vol());
    });
    pick.addEventListener("click", () => {
      CPX.sound.unlock();
      file.click();
    });
    file.addEventListener("change", async () => {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      if (f.size > MAX_BYTES) return done("ms.big");
      busy = true;
      note = "";
      sbox.paint();
      let ab;
      let buf;
      try {
        ab = await f.arrayBuffer();
        buf = await CPX.sound.decode(ab);
      } catch (_) {
        return done("ms.bad");
      }
      if (!buf || !(buf.duration > 0)) return done("ms.bad");
      if (buf.duration > MAX_SEC + 0.05) return done("ms.long");
      let r = null;
      try {
        r = await CPX.ext.call("sound.set", { name: f.name, mime: f.type, b64: CPX.sound.toB64(ab) });
      } catch (_) {
        /* фон не ответил */
      }
      if (!r || !r.ok) return done(r && r.reason === "big" ? "ms.big" : "ms.fail");
      S()["chat.mentionSoundFile"] = r.key;
      cache = { key: r.key, buf };
      done("");
      CPX.sound.play(buf, vol());
    });
    reset.addEventListener("click", async () => {
      busy = true;
      sbox.paint();
      try {
        await CPX.ext.call("sound.clear");
        S()["chat.mentionSoundFile"] = "";
      } catch (_) {
        /* фон не ответил — как было */
      }
      done("");
    });

    // Правка из другой вкладки настроек (или общий сброс). Значение — из самого события: общий обработчик страницы мог
    // ещё не переписать его в CPX.pages.settings.
    CPX.ext.on("settings.changed", (d) => {
      if (!d || !d.changes || !("chat.mentionSoundFile" in d.changes)) return;
      S()["chat.mentionSoundFile"] = d.changes["chat.mentionSoundFile"];
      sbox.paint();
    });
    sbox.paint();
    return { tail: sbox };
  });

  /* ── Свои слова ──────────────────────────────────────────────────────────── */
  const MAX_WORDS = 100;
  const MAX_LEN = 100;
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, MAX_LEN);
  /** Список из настроек — только правильные пункты, без повторов. */
  function readWords() {
    const out = [];
    const seen = new Set();
    for (const x of Array.isArray(S()["chat.highlightWords"]) ? S()["chat.highlightWords"] : []) {
      const w = clean(x && x.w);
      if (!w || seen.has(w.toLowerCase())) continue;
      seen.add(w.toLowerCase());
      out.push({ w, s: !!(x && x.s) });
    }
    return out;
  }

  let wbox = null;
  CPX.pages.groupBlock("mentionWords", () => {
    if (wbox) {
      wbox.paint();
      return { head: wbox };
    }
    let words = readWords();
    let note = "";
    const addIn = el("input", { type: "text", maxlength: MAX_LEN, placeholder: t("mw.ph"), spellcheck: "false", "aria-label": t("mw.ph") });
    const addBtn = el("button", { type: "button", class: "btn btn-accent", text: t("mw.add") });
    const noteEl = el("span", { class: "srow__hint mw__note" });
    const list = el("div", { class: "mw__list" });
    wbox = el("div", { class: "mw" }, [el("span", { class: "srow__hint", text: t("mw.hint") }), el("div", { class: "mw__add" }, [fld([addIn]), addBtn]), noteEl, list]);

    function save() {
      S()["chat.highlightWords"] = words.map((x) => ({ w: x.w, s: x.s }));
      CPX.ext.call("settings.set", { changes: { "chat.highlightWords": S()["chat.highlightWords"] } }).catch(() => {});
    }
    const dup = (w, skip) => words.some((x) => x !== skip && x.w.toLowerCase() === w.toLowerCase());

    function row(item) {
      const input = el("input", { type: "text", maxlength: MAX_LEN, spellcheck: "false", "aria-label": t("mw.ph") });
      input.value = item.w;
      input.addEventListener("change", () => {
        const w = clean(input.value);
        note = "";
        if (!w) words = words.filter((x) => x !== item);
        else if (dup(w, item)) note = "mw.dup";
        else item.w = w;
        save();
        paint(true);
      });
      const snd = el("input", { type: "checkbox", class: "switch", "aria-label": t("mw.soundTip") });
      snd.checked = item.s;
      snd.addEventListener("change", () => {
        item.s = snd.checked;
        save();
      });
      const del = el("button", { type: "button", class: "btn btn-ghost mw__del", "aria-label": t("mw.del"), "data-pg-tip": t("mw.del") }, [CPX.glyph("close", 14)]);
      del.addEventListener("click", () => {
        words = words.filter((x) => x !== item);
        note = "";
        save();
        paint(true);
      });
      return el("div", { class: "mw__row" }, [fld([input]), el("label", { class: "mw__snd", "data-pg-tip": t("mw.soundTip") }, [snd, el("span", { text: t("mw.sound") })]), del]);
    }

    /** force — перерисовать и при фокусе в списке (своя правка); иначе (правка извне) — не мешать набору. */
    function paint(force) {
      noteEl.textContent = note ? t(note) : "";
      noteEl.hidden = !note;
      if (!force && list.contains(document.activeElement)) return;
      list.replaceChildren(...(words.length ? words.map(row) : [el("span", { class: "srow__hint mw__empty", text: t("mw.empty") })]));
    }
    wbox.paint = () => paint(false);

    function add() {
      const w = clean(addIn.value);
      note = "";
      if (!w) return paint(false);
      if (dup(w)) note = "mw.dup";
      else if (words.length >= MAX_WORDS) note = "mw.max";
      else {
        words.push({ w, s: S()["chat.mentionSound"] === true });
        addIn.value = "";
        save();
      }
      paint(true);
      addIn.focus();
    }
    addBtn.addEventListener("click", add);
    addIn.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        add();
      }
    });

    CPX.ext.on("settings.changed", (d) => {
      if (!d || !d.changes || !("chat.highlightWords" in d.changes)) return;
      S()["chat.highlightWords"] = d.changes["chat.highlightWords"];
      words = readWords();
      paint(false);
    });
    paint(true);
    return { head: wbox };
  });


  const LOGIN_RE = /^[a-z0-9_]{1,25}$/;
  /** «Ник», «@ник», «twitch.tv/ник», полная ссылка → логин | "". */
  function loginOf(v) {
    let s = String(v || "").trim().replace(/^@/, "");
    const m = /(?:^|\/\/)(?:www\.|m\.)?twitch\.tv\/(?:popout\/)?([A-Za-z0-9_]{1,25})/i.exec(s);
    if (m) s = m[1];
    s = s.toLowerCase();
    return LOGIN_RE.test(s) ? s : "";
  }
  /** Общий вид списка: подсказка, поле + «Добавить», заметка, строки. o: {key, ph, hint, empty, max, read, write, row, bad, dup, maxNote} */
  function listBlock(o) {
    let box = null;
    return () => {
      if (box) {
        box.paint();
        return { head: box };
      }
      let items = o.read();
      let note = "";
      const addIn = el("input", { type: "text", maxlength: 120, placeholder: t(o.ph), spellcheck: "false", "aria-label": t(o.ph) });
      const addBtn = el("button", { type: "button", class: "btn btn-accent", text: t("mw.add") });
      const noteEl = el("span", { class: "srow__hint mw__note" });
      const list = el("div", { class: "mw__list" });
      box = el("div", { class: "mw" }, [el("span", { class: "srow__hint", text: t(o.hint) }), el("div", { class: "mw__add" }, [fld([addIn]), addBtn]), noteEl, list]);
      const save = () => {
        S()[o.key] = o.write(items);
        CPX.ext.call("settings.set", { changes: { [o.key]: S()[o.key] } }).catch(() => {});
      };
      const remove = (it) => {
        items = items.filter((x) => x !== it);
        note = "";
        save();
        paint(true);
      };
      function paint(force) {
        noteEl.textContent = note ? t(note) : "";
        noteEl.hidden = !note;
        if (!force && list.contains(document.activeElement)) return;
        list.replaceChildren(...(items.length ? items.map((it) => o.row(it, () => remove(it))) : [el("span", { class: "srow__hint mw__empty", text: t(o.empty) })]));
      }
      box.paint = () => paint(false);
      function add() {
        const login = loginOf(addIn.value);
        note = "";
        if (!addIn.value.trim()) return paint(false);
        if (!login) note = o.bad;
        else if (items.some((x) => o.login(x) === login)) note = o.dup;
        else if (items.length >= o.max) note = o.maxNote;
        else {
          items.push(o.make(login));
          addIn.value = "";
          save();
        }
        paint(true);
        addIn.focus();
      }
      addBtn.addEventListener("click", add);
      addIn.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          add();
        }
      });
      CPX.ext.on("settings.changed", (d) => {
        if (!d || !d.changes || !(o.key in d.changes)) return;
        S()[o.key] = d.changes[o.key];
        items = o.read();
        paint(false);
      });
      paint(true);
      return { head: box };
    };
  }

  CPX.pages.groupBlock(
    "mentionMute",
    listBlock({
      key: "chat.mentionMuteChannels",
      ph: "mc.ph",
      hint: "mc.hint",
      empty: "mc.empty",
      bad: "mc.bad",
      dup: "mc.dup",
      maxNote: "mc.max",
      max: 200,
      login: (x) => x,
      make: (login) => login,
      read: () => [...new Set((Array.isArray(S()["chat.mentionMuteChannels"]) ? S()["chat.mentionMuteChannels"] : []).map(loginOf).filter(Boolean))],
      write: (items) => items.slice(),
      row: (login, del) => {
        const x = el("button", { type: "button", class: "btn btn-ghost mw__del", "aria-label": t("mc.del"), "data-pg-tip": t("mc.del") }, [CPX.glyph("close", 14)]);
        x.addEventListener("click", del);
        return el("div", { class: "mw__row mw__row--login" }, [el("span", { class: "mw__login", text: login }), x]);
      },
    })
  );

  CPX.pages.groupBlock(
    "mentionIgnore",
    listBlock({
      key: "chat.mentionIgnoreUsers",
      ph: "mi.ph",
      hint: "mi.hint",
      empty: "mi.empty",
      bad: "mi.bad",
      dup: "mi.dup",
      maxNote: "mi.max",
      max: 500,
      login: (x) => x.login,
      make: (login) => ({ id: "", login }),
      read: () => {
        const out = [];
        const seen = new Set();
        for (const x of Array.isArray(S()["chat.mentionIgnoreUsers"]) ? S()["chat.mentionIgnoreUsers"] : []) {
          const login = loginOf(x && x.login);
          const id = /^\d{1,20}$/.test(String((x && x.id) || "")) ? String(x.id) : "";
          if ((!login && !id) || seen.has(login || id)) continue;
          seen.add(login || id);
          out.push({ id, login });
        }
        return out;
      },
      write: (items) => items.map((x) => ({ id: x.id, login: x.login })),
      row: (x, del) => {
        const back = el("button", { type: "button", class: "btn btn-ghost", text: t("mi.back") });
        back.addEventListener("click", del);
        return el("div", { class: "mw__row mw__row--login" }, [el("span", { class: "mw__login", text: x.login || "#" + x.id }), back]);
      },
    })
  );
})();

// ── src/pages/34_backup.js ──


(() => {
  const el = (...a) => CPX.pages.mz(CPX.el(...a));
  const t = CPX.t;
  const MAX_BYTES = 1024 * 1024;
  const NO_EXPORT = new Set(["general.consent", "card.otherRoles", "chat.mentionSoundFile", "dev.mirrorBase", "polls.history", "input.menuRecent", "input.emojiRecent"]);

  // «1 настройка», «3 настройки», «7 настроек»
  const ruN = (n) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? "настройка" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "настройки" : "настроек");
  const enN = (n) => n + (n === 1 ? " setting" : " settings");
  const NOTE_KEY = "cpx-bk-done"; // итог импорта на время перезагрузки страницы
  CPX.i18n.add({
    ru: {
      "bk.sec": "Перенос настроек",
      "bk.label": "Экспорт и импорт",
      "bk.hint": "Сохраните настройки в JSON или загрузите их из файла. Свой звук упоминаний и доступ к другим ролям нужно выбрать заново.",
      "bk.export": "Экспорт",
      "bk.import": "Импорт…",
      "bk.saved": ({ n }) => "Сохранено в файл: " + ruN(n),
      "bk.ask": ({ n }) => "Найдено в файле: " + ruN(n) + ". Заменить текущие?",
      "bk.yes": "Да, применить",
      "bk.no": "Отмена",
      "bk.done": ({ n }) => "Готово: изменено — " + ruN(n),
      "bk.same": "Готово: настройки уже такие же, как в файле",
      "bk.skipped": "пропущено {n}",
      "bk.perm": "связь с программой Ember включите вручную",
      "bk.big": "Файл больше 1 МБ — это не файл настроек Ember",
      "bk.bad": "Это не файл настроек Ember",
      "bk.empty": "В файле нет настроек, которые можно применить",
      "bk.fail": "Не получилось — попробуйте ещё раз",
    },
    en: {
      "bk.sec": "Move settings",
      "bk.label": "Export and import",
      "bk.hint": "Save settings to JSON or load a backup. Select your mention sound and enable other roles again after import.",
      "bk.export": "Export",
      "bk.import": "Import…",
      "bk.saved": ({ n }) => "Saved to a file: " + enN(n),
      "bk.ask": ({ n }) => "Found in the file: " + enN(n) + ". Replace the current ones?",
      "bk.yes": "Yes, apply",
      "bk.no": "Cancel",
      "bk.done": ({ n }) => "Done: " + enN(n) + " changed",
      "bk.same": "Done: settings already match the file",
      "bk.skipped": "{n} skipped",
      "bk.perm": "turn on the Ember app link manually",
      "bk.big": "The file is over 1 MB — not a Ember settings file",
      "bk.bad": "Not a Ember settings file",
      "bk.empty": "The file has no settings that can be applied",
      "bk.fail": "Didn't work — try again",
    },
  });

  /** Значение того же вида, что у описания настройки (до общего приведения). */
  function sameKind(d, v) {
    switch (d.type) {
      case "bool":
        return typeof v === "boolean";
      case "int":
      case "range":
        return typeof v === "number" && Number.isFinite(v);
      case "select":
        return d.options.some((o) => o.v === v);
      case "color":
        return typeof v === "string" && !!CPX.safe.hex(v);
      case "text":
        return typeof v === "string";
      case "list":
        return Array.isArray(v);
      default:
        return false;
    }
  }

  /** Итог импорта: {m — изменено, skipped, perm}. */
  const doneText = (r) => {
    const tail = [r.skipped ? t("bk.skipped", { n: r.skipped }) : "", r.perm ? t("bk.perm") : ""].filter(Boolean).join(", ");
    return (r.m ? t("bk.done", { n: r.m }) : t("bk.same")) + (tail ? " (" + tail + ")" : "");
  };

  let box = null;
  CPX.pages.backupBlock = () => {
    if (box) {
      box.paint();
      return box;
    }
    let note = "";
    let noteBad = false;
    try {
      const r = JSON.parse(sessionStorage.getItem(NOTE_KEY) || "null");
      sessionStorage.removeItem(NOTE_KEY);
      if (r && typeof r === "object") note = doneText(r);
    } catch (_) {
      /* хранилище недоступно — без итога */
    }
    let pending = null; // {changes, n, skipped, perm} — ждёт подтверждения
    const label = el("span", { class: "srow__label", text: t("bk.label") });
    const hint = el("span", { class: "srow__hint" });
    const exp = el("button", { type: "button", class: "btn", text: t("bk.export") });
    const imp = el("button", { type: "button", class: "btn btn-ghost", text: t("bk.import") });
    const ask = el("span", { class: "srow__ask" });
    const yes = el("button", { type: "button", class: "btn btn-accent", text: t("bk.yes") });
    const no = el("button", { type: "button", class: "btn btn-ghost", text: t("bk.no") });
    const file = el("input", { type: "file", accept: "application/json,.json" });
    file.hidden = true;
    box = el("div", { class: "srow srow--static bk" }, [el("span", { class: "srow__text" }, [label, hint]), el("span", { class: "srow__btns" }, [exp, imp, ask, yes, no]), file]);

    box.paint = () => {
      hint.textContent = note || t("bk.hint");
      box.dataset.state = noteBad ? "error" : "ok";
      const asking = !!pending;
      exp.hidden = imp.hidden = asking;
      ask.hidden = yes.hidden = no.hidden = !asking;
      if (asking) ask.textContent = t("bk.ask", { n: pending.n });
    };
    const say = (text, bad) => {
      note = text;
      noteBad = !!bad;
      box.paint();
    };

    exp.addEventListener("click", async () => {
      exp.disabled = true;
      try {
        const all = Object.assign(CPX.settingsDefaults(), await CPX.ext.call("settings.getAll"));
        const settings = {};
        for (const k of Object.keys(all).sort()) if (CPX.settingsDefs.has(k) && !NO_EXPORT.has(k)) settings[k] = all[k];
        const data = { app: "Ember", type: "settings", version: CPX.version, exported: new Date().toISOString(), settings };
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        const d = new Date();
        const p2 = (x) => String(x).padStart(2, "0");
        a.download = "ember-settings-" + d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + ".json"; // местная дата
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        say(t("bk.saved", { n: Object.keys(settings).length }));
      } catch (_) {
        say(t("bk.fail"), true);
      }
      exp.disabled = false;
    });

    imp.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      if (f.size > MAX_BYTES) return say(t("bk.big"), true);
      let data = null;
      try {
        data = JSON.parse(await f.text());
      } catch (_) {
        /* не JSON */
      }
      const src = data && data.app === "Ember" && data.settings && typeof data.settings === "object" && !Array.isArray(data.settings) ? data.settings : null;
      if (!src) return say(t("bk.bad"), true);
      const changes = {};
      let skipped = 0;
      let perm = false;
      for (const k of Object.keys(src)) {
        const d = CPX.settingsDefs.get(k);
        const v = src[k];
        if (!d || NO_EXPORT.has(k) || !sameKind(d, v)) {
          skipped++;
          continue;
        }
        if (d.permission && v) {
          skipped++;
          perm = true;
          continue;
        }
        const c = CPX.settingsCoerce(k, v);
        if (c === undefined) {
          skipped++;
          continue;
        }
        changes[k] = c;
      }
      const n = Object.keys(changes).length;
      if (!n) return say(t("bk.empty"), true);
      note = "";
      noteBad = false;
      pending = { changes, n, skipped, perm };
      box.paint();
    });

    no.addEventListener("click", () => {
      pending = null;
      box.paint();
    });
    yes.addEventListener("click", async () => {
      const p = pending;
      if (!p) return;
      yes.disabled = true;
      const lang0 = CPX.pages.settings && CPX.pages.settings["general.lang"];
      try {
        const applied = (await CPX.ext.call("settings.set", { changes: p.changes })) || {};
        Object.assign(CPX.pages.settings, await CPX.ext.call("settings.getAll"));
        const r = { m: Object.keys(applied).length, skipped: p.skipped, perm: p.perm };
        pending = null;
        say(doneText(r));
        if (CPX.pages.settings["general.lang"] !== lang0) {
          // Перезагрузка стёрла бы итог (ревью 16.10) — пусть страница на новом языке покажет его снова.
          try {
            sessionStorage.setItem(NOTE_KEY, JSON.stringify(r));
          } catch (_) {
            /* без итога */
          }
          location.reload();
        }
      } catch (_) {
        pending = null;
        say(t("bk.fail"), true);
      }
      yes.disabled = false;
    });

    box.paint();
    return box;
  };
})();
})();
