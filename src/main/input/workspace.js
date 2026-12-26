import { chord, swapLayout } from "../../common/personalization.js";

export default function installWorkspace(CPX, targetWindow = window) {
  const input = CPX.input;
  const drafts = new Map();
  let active = "",
    timer,
    lastEditor;
  function channel() {
    const state = CPX.chat.state;
    if (!state?.channelId) return "";
    return (state.me?.id || "") + ":" + state.channelId;
  }
  function save(key, text) {
    drafts.delete(key);
    if (text && key && CPX.settings.get("input.drafts")) {
      drafts.set(key, text);
      if (drafts.size > 50) drafts.delete(drafts.keys().next().value);
    }
  }
  function record() {
    if (active && active === channel() && lastEditor && input.editorEl() === lastEditor) save(active, input.getText());
  }
  function restore() {
    clearTimeout(timer);
    const key = channel();
    if (!key || !CPX.settings.get("input.drafts")) return;
    const previous = drafts.get(active);
    const previousEditor = lastEditor;
    const changed = active !== key;
    timer = setTimeout(() => {
      if (channel() !== key || !CPX.settings.get("input.drafts")) return;
      const editor = input.editorEl();
      if (!editor) return;
      active = key;
      lastEditor = editor;
      const current = input.getText();
      if (current && !(changed && previousEditor === editor && current === previous)) return;
      const next = drafts.get(key) || "";
      if (next !== current) input.setText(next);
    }, 100);
  }
  CPX.boot.add(
    "workspace",
    () => {
      CPX.chat.on("attach", restore);
      CPX.chat.on("change", restore);
      input.on("attach", restore);
      input.on("edited", (text) => {
        if (!CPX.settings.get("input.drafts")) return;
        active = channel();
        lastEditor = input.editorEl();
        save(active, text);
      });
      input.on("sent", (info) => {
        if (!info?.channelId || active.endsWith(":" + info.channelId)) {
          clearTimeout(timer);
          drafts.delete(active);
        }
      });
      CPX.settings.on("input.drafts", () => {
        drafts.clear();
        restore();
      });
      targetWindow.addEventListener(
        "input",
        (e) => {
          if (!CPX.settings.get("input.drafts") || !input.editorEl()?.contains(e.target)) return;
          clearTimeout(timer);
          active = channel();
          lastEditor = input.editorEl();
          timer = setTimeout(record, 0);
        },
        true,
      );
      restore();
      targetWindow.addEventListener(
        "keydown",
        (event) => {
          if (event.defaultPrevented || event.isComposing || event.repeat || !event.isTrusted) return;
          const key = chord(event);
          if (!key) return;
          const action = CPX.settings.get("input.shortcuts")?.find((row) => row?.key === key)?.action;
          if (!action || targetWindow.document.querySelector("[data-imageuploader-editor]")) return;
          const editor = input.editorEl();
          const target = event.composedPath()[0];
          if (target?.closest?.("input,textarea,[contenteditable=true]") && !editor?.contains(target)) return;
          const actions = new Map([
            ["settings", () => CPX.settingsPanel.toggle()],
            ["focus", editor && (() => input.focus())],
            ["menu", editor && CPX.settings.get("input.menu") && (() => CPX.emoteMenu.toggle())],
            ["bottom", CPX.list?.state?.().embedded && CPX.list.scrollToBottom],
            [
              "layout",
              editor &&
                (() => {
                  input.setText(swapLayout(input.getText()));
                  setTimeout(record, 0);
                }),
            ],
          ]);
          const run = actions.get(action);
          if (!run) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          run();
        },
        true,
      );
    },
    74,
  );
}
