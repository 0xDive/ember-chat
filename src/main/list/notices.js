export default function mainListNotices(CPX) {
  const K = CPX.listKit;
  const T = () => K.T();
  const ANON_ID = "274598607";
  const isRu = () => CPX.i18n.lang === "ru";

  const live = (ev) => !K.evImport && !(ev && (ev.isHistorical || (ev.message && ev.message.isHistorical)));
  const banners = () => CPX.listBanners || null;

  CPX.i18n.add({
    ru: {
      "ev.sub": "{u} оформил подписку Tier {t}!",
      "ev.sub.n": "Оформил подписку Tier {t}!",
      "ev.subPrime": "{u} оформил Prime-подписку!",
      "ev.subPrime.n": "Оформил подписку по Prime!",
      "ev.subPlain": "{u} оформил подписку!",
      "ev.subPlain.n": "Оформил подписку!",
      "ev.subAdv": "{u} оформил подписку Tier {t} на {d} вперёд!",
      "ev.subAdv.n": "Оформил подписку Tier {t} на {d} вперёд!",
      "ev.resub": "{u} продлил подписку Tier {t} — уже {m} с нами!",
      "ev.resub.n": "Продлил подписку Tier {t} — уже {m} с нами!",
      "ev.resubPrime": "{u} продлил Prime-подписку — уже {m} с нами!",
      "ev.resubPrime.n": "Продлил Prime-подписку — уже {m} с нами!",
      "ev.resubPlain": "{u} продлил подписку — уже {m} с нами!",
      "ev.resubPlain.n": "Продлил подписку — уже {m} с нами!",
      "ev.resubAdv": "{u} оформил подписку Tier {t} на {d} вперёд — суммарно уже {m}!",
      "ev.resubAdv.n": "Оформил подписку Tier {t} на {d} вперёд — суммарно уже {m}!",
      "ev.streak": " Серия: {s} подряд.",
      "ev.giftMonth": "{u} продолжает подарочную подписку от {g}: {k}-й месяц из {all}.",
      "ev.giftMonth.n": "Подарочная подписка от {g}: {k}-й месяц из {all}.",
      "ev.gift": "{u} подарил подписку Tier {t} для {r}!",
      "ev.giftM": "{u} подарил подписку Tier {t} на {d} для {r}!",
      "ev.giftTotal": " Всего подарено {n} на канале.",
      "ev.bomb": "{u} дарит {n} Tier {t} случайным зрителям!",
      "ev.bombBonus": "Twitch добавил {n} к подарку {g}!",
      "ev.bombExtra": "{u} добавил {n} и ещё {b} бонусом к подарку {g}!",
      "ev.giftUp": "{u} продолжает за свой счёт подписку, подаренную {g}!",
      "ev.giftUpAnon": "{u} продолжает за свой счёт подписку, подаренную анонимом!",
      "ev.promo": " Акция «{p}»: продлили уже {n}.",
      "ev.primeUp": "{u} перешёл с Prime на подписку Tier {t}!",
      "ev.payFwd": "{u} передаёт добро дальше — дарит подписку для {r}!",
      "ev.payFwdComm": "{u} передаёт добро дальше — дарит подписки сообществу канала!",
      "ev.extend": "{u} продлил подписку Tier {t} до {m}!",
      "ev.primeGift": "{r} получил подарок «{g}» от {s}!",
      "ev.subsid": "{u} получает скидку 50% на подписку от {b}!",
      "ev.subsidGift": "{u} получает скидку 50% на {n} от {b}!",
      "ev.matchBase": "{u} получает {n} бонусом при поддержке {b}!",
      "ev.matchSum": "{b} дарит {n} Tier {t} сообществу канала!",
      "ev.matchOne": "{b} дарит подписку Tier {t} для {r}!",
      "ev.shop": "{u} купил у {b}",
      "ev.shopAnon": "Покупка у {b}",
      "ev.drops": "Подарок от {u} засчитал прогресс дропсов {n}!",
      "ev.dropsNoN": "Подарок от {u} засчитал прогресс дропсов!",
      "ev.rgSubgift": "Подарок {u} открыл смайлики ещё {n}!",
      "ev.rgSub": "Подписка {u} открыла смайлики ещё {n}!",
      "ev.rgCheer": "Cheer от {u} открыл смайлики ещё {n}!",
      "ev.watch": "{u} смотрит {n} подряд!",
      "ev.watch.n": "Смотрит {n} подряд!",
      "ev.modiv": "{u} модерирует канал уже {d}!",
      "ev.modiv.n": "Модерирует канал уже {d}!",
      "ev.bitsBadge": "{u} только что получил новый значок Bits — {b}!",
      "ev.bitsBadge.n": "Получил новый значок Bits — {b}!",
      "ev.social": "{u} получил значок соцсетей уровня {l}!",
      "ev.social.n": "Получил значок соцсетей уровня {l}!",
      "ev.firstCheer": "{u} впервые отправил Cheer!",
      "ev.firstCheer.n": "Впервые отправил Cheer!",
      "ev.raid": "Рейд от {u} — присоединилось {n}!",
      "ev.raidNoN": "Рейд от {u}!",
      "ev.unraid": "Рейд отменён.",
      "ev.shoutout": "Отметка канала: {c}",
      "ev.charity": "{u} пожертвовал {a} в поддержку «{c}»",
      "ev.challenge": "{u} вносит {n} в испытание «{c}»",
      "ev.challengeMany": "{u} и ещё {k} вносят баллы в испытание «{c}»",
      "ev.subsOn": "Включён режим «только для подписчиков».",
      "ev.subsOff": "Режим «только для подписчиков» выключен.",
      "ev.emoteOn": "Включён режим «только смайлики».",
      "ev.emoteOff": "Режим «только смайлики» выключен.",
      "ev.followOn": "Включён режим «только для фолловеров».",
      "ev.followOnAge": "Включён режим «только для фолловеров» (стаж: {d}).",
      "ev.followOff": "Режим «только для фолловеров» выключен.",
      "ev.slowOn": "Включён медленный режим (интервал: {d}).",
      "ev.slowOff": "Медленный режим выключен.",
      "ev.uniqOn": "Включён режим «без повторов».",
      "ev.uniqOff": "Режим «без повторов» выключен.",
      "ev.welcome": "Добро пожаловать в чат {c}!",
      "ev.mods": "Модераторы этого канала: {l}.",
      "ev.noMods": "У этого канала нет модераторов.",
      "ev.clear": "Чат очищен модератором.",
      "ev.toUser": "{u} получил мут на {d}.",
      "ev.banUser": "{u} забанен.",
      "ev.delUser": "Сообщение от {u} удалено: {m}",
      "ev.reason": "Причина: {r}",
      "ev.mTimeout": "{m} замутил {u} на {d}.",
      "ev.mBan": "{m} забанил {u}.",
      "ev.mUnban": "{m} разбанил {u}.",
      "ev.mUntimeout": "{m} размутил {u}.",
      "ev.mDelete": "{m} удалил сообщение от {u}: {t}",
      "ev.mWarn": "{m} предупредил {u}.",
      "ev.mWarnR": "{m} предупредил {u}: {r}",
      "ev.mClear": "{m} очистил чат.",
      "ev.mModeOn": "{m} включил режим «{x}».",
      "ev.mModeOnArg": "{m} включил режим «{x}» ({a}).",
      "ev.mModeOff": "{m} выключил режим «{x}».",
      "ev.x.subs": "только для подписчиков",
      "ev.x.emote": "только смайлики",
      "ev.x.follow": "только для фолловеров",
      "ev.x.slow": "медленный",
      "ev.x.uniq": "без повторов",
      "ev.mMod": "{m} назначил модератором {u}.",
      "ev.mUnmod": "{m} снял с модераторов {u}.",
      "ev.mRaid": "{m} начал рейд на {u}.",
      "ev.mUnraid": "{m} отменил рейд на {u}.",
      "ev.mTermAddB": "{m} добавил {w} в список запрещённых слов AutoMod.",
      "ev.mTermDelB": "{m} убрал {w} из списка запрещённых слов AutoMod.",
      "ev.mTermAddP": "{m} добавил {w} в список разрешённых слов AutoMod.",
      "ev.mTermDelP": "{m} убрал {w} из списка разрешённых слов AutoMod.",
      "ev.mAutomodOn": "AutoMod включён на этом канале.",
      "ev.mVip": "{m} добавил {u} в число VIP этого канала.",
      "ev.vipNew": "{u} теперь VIP этого канала.",
      "ev.mUnbanReqOk": "{m} одобрил запрос на разбан от {u}.",
      "ev.mUnbanReqNo": "{m} отклонил запрос на разбан от {u}.",
      "ev.youTimeout": "Вас замутили на {d}.",
      "ev.youBan": "Вы забанены.",
      "ev.youUntimeout": "Мут снят — можете писать.",
      "ev.youUnban": "Разбан — вы снова в чате.",
      "ev.reward": "{u} активировал {r}",
      "ev.reward.n": "Активировано: {r}",
    },
    en: {
      "ev.sub": "{u} subscribed at Tier {t}!",
      "ev.sub.n": "Subscribed at Tier {t}!",
      "ev.subPrime": "{u} subscribed with Prime!",
      "ev.subPrime.n": "Subscribed with Prime!",
      "ev.subPlain": "{u} subscribed!",
      "ev.subPlain.n": "Subscribed!",
      "ev.subAdv": "{u} subscribed at Tier {t} for {d} in advance!",
      "ev.subAdv.n": "Subscribed at Tier {t} for {d} in advance!",
      "ev.resub": "{u} resubscribed at Tier {t} — {m} with us so far!",
      "ev.resub.n": "Resubscribed at Tier {t} — {m} with us so far!",
      "ev.resubPrime": "{u} resubscribed with Prime — {m} with us so far!",
      "ev.resubPrime.n": "Resubscribed with Prime — {m} with us so far!",
      "ev.resubPlain": "{u} resubscribed — {m} with us so far!",
      "ev.resubPlain.n": "Resubscribed — {m} with us so far!",
      "ev.resubAdv": "{u} subscribed at Tier {t} for {d} in advance — {m} in total!",
      "ev.resubAdv.n": "Subscribed at Tier {t} for {d} in advance — {m} in total!",
      "ev.streak": " Streak: {s} in a row.",
      "ev.giftMonth": "{u}'s gift sub from {g} continues: month {k} of {all}.",
      "ev.giftMonth.n": "Gift sub from {g}: month {k} of {all}.",
      "ev.gift": "{u} gifted a Tier {t} sub to {r}!",
      "ev.giftM": "{u} gifted a Tier {t} sub for {d} to {r}!",
      "ev.giftTotal": " {n} gifted in the channel so far.",
      "ev.bomb": "{u} is gifting {n} (Tier {t}) to random viewers!",
      "ev.bombBonus": "Twitch added {n} to {g}'s gift!",
      "ev.bombExtra": "{u} added {n} plus {b} as a bonus to {g}'s gift!",
      "ev.giftUp": "{u} is continuing the gift sub they got from {g}!",
      "ev.giftUpAnon": "{u} is continuing the gift sub they got from an anonymous gifter!",
      "ev.promo": " {p}: {n} continued so far.",
      "ev.primeUp": "{u} converted from Prime to a Tier {t} sub!",
      "ev.payFwd": "{u} is paying it forward — gifting a sub to {r}!",
      "ev.payFwdComm": "{u} is paying it forward — gifting subs to the channel community!",
      "ev.extend": "{u} extended their Tier {t} sub through {m}!",
      "ev.primeGift": "{r} got a gift ({g}) from {s}!",
      "ev.subsid": "{u} got a 50% off sub from {b}!",
      "ev.subsidGift": "{u} got 50% off {n} from {b}!",
      "ev.matchBase": "{u} got {n} as a bonus thanks to {b}!",
      "ev.matchSum": "{b} is gifting {n} (Tier {t}) to the community!",
      "ev.matchOne": "{b} gifted a Tier {t} sub to {r}!",
      "ev.shop": "{u} purchased from {b}",
      "ev.shopAnon": "Purchase from {b}",
      "ev.drops": "{u}'s gift gave Drops progress to {n}!",
      "ev.dropsNoN": "{u}'s gift gave Drops progress!",
      "ev.rgSubgift": "{u}'s gift unlocked emotes for {n} more!",
      "ev.rgSub": "{u}'s sub unlocked emotes for {n} more!",
      "ev.rgCheer": "{u}'s Cheer unlocked emotes for {n} more!",
      "ev.watch": "{u} has watched {n} in a row — a watch streak!",
      "ev.watch.n": "Watched {n} in a row — a watch streak!",
      "ev.modiv": "{u} has been a moderator for {d}!",
      "ev.modiv.n": "Has been a moderator for {d}!",
      "ev.bitsBadge": "{u} just earned a new {b} Bits badge!",
      "ev.bitsBadge.n": "Just earned a new {b} Bits badge!",
      "ev.social": "{u} earned a Level {l} Social Media Badge!",
      "ev.social.n": "Earned a Level {l} Social Media Badge!",
      "ev.firstCheer": "{u} sent their first Cheer!",
      "ev.firstCheer.n": "Sent their first Cheer!",
      "ev.raid": "Raid from {u} — {n} joined!",
      "ev.raidNoN": "Raid from {u}!",
      "ev.unraid": "The raid has been canceled.",
      "ev.shoutout": "Shoutout: {c}",
      "ev.charity": "{u} donated {a} to {c}",
      "ev.challenge": "{u} contributed {n} to the challenge “{c}”",
      "ev.challengeMany": "{u} and {k} more contributed to the challenge “{c}”",
      "ev.subsOn": "This room is now in subscribers-only mode.",
      "ev.subsOff": "This room is no longer in subscribers-only mode.",
      "ev.emoteOn": "This room is now in emote-only mode.",
      "ev.emoteOff": "This room is no longer in emote-only mode.",
      "ev.followOn": "This room is now in followers-only mode.",
      "ev.followOnAge": "This room is now in followers-only mode ({d}).",
      "ev.followOff": "This room is no longer in followers-only mode.",
      "ev.slowOn": "This room is now in slow mode. You may send messages every {d}.",
      "ev.slowOff": "This room is no longer in slow mode.",
      "ev.uniqOn": "This room is now in unique-chat mode.",
      "ev.uniqOff": "This room is no longer in unique-chat mode.",
      "ev.welcome": "Welcome to the chat room!",
      "ev.mods": "The moderators of this channel are: {l}.",
      "ev.noMods": "There are no moderators of this channel.",
      "ev.clear": "Chat has been cleared by a moderator.",
      "ev.toUser": "{u} has been timed out for {d}.",
      "ev.banUser": "{u} has been permanently banned.",
      "ev.delUser": "A message from {u} was deleted: {m}",
      "ev.reason": "Reason: {r}",
      "ev.mTimeout": "{m} timed out {u} for {d}.",
      "ev.mBan": "{m} banned {u}.",
      "ev.mUnban": "{m} unbanned {u}.",
      "ev.mUntimeout": "{m} untimed out {u}.",
      "ev.mDelete": "{m} deleted a message from {u} saying: {t}",
      "ev.mWarn": "{m} has warned {u}.",
      "ev.mWarnR": "{m} has warned {u}: {r}",
      "ev.mClear": "{m} cleared the chat.",
      "ev.mModeOn": "{m} turned on {x} mode.",
      "ev.mModeOnArg": "{m} turned on {x} mode ({a}).",
      "ev.mModeOff": "{m} turned off {x} mode.",
      "ev.x.subs": "subscribers-only",
      "ev.x.emote": "emote-only",
      "ev.x.follow": "followers-only",
      "ev.x.slow": "slow",
      "ev.x.uniq": "unique-chat",
      "ev.mMod": "{m} modded {u}.",
      "ev.mUnmod": "{m} unmodded {u}.",
      "ev.mRaid": "{m} initiated a raid to {u}.",
      "ev.mUnraid": "{m} canceled the raid to {u}.",
      "ev.mTermAddB": "{m} added {w} as a blocked term on AutoMod.",
      "ev.mTermDelB": "{m} removed {w} as a blocked term on AutoMod.",
      "ev.mTermAddP": "{m} added {w} as a permitted term on AutoMod.",
      "ev.mTermDelP": "{m} removed {w} as a permitted term on AutoMod.",
      "ev.mAutomodOn": "AutoMod has been enabled for this channel.",
      "ev.mVip": "{m} has added {u} to the VIPs of this channel.",
      "ev.vipNew": "{u} is now a VIP of this channel.",
      "ev.mUnbanReqOk": "{m} approved the unban request from {u}.",
      "ev.mUnbanReqNo": "{m} denied the unban request from {u}.",
      "ev.youTimeout": "You were timed out for {d}.",
      "ev.youBan": "You are banned.",
      "ev.youUntimeout": "Your timeout was lifted — you can chat again.",
      "ev.youUnban": "You were unbanned — welcome back.",
      "ev.reward": "{u} redeemed {r}",
      "ev.reward.n": "Redeemed: {r}",
    },
  });

  const bold = (t) => K.span("cpx-evb", String(t == null ? "" : t));
  const dur = (secs) => CPX.modSlider.short(Math.max(1, Number(secs) || 0));
  const subIcon = (m) => (m && m.prime ? "emmCrown" : "cardStar");

  const userOf = (u) => (u && (u.username || u.login || u.displayName) ? K.evUser(u) : K.evAnon());
  const nick = (login, name, id, color) => K.evNick({ login, name, id, color });

  const anonUser = (ev) => !ev.user || String(ev.user.userID || "") === ANON_ID;

  function join(main, extra) {
    if (!extra) return main;
    const f = document.createDocumentFragment();
    f.append(main, extra);
    return f;
  }

  function subText(ev, withNick) {
    const m = ev.methods || {};
    const tier = K.evTier(m.plan);
    const sfx = withNick ? "" : ".n";
    const v = { u: withNick ? userOf(ev.user) : null, t: tier || 1 };
    const mm = ev.multiMonthInfo;
    if (mm && mm.multiMonthDuration > 1 && !mm.multiMonthTenure)
      return K.evT("ev.subAdv" + sfx, Object.assign(v, { d: K.evCount(mm.multiMonthDuration, "months") }));
    if (m.prime) return K.evT("ev.subPrime" + sfx, v);
    if (!tier) return K.evT("ev.subPlain" + sfx, v);
    return K.evT("ev.sub" + sfx, v);
  }
  function buildSub(ev) {
    return K.ev({
      cat: "sub",
      icon: subIcon(ev.methods),
      text: subText(ev, true),
      tail: K.evGoal(ev.goalInfo),
      shared: K.evSharedId(ev),
    });
  }

  function resubText(ev, withNick) {
    const m = ev.methods || {};
    const tier = K.evTier(m.plan);
    const cum = Number(ev.cumulativeMonths) || Number(ev.months) || 0;
    const sfx = withNick ? "" : ".n";
    const v = { u: withNick ? userOf(ev.user) : null, t: tier || 1, m: K.evCount(cum, "months") };
    const g = ev.multiMonthGiftInfo;
    if (ev.wasGift && g && g.giftMonthBeingRedeemed > 0 && g.giftedMonths > 1) {
      const gifter = g.anonGift || !g.gifterLogin ? K.evAnon() : nick(g.gifterLogin, g.gifterName, g.gifterId);
      return K.evT(
        "ev.giftMonth" + sfx,
        Object.assign(v, { g: gifter, k: K.num(g.giftMonthBeingRedeemed), all: K.num(g.giftedMonths) }),
      );
    }
    const mm = ev.multiMonthInfo;
    if (mm && mm.multiMonthDuration > 1 && !mm.multiMonthTenure)
      return K.evT("ev.resubAdv" + sfx, Object.assign(v, { d: K.evCount(mm.multiMonthDuration, "months") }));

    if (cum < 2) return subText(ev, withNick);
    const main = K.evT((m.prime ? "ev.resubPrime" : tier ? "ev.resub" : "ev.resubPlain") + sfx, v);
    const streak =
      ev.shouldShareStreakTenure && Number(ev.streakMonths) > 0
        ? K.evT("ev.streak", { s: K.evCount(Number(ev.streakMonths), "months") })
        : null;
    return join(main, streak);
  }
  function buildResub(ev) {
    const inner = K.evInner(ev.message);
    return K.ev({
      cat: "sub",
      icon: subIcon(ev.methods),
      text: resubText(ev, !inner),
      inner,
      tail: K.evGoal(ev.goalInfo),
      shared: K.evSharedId(ev),
    });
  }

  function giftText(ev, anon) {
    const m = ev.methods || {};
    const u = anon ? K.evAnon() : userOf(ev.user);
    const r = nick(ev.recipientLogin, ev.recipientDisplayName, ev.recipientID);
    const t = K.evTier(m.plan) || 1;
    const months = Number(ev.giftMonths) || 1;
    const main =
      months > 1 ? K.evT("ev.giftM", { u, r, t, d: K.evCount(months, "months") }) : K.evT("ev.gift", { u, r, t });
    const total =
      !anon && Number(ev.senderCount) > 1
        ? K.evT("ev.giftTotal", { n: K.evCount(Number(ev.senderCount), "subs") })
        : null;
    return join(main, total);
  }
  function buildGift(ev, anonType) {
    const anon = anonType || anonUser(ev);

    const gifter = anon ? "anon" : String((ev.user && (ev.user.username || ev.user.login)) || "").toLowerCase();
    const recipient = nick(ev.recipientLogin, ev.recipientDisplayName, ev.recipientID);
    if (K.evBombTake(gifter, recipient)) return K.EV_SKIP;
    return K.ev({
      cat: "sub",
      icon: "evGift",
      text: giftText(ev, anon),
      tail: K.evGoal(ev.goalInfo),
      shared: K.evSharedId(ev),
    });
  }

  function buildBomb(ev, anonType) {
    const anon = anonType || anonUser(ev);
    const n = Number(ev.massGiftCount) || 0;
    const t = K.evTier(ev.plan) || 1;
    let text;
    if (ev.giftMatch === "bonus") {
      text = K.evT("ev.bombBonus", {
        n: K.evCount(Number(ev.giftMatchBonusCount) || n, "giftSubs"),
        g: bold(ev.giftMatchGifterDisplayName || ""),
      });
    } else if (ev.giftMatch === "extra") {
      text = K.evT("ev.bombExtra", {
        u: userOf(ev.user),
        n: K.evCount(Number(ev.giftMatchExtraCount) || n, "giftSubs"),
        b: K.evCount(Number(ev.giftMatchBonusCount) || 0, "giftSubs"),
        g: bold(ev.giftMatchGifterDisplayName || ""),
      });
    } else {
      const total =
        !anon && Number(ev.senderCount) > 1
          ? K.evT("ev.giftTotal", { n: K.evCount(Number(ev.senderCount), "subs") })
          : null;
      text = join(K.evT("ev.bomb", { u: anon ? K.evAnon() : userOf(ev.user), n: K.evCount(n, "giftSubs"), t }), total);
    }
    const built = K.ev({ cat: "sub", icon: "evGift", text, tail: K.evGoal(ev.goalInfo), shared: K.evSharedId(ev) });
    const gifter = anon ? "anon" : String((ev.user && (ev.user.username || ev.user.login)) || "").toLowerCase();

    K.evBomb(built, gifter, n);
    if (live(ev) && banners() && n >= banners().GIFT_MIN)
      banners().gifts({ user: anon ? null : ev.user, count: n, shared: K.evSharedId(ev) });
    return built;
  }

  function buildGiftUp(ev, anonType) {
    const u = userOf(ev.user);
    const main = anonType
      ? K.evT("ev.giftUpAnon", { u })
      : K.evT("ev.giftUp", { u, g: nick(ev.senderLogin, ev.senderName) });
    const promo =
      ev.promoName && Number(ev.promoGiftTotal) > 0
        ? K.evT("ev.promo", { p: ev.promoName, n: K.evCount(Number(ev.promoGiftTotal), "subs") })
        : null;
    return K.ev({
      cat: "sub",
      icon: "cardStar",
      text: join(main, promo),
      tail: K.evGoal(ev.goalInfo),
      shared: K.evSharedId(ev),
    });
  }
  const buildPrimeUp = (ev) =>
    K.ev({
      cat: "sub",
      icon: "cardStar",
      text: K.evT("ev.primeUp", { u: userOf(ev.user), t: K.evTier(ev.plan) || 1 }),
      tail: K.evGoal(ev.goalInfo),
      shared: K.evSharedId(ev),
    });
  function buildPayFwd(ev, community) {
    const u = userOf(ev.user);
    const r = ev.recipient || {};
    const text = community
      ? K.evT("ev.payFwdComm", { u })
      : K.evT("ev.payFwd", { u, r: nick(r.login, r.displayName, r.id) });
    return K.ev({ cat: "sub", icon: "cardStar", text, shared: K.evSharedId(ev) });
  }
  function monthName(n) {
    const m = Math.round(Number(n) || 0);
    if (m < 1 || m > 12) return String(n || "");
    try {
      const s = new Intl.DateTimeFormat(K.lang(), { day: "numeric", month: "long" }).format(new Date(2026, m - 1, 15));
      return isRu()
        ? s.replace(/[\d\s.]+/g, " ").trim()
        : new Intl.DateTimeFormat(K.lang(), { month: "long" }).format(new Date(2026, m - 1, 15));
    } catch (_) {
      return String(m);
    }
  }
  const buildExtend = (ev) =>
    K.ev({
      cat: "sub",
      icon: "cardStar",
      text: K.evT("ev.extend", {
        u: userOf(ev.user),
        t: K.evTier(ev.plan || (ev.methods && ev.methods.plan)) || 1,
        m: monthName(ev.benefitEndMonth),
      }),
      tail: K.evGoal(ev.goalInfo),
    });
  const buildPrimeGift = (ev) =>
    K.ev({
      cat: "sub",
      icon: "evGift",
      text: K.evT("ev.primeGift", { r: bold(ev.receiver || ""), g: ev.giftName || "", s: bold(ev.sender || "") }),
    });
  const brand = (ev) => bold(ev.advertiserName || "");
  const buildSubsid = (ev) =>
    K.ev({ cat: "sub", icon: "cardStar", text: K.evT("ev.subsid", { u: userOf(ev.user), b: brand(ev) }) });
  const buildSubsidGift = (ev) =>
    K.ev({
      cat: "sub",
      icon: "evGift",
      text: K.evT("ev.subsidGift", {
        u: userOf(ev.user),
        n: K.evCount(Number(ev.massGiftCount) || 0, "giftSubs"),
        b: brand(ev),
      }),
    });
  const buildMatchBase = (ev) =>
    K.ev({
      cat: "sub",
      icon: "evGift",
      text: K.evT("ev.matchBase", {
        u: anonUser(ev) ? K.evAnon() : userOf(ev.user),
        n: K.evCount(Number(ev.giftSubMatchQuantity) || 0, "giftSubs"),
        b: brand(ev),
      }),
    });
  const buildMatchSum = (ev) =>
    K.ev({
      cat: "sub",
      icon: "evGift",
      text: K.evT("ev.matchSum", {
        b: brand(ev),
        n: K.evCount(Number(ev.giftSubMatchQuantity) || 0, "giftSubs"),
        t: K.evTier(ev.plan) || 1,
      }),
    });
  const buildMatchOne = (ev) =>
    K.ev({
      cat: "sub",
      icon: "evGift",
      text: K.evT("ev.matchOne", {
        b: brand(ev),
        t: K.evTier(ev.plan) || 1,
        r: nick(ev.recipientLogin, ev.recipientDisplayName, ev.recipientID),
      }),
    });
  const buildShop = (ev) =>
    K.ev({
      cat: "gen",
      text:
        ev.isAnonymous || !ev.user
          ? K.evT("ev.shopAnon", { b: brand(ev) })
          : K.evT("ev.shop", { u: userOf(ev.user), b: brand(ev) }),
    });
  function buildDrops(ev) {
    const n = Number(ev.recipientCount) || 0;
    const u = ev.user && !anonUser(ev) ? userOf(ev.user) : K.evAnon();
    return K.ev({
      cat: "gen",
      icon: "evGift",
      text: n >= 1 ? K.evT("ev.drops", { u, n: K.evCount(n, "viewersTo") }) : K.evT("ev.dropsNoN", { u }),
    });
  }

  function buildRewardGift(ev) {
    const n = Number(ev.selectedCount) || Number(ev.totalRewardCount) || 0;
    if (!ev.userLogin && !ev.displayName) return null;
    const u = nick(ev.userLogin, ev.displayName, ev.userID);
    const t = String(ev.triggerType || "").toUpperCase();
    const key = t === "CHEER" ? "ev.rgCheer" : t === "SUBSCRIPTION" ? "ev.rgSub" : "ev.rgSubgift";
    return K.ev({
      cat: t === "CHEER" ? "bits" : "sub",
      icon: t === "CHEER" ? "evBits" : "evGift",
      text: K.evT(key, { u, n: K.evCount(n, "viewersTo") }),
    });
  }

  function buildMilestone(ev) {
    const inner = K.evInner(ev.message);
    const n = K.evCount(Number(ev.watchStreak) || 0, "streams");
    const u = nick(ev.viewerLogin, ev.viewerDisplayName, ev.viewerID);
    const text = inner ? K.evT("ev.watch.n", { n }) : K.evT("ev.watch", { u, n });
    let tail = null;
    if (Number(ev.copoReward) > 0) {
      tail = K.span("cpx-ev__pts", "");
      tail.append("+", K.evPoints(14), K.num(Number(ev.copoReward)));
    }
    return K.ev({ cat: "streak", text, inner, tail, shared: K.evSharedId(ev) });
  }
  function buildModiversary(ev) {
    const inner = K.evInner(ev.message);
    const d = K.evModTime(ev.months);
    const text = inner
      ? K.evT("ev.modiv.n", { d })
      : K.evT("ev.modiv", { u: nick(ev.viewerLogin, ev.viewerDisplayName, ev.viewerID), d });
    return K.ev({ cat: "streak", icon: "sword", text, inner });
  }
  function bitsLabel(n) {
    n = Number(n) || 0;
    if (n >= 1000 && n % 1000 === 0) return K.num(n / 1000) + "K";
    return K.num(n);
  }
  function buildBitsBadge(ev) {
    const inner = K.evInner(ev.message);
    const b = bitsLabel(ev.threshold);
    const text = inner ? K.evT("ev.bitsBadge.n", { b }) : K.evT("ev.bitsBadge", { u: userOf(ev.user), b });
    return K.ev({ cat: "bits", icon: "evBits", text, inner, shared: K.evSharedId(ev) });
  }
  function buildSocial(ev) {
    const inner = K.evInner(ev.message);
    const l = K.num(Number(ev.currentBadgeLevel) || 1);
    const text = inner
      ? K.evT("ev.social.n", { l })
      : K.evT("ev.social", { u: nick(ev.viewerLogin, ev.viewerDisplayName, ev.viewerID), l });
    return K.ev({ cat: "social", text, inner });
  }
  function buildFirstCheer(ev) {
    const inner = K.evInner(ev.message);
    const mu = ev.message && ev.message.user;
    const text = inner
      ? K.evT("ev.firstCheer.n")
      : K.evT("ev.firstCheer", { u: mu ? nick(mu.userLogin, mu.userDisplayName, mu.userID, mu.color) : K.evAnon() });
    return K.ev({ cat: "bits", icon: "evBits", text, inner });
  }

  function buildRaid(ev) {
    const p = ev.params || {};
    const login = String(p.login || ev.userLogin || "").toLowerCase();
    const u = nick(login, p.displayName || login, p.userID);
    const n = Number(p.viewerCount);
    const text =
      Number.isFinite(n) && n > 0 ? K.evT("ev.raid", { u, n: K.evCount(n, "viewers") }) : K.evT("ev.raidNoN", { u });
    if (live(ev) && banners())
      banners().raid({ login, name: p.displayName || login, id: p.userID, count: Number.isFinite(n) ? n : 0 });
    return K.ev({ cat: "raid", icon: "evRaid", text, shared: K.evSharedId(ev) });
  }
  const buildUnraid = (ev) => K.ev({ cat: "gen", text: CPX.t("ev.unraid"), shared: K.evSharedId(ev) });
  function buildShoutout(ev) {
    const login = String(ev.targetChannelLogin || "").toLowerCase();
    const c = nick(login, ev.targetChannelDisplayName || login);
    if (live(ev) && banners()) banners().shoutout({ login, name: ev.targetChannelDisplayName || login });
    return K.ev({ cat: "raid", icon: "evMega", text: K.evT("ev.shoutout", { c }) });
  }
  function money(cents, cur) {
    const v = (Number(cents) || 0) / 100;
    try {
      return new Intl.NumberFormat(K.lang(), {
        style: "currency",
        currency: String(cur || "USD"),
        minimumFractionDigits: v % 1 ? 2 : 0,
      }).format(v);
    } catch (_) {
      return K.num(v) + " " + String(cur || "");
    }
  }
  const buildCharity = (ev) =>
    K.ev({
      cat: "gen",
      icon: "cardHeart",
      text: K.evT("ev.charity", {
        u: userOf(ev.user),
        a: bold(money(ev.donationAmount, ev.donationCurrency)),
        c: ev.charityName || "",
      }),
      shared: K.evSharedId(ev),
    });
  function buildChallenge(ev) {
    const u = nick(ev.login, ev.displayName, ev.userID);
    const others =
      ev.otherContributors && typeof ev.otherContributors.size === "number" ? ev.otherContributors.size : 0;
    const text =
      others > 0
        ? K.evT("ev.challengeMany", { u, k: K.evCount(others, "viewers"), c: ev.challengeName || "" })
        : K.evT("ev.challenge", {
            u,
            n: K.evCount(Number(ev.userContribution) || 0, "points"),
            c: ev.challengeName || "",
          });
    return K.ev({ cat: "points", text });
  }

  const ANN = { BLUE: "#6694ff", GREEN: "#60ff60", ORANGE: "#e9d200", PURPLE: "#ff66ed" };
  function buildAnnouncement(ev) {
    const msg = ev.message;
    if (!msg) return null;
    const ctx = K.makeCtx(msg);
    ctx.data.noReply = true;
    ctx._refLine = true;
    const line = K.buildMessage(ctx);
    const c = String(ev.color || "PRIMARY").toUpperCase();
    const color = ANN[c] || CPX.safe.hex(K.room().primaryColorHex || "") || "#ff66ed";
    line.classList.add("cpx-msg--ann");
    line.style.setProperty("--cpx-ann", color.slice(0, 7));
    return { el: line, ctx };
  }

  function buildReward(ev) {
    if (!ev.reward || ev.animationID) return null;
    const md = ev.redemptionMetadata && ev.redemptionMetadata.celebration_emote_metadata;
    if (md && md.emote) return null;
    const msg = ev.message;
    const inner =
      msg && !msg.deleted && !msg.hidden ? K.evInner(msg, { highlighted: !!ev.reward.isHighlighted }) : null;
    const name = String(ev.reward.name || "");
    const cost = K.span("cpx-rw__cost", "");
    cost.append(K.evPoints(14, ev.reward.pricingType === "BITS"), K.num(Number(ev.reward.cost) || 0));
    const head = K.div("cpx-rw__head");
    if (!inner) head.appendChild(K.span("cpx-ts", K.time(ev.timestamp || CPX.clock.now())));
    head.append(
      inner
        ? K.evT("ev.reward.n", { r: bold(name) })
        : K.evT("ev.reward", { u: nick(ev.login, ev.displayName, ev.userID), r: bold(name) }),
      " ",
      cost,
    );
    const row = K.div("cpx-rw" + (ev.reward.isHighlighted ? " cpx-rw--hl" : ""));
    row.appendChild(head);
    if (inner) row.appendChild(K.div("cpx-rw__msg", [inner.el]));
    return { el: row, ctx: inner ? inner.ctx : null };
  }

  const modActions = () => K.isMod() && !!(K.buffer() && K.buffer().props && K.buffer().props.showModerationActions);
  function mode(on, icon, keyOn, keyOff, vars) {
    if (modActions()) return K.EV_SKIP;
    return K.ev({ cat: "mode", icon, on, text: on ? K.evT(keyOn, vars) : K.evT(keyOff) });
  }
  const buildSubsMode = (ev) => mode(!!ev.enabled, "cardStar", "ev.subsOn", "ev.subsOff");
  const buildEmoteMode = (ev) => mode(!!ev.enabled, "smile", "ev.emoteOn", "ev.emoteOff");
  const buildR9k = (ev) => mode(!!ev.enabled, "evNeq", "ev.uniqOn", "ev.uniqOff");
  const buildSlow = (ev) =>
    mode(!!ev.enabled, "clock", "ev.slowOn", "ev.slowOff", { d: K.evCount(Number(ev.length) || 0, "secs") });
  const buildFollow = (ev) =>
    Number(ev.length) > 0
      ? mode(!!ev.enabled, "cardHeart", "ev.followOnAge", "ev.followOff", { d: K.evFollowAge(ev.length) })
      : mode(!!ev.enabled, "cardHeart", "ev.followOn", "ev.followOff");

  const WELCOME_MS = 30 * 60000;
  let welcomed = { c: "", at: 0 };

  CPX.list.ev.on("detach", () => (welcomed = { c: "", at: 0 }));
  function buildConnected() {
    const c = (CPX.chat.state && CPX.chat.state.login) || "";
    const now = Date.now();
    if (c && welcomed.c === c && now - welcomed.at < WELCOME_MS) return K.EV_SKIP;
    welcomed = { c, at: now };
    return K.ev({ cat: "conn", icon: "evPlug", text: K.evT("ev.welcome", { c }) });
  }
  function buildRoomMods(ev) {
    const list = Array.isArray(ev.moderatorLogins) ? ev.moderatorLogins : [];
    if (!list.length) return K.ev({ cat: "gen", text: CPX.t("ev.noMods") });
    const f = document.createDocumentFragment();
    list.slice(0, 500).forEach((l, i) => {
      if (i) f.append(", ");
      f.appendChild(nick(l, l));
    });
    return K.ev({ cat: "gen", text: K.evT("ev.mods", { l: f }) });
  }
  const buildInfo = (ev) => (ev.message ? K.ev({ cat: "gen", text: String(ev.message) }) : null);
  function buildClear() {
    if (modActions()) return K.EV_SKIP;
    const st = K.evStack("clear");
    if (st) {
      st.add();
      return K.EV_SKIP;
    }
    const b = K.ev({ cat: "mod", text: CPX.t("ev.clear") });
    K.evStackPut("clear", b);
    return b;
  }

  const meLogin = () => String((K.me() && K.me().login) || "").toLowerCase();
  const short = (t) => {
    const s = String(t || "");
    return s.length > 50 ? s.slice(0, 50) + "…" : s;
  };
  const reasonSub = (r) => (r && String(r).trim() ? K.evT("ev.reason", { r: String(r).trim() }) : null);

  const lineOn = (kind) => CPX.settings.get("mod.line" + kind) !== false;

  const delKey = (login, body) => "del|" + login + "|" + String(body || "").slice(0, 200);

  function stacked(key, build, plain) {
    const st = key ? K.evStack(key) : null;
    if (st) {
      if (!plain || st.plain) st.add();
      return K.EV_SKIP;
    }
    const b = build();
    if (b && b.el) K.evStackPut(key, b, plain);
    return b;
  }

  function detailed(key, build) {
    const b = build();
    if (K.evStackUpgrade(key, b)) return K.EV_SKIP;
    const st = K.evStack(key);
    if (st) {
      st.add();
      return K.EV_SKIP;
    }
    if (b && b.el) K.evStackPut(key, b);
    return b;
  }

  function buildModeration(ev) {
    if (!K.isMod() || modActions()) return K.EV_SKIP;
    const MT = K.MOD ? K.MOD() : { Ban: 0, Timeout: 1, Delete: 2 };
    const login = String(ev.userLogin || "").toLowerCase();
    const u = nick(login, login);
    if (ev.moderationType === MT.Delete) {
      if (!lineOn("Delete")) return K.EV_SKIP;
      return stacked(
        delKey(login, ev.body),
        () =>
          K.ev({
            cat: "mod",
            text: K.evT("ev.delUser", {
              u,
              m: K.refQuote(ev.body, short(ev.body), login) || K.span("cpx-evq", short(ev.body)),
            }),
          }),
        true,
      );
    }
    if (ev.moderationType === MT.Timeout) {
      if (!lineOn("Timeout")) return K.EV_SKIP;
      return stacked(
        "to|" + login,
        () => K.ev({ cat: "mod", text: K.evT("ev.toUser", { u, d: dur(ev.duration) }), sub: reasonSub(ev.reason) }),
        true,
      );
    }
    if (ev.moderationType === MT.Ban) {
      if (!lineOn("Ban")) return K.EV_SKIP;
      return stacked(
        "ban|" + login,
        () => K.ev({ cat: "mod", text: K.evT("ev.banUser", { u }), sub: reasonSub(ev.reason) }),
        true,
      );
    }
    return K.EV_SKIP;
  }

  const MODE_X = {
    emoteonly: ["emote", "smile"],
    followers: ["follow", "cardHeart"],
    r9kbeta: ["uniq", "evNeq"],
    slow: ["slow", "clock"],
    subscribers: ["subs", "cardStar"],
  };
  function buildModAction(ev) {
    const type = String(ev.moderationActionType || "");
    const m = nick(ev.createdByLogin, ev.createdByLogin, ev.createdByUserID);
    const target = String(ev.targetUserLogin || "").toLowerCase();
    const u = target ? nick(target, target) : null;
    const self = target && target === meLogin();
    const args = Array.isArray(ev.args) ? ev.args.map(String) : [];
    switch (type) {
      case "timeout":
        if (self)
          return K.ev({ cat: "mod", text: K.evT("ev.youTimeout", { d: dur(ev.duration) }), sub: reasonSub(ev.reason) });
        if (!lineOn("Timeout")) return K.EV_SKIP;
        return detailed("to|" + target, () =>
          K.ev({ cat: "mod", text: K.evT("ev.mTimeout", { m, u, d: dur(ev.duration) }), sub: reasonSub(ev.reason) }),
        );
      case "ban":
        if (self) return K.ev({ cat: "mod", text: CPX.t("ev.youBan"), sub: reasonSub(ev.reason) });
        if (!lineOn("Ban")) return K.EV_SKIP;
        return detailed("ban|" + target, () =>
          K.ev({ cat: "mod", text: K.evT("ev.mBan", { m, u }), sub: reasonSub(ev.reason) }),
        );
      case "untimeout":
        return K.ev({ cat: "modok", text: self ? CPX.t("ev.youUntimeout") : K.evT("ev.mUntimeout", { m, u }) });
      case "unban":
        return K.ev({ cat: "modok", text: self ? CPX.t("ev.youUnban") : K.evT("ev.mUnban", { m, u }) });
      case "delete":
        if (!lineOn("Delete")) return K.EV_SKIP;
        return detailed(delKey(target, ev.messageBody), () =>
          K.ev({
            cat: "mod",
            text: K.evT("ev.mDelete", {
              m,
              u,
              t: K.refQuote(ev.messageBody, short(ev.messageBody), target) || K.span("cpx-evq", short(ev.messageBody)),
            }),
          }),
        );
      case "warn":
        if (self) return K.EV_SKIP;
        return K.ev({
          cat: "modwarn",
          text: ev.reason ? K.evT("ev.mWarnR", { m, u, r: String(ev.reason) }) : K.evT("ev.mWarn", { m, u }),
        });
      case "clear":
        return stacked("clear", () => K.ev({ cat: "mod", text: K.evT("ev.mClear", { m }) }));
      case "mod":
        return K.ev({ cat: "gen", text: K.evT("ev.mMod", { m, u }) });
      case "unmod":
      case "UNMOD_USER":
        return K.ev({ cat: "gen", text: K.evT("ev.mUnmod", { m, u }) });
      case "raid":
        return K.ev({ cat: "gen", text: K.evT("ev.mRaid", { m, u: nick(args[0], args[0]) }) });
      case "unraid":
        return K.ev({ cat: "gen", text: K.evT("ev.mUnraid", { m, u: nick(args[0], args[0]) }) });
      case "add_blocked_term":
      case "delete_blocked_term":
      case "add_permitted_term":
      case "delete_permitted_term": {
        const key = {
          add_blocked_term: "ev.mTermAddB",
          delete_blocked_term: "ev.mTermDelB",
          add_permitted_term: "ev.mTermAddP",
          delete_permitted_term: "ev.mTermDelP",
        }[type];
        const w = K.span("cpx-evq", "«" + args.join("», «") + "»");
        return K.ev({ cat: type.indexOf("blocked") >= 0 ? "mod" : "modok", text: K.evT(key, { m, w }) });
      }
      case "automod_enabled":
        return K.ev({ cat: "gen", text: CPX.t("ev.mAutomodOn") });
      case "approve_unban_request":
      case "deny_unban_request": {
        const ok = type === "approve_unban_request";
        const who = u || (args[0] ? nick(String(args[0]).toLowerCase(), args[0]) : null);
        if (!who) return K.EV_SKIP;
        return K.ev({
          cat: ok ? "modok" : "mod",
          text: K.evT(ok ? "ev.mUnbanReqOk" : "ev.mUnbanReqNo", { m, u: who }),
          sub: reasonSub(ev.reason),
        });
      }
      case "host":
      case "unhost":
        return K.EV_SKIP;
      default: {
        const base = type.replace(/off$/, "");
        const mx = MODE_X[base];
        if (mx) {
          const off = /off$/.test(type);
          const x = CPX.t("ev.x." + mx[0]);
          let a = "";
          if (!off && base === "slow" && args[0]) a = K.evCount(Number(args[0]) || 0, "secs");
          if (!off && base === "followers" && args[0]) a = K.evFollowAge(Number(args[0]) || 0);
          const text = off
            ? K.evT("ev.mModeOff", { m, x })
            : a
              ? K.evT("ev.mModeOnArg", { m, x, a })
              : K.evT("ev.mModeOn", { m, x });
          return K.ev({ cat: "mode", icon: mx[1], on: !off, text });
        }

        CPX.log("list").debug("неизвестное действие модератора:", type, args);
        return K.EV_SKIP;
      }
    }
  }

  const ID_RE = /^\d{1,20}$/;
  const whoById = new CPX.LRU(200);
  async function actorOf(id) {
    const me = K.me();
    if (me && String(me.id) === id) return { login: String(me.login || "").toLowerCase() };
    if (whoById.has(id)) return whoById.get(id);
    let r = null;
    try {
      const d = await CPX.gql.query(
        "query CpxVipActor($id: ID!) { user(id: $id) { login } }",
        { id },
        { timeout: 8000 },
      );
      if (d && d.user && d.user.login) r = { login: String(d.user.login).toLowerCase() };
    } catch (_) {}
    whoById.set(id, r);
    return r;
  }
  async function onVipAdded(d) {
    const st = CPX.chat.state;
    const room = String(d.channel_id || "");
    const login = String(d.target_user_login || "").toLowerCase();
    if (!st || room !== String(st.channelId) || !login || !K.isMod()) return;
    const byId = String(d.created_by_user_id || "");
    const by = ID_RE.test(byId) ? await actorOf(byId) : null;
    if (!CPX.chat.state || String(CPX.chat.state.channelId) !== room) return;
    const u = nick(login, login, String(d.target_user_id || ""));

    const b = by
      ? K.ev({ cat: "gen", text: K.evT("ev.mVip", { m: nick(by.login, by.login, byId), u }) })
      : K.ev({ cat: "gen", text: K.evT("ev.vipNew", { u }) });
    CPX.list.insertCustom({ key: "cpx-vip-" + room + "-" + login + "-" + Date.now(), node: b.el, channelId: room });
  }
  CPX.boot.add(
    "list:pubsub-mod",
    () => CPX.pubsub && CPX.pubsub.on("vip_added", (d) => onVipAdded(d).catch((e) => CPX.report("list:vip", e))),
    46,
  );

  let routes = null;
  function table() {
    const t = T();
    const r = new Map();
    const on = (name, fn, keep) => {
      if (typeof t[name] === "number") r.set(t[name], { fn, keep: !!keep });
    };
    on("Subscription", buildSub);
    on("Resubscription", buildResub);
    on("SubGift", (ev) => buildGift(ev, false));
    on("AnonSubGift", (ev) => buildGift(ev, true));
    on("SubMysteryGift", (ev) => buildBomb(ev, false));
    on("AnonSubMysteryGift", (ev) => buildBomb(ev, true));
    on("GiftPaidUpgrade", (ev) => buildGiftUp(ev, false));
    on("AnonGiftPaidUpgrade", (ev) => buildGiftUp(ev, true));
    on("PrimePaidUpgrade", buildPrimeUp);
    on("StandardPayForward", (ev) => buildPayFwd(ev, false));
    on("CommunityPayForward", (ev) => buildPayFwd(ev, true));
    on("ExtendSubscription", buildExtend);
    on("PrimeCommunityGiftReceivedEvent", buildPrimeGift);
    on("SubsidizedSub", buildSubsid);
    on("SubsidizedSubMysteryGift", buildSubsidGift);
    on("GiftSubBaseMatch", buildMatchBase);
    on("GiftSubBonusMatchSummary", buildMatchSum);
    on("GiftSubBonusMatchIndividual", buildMatchOne);
    on("SponsoredShoppingPurchase", buildShop);
    on("GiftedDropsSummary", buildDrops);
    on("RewardGift", buildRewardGift);
    on("ViewerMilestone", buildMilestone);
    on("Modiversary", buildModiversary);
    on("BitsBadgeTierMessage", buildBitsBadge);
    on("SocialSharingBadge", buildSocial);
    on("FirstCheerMessage", buildFirstCheer);
    on("Raid", buildRaid);
    on("Unraid", buildUnraid);
    on("Shoutout", buildShoutout);
    on("CharityDonation", buildCharity);
    on("CommunityChallengeContribution", buildChallenge);
    on("AnnouncementMessage", buildAnnouncement);
    on("ChannelPointsReward", buildReward);
    on("SubscriberOnlyMode", buildSubsMode);
    on("EmoteOnlyMode", buildEmoteMode);
    on("R9KMode", buildR9k);
    on("SlowMode", buildSlow);
    on("FollowerOnlyMode", buildFollow);
    on("Connected", buildConnected);
    on("RoomMods", buildRoomMods);
    on("Info", buildInfo);
    on("Clear", buildClear, true);
    on("Moderation", buildModeration, true);

    const held = () => (K.heldOwn && K.heldOwn() ? K.EV_SKIP : null);
    on("AutoMod", () => (K.fbContainer() ? null : held()));
    on("RestrictedLowTrustUserMessage", held);
    on("ModerationAction", buildModAction, true);
    return r;
  }
  K.evRoute = function (type) {
    if (!routes) routes = table();
    return routes.get(type) || null;
  };

  K.evTwLook = function (type) {
    const t = T();
    if (type === t.Notice || type === t.BitsCharity) return { cat: "gen" };
    if (type === t.TargetedModerationAction) return { cat: "mod" };
    if (type === t.AutoMod) return { edge: "automod" };
    if (type === t.RestrictedLowTrustUserMessage) return { edge: "lowtrust" };
    if (type === t.ChannelPointsReward) return { edge: "reward" };
    return null;
  };

  K.pointsCtx = function () {
    if (K._points && K._points.at > Date.now() - 30000) return K._points.v;
    let v = null;
    for (const el of document.querySelectorAll(".stream-chat, .chat-shell")) {
      const f = CPX.react.down(
        el,
        (n) =>
          n.memoizedProps &&
          n.memoizedProps.value &&
          "pointIcon" in n.memoizedProps.value &&
          "rewardMap" in n.memoizedProps.value,
        300,
        40000,
      );
      if (f) {
        v = f.memoizedProps.value;
        break;
      }
    }
    K._points = { v, at: Date.now() };
    return v;
  };
}
