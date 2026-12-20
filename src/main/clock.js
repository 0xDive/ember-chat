export default function mainClock(CPX) {
  let meId = "";
  let meAt = 0;
  function myId() {
    const now = Date.now();
    if (now - meAt > 30000) {
      meAt = now;
      const me = CPX.twitch.me();
      meId = me ? me.id : "";
    }
    return meId;
  }

  CPX.chat.onMessage(
    CPX.guard("clock:msg", (m) => {
      if (!m || m.type !== CPX.chat.T.MESSAGE || m.isHistorical) return;
      const t = Number(m.timestamp);
      if (!(t > 1e12)) return;
      const uid = m.user && m.user.userID;
      if (!uid || String(uid) === myId()) return;
      CPX.clock.sample(t, Date.now());
    }),
  );

  const hint = (d) => d && "off" in d && CPX.clock.hint(d.off == null ? null : Number(d.off));
  CPX.bg.on("clock", hint);

  CPX.boot.add(
    "clock",
    () => {
      CPX.bg
        .call("clock.get", null, { timeout: 5000 })
        .then(hint)
        .catch(() => {});
    },
    31,
  );

  CPX.diag.add("clock", () => CPX.clock.state());
}
