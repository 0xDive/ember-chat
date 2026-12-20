export default function mainPageCss(CPX) {
  const CHECK_MS = 2000;
  const GRACE_MS = 500;
  const PREFETCH_MS = 4000;
  const log = CPX.log("page-css");
  let text = "";
  let seen = false;
  let restored = false;
  let timer = 0;

  const present = () => getComputedStyle(document.documentElement).getPropertyValue("--cpx-page-css").trim() !== "";

  async function prefetch() {
    for (let i = 0; i < 3 && !text; i++) {
      try {
        const t = await CPX.bg.call("iso.getText", { path: "page.css" }, { timeout: 15000 });
        if (typeof t === "string" && t.length > 100) text = t;
      } catch (e) {
        if (e && e.code === "dead") return;
        await CPX.sleep(3000 * (i + 1));
      }
    }
  }

  function restore() {
    if (restored || present()) return;
    restored = true;
    clearInterval(timer);
    if (text) {
      CPX.safely("page-css:restore", () => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(text);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      });
    }
    log.warn(
      "стили расширения сняты со страницы (расширение выгружено) — " + (text ? "поставлена своя копия" : "копии нет"),
    );
    CPX.bg.probe("gone");
  }

  function check() {
    if (present()) seen = true;
    else if (seen) setTimeout(restore, GRACE_MS);
  }

  CPX.boot.add(
    "page-css",
    () => {
      setTimeout(prefetch, PREFETCH_MS);
      timer = setInterval(check, CHECK_MS);
    },
    93,
  );
  CPX.diag.add("pageCss", () => ({ copy: text.length, seen, restored }));
}
