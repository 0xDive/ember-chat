export default function mainInputHistory(CPX) {
  const log = CPX.log("input:history");
  const MAX = 50;
  const FROM_INPUT_MS = 1500;
  let typedAt = 0;
  const hist = new Map();

  let st = null;

  let keep = null;

  const historyOn = () => CPX.settings.get("input.history") !== false;
  const keepOn = () => CPX.settings.get("input.ctrlKeep") !== false;

  function chanKey() {
    const s = CPX.chat.state;
    return (s && s.channelId) || CPX.route.login || "";
  }

  function push(key, text) {
    if (!key || typeof text !== "string" || !text.trim()) return;
    let list = hist.get(key);
    if (!list) hist.set(key, (list = []));
    if (list[0] !== text) list.unshift(text);
    if (list.length > MAX) list.length = MAX;
  }

  function inInput(t) {
    const ed = CPX.input.editorEl();
    return !!(ed && t && t instanceof Node && ed.contains(t));
  }

  function browse(back) {
    const key = chanKey();
    const list = hist.get(key) || [];
    const text = CPX.input.getText();
    const c = CPX.input.caret();
    const browsing = !!(st && st.key === key && st.pos >= 0 && text === st.shown);
    if (!browsing) st = null;
    if (back) {
      if (!list.length) return false;
      if (!browsing && !(c && c.collapsed && c.atStart)) return false;
      if (!st) st = { key, pos: -1, draft: text, shown: text };
      if (st.pos + 1 >= list.length) return true;
      st.pos++;
    } else {
      if (!browsing) return false;
      st.pos--;
    }
    const next = st.pos >= 0 ? list[st.pos] : st.draft;
    st.shown = next;
    if (st.pos < 0) st = null;
    CPX.input.setText(next);
    return true;
  }

  const onKey = CPX.guard("input:historyKey", (e) => {
    if (e.defaultPrevented || e.isComposing || !inInput(e.target)) return;
    if (e.key === "Enter" && !e.shiftKey) typedAt = Date.now();
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!historyOn() || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || CPX.input.suggesting()) return;
      if (browse(e.key === "ArrowUp")) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    if (
      e.key === "Enter" &&
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      !e.altKey &&
      keepOn() &&
      !CPX.input.suggesting()
    ) {
      const text = CPX.input.getText();
      if (!text.trim()) return;
      keep = { text, until: Date.now() + 1500 };
    }
  });

  CPX.input.on("sent", (info) => {
    if (Date.now() - typedAt < FROM_INPUT_MS) {
      typedAt = 0;
      push(info && info.channelId ? info.channelId : chanKey(), info && info.typed);
    }
    st = null;
    const k = keep;
    keep = null;
    if (!k || Date.now() > k.until) return;
    const restore = () => {
      if (CPX.input.getText() === "") CPX.input.setText(k.text);
    };

    setTimeout(() => CPX.safely("input:keep", restore), 0);
    setTimeout(() => CPX.safely("input:keep", restore), 120);
  });

  CPX.boot.add(
    "input:history",
    () => {
      window.addEventListener("keydown", onKey, true);
      window.addEventListener(
        "click",
        (e) => {
          if (e.target instanceof Element && e.target.closest("button[data-a-target='chat-send-button']"))
            typedAt = Date.now();
        },
        true,
      );
      CPX.chat.on("change", () => (st = null));
      log.debug("история сообщений подключена");
    },
    77,
  );

  CPX.diag.add("inputHistory", () => ({
    on: historyOn(),
    keep: keepOn(),
    channels: hist.size,
    here: (hist.get(chanKey()) || []).length,
    browsing: st ? st.pos : null,
  }));

  CPX.input.history = (key) => (hist.get(key || chanKey()) || []).slice();
}
