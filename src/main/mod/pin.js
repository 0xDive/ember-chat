export default function mainModPin(CPX) {
  CPX.modPin = (() => {
    const M = CPX.mod;
    const log = CPX.log("pin");

    CPX.i18n.add({
      ru: {
        "pin.btn": "Закрепить сообщение",
        "pin.btnPinned": "Закреплённое сообщение",
        "pin.head": "Закрепить сообщение",
        "pin.headPinned": "Сообщение закреплено",
        "pin.left": "открепится через {t}",
        "pin.forever": "Пока не открепят",
        "pin.foreverHint": "или до конца эфира",
        "pin.custom": "Своё время…",
        "pin.unpin": "Открепить",
        "pin.unpinAfter": "Открепить через",
        "pin.delete": "Удалить сообщение",
        "pin.customTitle": "Закрепить на",
        "pin.customTitleAfter": "Открепить через",
        "pin.customHint": "От 30 секунд до 30 минут",
        "pin.customBad": "Нужно от 30 секунд до 30 минут",
        "pin.sec": "сек",
        "pin.min": "мин",
        "pin.go": "Закрепить",
        "pin.save": "Сохранить",
        "pin.done": "Сообщение закреплено",
        "pin.doneFor": "Сообщение закреплено на {t}",
        "pin.unpinned": "Сообщение откреплено",
        "pin.updated": "Открепится через {t}",
        "pin.updatedForever": "Останется закреплённым, пока не открепят",
        "pin.forbidden": "{channel} не разрешает модераторам закреплять сообщения",
        "pin.rate": "Сообщения закрепляли или открепляли слишком часто — попробуйте чуть позже",
        "pin.fail": "Не получилось: {msg}",
        "pin.gone": "Это сообщение уже не закреплено",
      },
      en: {
        "pin.btn": "Pin message",
        "pin.btnPinned": "Pinned message",
        "pin.head": "Pin message",
        "pin.headPinned": "Message pinned",
        "pin.left": "unpins in {t}",
        "pin.forever": "Until unpinned",
        "pin.foreverHint": "or end of stream",
        "pin.custom": "Custom time…",
        "pin.unpin": "Unpin",
        "pin.unpinAfter": "Unpin after",
        "pin.delete": "Delete message",
        "pin.customTitle": "Pin for",
        "pin.customTitleAfter": "Unpin after",
        "pin.customHint": "30 seconds to 30 minutes",
        "pin.customBad": "Must be between 30 seconds and 30 minutes",
        "pin.sec": "sec",
        "pin.min": "min",
        "pin.go": "Pin",
        "pin.save": "Save",
        "pin.done": "Message pinned",
        "pin.doneFor": "Message pinned for {t}",
        "pin.unpinned": "Message unpinned",
        "pin.updated": "Will unpin in {t}",
        "pin.updatedForever": "Stays pinned until unpinned",
        "pin.forbidden": "{channel} does not allow mods to pin chat messages",
        "pin.rate": "Messages were pinned or unpinned too quickly — try again in a bit",
        "pin.fail": "Didn't work: {msg}",
        "pin.gone": "This message is no longer pinned",
      },
    });

    const MIN_S = 30;
    const MAX_S = 1800;
    const PRESETS = [30, 60, 120, 300, 600, 1800];
    const INFO_TTL = 10 * 60000;
    const PIN_TTL = 5000;

    const Q_SETTINGS =
      "query CpxPinSettings($channelID: ID!) { channel(id: $channelID) { id pinnedChatSettings { isModAccessEnabled } } }";
    const Q_PINNED =
      "query CpxPinned($channelID: ID!) { channel(id: $channelID) { id pinnedChatMessages { edges { node { id startsAt endsAt pinnedMessage { id } } } } } }";
    const M_PIN =
      "mutation CpxPinChatMessage($input: PinChatMessageInput!) { pinChatMessage(input: $input) { pinnedChatMessage { id endsAt pinnedMessage { id } } error { code } } }";
    const M_UPDATE =
      "mutation CpxUpdatePinnedChatMessage($input: UpdatePinnedChatMessageInput!) { updatePinnedChatMessage(input: $input) { updatedChatMessage { id endsAt } error { code } } }";
    const M_UNPIN =
      "mutation CpxUnpinChatMessage($input: UnpinChatMessageInput!) { unpinChatMessage(input: $input) { unpinnedChatMessage { id } error { code } } }";

    const settings = new Map();
    const pinned = new Map();

    function modAccess(cid) {
      const now = Date.now();
      const c = settings.get(cid);
      if (c && (c.busy || now - c.at < INFO_TTL)) return c.modAccess;
      const e = { modAccess: c ? c.modAccess : null, at: now, busy: true };
      settings.set(cid, e);
      CPX.gql
        .query(Q_SETTINGS, { channelID: cid }, { timeout: 15000 })
        .then(
          (d) =>
            (e.modAccess = !!(
              d &&
              d.channel &&
              d.channel.pinnedChatSettings &&
              d.channel.pinnedChatSettings.isModAccessEnabled
            )),
        )
        .catch((err) => {
          log.debug("pinnedChatSettings:", err && err.code);
          e.at = Date.now() - INFO_TTL + 60000;
        })
        .finally(() => (e.busy = false));
      return e.modAccess;
    }

    function canPin() {
      const st = CPX.chat.state;
      if (!st || !st.loggedIn || !st.me) return false;
      const r = M.roles();
      if (r.broadcaster) return true;
      if (!r.mod) return false;
      return modAccess(st.channelId) === true && M.can("pin") === true;
    }

    function pinnable(ctx) {
      const st = CPX.chat.state;
      if (!ctx || !ctx.user || !ctx.id || /^cpx-/.test(ctx.id) || ctx.flags.deleted) return false;
      return !(ctx.sourceRoomId && st && ctx.sourceRoomId !== st.channelId);
    }

    function canDelete(ctx) {
      const st = CPX.chat.state;
      const r = M.roles();
      if (!st || !(r.mod || r.broadcaster)) return false;
      const u = ctx.user || {};
      const me = st.me;
      if (ctx.flags.self || (me && (u.id ? u.id === me.id : u.login === me.login))) return true;
      const b = ctx.badges || {};
      if (b.broadcaster || (u.id && u.id === st.channelId)) return false;
      if (b.moderator || b.lead_moderator) return r.broadcaster || (!!b.moderator && M.can("delMod") === true);
      return true;
    }

    async function current(cid, fresh) {
      const c = pinned.get(cid);
      if (!fresh && c && Date.now() - c.at < PIN_TTL) return c.v;
      let v = null;
      try {
        const d = await CPX.gql.query(Q_PINNED, { channelID: cid }, { timeout: 8000, allowPartial: true });
        const edges = d && d.channel && d.channel.pinnedChatMessages && d.channel.pinnedChatMessages.edges;
        const n = edges && edges[0] && edges[0].node;
        if (n && n.id && n.pinnedMessage && n.pinnedMessage.id)
          v = { id: String(n.id), messageId: String(n.pinnedMessage.id), endsAt: n.endsAt ? Date.parse(n.endsAt) : 0 };
      } catch (e) {
        log.debug("pinnedChatMessages:", e && e.code);
      }
      pinned.set(cid, { v, at: Date.now() });
      return v;
    }
    async function info(channelId) {
      const cid = String(channelId || (CPX.chat.state && CPX.chat.state.channelId) || "");
      return { modAccess: modAccess(cid), pinned: cid ? await current(cid, true) : null };
    }

    const words = (s) => (M.durationWords ? M.durationWords(s) : s + " s");
    function failText(e) {
      const st = CPX.chat.state || {};
      const code = e && (e.mutationCode || e.code);
      if (code === "FORBIDDEN") return CPX.t("pin.forbidden", { channel: st.displayName || st.login || "" });
      if (code === "RATE_LIMITED") return CPX.t("pin.rate");
      return CPX.t("pin.fail", { msg: CPX.gql.describe(e) });
    }
    async function pin(ctx, secs) {
      const st = CPX.chat.state;
      if (!st || !pinnable(ctx)) return false;
      const input = { channelID: st.channelId, messageID: ctx.id, type: "MOD" };
      if (secs) input.durationSeconds = secs;
      try {
        const d = await CPX.gql.mutate(M_PIN, { input }, { timeout: 15000 });
        const p = d && d.pinChatMessage && d.pinChatMessage.pinnedChatMessage;
        if (p && p.id)
          pinned.set(st.channelId, {
            v: { id: String(p.id), messageId: ctx.id, endsAt: p.endsAt ? Date.parse(p.endsAt) : 0 },
            at: Date.now(),
          });
        CPX.ui.toast.ok(secs ? CPX.t("pin.doneFor", { t: words(secs) }) : CPX.t("pin.done"));
        return true;
      } catch (e) {
        log.debug("pinChatMessage:", e && (e.mutationCode || e.code));
        CPX.ui.toast.error(failText(e));
        return false;
      }
    }
    async function setDuration(ctx, secs) {
      const st = CPX.chat.state;
      if (!st) return false;
      const p = await current(st.channelId, true);
      if (!p || p.messageId !== ctx.id) {
        CPX.ui.toast(CPX.t("pin.gone"));
        return false;
      }
      const input = { id: p.id };
      if (secs) input.durationSeconds = secs;
      try {
        await CPX.gql.mutate(M_UPDATE, { input }, { timeout: 15000 });
        pinned.delete(st.channelId);
        CPX.ui.toast.ok(secs ? CPX.t("pin.updated", { t: words(secs) }) : CPX.t("pin.updatedForever"));
        return true;
      } catch (e) {
        log.debug("updatePinnedChatMessage:", e && (e.mutationCode || e.code));
        CPX.ui.toast.error(failText(e));
        return false;
      }
    }
    async function unpin(ctx) {
      const st = CPX.chat.state;
      if (!st) return false;
      const p = await current(st.channelId, true);
      if (!p || p.messageId !== ctx.id) {
        CPX.ui.toast(CPX.t("pin.gone"));
        return false;
      }
      try {
        await CPX.gql.mutate(M_UNPIN, { input: { id: p.id, reason: "UNPIN" } }, { timeout: 15000 });
        pinned.set(st.channelId, { v: null, at: Date.now() });
        CPX.ui.toast.ok(CPX.t("pin.unpinned"));
        return true;
      } catch (e) {
        log.debug("unpinChatMessage:", e && (e.mutationCode || e.code));
        CPX.ui.toast.error(failText(e));
        return false;
      }
    }

    function short(s) {
      return s < 60 ? s + " " + CPX.t("pin.sec") : s / 60 + " " + CPX.t("pin.min");
    }

    function customAsk(anchor, after, onPick) {
      const field = CPX.ui.input({
        value: "5",
        type: "number",
        hint: CPX.t("pin.customHint"),
        autofocus: true,
        onEnter: () => go(),
      });
      const unit = CPX.ui.chips({
        items: [
          { value: "s", label: CPX.t("pin.sec") },
          { value: "m", label: CPX.t("pin.min") },
        ],
        value: "m",
        size: "sm",
      });
      const btn = CPX.ui.button({
        label: CPX.t(after ? "pin.save" : "pin.go"),
        kind: "primary",
        full: true,
        onClick: () => go(),
      });
      const title = CPX.el("div", {
        class: "cpx-pin-ask__t",
        text: CPX.t(after ? "pin.customTitleAfter" : "pin.customTitle"),
      });
      const body = CPX.el("div", { class: "cpx-pin-ask" }, [
        title,
        CPX.el("div", { class: "cpx-pin-ask__row" }, [field, unit]),
        btn,
      ]);
      const pop = CPX.ui.popover({
        anchor,
        content: body,
        side: "top",
        align: "end",
        arrow: true,
        kind: "pin-ask",
        label: title.textContent,
      });
      function go() {
        const n = Number(String(field.value).replace(",", "."));
        const secs = Math.round(unit.value === "m" ? n * 60 : n);
        if (!(secs >= MIN_S && secs <= MAX_S)) return field.setError(CPX.t("pin.customBad"));
        pop.close();
        onPick(secs);
      }
      return pop;
    }
    async function openMenu(ctx, btn) {
      const st = CPX.chat.state;
      if (!st || !canPin() || !pinnable(ctx)) return;
      const p = await current(st.channelId);
      if (!btn.isConnected) return;
      const mine = !!(p && p.messageId === ctx.id);
      const durItems = (fn, after) => [
        ...PRESETS.map((s) => ({ label: short(s), onClick: () => fn(s) })),
        { label: CPX.t("pin.custom"), onClick: () => customAsk(btn, after, fn) },
      ];
      let items;
      if (mine) {
        const left = p.endsAt ? Math.max(0, Math.round((p.endsAt - Date.now()) / 1000)) : 0;
        items = [
          {
            type: "header",
            label: CPX.t("pin.headPinned") + (left ? " · " + CPX.t("pin.left", { t: words(left) }) : ""),
          },
          { label: CPX.t("pin.unpin"), icon: "pin", onClick: () => unpin(ctx) },
          {
            label: CPX.t("pin.unpinAfter"),
            icon: "clock",
            items: [
              {
                label: CPX.t("pin.forever"),
                hint: CPX.t("pin.foreverHint"),
                checked: !p.endsAt,
                onClick: () => setDuration(ctx, null),
              },
              { type: "separator" },
              ...durItems((s) => setDuration(ctx, s), true),
            ],
          },
        ];
        if (canDelete(ctx))
          items.push(
            { type: "separator" },
            { label: CPX.t("pin.delete"), icon: "trash", danger: true, onClick: () => M.deleteCtx && M.deleteCtx(ctx) },
          );
      } else {
        items = [
          { type: "header", label: CPX.t("pin.head") },
          { label: CPX.t("pin.forever"), hint: CPX.t("pin.foreverHint"), icon: "pin", onClick: () => pin(ctx, null) },
          { type: "separator" },
          ...durItems((s) => pin(ctx, s), false),
        ];
      }
      CPX.ui.menu({
        items,
        anchor: btn,
        trigger: btn,
        side: "bottom",
        align: "end",
        minWidth: 220,
        label: CPX.t(mine ? "pin.headPinned" : "pin.head"),
      });
    }

    CPX.boot.add(
      "mod:pin",
      () => {
        if (!CPX.list || typeof CPX.list.addHoverButton !== "function") return;
        CPX.list.addHoverButton({
          id: "pin",
          order: 10,
          icon: "pin",
          show: (ctx) => pinnable(ctx) && canPin(),
          label: (ctx) => {
            const st = CPX.chat.state;
            const c = st && pinned.get(st.channelId);
            return CPX.t(c && c.v && c.v.messageId === ctx.id ? "pin.btnPinned" : "pin.btn");
          },
          click: (ctx, btn) => openMenu(ctx, btn),
        });

        const warm = () => CPX.safely("pin:warm", canPin);
        CPX.chat.on("change", warm);
        warm();
      },
      83,
    );

    CPX.diag.add("modPin", () => {
      const st = CPX.chat.state;
      const cid = st && st.channelId;
      const s = cid && settings.get(cid);
      const p = cid && pinned.get(cid);
      return { can: canPin(), modAccess: s ? s.modAccess : null, pinned: p ? p.v : undefined };
    });

    return { pin, unpin, setDuration, info, canPin, _canDelete: canDelete };
  })();
}
