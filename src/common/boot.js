export default function commonBoot(CPX) {
  CPX.boot = (() => {
    const items = [];
    const started = [];
    const failed = [];
    return {
      add(name, fn, order = 50) {
        if (
          CPX.world === "bg" &&
          ["consent", "plus-roster", "ws", "awards", "mirror", "mirror-page", "native", "eblo"].includes(name)
        )
          return;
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
}
