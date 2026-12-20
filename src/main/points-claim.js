export default function mainPointsClaim(CPX) {
  CPX.pointsClaim = (() => {
    const log = CPX.log("points");
    const SEL = ".claimable-bonus__icon";
    const POLL_MS = 5000;
    const CLAIM_MIN = 2000;
    const CLAIM_MAX = 8000;
    const CHECK_MS = 6000;
    const RETRY_MS = [15000, 45000, 120000];
    const EL_FORGET_MS = 5 * 60000;
    const owner = CPX.uid();
    const st = {
      seen: 0,
      claimed: 0,
      native: 0,
      click: 0,
      ok: 0,
      retry: 0,
      gaveUp: 0,
      skipped: 0,
      locked: 0,
      last: 0,
      lastOk: 0,
    };
    const offers = new Map();

    let pollTimer = 0;

    const on = () => !!CPX.settings.get("points.autoClaim");
    const channelId = () => (CPX.chat.state && CPX.chat.state.channelId) || "";

    function nativeHandler(btn) {
      return CPX.react.instUp(
        btn,
        (i) =>
          i &&
          typeof i.onClick === "function" &&
          typeof i.getClaim === "function" &&
          i.props &&
          typeof i.props.claimCommunityPoints === "function",
        25,
      );
    }

    function hasOffer(inst) {
      try {
        return !inst.props.hidden && !(inst.state && inst.state.error) && inst.getClaim() != null;
      } catch (_) {
        return true;
      }
    }
    const iconKeys = new WeakMap();

    function keyOf(icon, inst) {
      try {
        const c = inst && inst.getClaim();
        if (c && c.id) return "id:" + c.id;
      } catch (_) {}
      let k = iconKeys.get(icon);
      if (!k) iconKeys.set(icon, (k = "el:" + CPX.uid()));
      return k;
    }

    function offer(icon) {
      if (!on() || !icon || !icon.isConnected) return;
      const btn = icon.closest("button");
      const inst = btn ? nativeHandler(btn) : null;
      if (inst && !hasOffer(inst)) return;
      const key = keyOf(icon, inst);
      const old = offers.get(key);
      if (old && !(old.doneAt && key.startsWith("el:") && Date.now() - old.doneAt > EL_FORGET_MS)) return;
      st.seen++;
      const o = { tries: 0, timer: 0, ch: channelId(), doneAt: 0 };
      offers.set(key, o);
      const wait = CLAIM_MIN + Math.random() * (CLAIM_MAX - CLAIM_MIN);
      o.timer = setTimeout(
        CPX.guard("points:claim", () => claim(key, o)),
        wait,
      );

      if (offers.size > 20) offers.delete(offers.keys().next().value);
    }

    function current(key) {
      for (const icon of document.querySelectorAll(SEL)) {
        const btn = icon.closest("button");
        const inst = btn ? nativeHandler(btn) : null;
        if (keyOf(icon, inst) === key) return { icon, btn, inst };
      }
      return null;
    }

    async function claim(key, o) {
      o.timer = 0;

      const skip = (what) => {
        if (offers.get(key) === o) offers.delete(key);
        st[what]++;
      };
      const cur = current(key);
      if (!on() || !cur || channelId() !== o.ch) return skip("skipped");
      const { btn, inst } = cur;
      if (!btn || btn.disabled || /Destructive/i.test(String(btn.className))) return skip("skipped");
      if (inst && !hasOffer(inst)) return skip("skipped");
      if (o.ch) {
        const ok = await CPX.bg.call("points.claimLock", { channelId: o.ch, owner }).catch(() => true);
        if (!ok) return skip("locked");
      }
      const again = current(key);
      if (!again) return skip("skipped");
      o.tries++;
      if (again.inst) {
        again.inst.onClick();
        st.native++;
      } else {
        again.btn.click();
        st.click++;
      }
      st.claimed++;
      st.last = Date.now();
      log.debug(
        "бонус баллов: нажали",
        again.inst ? "(обработчик Twitch)" : "(щелчок)",
        o.tries > 1 ? "повтор " + (o.tries - 1) : "",
      );
      o.timer = setTimeout(
        CPX.guard("points:check", () => verify(key, o)),
        CHECK_MS,
      );
    }

    function verify(key, o) {
      o.timer = 0;
      const cur = current(key);
      if (!cur || (cur.inst && !hasOffer(cur.inst))) {
        st.ok++;
        st.lastOk = o.doneAt = Date.now();
        return;
      }
      if (o.tries > RETRY_MS.length) {
        st.gaveUp++;
        o.doneAt = Date.now();
        log.warn("бонус баллов не собирается — бросили этот бонус");
        return;
      }
      st.retry++;
      o.timer = setTimeout(
        CPX.guard("points:claim", () => claim(key, o)),
        RETRY_MS[o.tries - 1],
      );
    }

    function scan() {
      if (!on()) return;
      for (const n of document.querySelectorAll(SEL)) CPX.safely("points:offer", () => offer(n));
    }
    function arm() {
      clearInterval(pollTimer);
      pollTimer = on() ? setInterval(CPX.guard("points:poll", scan), POLL_MS) : 0;
      if (on()) scan();
    }

    CPX.boot.add(
      "points:claim",
      () => {
        CPX.dom.on(SEL, (n) => CPX.safely("points:offer", () => offer(n)));

        CPX.settings.on("points.autoClaim", arm);
        arm();
      },
      74,
    );

    CPX.diag.add("pointsClaim", () =>
      Object.assign({ on: on(), pending: [...offers.values()].filter((o) => o.timer).length }, st),
    );

    const api = { stats: () => Object.assign({}, st) };

    return api;
  })();
}
