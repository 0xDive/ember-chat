export default function mainSettings(CPX) {
  CPX.settings = (() => {
    const ev = new CPX.Emitter();
    let values = CPX.settingsDefaults();
    let readyResolve;
    const ready = new Promise((r) => (readyResolve = r));

    function applyChanges(changes) {
      for (const k in changes) values[k] = changes[k];
      if ("general.lang" in changes) CPX.i18n.setLang(changes["general.lang"]);
      for (const k in changes) ev.emit("key:" + k, changes[k]);
      ev.emit("any", changes);
    }

    async function fetchAll() {
      try {
        const all = await CPX.bg.call("settings.getAll");
        const changes = {};
        for (const k in all) if (JSON.stringify(all[k]) !== JSON.stringify(values[k])) changes[k] = all[k];
        values = Object.assign(values, all);
        CPX.i18n.setLang(values["general.lang"]);
        if (Object.keys(changes).length) applyChanges(changes);
      } catch (e) {
        CPX.log("settings").warn("не удалось получить настройки:", e.message);
      }
      readyResolve();
    }

    CPX.bg.on("settings.changed", (d) => d && d.changes && applyChanges(d.changes));

    CPX.bg.on("bridge:bg", (d) => d && d.up && fetchAll());
    CPX.bg.ready.then(fetchAll);

    return {
      ready,
      get: (k) => values[k],
      on: (k, fn) => ev.on("key:" + k, fn),
      onAny: (fn) => ev.on("any", fn),
      set(k, v) {
        return CPX.bg.call("settings.set", { changes: { [k]: v } });
      },
    };
  })();
}
