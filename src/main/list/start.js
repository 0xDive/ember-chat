export default function mainListStart(CPX) {
  const K = CPX.listKit;
  const log = K.log;
  const sevenTV = () => {
    const d = document.documentElement;
    return !!(d && (d.dataset.seventvExtension || d.hasAttribute("data-seventv-extension")));
  };

  function apply() {
    const want = CPX.settings.get("chat.ownList") !== false;
    if (want && !K.E.on) {
      K.enable(true);
      CPX.chat.setRenderer(K.onTwitchMessage);
      if (CPX.chat.state) K.attach();
    } else if (!want && K.E.on) {
      CPX.safely("list:giveBack", K.giveBack);
      CPX.chat.setRenderer(null);
      K.enable(false);
      K.detach();
      log.info("свой список выключен");
    }
  }

  const tick = CPX.guard("list:tick", () => {
    apply();
    K.tick();
  });
  let soon = false;
  function tickSoon() {
    if (soon || !K.E.on) return;
    soon = true;
    queueMicrotask(() => {
      soon = false;
      tick();
    });
  }

  let fsOwn = 0;
  let fsK = "";
  function sizes() {
    const st = document.documentElement.style;
    const num = (k, lo, hi, def) => CPX.safe.num(CPX.settings.get(k), lo, hi, def);
    st.setProperty("--cpx-set-lpad", num("chat.lineGap", 0, 10, 4) + "px");
    st.setProperty("--cpx-set-emgap", num("chat.emoteGap", -10, 10, 0) + "px");
    fsOwn = Number(CPX.settings.get("chat.fontSize")) || 0;
    const root = K.E.root;
    const base = (root && root.isConnected && parseFloat(getComputedStyle(root).fontSize)) || 14;
    const k = fsOwn ? String(Math.round((fsOwn / base) * 10000) / 10000) : "";
    if (k === fsK) return;
    fsK = k;
    document.documentElement.classList.toggle("cpx-fs", !!k);
    if (k) st.setProperty("--cpx-set-k", k);
    else st.removeProperty("--cpx-set-k");
  }

  CPX.boot.add(
    "list",
    () => {
      CPX.line.setRefresher((f) => K.refresher(f));
      CPX.chat.on("attach", () => K.E.on && K.attach());
      CPX.chat.on("detach", () => K.E.on && K.detach());
      CPX.chat.on("change", () => K.E.on && K.tick());
      CPX.settings.on("chat.ownList", apply);
      CPX.settings.on("chat.maxLines", () => K.retrim());
      CPX.settings.on("chat.deletedDim", () => K.refresher({ body: true }));
      CPX.settings.on("chat.loginOnly", () => K.refresher({}));

      const stripes = () =>
        document.documentElement.classList.toggle("cpx-stripes", CPX.settings.get("chat.stripes") === true);
      stripes();
      CPX.settings.on("chat.stripes", stripes);
      sizes();
      for (const k of ["chat.fontSize", "chat.lineGap", "chat.emoteGap"]) CPX.settings.on(k, sizes);
      CPX.list.ev.on("root", sizes);
      apply();

      CPX.dom.on(".chat-scrollable-area__message-container", tickSoon);
      setInterval(() => {
        tick();
        if (fsOwn) sizes();
      }, 1000);
    },
    40,
  );

  CPX.diag.add("listStart", () => ({ with7tv: sevenTV(), setting: CPX.settings.get("chat.ownList") }));
}
