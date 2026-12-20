export default function mainCardWarn(CPX) {
  const { el, t } = CPX;
  const RIGHT = "moderation.chatters.warn:add";
  const inFlight = new Set();
  CPX.i18n.add({
    ru: {
      "warn.denied": "Нет права предупреждать в этом канале",
      "warn.changed": "Аккаунт, канал или получатель изменился. Откройте карточку заново",
      "warn.unavailable": "Команда Twitch недоступна. Предупреждение не отправлено",
      "warn.unconfirmed": "Twitch не подтвердил результат. Проверьте действия модераторов перед повтором",
      "warn.limit": "Слишком много предупреждений. Попробуйте позже",
      "warn.conflict": "Статус изменился. Проверьте предупреждения в Twitch",
      "warn.pending": "Запрос уже отправлен. Дождитесь ответа Twitch",
      "warn.invalid": "Введите от 1 до 500 символов",
    },
    en: {
      "warn.denied": "You don’t have permission to warn users in this channel",
      "warn.changed": "The account, channel or recipient changed. Reopen the user card",
      "warn.unavailable": "The Twitch command isn’t available. No warning was sent",
      "warn.unconfirmed": "Twitch didn’t confirm the result. Check mod actions before trying again",
      "warn.limit": "Too many warnings. Try again later",
      "warn.conflict": "The status changed. Check the warnings on Twitch",
      "warn.pending": "A request is already in progress. Wait for Twitch to respond",
      "warn.invalid": "Enter 1 to 500 characters",
    },
  });

  function command(channel) {
    const root = document.querySelector(".stream-chat") || document.querySelector(".chat-shell");
    const f =
      root &&
      CPX.react.down(
        root,
        (x) => {
          const p = x.memoizedProps;
          return (
            p?.command === "warn" &&
            p.permissionAllowsUsage === RIGHT &&
            p.channelLogin?.toLowerCase() === channel &&
            typeof p.handler === "function"
          );
        },
        350,
        60000,
      );
    return f?.memoizedProps?.handler;
  }

  function failure(r) {
    const code = String(r?.status || r?.code || r?.error || "").toUpperCase();
    if (["RATE_EXCEEDED", "RATE_LIMITED", "429"].includes(code)) return "warn.limit";
    if (["FORBIDDEN", "UNAUTHORIZED", "401", "403"].includes(code)) return "warn.denied";
    if (["CONFLICT", "409"].includes(code)) return "warn.conflict";
    return "warn.unconfirmed";
  }

  CPX.card.warning = (S, channelId, channel, canMod) => {
    const owner = CPX.chat.state?.me?.id;
    const initialId = S.id;
    const initialPath = CPX.route.path;
    const valid = () => {
      const chat = CPX.chat.state;
      const p = CPX.chat.controller()?.props;
      return (
        !S.closed &&
        CPX.route.path === initialPath &&
        (!initialId || initialId === S.id) &&
        S.profile?.user?.id === S.id &&
        S.profile.user.login === S.login &&
        /^[1-9]\d{0,19}$/.test(S.id) &&
        /^[a-z0-9_]{1,25}$/.test(S.login) &&
        S.id !== owner &&
        S.id !== channelId &&
        S.login !== channel &&
        !!owner &&
        owner === CPX.twitch.me()?.id &&
        chat?.loggedIn &&
        chat.me?.id === owner &&
        chat.channelId === channelId &&
        chat.login === channel &&
        String(p?.channelID) === channelId &&
        p?.channelLogin?.toLowerCase() === channel &&
        String(p?.userID) === owner
      );
    };
    const permitted = () => canMod() && (owner === channelId || CPX.input.permSet()?.has(RIGHT));
    let dialog = null;
    function open() {
      if (dialog || !valid()) return;
      if (!permitted()) return CPX.ui.toast(t("warn.denied"));
      const id = S.id,
        login = S.login,
        key = [owner, channelId, id].join(":");
      const reason = CPX.ui.input({
        label: t("card.warn.reason"),
        multiline: true,
        rows: 4,
        maxLength: 1000,
        counter: true,
      });
      const field = reason.querySelector("textarea");
      const counter = reason.querySelector(".cpx-field__count");
      const status = el("span", { class: "cpx-card-warn__status", role: "status" });
      let busy = false,
        locked = false;
      const current = () => dialog === box && valid() && login === S.login && S.id === id;
      const text = () => field.value.trim().replace(/\s+/g, " ");
      function update() {
        const n = Array.from(text()).length;
        counter.textContent = n + "/500";
        confirm.setDisabled(busy || locked || !n || n > 500);
        if (!busy && !locked) status.textContent = n > 500 ? t("warn.invalid") : "";
      }
      async function send(e) {
        if (!e.isTrusted || busy || locked || confirm.disabled) return false;
        if (!current()) {
          close();
          return false;
        }
        const body = text();
        if (!body || Array.from(body).length > 500 || /[\u0000-\u001f\u007f]/.test(body)) {
          status.textContent = t("warn.invalid");
          return false;
        }
        if (inFlight.has(key)) {
          status.textContent = t("warn.pending");
          return false;
        }
        inFlight.add(key);
        busy = field.readOnly = true;
        status.textContent = "";
        update();
        let issued = false,
          timer;
        try {
          if (!permitted()) {
            status.textContent = t("warn.denied");
            return false;
          }

          const data = await CPX.gql.query(
            "query CpxWarnTarget($login: String!) { user(login: $login) { id login } }",
            { login },
            { timeout: 8000 },
          );
          if (!current()) {
            if (dialog === box) close();
            return false;
          }
          if (data?.user?.id !== id || data.user.login?.toLowerCase() !== login) {
            status.textContent = t("warn.changed");
            locked = true;
            return false;
          }
          const handler = command(channel);
          if (!handler || !permitted()) {
            status.textContent = t(handler ? "warn.denied" : "warn.unavailable");
            return false;
          }
          issued = true;
          const result = handler(login + " " + body);
          const reply = await Promise.race([
            result?.deferred || result,
            new Promise((resolve) => {
              timer = setTimeout(() => resolve(null), 15000);
            }),
          ]);
          if (!current()) return false;

          const notice = typeof reply?.notice === "string" && reply.notice.trim();
          const state = failure(reply);
          status.textContent = notice || t(state);

          locked = state !== "warn.denied" && state !== "warn.limit";
        } catch (err) {
          status.textContent = t(issued ? failure(err) : "warn.unavailable");
          locked = issued;
        } finally {
          clearTimeout(timer);
          inFlight.delete(key);
          busy = false;
          field.readOnly = locked;
          if (dialog === box) {
            const message = status.textContent;
            update();
            status.textContent = message;
            if (locked) box.el.querySelector(".cpx-btn--ghost")?.setLabel(t("ui.close"));
            if (message) box.body.scrollTop = box.body.scrollHeight;
          }
        }
        return false;
      }
      const box = CPX.ui.modal({
        title: t("card.warn"),
        width: 410,
        className: "cpx-card-warn",
        body: [
          el("strong", { text: "@" + login + "  ·  #" + channel }),
          reason,
          el("span", { text: t("card.warn.hint") }),
          status,
        ],
        buttons: [
          { label: t("ui.cancel"), kind: "ghost", value: null },
          { label: t("card.warn.send"), kind: "primary", disabled: true, onClick: send },
        ],
        onClose() {
          dialog = null;
          field.value = "";
        },
      });
      dialog = box;
      const confirm = box.el.querySelector(".cpx-btn--primary");
      field.addEventListener("input", update);
      update();
      requestAnimationFrame(() => {
        if (dialog === box) field.focus();
      });
    }

    const close = () => dialog?.close();
    const check = () => {
      if (dialog && (!valid() || !permitted())) close();
    };
    S.offs.push(close, CPX.route.on(close), CPX.chat.on("change", check));
    return {
      check,
      item: () => (valid() && permitted() ? { label: t("card.warn"), icon: "warning", onClick: open } : null),
    };
  };
}
