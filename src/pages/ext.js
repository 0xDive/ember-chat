export default function pagesExt(CPX) {
  CPX.ext = (() => {
    const ev = new CPX.Emitter();
    let port = null;

    let everUp = false;
    function connect() {
      port = chrome.runtime.connect({ name: "cpx-ext" });
      port.onMessage.addListener((m) => m && m.t === "evt" && ev.emit(m.e, m.d));
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        port = null;
        setTimeout(connect, 500);
      });

      if (everUp) setTimeout(() => ev.emit("ext:reconnect"), 100);
      everUp = true;
    }
    connect();

    function call(m, p) {
      return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ cpxCall: 1, m, p: p == null ? null : p }, (res) => {
          const err = chrome.runtime.lastError;
          if (err) return reject(new Error(err.message));
          if (!res) return reject(new Error("нет ответа фона"));
          if (res.ok) resolve(res.r);
          else reject(Object.assign(new Error(res.e), { code: res.code }));
        });
      });
    }

    return { call, on: (e, fn) => ev.on(e, fn) };
  })();

  CPX.pages = (() => {
    const inits = new Map();
    const tone = (c) =>
      c.contains("btn-accent")
        ? "cpx-k21 cpx-t-acc"
        : c.contains("btn-ghost")
          ? "cpx-k1 cpx-t-ghost"
          : c.contains("btn-danger")
            ? "cpx-k1 cpx-t-bads"
            : "cpx-k1 cpx-t-raised";
    function mz(n) {
      const c = n && n.classList;
      if (!c || c.contains("cpx-mz")) return n;
      let add = "";
      if (c.contains("btn")) add = "cpx-mz cpx-mzb " + tone(c);
      else if ((c.contains("card") && !c.contains("card-flat") && !c.contains("sheet")) || c.contains("set-card"))
        add = "cpx-mz cpx-k2 cpx-t-well";
      else if (c.contains("chip")) add = "cpx-mz cpx-k1 cpx-t-raised";
      else if (c.contains("error")) add = "cpx-mz cpx-k1 cpx-t-bad";
      else if (c.contains("avatar")) add = "cpx-k1";
      if (add) c.add(...add.split(" "));
      return n;
    }

    function shell(n, kind, body) {
      n.classList.add("cpx-mz", "cpx-t-panel");
      CPX.mzj.attach(n, { kind, bites: 0.07, body: body || null });
    }

    const TIP = { box: null, text: null, anchor: null, timer: 0, shown: false };
    function tipShow(a) {
      clearTimeout(TIP.timer);
      TIP.anchor = a;
      TIP.timer = setTimeout(
        () => {
          if (TIP.anchor !== a || !a.isConnected) return;
          if (!TIP.box) {
            TIP.text = CPX.el("span");
            TIP.box = CPX.el("div", { class: "pg-tip cpx-mz cpx-k1 cpx-t-tip", role: "tooltip" }, [
              TIP.text,
              CPX.el("i", { class: "cpx-mz-tail", "aria-hidden": "true" }),
            ]);
            document.body.appendChild(TIP.box);
          }
          const b = TIP.box;
          TIP.text.textContent = a.dataset.pgTip || "";
          b.hidden = false;
          const r = a.getBoundingClientRect();
          const w = b.offsetWidth;
          const h = b.offsetHeight;
          const vw = document.documentElement.clientWidth;
          const left = Math.round(Math.max(6, Math.min(vw - w - 6, r.left + r.width / 2 - w / 2)));
          const up = r.top - h - 10 >= 4;
          b.dataset.side = up ? "top" : "bottom";
          b.style.left = left + "px";
          b.style.top = Math.round(up ? r.top - h - 8 : r.bottom + 8) + "px";
          b.style.setProperty(
            "--tail-x",
            Math.round(Math.max(6, Math.min(w - 18, r.left + r.width / 2 - left - 6))) + "px",
          );
          if (!TIP.shown) CPX.mz.in(b);
          TIP.shown = true;
        },
        TIP.shown ? 0 : 250,
      );
    }
    function tipHide() {
      clearTimeout(TIP.timer);
      TIP.anchor = null;
      if (!TIP.box || !TIP.shown) return;
      TIP.shown = false;
      const b = TIP.box;
      CPX.mz.out(b, () => !TIP.shown && (b.hidden = true));
    }
    const tipOf = (t) => (t && t.closest ? t.closest("[data-pg-tip]") : null);
    document.addEventListener("mouseover", (e) => {
      const a = tipOf(e.target);
      if (a && a !== TIP.anchor) tipShow(a);
      else if (!a && TIP.anchor) tipHide();
    });
    document.addEventListener("focusin", (e) => {
      const a = tipOf(e.target);
      if (a && a.matches(":focus-visible")) tipShow(a);
    });
    document.addEventListener("focusout", () => TIP.anchor && tipHide());
    document.addEventListener("pointerdown", () => TIP.anchor && tipHide(), true);

    const framed = window !== window.top;
    let siteLight = framed && new URLSearchParams(location.search).get("light") === "1";
    let theme = "auto";
    let receivedLight = false;
    function applyTheme() {
      document.documentElement.classList.toggle("cpx-light", theme === "light" || (theme === "auto" && siteLight));
    }
    function setSiteLight(light) {
      receivedLight = true;
      siteLight = light;
      applyTheme();
    }
    if (!framed) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes["cpx.siteLight"]) setSiteLight(changes["cpx.siteLight"].newValue === true);
      });
    }

    return {
      mz,
      setSiteLight,
      shell,
      add(name, fn) {
        inits.set(name, fn);
      },
      async start() {
        const name = document.body.dataset.page;
        const saved = !framed && chrome.storage.local.get("cpx.siteLight").catch(() => ({}));
        try {
          const all = Object.assign(CPX.settingsDefaults(), await CPX.ext.call("settings.getAll"));
          CPX.i18n.setLang(all["general.lang"]);
          CPX.pages.settings = all;
        } catch (_) {
          CPX.pages.settings = CPX.settingsDefaults();
        }
        theme = CPX.pages.settings["general.theme"] || "auto";
        const initialLight = saved && (await saved)["cpx.siteLight"] === true;
        if (!framed && !receivedLight) siteLight = initialLight;
        applyTheme();
        CPX.ext.on("settings.changed", (d) => {
          if (d?.changes?.["general.theme"]) {
            theme = d.changes["general.theme"];
            applyTheme();
          }
        });

        CPX.mz.setOff(!!CPX.pages.settings["general.noAppear"]);
        CPX.ext.on(
          "settings.changed",
          (d) => d && d.changes && "general.noAppear" in d.changes && CPX.mz.setOff(!!d.changes["general.noAppear"]),
        );
        document.documentElement.lang = CPX.i18n.lang;

        for (const n of document.querySelectorAll("[data-t]")) n.textContent = CPX.t(n.dataset.t);

        for (const n of document.querySelectorAll(".btn, .card, .set-card, .chip, .error, .avatar")) mz(n);
        const sheet = document.querySelector(".sheet");
        if (sheet) shell(sheet, "welcome");
        const fn = inits.get(name);
        if (fn) await CPX.safely("page:" + name, fn);
      },
    };
  })();
}
