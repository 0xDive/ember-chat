export default function bgClock(CPX) {
  const log = CPX.log("clock");
  const HOSTS = /^https:\/\/gql\.twitch\.tv\//i;
  let logged = 0;

  CPX.clock.fromResponse = (url, res) => {
    if (!res || !res.headers || !HOSTS.test(String(url || ""))) return;
    const d = Date.parse(res.headers.get("Date") || "");
    if (d > 0) CPX.clock.sample(d, Date.now());
  };

  const reply = () => {
    const s = CPX.clock.state();
    return { off: s.own ? CPX.clock.offset() : null };
  };

  CPX.router.handle("clock.get", () => reply(), { page: true });

  CPX.clock.on(
    CPX.guard("clock:change", (o) => {
      CPX.router.broadcast("clock", reply());
      if (Math.abs(o) >= 2000 && Math.abs(o - logged) >= 1000) {
        logged = o;
        log.info(
          "часы: компьютер " +
            (o > 0 ? "отстаёт от серверов" : "спешит относительно серверов") +
            " на " +
            (Math.abs(o) / 1000).toFixed(1) +
            " с",
        );
      }
    }),
  );

  CPX.diag.add("clock", () => CPX.clock.state());
}
