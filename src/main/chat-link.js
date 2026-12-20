export default function mainChatLink(CPX) {
  CPX.chatLink = (() => {
    const log = CPX.log("chat-link");
    const IDLE_MS = 60000;
    const PROBE_WAIT = 10000;
    const DOWN_MS = 45000;
    const MIN_GAP = 30000;
    const WAKE_HIDDEN_MS = 60000;
    const TICK_MS = 5000;
    const PING = "PING :cpx";
    const CMDS = [
      { name: "reconnect", key: "link.cmd.reconnect" },
      { name: "refresh", key: "link.cmd.refresh" },
    ];

    CPX.i18n.add({
      ru: {
        "link.lost": "Ember: чат перестал отвечать — переподключаю",
        "link.reconnect": "Ember: переподключаю чат…",
        "link.refresh": "Ember: перезапускаю чат — переподключение и смайлики заново…",
        "link.noChat": "Ember: чат ещё не подключён — попробуйте через пару секунд",
        "link.cmd.reconnect": "Переподключить чат",
        "link.cmd.refresh": "Перезапустить чат: переподключение и смайлики заново",
      },
      en: {
        "link.lost": "Ember: chat stopped responding — reconnecting",
        "link.reconnect": "Ember: reconnecting chat…",
        "link.refresh": "Ember: restarting chat — reconnecting and reloading emotes…",
        "link.noChat": "Ember: chat is not connected yet — try again in a couple of seconds",
        "link.cmd.reconnect": "Reconnect chat",
        "link.cmd.refresh": "Restart chat: reconnect and reload emotes",
      },
    });

    const GAP_MAX = 10 * 60 * 1000;
    const CMD_RE = /^\/(reconnect|refresh)\s*$/i;

    const S = {
      svc: null,
      ws: null,
      wsAt: 0,
      lastIn: Date.now(),
      probeAt: 0,
      lastFix: 0,
      downSince: 0,
      hiddenAt: 0,
      cmdHooked: null,
      told: false,
      gap: MIN_GAP,
    };
    const stats = { probes: 0, answered: 0, fixes: 0, down: 0, cmdReconnect: 0, cmdRefresh: 0 };
    const on = () => CPX.settings.get("chat.autoReconnect") === true;
    const isSvc = (s) =>
      !!s &&
      typeof s === "object" &&
      typeof s.addMessage === "function" &&
      !!s.client &&
      typeof s.client.reconnect === "function";

    function alive(inst) {
      try {
        let f = inst._reactInternals || inst._reactInternalFiber;
        for (let i = 0; f && i < 5000; i++, f = f.return) if (f.tag === 3) return true;
      } catch (_) {}
      return false;
    }

    function service() {
      if (S.svc && alive(S.svc)) return S.svc;
      S.svc = null;
      for (const el of document.querySelectorAll(".stream-chat, .chat-shell")) {
        const s = CPX.react.instDown(el, isSvc, 300, 30000);
        if (s) return (S.svc = s);
      }
      return null;
    }

    const onIn = () => {
      S.lastIn = Date.now();
      S.told = false;
      S.gap = MIN_GAP;
    };

    function track(ws) {
      if (ws === S.ws) return;
      if (S.ws) S.ws.removeEventListener("message", onIn);
      S.ws = ws || null;
      S.probeAt = 0;
      S.lastIn = Date.now();
      if (S.ws) {
        S.wsAt = S.lastIn;
        S.ws.addEventListener("message", onIn);
      }
    }

    function notice(key) {
      const s = service();
      if (!s) return;
      CPX.safely("link:notice", () =>
        s.addMessage({ type: CPX.chat.T.NOTICE, id: "cpx-link-" + Date.now(), message: CPX.t(key) }),
      );
    }

    function reconnect(why, key) {
      const s = service();
      if (!s) return false;
      S.lastFix = Date.now();
      S.lastIn = S.lastFix;
      S.probeAt = 0;
      S.downSince = 0;
      log.info("переподключаю чат:", why);
      if (key) notice(key);
      try {
        s.client.reconnect();
        return true;
      } catch (e) {
        CPX.report("link:reconnect", e);
        return false;
      }
    }

    function fix(why) {
      reconnect(why, S.told ? "" : "link.lost");
      S.told = true;
      S.gap = Math.min(S.gap * 2, GAP_MAX);
    }

    function probe() {
      const ws = S.ws;
      if (!ws || ws.readyState !== 1) return;
      try {
        ws.send(PING);
        S.probeAt = Date.now();
        stats.probes++;
      } catch (_) {}
    }

    function tick() {
      const s = on() ? service() : null;
      if (!s) return track(null);
      const c = s.client;
      const ws = c.connection && c.connection.ws;
      track(ws instanceof WebSocket ? ws : null);
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        S.probeAt = 0;
        S.downSince = 0;
        return;
      }
      const now = Date.now();
      let connected = false;
      try {
        connected = !!c.isConnected();
      } catch (_) {}
      if (!connected) {
        if (!S.downSince) S.downSince = now;
        if (now - S.downSince > DOWN_MS && now - S.wsAt > DOWN_MS && now - S.lastFix > S.gap) {
          stats.down++;
          fix("не подключён " + Math.round((now - S.downSince) / 1000) + " с");
        }
        return;
      }
      S.downSince = 0;

      if (!S.ws || S.ws.readyState !== 1) return;
      if (S.probeAt) {
        if (S.lastIn >= S.probeAt) {
          S.probeAt = 0;
          stats.answered++;
          return;
        }
        if (now - S.probeAt >= PROBE_WAIT) {
          S.probeAt = 0;
          if (now - S.lastFix > S.gap) {
            stats.fixes++;
            fix("сокет молчит, проба без ответа");
          }
        }
        return;
      }
      if (now - S.lastIn > IDLE_MS) probe();
    }
    const tickSafe = CPX.guard("link:tick", tick);

    function wake() {
      if (!on() || S.probeAt) return;
      tickSafe();
      if (S.ws && S.ws.readyState === 1 && !S.probeAt) probe();
    }

    function refresh() {
      const st = CPX.chat.state;
      notice("link.refresh");
      if (st && st.channelId)
        CPX.bg
          .call("emotes.refresh", { id: st.channelId, login: st.login })
          .catch((e) => log.warn("смайлики не перезагрузились:", e && e.message));
      reconnect("команда /refresh");
    }

    function command(text) {
      const m = CMD_RE.exec(String(text || "").trim());
      if (!m) return false;
      if (!service()) {
        notice("link.noChat");
        log.warn("команда /" + m[1] + ": чат не найден");
        return true;
      }
      if (m[1].toLowerCase() === "refresh") {
        stats.cmdRefresh++;
        refresh();
      } else {
        stats.cmdReconnect++;
        reconnect("команда /reconnect", "link.reconnect");
      }
      return true;
    }

    function onSubmit(e) {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.type === "keydown") {
        if (e.key !== "Enter" || e.shiftKey || CPX.input.suggesting()) return;
        const ed = CPX.input.editorEl();
        if (!ed || !(e.target instanceof Node) || !ed.contains(e.target)) return;
      } else if (!(e.target instanceof Element) || !e.target.closest("button[data-a-target='chat-send-button']"))
        return;
      const text = CPX.input.getText();
      if (!CMD_RE.test(text.trim())) return;
      e.preventDefault();
      e.stopPropagation();
      if (command(text)) CPX.input.setText("");
    }

    function hookCommands() {
      const p = CPX.input.provider("command");
      if (!p || p === S.cmdHooked || typeof p.getCommands !== "function") return;
      S.cmdHooked = p;
      CPX.react.hook(p, "getCommands", (orig, term, ...rest) => {
        const r = orig.call(p, term, ...rest);
        return CPX.safely("link:cmds", () => withOurs(p, term, r)) || r;
      });
    }
    function withOurs(p, term, r) {
      const t = String(term || "").slice(1);
      const low = t.toLowerCase();
      const ours = CMDS.filter((c) => c.name.startsWith(low) && (!c.show || c.show()));
      if (!ours.length || typeof p.renderCommandSuggestion !== "function") return r;
      const list = Array.isArray(r) ? r.slice() : [];
      for (const c of ours) {
        const cmd = { name: c.name, description: CPX.t(c.key), commandArgs: undefined, permissionLevel: 0 };
        if (list.some((x) => x && x.replacement === "/" + c.name)) continue;
        list.push({
          type: list[0] ? list[0].type : "command",
          current: "/" + t,
          replacement: "/" + c.name,
          element: p.renderCommandSuggestion(cmd, t),
        });
      }
      return list;
    }

    CPX.boot.add(
      "chatLink",
      () => {
        setInterval(tickSafe, TICK_MS);
        window.addEventListener("online", () => setTimeout(wake, 1500));
        document.addEventListener("visibilitychange", () => {
          if (document.hidden) S.hiddenAt = Date.now();
          else if (S.hiddenAt && Date.now() - S.hiddenAt > WAKE_HIDDEN_MS) wake();
        });
        CPX.input.on("attach", () => setTimeout(() => CPX.safely("link:hook", hookCommands), 0));
        CPX.safely("link:hook", hookCommands);
        const submit = CPX.guard("link:submit", onSubmit);
        window.addEventListener("keydown", submit, true);
        window.addEventListener("click", submit, true);
      },
      34,
    );

    const state = () => ({
      on: on(),
      found: !!S.svc,
      ws: S.ws ? S.ws.readyState : null,
      silentSec: Math.round((Date.now() - S.lastIn) / 1000),
      probing: !!S.probeAt,
      downSec: S.downSince ? Math.round((Date.now() - S.downSince) / 1000) : 0,
      cmdHooked: !!S.cmdHooked,
      stats: Object.assign({}, stats),
    });
    CPX.diag.add("chatLink", state);

    const api = {
      command,
      reconnect: (why) => reconnect(why || "вызов", "link.reconnect"),
      refresh,
      state,
      suggest: (c) => CMDS.push(c),
    };

    return api;
  })();
}
