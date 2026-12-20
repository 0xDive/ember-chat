export default function mainGifCore(CPX) {
  CPX.gifPicker = (() => {
    const log = CPX.log("gif");
    const ev = new CPX.Emitter();
    const t = (k, v) => CPX.t(k, v);

    const MIN_TIER = 2;
    const COOLDOWN_AFTER_SEND = 30;
    const CONFIG_TTL = 5 * 60e3;
    const CONFIG_OFF_TTL = 60e3;
    const TIER_TTL = 10 * 60e3;
    const REJECT_TTL = 10 * 60e3;
    const FAV_KEY = "input.gifFavorites";
    const FAV_MAX = 300;
    const GIPHY_TIMEOUT = 10e3;

    const Q_CONFIG =
      "query getGifPickerConfig($channelID: ID!) { gifPickerConfig(channelID: $channelID) { isEnabled isAllowlisted apiKey contentRating } }";
    const Q_TIER = "query c7OwnSubTier($id: ID!) { user(id: $id) { id self { subscriptionBenefit { tier } } } }";
    const M_SEND =
      "mutation sendGifMessage($input: SendGifMessageInput!) { sendGifMessage(input: $input) { error secondsUntilCanSend message { id } } }";

    CPX.i18n.add({
      ru: {
        "gif.tab": "GIF",
        "gif.title": "Twitch и GIPHY",
        "gif.why.setting": "GIF выключены в настройках Ember",
        "gif.why.anon": "Войдите в Twitch, чтобы отправлять GIF",
        "gif.why.nochannel": "Откройте чат канала",
        "gif.why.unsupported": "Twitch пока не дал GIF вашему аккаунту",
        "gif.why.off": "Twitch сейчас выключил GIF в чате",
        "gif.why.channel": "На этом канале GIF не включены",
        "gif.why.tier": "GIF отправляют подписчики 2 и 3 уровня этого канала",
        "gif.why.tier1": "У вас подписка 1 уровня — GIF отправляют подписчики 2 и 3 уровня",
        "gif.why.tierErr": "Не удалось узнать уровень подписки — попробуйте ещё раз",
        "gif.why.nokey": "Twitch не прислал ключ GIPHY — попробуйте позже",
        "gif.why.fail": "Не удалось проверить, можно ли слать GIF — попробуйте ещё раз",
        "gif.err.giphy": "GIPHY не отвечает — попробуйте позже",
        "gif.err.send": "Не удалось отправить GIF — попробуйте ещё раз",
        "gif.err.bad": "Эту GIF нельзя отправить",
      },
      en: {
        "gif.tab": "GIF",
        "gif.title": "Twitch and GIPHY",
        "gif.why.setting": "GIFs are turned off in Ember settings",
        "gif.why.anon": "Log in to Twitch to send GIFs",
        "gif.why.nochannel": "Open a channel chat",
        "gif.why.unsupported": "Twitch has not enabled GIFs for your account yet",
        "gif.why.off": "Twitch has chat GIFs turned off right now",
        "gif.why.channel": "This channel does not have GIFs enabled",
        "gif.why.tier": "GIFs are for Tier 2 and Tier 3 subscribers of this channel",
        "gif.why.tier1": "You have a Tier 1 subscription — GIFs are for Tier 2 and Tier 3 subscribers",
        "gif.why.tierErr": "Could not check your subscription tier — please try again",
        "gif.why.nokey": "Twitch did not send the GIPHY key — try again later",
        "gif.why.fail": "Could not check whether you can send GIFs — please try again",
        "gif.err.giphy": "GIPHY is not responding — try again later",
        "gif.err.send": "Could not send the GIF — please try again",
        "gif.err.bad": "This GIF can't be sent",
      },
    });

    const now = () => performance.now();
    const meId = () => {
      const m = CPX.twitch.me();
      return m ? m.id : "";
    };

    function isGiphy(url) {
      if (typeof url !== "string" || !url) return false;
      try {
        const u = new URL(url);
        const h = u.hostname.toLowerCase();
        return u.protocol === "https:" && (h === "giphy.com" || h.endsWith(".giphy.com"));
      } catch (_) {
        return false;
      }
    }

    function strip(url) {
      url = String(url || "");
      const i = url.search(/[?#]/);
      return i >= 0 ? url.slice(0, i) : url;
    }
    const ID_RE = /^[A-Za-z0-9]{3,64}$/;

    function cleanGif(g) {
      if (!g || typeof g !== "object") return null;
      const out = {
        id: String(g.id || ""),
        title: String(g.title || "")
          .trim()
          .slice(0, 200),
        url: strip(g.url),
        preview: strip(g.preview),
        still: strip(g.still),
        w: Math.max(0, Math.min(10000, Number(g.w) || 0)),
        h: Math.max(0, Math.min(10000, Number(g.h) || 0)),
        user: String(g.user || "").slice(0, 64),
      };
      if (!ID_RE.test(out.id) || !isGiphy(out.url) || !isGiphy(out.preview) || !CPX.safe.imgUrl(out.preview))
        return null;

      if (!out.still && /\/200w\.(webp|gif)$/.test(out.preview))
        out.still = out.preview.replace(/200w\.(webp|gif)$/, "200w_s.gif");
      if (!isGiphy(out.still) || !CPX.safe.imgUrl(out.still)) out.still = "";
      return out;
    }

    function fromApi(o) {
      if (!o || typeof o !== "object") return null;
      const im = o.images || {};
      const fw = im.fixed_width || {};
      return cleanGif({
        id: o.id,
        title: o.title,
        url: im.original && im.original.url,

        preview: fw.webp || fw.url,
        still: im.fixed_width_still && im.fixed_width_still.url,
        w: fw.width,
        h: fw.height,
        user: o.username,
      });
    }

    const cfgCache = new Map();
    const cfgFlight = new Map();

    function config(channelId, fresh) {
      const key = channelId + "@" + meId();
      const c = cfgCache.get(key);
      if (!fresh && c && now() - c.at < c.ttl) return Promise.resolve(c.cfg);
      if (cfgFlight.has(key)) return cfgFlight.get(key);
      const p = CPX.gql
        .query(Q_CONFIG, { channelID: channelId }, { timeout: 15000 })
        .then((d) => {
          const o = d && d.gifPickerConfig;
          const cfg =
            o && typeof o === "object"
              ? {
                  enabled: !!o.isEnabled,
                  allowlisted: !!o.isAllowlisted,
                  apiKey: typeof o.apiKey === "string" ? o.apiKey : "",
                  rating: String(o.contentRating || ""),
                }
              : { missing: true };
          const good = !cfg.missing && cfg.enabled;
          cfgCache.set(key, { at: now(), ttl: good ? CONFIG_TTL : CONFIG_OFF_TTL, cfg });
          return cfg;
        })
        .finally(() => cfgFlight.delete(key));
      cfgFlight.set(key, p);
      return p;
    }

    const tierCache = new Map();
    const tierFlight = new Map();

    function ownTier(channelId, fresh) {
      const key = channelId + "@" + meId();
      const c = tierCache.get(key);
      if (!fresh && c && now() - c.at < TIER_TTL) return Promise.resolve(c.tier);
      if (tierFlight.has(key)) return tierFlight.get(key);
      const p = CPX.gql
        .query(Q_TIER, { id: channelId }, { timeout: 15000 })
        .then((d) => {
          const b = d && d.user && d.user.self && d.user.self.subscriptionBenefit;

          const n = b && b.tier ? parseInt(String(b.tier).charAt(0), 10) : 0;
          const tier = Number.isFinite(n) ? Math.max(0, Math.min(3, n)) : 0;
          tierCache.set(key, { at: now(), tier });
          return tier;
        })
        .finally(() => tierFlight.delete(key));
      tierFlight.set(key, p);
      return p;
    }

    function verdict(ok, code, hidden, reason, extra) {
      return Object.assign(
        { ok, code, hidden: !!hidden, reason: ok ? "" : reason || t("gif.why." + code) },
        extra || {},
      );
    }

    async function realAvailable(channelId, opts) {
      const fresh = !!(opts && opts.fresh);
      if (CPX.settings.get("input.gifs") === false) return verdict(false, "setting", true);
      const me = CPX.twitch.me();
      if (!me) return verdict(false, "anon");
      if (!channelId) return verdict(false, "nochannel");
      let cfg;
      try {
        cfg = await config(channelId, fresh);
      } catch (e) {
        log.warn("конфиг GIF не получен:", e && e.code, e && e.message);
        return verdict(false, "error", false, CPX.gql.describe(e));
      }
      if (cfg.missing) return verdict(false, "unsupported", true);
      if (!cfg.enabled) return verdict(false, "off", true);
      if (!cfg.allowlisted) return verdict(false, "channel");
      if (!cfg.apiKey) return verdict(false, "error", false, t("gif.why.nokey"));

      if (me.id === channelId) return verdict(true, "ok", false, "", { broadcaster: true, tier: 0 });
      let tier;
      try {
        tier = await ownTier(channelId, fresh);
      } catch (e) {
        log.warn("уровень подписки не получен:", e && e.code, e && e.message);
        return verdict(false, "error", false, t("gif.why.tierErr"));
      }
      if (tier < MIN_TIER)
        return verdict(false, "tier", false, t(tier === 1 ? "gif.why.tier1" : "gif.why.tier"), { tier });
      return verdict(true, "ok", false, "", { tier, broadcaster: false });
    }

    const RATING = { G: "g", G_PG: "pg", G_PG_PG13: "pg-13" };

    const ratingParam = (r) => RATING[String(r || "").toUpperCase()] || "g";

    function giphyError(msg, extra) {
      return Object.assign(new Error(msg), { code: "giphy" }, extra || {});
    }

    async function realFeed(o) {
      const channelId = String((o && o.channelId) || "");
      const cfg = await config(channelId);
      if (cfg.missing || !cfg.enabled || !cfg.apiKey) throw giphyError("нет ключа GIPHY");
      const q = String(o.q || "")
        .trim()
        .slice(0, 100);
      const limit = Math.max(1, Math.min(50, Number(o.limit) || 24));
      const offset = Math.max(0, Math.min(4999, Number(o.offset) || 0));
      const u = new URL("https://api.giphy.com/v1/gifs/" + (q ? "search" : "trending"));
      const sp = u.searchParams;
      sp.set("api_key", cfg.apiKey);
      if (q) sp.set("q", q);
      sp.set("limit", String(limit));
      sp.set("offset", String(offset));
      sp.set("rating", ratingParam(cfg.rating));
      sp.set("bundle", "messaging_non_clips");

      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), GIPHY_TIMEOUT);
      const outer = o.signal;
      const onAbort = () => ctl.abort();
      if (outer) {
        if (outer.aborted) ctl.abort();
        else outer.addEventListener("abort", onAbort, { once: true });
      }
      let r;
      let j;
      try {
        r = await fetch(u.href, { signal: ctl.signal, credentials: "omit", cache: "no-store" });
        j = r.ok ? await r.json() : null;
      } catch (e) {
        if (outer && outer.aborted) throw Object.assign(new Error("отменено"), { code: "abort" });
        throw giphyError("GIPHY: " + (e && e.name === "AbortError" ? "нет ответа" : "сеть"));
      } finally {
        clearTimeout(timer);
        if (outer) outer.removeEventListener("abort", onAbort);
      }
      if (!r.ok) throw giphyError("GIPHY: " + r.status, { status: r.status });
      const data = j && Array.isArray(j.data) ? j.data : [];
      const gifs = [];
      for (const x of data) {
        const g = CPX.safely("gif:parse", () => fromApi(x));
        if (g) gifs.push(g);
      }
      const pg = (j && j.pagination) || {};

      return { gifs, total: Number(pg.total_count) || 0, got: data.length };
    }

    const coolUntil = new Map();
    const rejectedAt = new Map();
    const inFlight = new Set();

    function cooldownLeft(channelId) {
      const u = coolUntil.get(String(channelId || ""));
      const left = u ? u - now() : 0;
      return left > 0 ? Math.ceil(left / 1000) : 0;
    }
    function isRejected(channelId, gifId) {
      const at = rejectedAt.get(channelId + "/" + gifId);
      return at != null && now() - at < REJECT_TTL;
    }
    function setCooldown(channelId, secs) {
      coolUntil.set(channelId, now() + Math.max(0, secs) * 1000);
      ev.emit("cooldown", { channelId, seconds: Math.max(0, secs) });
    }

    async function realSend(channelId, gif, opts) {
      channelId = String(channelId || "");
      const g = cleanGif(gif);
      if (!channelId || !g) return { outcome: "failed", error: t("gif.err.bad") };
      if (inFlight.has(channelId)) return { outcome: "busy" };
      if (isRejected(channelId, g.id)) return { outcome: "rejected" };
      const left = cooldownLeft(channelId);
      if (left > 0) return { outcome: "cooldown", seconds: left };
      const input = { channelID: channelId, gifID: g.id, gifURL: g.url };

      const term = String((opts && opts.searchTerm) || "")
        .trim()
        .slice(0, 100);
      if (term) input.searchTerm = term;
      inFlight.add(channelId);
      let data;
      try {
        data = await CPX.gql.mutate(M_SEND, { input }, { timeout: 20000 });
      } catch (e) {
        log.warn("отправка GIF не удалась:", e && e.code, e && e.message);
        return { outcome: "failed", error: CPX.gql.describe(e) };
      } finally {
        inFlight.delete(channelId);
      }
      const r = data && data.sendGifMessage;
      if (!r || typeof r !== "object") {
        log.warn("пустой ответ на отправку GIF");
        return { outcome: "failed", error: t("gif.err.send") };
      }
      const err = r.error ? String(r.error) : "";
      const secs =
        typeof r.secondsUntilCanSend === "number" && Number.isFinite(r.secondsUntilCanSend)
          ? r.secondsUntilCanSend
          : null;
      if (err) {
        log.warn("Twitch отклонил GIF:", err, "ждать:", secs);
        if (err === "TEMPORARILY_UNAVAILABLE") return { outcome: "unavailable", code: err };
        if (secs != null) {
          const s = Math.max(1, Math.round(secs));
          setCooldown(channelId, s);
          return { outcome: "cooldown", seconds: s, code: err };
        }
        rejectedAt.set(channelId + "/" + g.id, now());
        ev.emit("rejected", { channelId, gifId: g.id });
        return { outcome: "rejected", code: err };
      }
      const mid = r.message && r.message.id ? String(r.message.id) : "";
      if (!mid) {
        log.warn("ответ без ошибки и без сообщения");
        return { outcome: "failed", error: t("gif.err.send") };
      }
      const cool = secs && secs > 0 ? Math.round(secs) : COOLDOWN_AFTER_SEND;
      setCooldown(channelId, cool);
      ev.emit("sent", { channelId, gif: g, messageId: mid });
      log.info("GIF отправлена:", g.id);
      return { outcome: "sent", messageId: mid, seconds: cool };
    }

    let favRaw = null;
    let favParsed = [];
    let favLocal = null;
    let favPending = 0;

    function favorites() {
      const raw = favLocal || CPX.settings.get(FAV_KEY);
      if (raw === favRaw) return favParsed;
      const out = [];
      const seen = new Set();
      for (const r of Array.isArray(raw) ? raw : []) {
        const g =
          r && typeof r === "object"
            ? cleanGif({ id: r.i, title: r.t, url: r.u, preview: r.p, still: r.s, w: r.w, h: r.h })
            : null;
        if (!g || seen.has(g.id)) continue;
        seen.add(g.id);
        out.push(g);
        if (out.length >= FAV_MAX) break;
      }
      favRaw = raw;
      favParsed = out;
      return out;
    }
    const isFavorite = (id) => favorites().some((g) => g.id === id);
    const packFav = (g) => ({ i: g.id, t: g.title, u: g.url, p: g.preview, s: g.still || undefined, w: g.w, h: g.h });

    function toggleFavorite(gif) {
      const g = cleanGif(gif);
      if (!g) return false;
      const cur = favorites();
      const on = !cur.some((x) => x.id === g.id);
      const next = on ? [g].concat(cur) : cur.filter((x) => x.id !== g.id);
      favLocal = next.slice(0, FAV_MAX).map(packFav);
      favPending++;
      favSent = favSig();
      ev.emit("favorites", { id: g.id, on });
      CPX.settings
        .set(FAV_KEY, favLocal)
        .catch((e) => log.warn("избранное не сохранилось:", e && e.message))
        .finally(() => {
          favPending--;
        });
      return on;
    }

    function favSig() {
      return favorites()
        .map((g) => g.id)
        .join(",");
    }
    let favSent = null;
    CPX.settings.on(FAV_KEY, () => {
      if (!favPending) favLocal = null;
      const sig = favSig();
      if (sig === favSent) return;
      favSent = sig;
      ev.emit("favorites", {});
    });

    function replyActive() {
      if (document.querySelector(".cpx-reply-tray__head")) return true;
      const K = CPX.listKit;
      const inst = K && typeof K.inputTray === "function" ? CPX.safely("gif:tray", () => K.inputTray()) : null;
      const tray = inst && inst.props && inst.props.tray;
      return !!(tray && tray.type === "reply");
    }

    const api = {
      available(channelId, opts) {
        const id = String(channelId || "");
        const run = () => realAvailable(id, opts);
        return Promise.resolve()
          .then(run)
          .catch((e) => {
            CPX.report("gif:available", e);
            return verdict(false, "error", false, t("gif.why.fail"));
          });
      },
      feed: (o) => realFeed(o || {}),
      send(channelId, gif, opts) {
        const ch = String(channelId || "");
        const g = cleanGif(gif);
        if (!ch || !g) return Promise.resolve({ outcome: "failed", error: t("gif.err.bad") });
        if (inFlight.has(ch)) return Promise.resolve({ outcome: "busy" });
        if (isRejected(ch, g.id)) return Promise.resolve({ outcome: "rejected" });
        const left = cooldownLeft(ch);
        if (left > 0) return Promise.resolve({ outcome: "cooldown", seconds: left });

        return realSend(channelId, gif, opts).catch((e) => {
          CPX.report("gif:send", e);
          return { outcome: "failed", error: t("gif.err.send") };
        });
      },
      cooldownLeft,
      isRejected,
      favorites,
      isFavorite,
      toggleFavorite,
      replyActive,
      cleanGif,
      on: (name, fn) => ev.on(name, fn),
      tabLabel: () => t("gif.tab"),
      title: () => t("gif.title"),
    };

    CPX.diag.add("gif", () => ({
      configs: cfgCache.size,
      tiers: tierCache.size,
      favorites: favorites().length,
      cooldowns: [...coolUntil.keys()].filter((c) => cooldownLeft(c) > 0).length,
      rejected: rejectedAt.size,
    }));

    return api;
  })();
}
