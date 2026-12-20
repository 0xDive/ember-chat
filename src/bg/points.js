export default function bgPoints(CPX) {
  const LOCK_MS = 60000;
  const ID_RE = /^[0-9]{1,20}$/;
  const OWNER_RE = /^[0-9a-z]{1,40}$/i;
  const locks = new Map();

  CPX.router.handle(
    "points.claimLock",
    async (p) => {
      const id = String((p && p.channelId) || "");
      if (!ID_RE.test(id)) return false;
      const owner = OWNER_RE.test(String((p && p.owner) || "")) ? String(p.owner) : "";
      const now = Date.now();
      for (const [k, l] of locks) if (l.until <= now) locks.delete(k);
      const l = locks.get(id);
      if (l && l.until > now && !(owner && l.owner === owner)) return false;
      locks.set(id, { until: now + LOCK_MS, owner });
      return true;
    },
    { page: true },
  );
}
