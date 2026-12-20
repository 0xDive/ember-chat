export default function mainPlayerAuto(CPX) {
  CPX.playerAuto = (() => {
    const GATE = '[data-a-target="content-classification-gate-overlay"]';
    const KINDS = { frontpage: "player.pauseHome", channel_home_carousel: "player.pauseOffline" };
    const S = { skipped: 0, paused: 0 };
    const MINE = new WeakMap();
    let visit = 0;

    function skipGate(gate) {
      if (CPX.settings.get("player.skipMature") === false) return;
      const f = CPX.react.up(
        gate,
        (n) => {
          const p = n.memoizedProps;
          return p && typeof p.liftRestriction === "function" && p.restrictions && typeof p.restrictions === "object";
        },
        60,
      );

      const R = f && f.memoizedProps.restrictions;
      if (!R || R.mature !== true || Object.keys(R).some((k) => k !== "mature" && R[k] === true)) return;
      const kid = f.memoizedProps.children;
      const ack = kid && kid.props && kid.props.onAcknowledge;
      if (typeof ack !== "function" || kid.props.overlayType === "login_gate") return;
      ack();
      S.skipped++;
    }

    function onPlay(e) {
      const v = e.target;
      if (!(v instanceof HTMLVideoElement)) return;
      const pl = v.closest(".video-player[data-a-player-type]");
      const key = pl && KINDS[pl.getAttribute("data-a-player-type")];
      if (!key || CPX.settings.get(key) !== true) return;
      if (MINE.get(pl) === visit) return;

      if (pl.querySelector(GATE)) return;
      const f = CPX.react.down(
        pl,
        (n) => n.stateNode && n.stateNode.props && n.stateNode.props.mediaPlayerInstance,
        120,
        20000,
      );
      let mp = f && f.stateNode.props.mediaPlayerInstance;
      if (mp && mp.playerInstance) mp = mp.playerInstance;
      if (mp && typeof mp.pause === "function") mp.pause();
      else v.pause();
      S.paused++;
    }

    function gesture(e) {
      const pl = e.target instanceof Element && e.target.closest(".video-player[data-a-player-type]");
      if (pl) MINE.set(pl, visit);
    }

    CPX.boot.add(
      "playerAuto",
      () => {
        if (window.top !== window) return;
        CPX.dom.on(GATE, skipGate);
        document.addEventListener("play", CPX.guard("playerAuto:play", onPlay), true);
        window.addEventListener("pointerdown", gesture, true);
        window.addEventListener("keydown", gesture, true);
        CPX.route.on(() => visit++);

        CPX.settings.on("player.skipMature", () =>
          document.querySelectorAll(GATE).forEach((g) => CPX.safely("playerAuto:gate", () => skipGate(g))),
        );
      },
      74,
    );

    const diag = () => ({ skipped: S.skipped, paused: S.paused });
    CPX.diag.add("playerAuto", diag);
    return { diag };
  })();
}
