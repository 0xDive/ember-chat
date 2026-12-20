export default function mainPlayer(CPX) {
  CPX.player = (() => {
    const FIND_EVERY = 3000;
    const LIVE_TTL = 15000;
    const NEED = ["getLiveLatency", "getBufferDuration", "getState", "getHTMLVideoElement"];

    const S = { cur: null, findAt: 0, live: false, liveAt: 0 };

    function host() {
      if (CPX.route.kind === "moderator") return CPX.modPlayer.root();
      return document.querySelector(".persistent-player") || document.querySelector(".video-player");
    }

    function find() {
      const root = host();
      if (!root) return null;
      const f = CPX.react.down(
        root,
        (n) => n.stateNode && n.stateNode.props && n.stateNode.props.mediaPlayerInstance,
        120,
        20000,
      );
      let mp = f && f.stateNode.props.mediaPlayerInstance;
      if (mp && mp.playerInstance) mp = mp.playerInstance;
      return mp && NEED.every((k) => typeof mp[k] === "function") ? mp : null;
    }

    function videoOf(mp) {
      try {
        const v = mp.getHTMLVideoElement();
        return v && v.isConnected ? v : null;
      } catch (_) {
        return null;
      }
    }

    function get() {
      if (S.cur) {
        const v = videoOf(S.cur.mp);
        if (v && (CPX.route.kind !== "moderator" || host()?.contains(v))) {
          if (v !== S.cur.video) S.cur = { mp: S.cur.mp, video: v };
          return S.cur;
        }
        S.cur = null;
      }
      const now = Date.now();
      if (now - S.findAt < FIND_EVERY) return null;
      S.findAt = now;
      const mp = find();
      const v = mp && videoOf(mp);
      S.cur = v && (CPX.route.kind !== "moderator" || host()?.contains(v)) ? { mp, video: v } : null;
      return S.cur;
    }

    function read() {
      const p = get();
      if (!p) return null;
      const mp = p.mp;
      try {
        return {
          state: mp.getState(),
          latency: Number(mp.getLiveLatency()),
          buffer: Number(mp.getBufferDuration()),
          low: typeof mp.isLiveLowLatency === "function" ? !!mp.isLiveLowLatency() : true,
        };
      } catch (_) {
        S.cur = null;
        return null;
      }
    }

    function content() {
      const root = CPX.route.kind === "moderator" ? host() : document;
      const p = root && root.querySelector(".video-player__default-player");
      const fb = p && CPX.react.up(p, (n) => n.memoizedProps && n.memoizedProps.content, 20);
      const c = fb && fb.memoizedProps.content;
      return c && typeof c === "object" ? c : null;
    }

    function live() {
      const now = Date.now();
      if (S.liveAt && now - S.liveAt < LIVE_TTL) return S.live;
      S.liveAt = now;
      const c = content();
      S.live = !!c && c.type === "live";
      return S.live;
    }

    const adShown = () =>
      !!document.querySelector('[data-a-target="video-ad-label"],[data-a-target="video-ad-countdown"]');

    function reset() {
      S.cur = null;
      S.findAt = 0;
    }

    CPX.boot.add(
      "player",
      () => {
        CPX.route.on((next, prev) => {
          S.liveAt = 0;
          if (next.kind === "moderator" || prev.kind === "moderator") reset();
        });
        const shade = () =>
          document.documentElement.classList.toggle("cpx-noshade", CPX.settings.get("player.noShade") !== false);
        shade();
        CPX.settings.on("player.noShade", shade);
      },
      74,
    );

    return { get, read, live, content, adShown, reset, host };
  })();

  (() => {
    const P = CPX.player;
    const FIND_EVERY = 3000;
    const C = { inst: null, lastMp: null, findAt: 0 };

    const mpOf = (x) => (x && x.playerInstance) || x;

    P.ctx = function () {
      const p = P.get();
      if (!p) return null;
      const c = C.inst;
      if (c && c.state && mpOf(c.state.mediaPlayerInstance) === p.mp) return c;
      C.inst = null;
      const now = Date.now();
      if (C.lastMp === p.mp && now - C.findAt < FIND_EVERY) return null;
      C.lastMp = p.mp;
      C.findAt = now;

      const host = P.host();
      const isOwner = (n) =>
        typeof n.stateNode?.requestManualReset === "function" && mpOf(n.stateNode.state?.mediaPlayerInstance) === p.mp;
      const f =
        CPX.route.kind === "moderator"
          ? CPX.react.up(p.video.closest(".video-player"), isOwner, 160)
          : host && CPX.react.down(host, isOwner, 200, 40000);
      const inst = f && f.stateNode;
      if (inst && mpOf(inst.state.mediaPlayerInstance) === p.mp) C.inst = inst;
      return C.inst;
    };

    P.stats = function () {
      const p = P.get();
      if (!p) return null;
      const mp = p.mp;
      const call = (k) => {
        try {
          return typeof mp[k] === "function" ? mp[k]() : null;
        } catch (_) {
          return null;
        }
      };
      const num = (k) => {
        const n = Number(call(k));
        return Number.isFinite(n) ? n : null;
      };
      const q = call("getQuality");

      const ip = call("isPaused");
      return {
        state: call("getState"),
        latency: num("getLiveLatency"),
        buffer: num("getBufferDuration"),
        low: call("isLiveLowLatency"),
        rate: num("getPlaybackRate"),
        paused: typeof ip === "boolean" ? ip : !!p.video.paused,
        quality: q && typeof q.name === "string" ? q.name : null,
        auto: call("isAutoQualityMode"),
        width: num("getVideoWidth"),
        height: num("getVideoHeight"),
        fps: num("getVideoFrameRate"),
        bitrate: num("getVideoBitRate"),
        dropped: num("getDroppedFrames"),
        decoded: num("getDecodedFrames"),
      };
    };
  })();
}
