export default function mainPlayerRaid(CPX) {
  CPX.playerRaid = (() => {
    const KEY = "player.raidPause";
    const SITE = '.video-player[data-a-player-type="site"]';
    const GATE = '[data-a-target="content-classification-gate-overlay"]';
    const stats = { stayed: 0, paused: 0 };
    let enabled = false;
    let source = null;
    let pending = null;
    let detach = null;
    let timer = 0;

    function clear() {
      clearTimeout(timer);
      pending = source = null;
      if (detach) detach();
      detach = null;
    }

    function live(login, arriving = false) {
      const c = CPX.player.content();
      if (
        CPX.route.kind !== "channel" ||
        CPX.route.login !== login ||
        !login ||
        location.pathname.toLowerCase().replace(/\/$/, "") !== "/" + login ||
        c?.type !== "live" ||
        c.channelLogin?.toLowerCase() !== login ||
        CPX.player.adShown()
      )
        return null;
      const p = CPX.player.get();
      const host = p?.video.closest(SITE);

      return host && (arriving || !host.querySelector(GATE)) && typeof p.mp.isPaused === "function" ? p : null;
    }

    function intercept(to, state) {
      const id = state?.raid_id;
      if (
        !source ||
        pending ||
        state?.content !== "raid_channel" ||
        state.medium !== "twitch_channel" ||
        state.channelView !== "Watch" ||
        (typeof id === "string" ? !id.trim() : !Number.isSafeInteger(id) || id <= 0)
      )
        return false;
      const path = typeof to === "string" ? to : (to?.pathname || "") + (to?.search || "");
      if (path.startsWith("//")) return false;
      if (!path.startsWith("/")) return false;
      const url = new URL(path, location.origin);
      const target = /^\/([a-z0-9_]{1,25})\/?$/i.exec(url.pathname)?.[1].toLowerCase();
      if (
        url.origin !== location.origin ||
        url.searchParams.get("referrer") !== "raid" ||
        !target ||
        target === source.login
      )
        return false;
      const p = live(source.login);
      if (!p || p.video !== source.video || !p.mp.isPaused() || !p.video.paused || p.video.ended) return false;
      const mode = CPX.settings.get(KEY);
      if (mode === "stay") {
        stats.stayed++;
        return true;
      }
      if (mode === "pause") {
        pending = { target, id, arrived: false, stopped: false };
        clearTimeout(timer);
        timer = setTimeout(clear, 30000);
      }
      return false;
    }

    function watch(p) {
      const ctx = CPX.react.up(p.video.closest(SITE), (n) => n.memoizedProps?.value?.router?.navigate, 500);
      const outer = ctx?.memoizedProps.value.router;
      if (!outer) return;
      const router = outer.router?.navigate === outer.navigate ? outer.router : outer;
      if (typeof router.navigate !== "function" || !Object.getOwnPropertyDescriptor(router, "navigate")?.writable)
        return;
      const original = router.navigate;
      function navigate(to, opts) {
        if (detach === restore && CPX.safely("raid:go", () => intercept(to, opts?.state))) return Promise.resolve();
        return original.apply(this, arguments);
      }
      function restore() {
        if (router.navigate === navigate) router.navigate = original;
      }
      router.navigate = navigate;
      detach = restore;
      source = { login: CPX.route.login, video: p.video };
    }

    function gesture(e) {
      if (!e.isTrusted || !(e.target instanceof Element) || CPX.route.kind !== "channel") return;
      const el = e.target;
      if (e.type === "keydown") {
        if (
          e.repeat ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          !["KeyK", "Space", "MediaPlayPause"].includes(e.code) ||
          el.closest("input,textarea,select,[contenteditable=true],[role=textbox],a,button")
        )
          return;
      } else if (
        !el.closest(SITE) ||
        !el.closest('video,[data-a-target="player-play-pause-button"],[data-a-target="player-overlay-click-handler"]')
      )
        return;
      if (pending?.arrived && CPX.route.login === pending.target) {
        clear();
        return;
      }
      const p = live(CPX.route.login);
      if (!p || (e.type === "click" && !p.video.closest(SITE).contains(el))) return;
      clear();
      if (p.mp.isPaused() || p.video.paused || p.video.ended) return;
      watch(p);

      if (source)
        timer = setTimeout(
          CPX.guard("raid:confirm", () => {
            if (!pending && (!p.video.paused || !p.mp.isPaused())) clear();
          }),
          1500,
        );
    }

    function route(next) {
      if (
        !pending ||
        pending.arrived ||
        next.kind !== "channel" ||
        next.login !== pending.target ||
        history.state?.usr?.raid_id !== pending.id
      )
        return clear();
      pending.arrived = true;
      if (detach) detach();
      detach = source = null;
    }

    function play(e) {
      if (!pending) {
        if (source?.video === e.target && e.type !== "loadedmetadata") clear();
        return;
      }
      if (!pending.arrived || !e.target.closest?.(SITE)) return;
      const p = live(pending.target, true);
      if (!p || e.target !== p.video || p.video.ended || p.mp.isPaused()) return;
      if (pending.stopped && e.type === "loadedmetadata") return;

      p.mp.pause();
      if (!pending.stopped) {
        pending.stopped = true;
        stats.paused++;
      }
    }

    const input = CPX.guard("raid:input", gesture);
    const started = CPX.guard("raid:play", play);
    function sync() {
      const on = ["pause", "stay"].includes(CPX.settings.get(KEY));
      if (enabled === on) return;
      enabled = on;
      clear();
      const listen = on ? "addEventListener" : "removeEventListener";
      window[listen]("click", input, true);
      window[listen]("keydown", input, true);

      document[listen]("loadedmetadata", started, true);
      document[listen]("play", started, true);
      document[listen]("playing", started, true);
    }

    CPX.boot.add(
      "playerRaid",
      () => {
        if (window.top !== window || location.hostname !== "www.twitch.tv") return;
        CPX.route.on(route);
        CPX.settings.on(KEY, sync);
        sync();
      },
      74,
    );
    const diag = () => ({ ...stats, armed: !!source, waiting: !!pending });
    CPX.diag.add("playerRaid", diag);
    return { diag };
  })();
}
