export default function bgSettings(CPX) {
  CPX.settings = (() => {
    const log = CPX.log("settings");
    const STORAGE_KEY = "settings";

    // Firefox and Zen run a background document. Keep one local recovery copy
    // in the extension origin, separate from storage.local and the emote cache.
    const snapshotKey = "ember.settings.backup.v1";
    function recoveryStore() {
      try {
        if (globalThis.location?.protocol === "moz-extension:") return globalThis.localStorage;
      } catch (error) {
        log.warn("Нет доступа к резервной копии", error.message);
      }
      return null;
    }
    function snapshot(data) {
      try {
        const store = recoveryStore();
        if (store) store.setItem(snapshotKey, JSON.stringify(data));
      } catch (error) {
        log.warn("Не удалось сохранить копию настроек", error.message);
      }
    }
    function recover() {
      try {
        const data = JSON.parse(recoveryStore()?.getItem(snapshotKey) || "null");
        if (data && typeof data === "object" && !Array.isArray(data)) return data;
      } catch (error) {
        log.warn("Не удалось восстановить настройки", error.message);
      }
      return null;
    }

    let savedLight;
    chrome.runtime.onMessage.addListener((msg, sender, respond) => {
      if (
        typeof msg?.cpxSiteLight !== "boolean" ||
        sender.id !== chrome.runtime.id ||
        !sender.tab ||
        sender.frameId !== 0 ||
        !sender.url?.startsWith("https://www.twitch.tv/")
      )
        return false;
      const light = msg.cpxSiteLight;
      if (savedLight === light) {
        respond(true);
        return false;
      }
      savedLight = light;
      chrome.storage.local.set({ "cpx.siteLight": light }).then(
        () => respond(true),
        () => {
          if (savedLight === light) savedLight = undefined;
          respond(false);
        },
      );
      return true;
    });
    let values = CPX.settingsDefaults();
    let loaded = null;

    function load() {
      if (!loaded) {
        loaded = chrome.storage.local.get(STORAGE_KEY).then(async (r) => {
          const primary = r?.[STORAGE_KEY];
          const valid = primary && typeof primary === "object" && !Array.isArray(primary);
          const backup = valid ? null : recover();
          const saved = valid ? primary : backup || {};
          const next = CPX.settingsDefaults();
          for (const k in saved) {
            const v = CPX.settingsCoerce(k, saved[k], true);
            if (v !== undefined) next[k] = v;
          }

          const slid = ["mod.slider", "mod.sliderDel", "mod.sliderBan", "mod.sliderStep"].some((k) => k in saved);
          const moveMode =
            !next["mod.modeChosen"] &&
            "mod.actions" in saved &&
            !("mod.mode" in saved) &&
            !next["mod.classic"] &&
            !slid;
          if (moveMode) Object.assign(next, { "mod.mode": "buttons", "mod.modeChosen": true });

          const cuMove = !(Number(next["player.catchupMig"]) >= 1);
          if (cuMove) {
            if (saved["player.catchupNotice"] === false) next["player.catchupNoticeOff"] = true;
            else if (next["player.catchupMaxRate"] > CPX.CATCHUP_SAFE + 1e-9)
              Object.assign(next, { "player.catchupNotice": true, "player.catchupNoticeAuto": true });
            next["player.catchupMig"] = 1;
          }

          const sortMove = !(Number(next["ui.sideSortMig"]) >= 1);
          if (sortMove) {
            if (saved["ui.sideSortViewers"] === true)
              Object.assign(next, { "ui.sideSortOnce": true, "ui.sideHideSortLabel": true });
            next["ui.sideSortMig"] = 1;
          }
          values = next;
          if (moveMode || cuMove || sortMove || backup)
            await persist(values).catch((e) => log.warn("перенос настроек не записан:", e && e.message));
          else snapshot(saved);
          CPX.i18n.setLang(values["general.lang"]);
          return values;
        });

        loaded.catch(() => {
          loaded = null;
        });
      }
      return loaded;
    }

    async function persist(next) {
      const defs = CPX.settingsDefaults();
      const diff = {};
      for (const k in next) if (JSON.stringify(next[k]) !== JSON.stringify(defs[k])) diff[k] = next[k];
      await chrome.storage.local.set({ [STORAGE_KEY]: diff });
      snapshot(diff);
    }

    function tieNotice(applied, values) {
      const derived = {};
      if ("player.catchupNotice" in applied) {
        if (!applied["player.catchupNotice"]) derived["player.catchupNoticeOff"] = true;
        derived["player.catchupNoticeAuto"] = false;
      } else if ("player.catchupMaxRate" in applied) {
        const fast = applied["player.catchupMaxRate"] > CPX.CATCHUP_SAFE + 1e-9;
        if (fast && !values["player.catchupNotice"] && !values["player.catchupNoticeOff"])
          Object.assign(derived, { "player.catchupNotice": true, "player.catchupNoticeAuto": true });
        else if (!fast && values["player.catchupNotice"] && values["player.catchupNoticeAuto"])
          Object.assign(derived, { "player.catchupNotice": false, "player.catchupNoticeAuto": false });
      }
      for (const k in derived) {
        if (JSON.stringify(derived[k]) === JSON.stringify(values[k])) continue;
        values[k] = derived[k];
        applied[k] = derived[k];
      }
    }

    let writes = Promise.resolve();
    function apply(changes, fromPage, reset) {
      const job = writes.then(() => commit(changes, fromPage, reset));
      writes = job.catch(() => {});
      return job;
    }

    async function commit(changes, fromPage, reset) {
      await load();
      if (typeof changes === "function") changes = changes(values);
      const next = { ...values };
      const applied = {};
      for (const k in changes || {}) {
        const d = CPX.settingsDefs.get(k);
        if (!d) continue;

        if (fromPage && (d.extOnly || !d.pageWritable)) continue;
        const v = CPX.settingsCoerce(k, changes[k]);
        if (v === undefined || JSON.stringify(v) === JSON.stringify(values[k])) continue;
        next[k] = v;
        applied[k] = v;
      }
      if (!reset) tieNotice(applied, next);
      if (Object.keys(applied).length) {
        await persist(next);
        Object.assign(values, applied);
        if ("general.lang" in applied) CPX.i18n.setLang(applied["general.lang"]);
        CPX.router.broadcast("settings.changed", { changes: applied });
        ev.emit("changed", applied);
        log.debug("изменено", Object.keys(applied));
      }
      return applied;
    }

    const ev = new CPX.Emitter();

    const kickOnly = (o, ctx) => {
      if (!ctx.tab || ctx.tab.site === "twitch" || !o || typeof o !== "object") return o;
      const out = {};
      for (const k in o) if (CPX.router.siteSetting(k)) out[k] = o[k];
      return out;
    };
    CPX.router.handle("settings.getAll", async (p, ctx) => kickOnly(Object.assign({}, await load()), ctx), {
      page: true,
    });
    CPX.router.handle("settings.set", (p, ctx) => apply(kickOnly(p.changes, ctx), ctx.from === "page"), { page: true });
    // A drag may update a saved width but must never grant the page write access to entire profiles.
    CPX.router.handle(
      "settings.profileWidth",
      ({ login, width }) => {
        if (typeof login !== "string" || !/^[a-z0-9_]{1,25}$/.test(login) || !Number.isFinite(width)) return {};
        return apply(
          (current) => ({
            "chat.profiles": current["chat.profiles"].map((row) =>
              row?.login === login && row.values && Object.hasOwn(row.values, "chat.width")
                ? { ...row, values: { ...row.values, "chat.width": CPX.settingsCoerce("chat.width", width) } }
                : row,
            ),
          }),
          false,
        );
      },
      { page: true },
    );
    CPX.router.handle("settings.reset", async (p) => {
      await load();
      const defs = CPX.settingsDefaults();
      const keys = Array.isArray(p.keys) ? p.keys : Object.keys(defs);
      const ch = {};
      for (const k of keys) {
        const d = CPX.settingsDefs.get(k);
        if (d && (!d.hidden || d.reset)) ch[k] = defs[k];
      }
      return apply(ch, false, true);
    });

    return {
      load,
      get: (k) => values[k],
      set: (changes) => apply(changes, false),
      on: (fn) => ev.on("changed", fn),
    };
  })();
}
