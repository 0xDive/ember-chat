export default function mainFollowState(CPX) {
  CPX.followState = (() => {
    const log = CPX.log("follow");

    const OPS = new Set([
      "FollowButton_User",
      "ChatRestrictions",
      "PersistentGoalFollowButton_User",
      "EmotesForChannelFollowStatus",
    ]);
    const TRAY_OPS = new Set(["FollowButton_User", "ChatRestrictions"]);
    const BACKOFF = [5000, 15000, 45000, 120000, 300000];
    const TICK_MS = 15000;
    const ASK_GAP = 60000;
    const S = {
      failed: new Map(),
      askAt: 0,
      fo: false,
      foFor: "",
      api: null,
      stats: { checks: 0, errors: 0, refetched: 0, recovered: 0, asks: 0 },
    };

    const opName = (q) => {
      if (q.queryName) return q.queryName;
      const d = q.options && q.options.query && q.options.query.definitions && q.options.query.definitions[0];
      return (d && d.name && d.name.value) || "";
    };
    function channel() {
      const st = CPX.chat.state;
      return {
        login: String((st && st.login) || CPX.route.login || "").toLowerCase(),
        id: String((st && st.channelId) || ""),
      };
    }

    function ours(q, ch) {
      const v = (q.options && q.options.variables) || {};
      const login = String(v.login || v.channelLogin || "").toLowerCase();
      return (!!login && login === ch.login) || (!!ch.id && String(v.channelID || "") === ch.id);
    }
    function queries(names) {
      const ap = CPX.twitch.apollo();
      if (!ap || typeof ap.getObservableQueries !== "function") return [];
      const ch = channel();
      if (!ch.login && !ch.id) return [];
      const out = [];
      for (const q of ap.getObservableQueries("active").values()) if (names.has(opName(q)) && ours(q, ch)) out.push(q);
      return out;
    }
    const errored = (q) => {
      try {
        const r = q.getCurrentResult();
        return !!(r && r.error && !r.loading && !r.data);
      } catch (_) {
        return false;
      }
    };
    function refetch(q, why) {
      S.stats.refetched++;
      log.info("переспрашиваю Twitch о подписке (" + why + "):", opName(q));
      Promise.resolve()
        .then(() => q.refetch())
        .then(
          () => {
            if (S.failed.delete(q)) S.stats.recovered++;
          },
          (e) => log.debug("переспрос не удался:", opName(q), e && e.message),
        );
    }

    function check() {
      if (document.hidden || !CPX.twitch.me()) return 0;
      S.stats.checks++;
      followersOnly();
      const now = Date.now();
      let n = 0;
      const live = new Set();
      for (const q of queries(OPS)) {
        if (!errored(q)) {
          if (S.failed.delete(q)) S.stats.recovered++;
          continue;
        }
        live.add(q);
        let f = S.failed.get(q);
        if (!f) {
          S.stats.errors++;
          f = { tries: 0, next: now + BACKOFF[0] };
          S.failed.set(q, f);
        }
        if (now < f.next) continue;
        f.next = now + BACKOFF[Math.min(f.tries + 1, BACKOFF.length - 1)];
        f.tries++;
        refetch(q, "ошибка запроса");
        n++;
      }
      for (const q of S.failed.keys()) if (!live.has(q)) S.failed.delete(q);
      return n;
    }

    function restrictionsApi() {
      const c = CPX.input.controller();
      const api = c && c.props && c.props.chatRestrictionsAPI;

      if (api && api !== S.api && typeof api.addUpdateHandler === "function") {
        if (S.api && typeof S.api.removeUpdateHandler === "function")
          CPX.safely("follow:unhook", () => S.api.removeUpdateHandler(onUpdate));
        api.addUpdateHandler(onUpdate);
        S.api = api;
      }
      return api;
    }
    const onUpdate = () =>
      setTimeout(() => !document.hidden && CPX.twitch.me() && CPX.safely("follow:update", followersOnly), 0);

    function followersOnly() {
      const api = restrictionsApi();
      const list = api && typeof api.getRestrictions === "function" ? api.getRestrictions() : null;
      const fo = Array.isArray(list) && list.indexOf("FOLLOWERS_ONLY") >= 0;
      const key = channel().login;
      if (key !== S.foFor) S.askAt = 0;
      const fresh = fo && !(S.fo && S.foFor === key);
      S.fo = fo;
      S.foFor = key;
      if (fresh) ask();
    }
    function ask() {
      const now = Date.now();
      if (now - S.askAt < ASK_GAP) return;
      S.askAt = now;
      S.stats.asks++;
      for (const q of queries(TRAY_OPS)) refetch(q, "«только для фолловеров»");
    }

    CPX.boot.add(
      "followState",
      () => {
        if (window.top !== window) return;
        setInterval(CPX.guard("follow:check", check), TICK_MS);

        const hook = CPX.guard("follow:hook", () => CPX.twitch.me() && followersOnly());
        CPX.input.on("attach", () => setTimeout(hook, 500));
        setTimeout(hook, 3000);
        document.addEventListener("visibilitychange", () => !document.hidden && CPX.safely("follow:check", check));
        window.addEventListener("online", () => setTimeout(CPX.guard("follow:check", check), 3000));
      },
      36,
    );

    CPX.diag.add("followState", () => Object.assign({ failing: S.failed.size }, S.stats));

    const api = { check };

    return api;
  })();
}
