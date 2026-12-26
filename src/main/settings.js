import { profileFor, profileKeys } from "../common/personalization.js";
export default function mainSettings(CPX) {
  CPX.settings = (() => {
    const ev = new CPX.Emitter();
    const values = CPX.settingsDefaults();
    let profile = {};
    const get = (k) => (Object.hasOwn(profile, k) ? profile[k] : values[k]);
    let readyResolve;
    const ready = new Promise((r) => (readyResolve = r));

    function applyChanges(changes) {
      const prev = profile;
      Object.assign(values, changes);
      if ("chat.profiles" in changes) profile = profileFor(CPX, values["chat.profiles"], CPX.route?.login);
      const effective = { ...changes };
      for (const k of profileKeys) {
        if (k in changes || prev[k] !== profile[k]) effective[k] = get(k);
      }
      changes = effective;
      if ("general.lang" in changes) CPX.i18n.setLang(changes["general.lang"]);
      for (const k in changes) ev.emit("key:" + k, changes[k]);
      ev.emit("any", changes);
    }

    async function fetchAll() {
      try {
        const all = await CPX.bg.call("settings.getAll");
        const changes = {};
        for (const k in all) if (JSON.stringify(all[k]) !== JSON.stringify(values[k])) changes[k] = all[k];

        if (Object.keys(changes).length) applyChanges(changes);
        if (!("general.lang" in changes)) CPX.i18n.setLang(values["general.lang"]);
      } catch (e) {
        CPX.log("settings").warn("не удалось получить настройки:", e.message);
      }
      readyResolve();
    }

    CPX.bg.on("settings.changed", (d) => d && d.changes && applyChanges(d.changes));

    CPX.bg.on("bridge:bg", (d) => d && d.up && fetchAll());
    CPX.boot.add(
      "channelProfiles",
      () => {
        if (!CPX.route) return;
        const sync = () => applyChanges({ "chat.profiles": values["chat.profiles"] });
        CPX.route.on(sync);
        sync();
      },
      1,
    );
    CPX.bg.ready.then(fetchAll);

    return {
      ready,
      get,
      on: (k, fn) => ev.on("key:" + k, fn),
      onAny: (fn) => ev.on("any", fn),
      set(k, v) {
        if (k === "chat.width" && Object.hasOwn(profile, k)) {
          return CPX.bg.call("settings.profileWidth", { login: CPX.route.login, width: v });
        }
        return CPX.bg.call("settings.set", { changes: { [k]: v } });
      },
    };
  })();
}
