export default function pagesMentions(CPX) {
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
      "mw.hint":
        "Сообщение с любым из этих слов подсвечивается, как упоминание вас, — например, с другими вариантами вашего ника. Слово ищется целиком, большие и маленькие буквы не важны",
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
      "mi.hint":
        "Упоминания от этих людей — без звука и подсветки (и по нику, и по своим словам). Добавить — «⋮» в карточке человека → «Не уведомлять», или здесь по нику",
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
      "mw.hint":
        "A message with any of these words is highlighted like a mention of you — e.g. other spellings of your name. Whole words only, case doesn’t matter",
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
      "mi.hint":
        "Mentions from these people come without sound or highlight (both your name and custom words). Add — «⋮» in their user card → «Don't notify», or here by name",
      "mi.ph": "Name",
      "mi.back": "Notify again",
      "mi.empty": "Nobody",
      "mi.bad": "This doesn't look like a Twitch name",
      "mi.dup": "This person is already on the list",
      "mi.max": "You can't add more than 500 people",
    },
  });

  const MAX_BYTES = 512 * 1024;
  const MAX_SEC = 5;
  let sbox = null;
  CPX.pages.groupBlock("mentionSound", () => {
    if (sbox) {
      sbox.paint();
      return { tail: sbox };
    }
    let note = "";
    let busy = false;
    let cache = { key: "", buf: null };
    const label = el("span", { class: "srow__label" });
    const hint = el("span", { class: "srow__hint" });
    const play = el("button", { type: "button", class: "btn btn-ghost" }, [
      CPX.glyph("ppPlay", 14),
      el("span", { text: t("ms.play") }),
    ]);
    const pick = el("button", { type: "button", class: "btn btn-ghost", text: t("ms.pick") });
    const reset = el("button", { type: "button", class: "btn btn-ghost", text: t("ms.reset") });
    const file = el("input", { type: "file", accept: "audio/*" });
    file.hidden = true;
    sbox = el("div", { class: "msnd" }, [
      el("span", { class: "srow__text" }, [label, hint]),
      el("span", { class: "srow__btns" }, [play, pick, reset]),
      file,
    ]);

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
      } catch (_) {}
      cache = { key: k, buf };
      return buf;
    }

    const vol = () => {
      const v = Number(S()["chat.mentionVolume"]);
      const f = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : 1;
      return f * f;
    };
    play.addEventListener("click", async () => {
      CPX.sound.unlock();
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
      } catch (_) {}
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
      } catch (_) {}
      done("");
    });

    CPX.ext.on("settings.changed", (d) => {
      if (!d || !d.changes || !("chat.mentionSoundFile" in d.changes)) return;
      S()["chat.mentionSoundFile"] = d.changes["chat.mentionSoundFile"];
      sbox.paint();
    });
    sbox.paint();
    return { tail: sbox };
  });

  const MAX_WORDS = 100;
  const MAX_LEN = 100;
  const clean = (s) =>
    String(s || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_LEN);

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
    const addIn = el("input", {
      type: "text",
      maxlength: MAX_LEN,
      placeholder: t("mw.ph"),
      spellcheck: "false",
      "aria-label": t("mw.ph"),
    });
    const addBtn = el("button", { type: "button", class: "btn btn-accent", text: t("mw.add") });
    const noteEl = el("span", { class: "srow__hint mw__note" });
    const list = el("div", { class: "mw__list" });
    wbox = el("div", { class: "mw" }, [
      el("span", { class: "srow__hint", text: t("mw.hint") }),
      el("div", { class: "mw__add" }, [fld([addIn]), addBtn]),
      noteEl,
      list,
    ]);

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
      const del = el(
        "button",
        { type: "button", class: "btn btn-ghost mw__del", "aria-label": t("mw.del"), "data-pg-tip": t("mw.del") },
        [CPX.glyph("close", 14)],
      );
      del.addEventListener("click", () => {
        words = words.filter((x) => x !== item);
        note = "";
        save();
        paint(true);
      });
      return el("div", { class: "mw__row" }, [
        fld([input]),
        el("label", { class: "mw__snd", "data-pg-tip": t("mw.soundTip") }, [snd, el("span", { text: t("mw.sound") })]),
        del,
      ]);
    }

    function paint(force) {
      noteEl.textContent = note ? t(note) : "";
      noteEl.hidden = !note;
      if (!force && list.contains(document.activeElement)) return;
      list.replaceChildren(
        ...(words.length ? words.map(row) : [el("span", { class: "srow__hint mw__empty", text: t("mw.empty") })]),
      );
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

  function loginOf(v) {
    let s = String(v || "")
      .trim()
      .replace(/^@/, "");
    const m = /(?:^|\/\/)(?:www\.|m\.)?twitch\.tv\/(?:popout\/)?([A-Za-z0-9_]{1,25})/i.exec(s);
    if (m) s = m[1];
    s = s.toLowerCase();
    return LOGIN_RE.test(s) ? s : "";
  }

  function listBlock(o) {
    let box = null;
    return () => {
      if (box) {
        box.paint();
        return { head: box };
      }
      let items = o.read();
      let note = "";
      const addIn = el("input", {
        type: "text",
        maxlength: 120,
        placeholder: t(o.ph),
        spellcheck: "false",
        "aria-label": t(o.ph),
      });
      const addBtn = el("button", { type: "button", class: "btn btn-accent", text: t("mw.add") });
      const noteEl = el("span", { class: "srow__hint mw__note" });
      const list = el("div", { class: "mw__list" });
      box = el("div", { class: "mw" }, [
        el("span", { class: "srow__hint", text: t(o.hint) }),
        el("div", { class: "mw__add" }, [fld([addIn]), addBtn]),
        noteEl,
        list,
      ]);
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
        list.replaceChildren(
          ...(items.length
            ? items.map((it) => o.row(it, () => remove(it)))
            : [el("span", { class: "srow__hint mw__empty", text: t(o.empty) })]),
        );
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
      read: () => [
        ...new Set(
          (Array.isArray(S()["chat.mentionMuteChannels"]) ? S()["chat.mentionMuteChannels"] : [])
            .map(loginOf)
            .filter(Boolean),
        ),
      ],
      write: (items) => items.slice(),
      row: (login, del) => {
        const x = el(
          "button",
          { type: "button", class: "btn btn-ghost mw__del", "aria-label": t("mc.del"), "data-pg-tip": t("mc.del") },
          [CPX.glyph("close", 14)],
        );
        x.addEventListener("click", del);
        return el("div", { class: "mw__row mw__row--login" }, [el("span", { class: "mw__login", text: login }), x]);
      },
    }),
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
        return el("div", { class: "mw__row mw__row--login" }, [
          el("span", { class: "mw__login", text: x.login || "#" + x.id }),
          back,
        ]);
      },
    }),
  );
}
