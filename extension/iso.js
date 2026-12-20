/* Ember */
(() => {
"use strict";
const CPX = Object.create(null);
// ── src/common/00_core.js ──


CPX.version = "0.0.1";
CPX.world = "iso";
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

// ── src/iso/00_gate.js ──


if (CPX.offPage(location)) return;

// ── src/iso/10_bridge.js ──


(() => {
  const log = CPX.log("iso-bridge");
  const HANDSHAKE_WINDOW_MS = 15000;
  const bornAt = Date.now();
  let pagePort = null;
  let bgPort = null;
  let bgUp = false;
  let dead = false;
  let retry = 0;
  let retryTimer = 0;
  const inflight = new Map(); // id запроса → true (чтобы ответить ошибкой при обрыве)

  function toPage(msg) {
    if (pagePort) pagePort.postMessage(msg);
  }

  function evt(e, d) {
    toPage({ t: "evt", e, d });
  }

  function runtimeAlive() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function markDead() {
    if (dead) return;
    dead = true;
    bgUp = false;
    evt("bridge:dead", {});
    log.warn("расширение перезапущено — связь с фоном потеряна до обновления страницы");
  }

  function failInflight(code) {
    for (const id of inflight.keys()) toPage({ t: "res", id, ok: false, e: "фон недоступен", code });
    inflight.clear();
  }

  function connectBg() {
    clearTimeout(retryTimer);
    retryTimer = 0;
    if (dead) return;
    if (!runtimeAlive()) return markDead();
    let port;
    try {
      port = chrome.runtime.connect({ name: "cpx-tab" });
    } catch (e) {
      if (!runtimeAlive() || /context invalidated/i.test(String(e && e.message))) return markDead();
      scheduleReconnect();
      return;
    }
    bgPort = port;
    port.onMessage.addListener((m) => {
      if (bgPort !== port) return; // порт уже заменён (resetBg)
      if (!m || typeof m !== "object") return;
      if (m.t === "res") inflight.delete(m.id);
      if (m.t === "hello") {
        const wasDown = !bgUp;
        bgUp = true;
        retry = 0;
        if (wasDown) evt("bridge:bg", { up: true });
        return;
      }
      if (m.t === "keep") {
        // «Ты тут?» фона — ответ сразу: входящее сообщение продлевает жизнь фона (Firefox), а свой пульс вкладки
        // по таймеру браузер в фоновой вкладке может задержать.
        try {
          port.postMessage({ t: "ping" });
        } catch (_) {
          /* порт умер — разберётся onDisconnect / resetBg */
        }
        return;
      }
      toPage(m);
    });
    port.onDisconnect.addListener(() => {
      // lastError читаем, чтобы Chrome не ругался «Unchecked runtime.lastError».
      void chrome.runtime.lastError;
      if (bgPort !== port) return; // запоздалое событие заменённого порта
      bgPort = null;
      if (bgUp) {
        bgUp = false;
        evt("bridge:bg", { up: false });
      }
      failInflight("bg-down");
      if (!runtimeAlive()) return markDead();
      scheduleReconnect();
    });
  }

  /** Связь с фоном оборвалась без onDisconnect — сбросить порт и подключиться заново сразу. */
  function resetBg(why) {
    if (dead) return;
    const old = bgPort;
    bgPort = null;
    if (old) {
      try {
        old.disconnect();
      } catch (_) {
        /* уже закрыт */
      }
    }
    if (bgUp) {
      bgUp = false;
      evt("bridge:bg", { up: false });
    }
    failInflight("bg-down");
    if (!runtimeAlive()) return markDead();
    log.debug("связь с фоном заново:", why);
    retry = 0;
    connectBg();
  }

  function scheduleReconnect() {
    const delay = Math.min(5000, 200 * Math.pow(2, retry++));
    retryTimer = setTimeout(connectBg, delay);
  }

  function handleIso(m) {
    switch (m.m) {
      case "iso.ping":
        // Мир страницы проверяет, жив ли этот мост (Firefox молча уничтожает старый ISOLATED).
        return true;
      case "iso.url":
        return chrome.runtime.getURL(String((m.p && m.p.path) || ""));
      case "iso.getText": {
        // Текст ресурса расширения (например, ui.css для Shadow DOM).
        const url = chrome.runtime.getURL(String((m.p && m.p.path) || ""));
        return fetch(url).then((r) => r.text());
      }
      default: {
        const fn = isoMethods.get(m.m);
        if (fn) return fn((m.p && typeof m.p === "object" && m.p) || {});
        throw new Error("неизвестный метод моста: " + m.m);
      }
    }
  }
  const isoMethods = new Map(); // "iso.<имя>" → fn — методы других файлов ISOLATED-мира (CPX.iso.method)
  CPX.iso = { method: (name, fn) => isoMethods.set(name, fn), emit: (e, d) => evt(e, d) };

  function onPageMessage(e) {
    const m = e.data;
    if (!m || typeof m !== "object" || m.t !== "req" || typeof m.m !== "string") return;
    if (m.m.startsWith("iso.")) {
      Promise.resolve()
        .then(() => handleIso(m))
        .then(
          (r) => toPage({ t: "res", id: m.id, ok: true, r }),
          (err) => toPage({ t: "res", id: m.id, ok: false, e: String(err && err.message) })
        );
      return;
    }
    if (dead) return toPage({ t: "res", id: m.id, ok: false, e: "расширение перезапущено", code: "dead" });
    if (!bgPort) {
      // Фон просыпается — подождём его, но не вечно (страница сама решит, повторять ли).
      connectBg();
      if (!bgPort) return toPage({ t: "res", id: m.id, ok: false, e: "фон недоступен", code: "bg-down" });
    }
    inflight.set(m.id, true);
    try {
      bgPort.postMessage({ t: "req", id: m.id, m: m.m, p: m.p });
    } catch (e) {
      // Порт умер — сброс связи (ответит и этому запросу); иначе (данные не переложить, BigInt и т.п.)
      // отказ ОДНОМУ запросу: чужой скрипт не должен уметь рвать связь всем (проверка 01.10).
      if (/disconnect|closed|invalidated/i.test(String(e && e.message))) resetBg("send");
      else {
        inflight.delete(m.id);
        toPage({ t: "res", id: m.id, ok: false, e: "запрос не передать", code: "bad" });
      }
    }
  }

  const BUILD = "d231dde88ba6";
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.cpxBridge !== "hello" || d.b !== BUILD) return;
    if (pagePort) return;
    if (Date.now() - bornAt > HANDSHAKE_WINDOW_MS) {
      log.warn("позднее рукопожатие отклонено");
      return;
    }
    const ch = new MessageChannel();
    pagePort = ch.port1;
    pagePort.onmessage = onPageMessage;
    window.postMessage({ cpxBridge: "port", b: BUILD, bgUp }, "*", [ch.port2]);
  });

  // Если наш MAIN-скрипт успел послать рукопожатие раньше, чем мы начали слушать, —
  // попросим повторить.
  window.postMessage({ cpxBridge: "iso-ready", b: BUILD }, "*");

  connectBg();

  // Пульс: пока вкладка открыта, фон не засыпает (Chrome 114+: сообщение по порту
  // продлевает жизнь service worker).
  setInterval(() => {
    if (bgPort) {
      try {
        bgPort.postMessage({ t: "ping" });
      } catch (_) {
        resetBg("ping");
      }
    } else if (!dead && !retryTimer) {
      connectBg();
    }
  }, 25000);

  // Вернулись «Назад» из кэша вперёд-назад или вкладку разморозили — порт мог умереть молча.
  window.addEventListener("pageshow", (e) => e.persisted && resetBg("bfcache"));
  document.addEventListener("resume", () => resetBg("resume"));

  CPX.diag.add("iso", () => ({ page: !!pagePort, bgUp, dead }));
})();

// ── src/iso/12_theme.js ──
/* Тема для отдельных страниц расширения. Из документа берём только один флаг,
 * не передаём его на сервер и не включаем в экспорт настроек. Фреймы и скрытые
 * вкладки не должны перебить выбор на открытой странице Twitch. */
(() => {
  if (window !== window.top || location.hostname !== "www.twitch.tv") return;
  let last;
  let timer;
  function sync() {
    if (document.hidden || !chrome.runtime?.id) return;
    const cls = document.documentElement.classList;
    const light = cls.contains("tw-root--theme-light");
    if (light === last || (!light && !cls.contains("tw-root--theme-dark"))) return;
    last = light;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.hidden || !chrome.runtime?.id) return;
      // В Chromium хранилище закрыто для контент-скриптов. Передаём один флаг фону.
      chrome.runtime.sendMessage({ cpxSiteLight: light }).catch(() => {});
    }, 120);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) last = undefined;
    else sync();
  });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  sync();
})();

})();
