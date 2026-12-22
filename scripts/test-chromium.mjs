import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildSync } from "esbuild";
import { chromium } from "playwright";

const path = resolve("dist/chromium");
const { version } = JSON.parse(readFileSync("package.json"));
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker", { timeout: 15000 }));
  const base = new URL("/", worker.url()).href;
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
  assert.equal(manifest.version, version);
  assert.equal(
    await worker.evaluate(() => chrome.identity.getRedirectURL()),
    "https://pcibfmojlocmmblffpfcngdafbhflmhm.chromiumapp.org/",
  );
  assert.equal(manifest.background.service_worker, "bg.js");
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().startsWith("[C+ ")) errors.push(message.text());
  });
  page.setDefaultTimeout(8000);
  await page.goto(base + manifest.options_ui.page + "#chat");
  const width = page.locator("#s-chat-width");
  await width.waitFor();
  assert.ok((await page.locator("#set-cats button").count()) >= 6);
  await width.focus();
  await width.press("ArrowRight");
  const changed = await width.inputValue();
  await page.waitForFunction(
    (value) => chrome.storage.local.get("settings").then(({ settings }) => String(settings?.["chat.width"]) === value),
    changed,
  );
  await page.reload();
  await page.waitForFunction((value) => document.querySelector("#s-chat-width")?.value === value, changed);
  await page
    .locator(".twir-account .srow__label")
    .filter({ hasText: /Анонимная|Anonymous/ })
    .waitFor();
  assert.equal(await page.locator(".twir-account input").count(), 0);
  if (process.env.TWIR_CLIENT_ID?.trim()) {
    // Inspect the sign-in request without opening Twir or using a real account.
    await worker.evaluate(() => {
      chrome.identity.launchWebAuthFlow = async ({ url, interactive }) => {
        const request = new URL(url);
        globalThis.twirRequest = {
          endpoint: request.origin + request.pathname,
          client: request.searchParams.get("client_id"),
          redirect: request.searchParams.get("redirect_uri"),
          pkce: request.searchParams.get("code_challenge_method"),
          interactive,
        };
        throw new Error("Test cancelled");
      };
    });
    const signIn = page.locator(".twir-account button");
    await signIn.click();
    await page.waitForFunction(() => !document.querySelector(".twir-account button").disabled);
    assert.deepEqual(await worker.evaluate(() => globalThis.twirRequest), {
      endpoint: "https://twir.app/api/oauth/authorize",
      client: process.env.TWIR_CLIENT_ID.trim(),
      redirect: "https://pcibfmojlocmmblffpfcngdafbhflmhm.chromiumapp.org/",
      pkce: "S256",
      interactive: true,
    });
  } else {
    assert.equal(await page.locator(".twir-account button").isVisible(), false);
  }
  assert.equal(await page.locator("#s-chat-twir").isChecked(), false);
  assert.equal(await page.locator("#s-chat-previewUsers").isDisabled(), true);
  await page.locator('label[for="s-chat-previews"]').click();
  await page.locator("#s-chat-previewUsers").fill("ignored");
  // The text field must be saved even if the user updates without blurring it.
  await page.waitForFunction(() =>
    chrome.storage.local.get("settings").then(({ settings }) => settings?.["chat.previewUsers"] === "ignored"),
  );
  await page.reload();
  await page.waitForFunction(() => document.querySelector("#s-chat-previewUsers")?.value === "ignored");
  await page.evaluate(() =>
    chrome.runtime.sendMessage({ cpxCall: 1, m: "settings.set", p: { changes: { "general.lang": "ru" } } }),
  );
  await page.goto(base + manifest.options_ui.page + "#ui");
  await page.locator('label[for="s-ui-sideNoLuna"]').click();
  await page.waitForFunction(() =>
    chrome.storage.local.get("settings").then(({ settings }) => settings?.["ui.sideNoLuna"]),
  );
  await page.goto(base + manifest.action.default_popup);
  await page.locator("#open-settings").filter({ hasText: /\S/ }).waitFor();
  // Exercise both extension worlds on a local fixture without contacting Twitch.
  await page.route("**/*", (route) =>
    route.request().isNavigationRequest()
      ? route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: `<!doctype html><html><body><div id="root">
            <div class="channel-root__right-column"></div>
            <div class="side-nav-section" data-test-selector="luna-side-nav-section" aria-label="Играть через Luna">
              <h3>Играть через Luna</h3>
              <div data-test-selector="luna-side-nav-game">Fortnite</div>
              <button>Показать еще</button>
            </div>
            <div class="side-nav-section" data-cpx-side="recs" aria-label="Активные каналы">
              <a data-test-selector="recommended-channel" data-a-id="recommended-channel-0">Channel</a>
              <button>Показать еще</button>
            </div>
            <div class="side-nav-section" data-cpx-side="recs">Categories</div>
          </div></body></html>`,
        })
      : route.abort(),
  );
  await page.addInitScript(() => {
    window.bridgeConnected = false;
    window.addEventListener("message", (event) => {
      if (event.source === window && event.data?.cpxBridge === "port" && event.ports.length === 1)
        window.bridgeConnected = true;
    });
  });
  const images = [];
  await page.route("https://images.example.org/*", (route) => {
    images.push(route.request().url());
    return route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=",
        "base64",
      ),
    });
  });
  await page.goto("https://www.twitch.tv/test");
  await page.waitForFunction((v) => window.bridgeConnected && document.documentElement.dataset.cpx === v, version);
  await page.waitForFunction((width) => {
    const column = document.querySelector(".channel-root__right-column");
    return getComputedStyle(column).getPropertyValue("--cpx-cw").trim() === width + "px";
  }, changed);
  await page.evaluate(() => {
    for (const login of ["ignored", "nightbot", "viewer"]) {
      const row = document.createElement("div");
      row.className = "cpx-msg";
      row.dataset.user = login;
      const link = document.createElement("a");
      link.className = "cpx-link";
      link.href = "https://images.example.org/" + login;
      row.append(link);
      document.body.append(row);
    }
  });
  const image = page.locator('.cpx-msg[data-user="viewer"] [data-imageuploader-preview] img');
  await image.waitFor();
  assert.deepEqual(images, ["https://images.example.org/viewer"]);
  await image.click();
  const viewerDialog = page.locator('dialog[aria-label="Просмотр изображения"]');
  await viewerDialog.waitFor();
  await page.keyboard.press("Escape");
  await viewerDialog.waitFor({ state: "detached" });
  const luna = page.locator('[data-test-selector="luna-side-nav-section"]');
  await luna.waitFor({ state: "attached" });
  await luna.waitFor({ state: "hidden" });
  assert.ok(await page.getByText("Channel", { exact: true }).isVisible());
  assert.ok(await page.getByText("Categories").isVisible());
  const options = await context.newPage();
  await options.goto(base + manifest.options_ui.page + "#chat");
  await options.locator('label[for="s-chat-previews"]').click();
  await image.waitFor({ state: "detached" });
  await options.goto(base + manifest.options_ui.page + "#ui");
  const toggle = options.locator('label[for="s-ui-sideNoLuna"]');
  await toggle.click();
  await luna.waitFor({ state: "visible" });
  await luna.evaluate((node) => node.removeAttribute("aria-label"));
  await toggle.click();
  await luna.waitFor({ state: "hidden" });
  await options.close();

  // Exercise the trusted paste handler with an in-memory file and a fake extension
  // transport. Never touch the system clipboard or send a file to Twir.
  const bundle = buildSync({
    entryPoints: ["src/viewer/content.ts"],
    bundle: true,
    write: false,
    globalName: "viewerTest",
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => {
    let paste;
    const listen = document.addEventListener;
    document.addEventListener = function (type, fn, ...args) {
      if (type === "paste") paste = fn;
      else listen.call(this, type, fn, ...args);
    };
    window.uploads = [];
    window.chrome.runtime = {
      sendMessage: async (msg) => {
        window.uploads.push(msg.image.base64);
        return { ok: true, url: "https://twir.app/u/test" };
      },
    };
    const sync = window.viewerTest.default();
    document.addEventListener = listen;
    const container = document.createElement("div");
    container.className = "chat-input";
    const editor = document.createElement("textarea");
    editor.id = "test-draft";
    container.append(editor);
    document.body.append(container);
    editor.focus();
    const event = {
      isTrusted: true,
      composedPath: () => [editor],
      preventDefault() {},
      stopImmediatePropagation() {},
      clipboardData: { items: [], files: [new File(["abc"], "sample.png", { type: "image/png" })] },
    };
    paste(event);
    sync({ "chat.twir": true, "chat.twirInsert": true });
    paste({ ...event, isTrusted: false });
    paste(event);
  });
  await page.waitForFunction(() => document.querySelector("#test-draft").value === "https://twir.app/u/test");
  assert.deepEqual(await page.evaluate(() => window.uploads), ["YWJj"]);
  assert.equal(await page.evaluate(() => window.__CPX__ === undefined && window.CPX === undefined), true);
  const editorBundle = buildSync({
    stdin: {
      contents:
        'export {openImageEditor} from "./src/viewer/image-editor.ts"; export {setViewerLanguage} from "./src/viewer/i18n.ts";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    globalName: "editorTest",
  });
  await page.addScriptTag({ content: editorBundle.outputFiles[0].text });
  await page.evaluate(async () => {
    window.editorTest.setViewerLanguage("ru");
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 40;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    window.editorTest.openImageEditor(
      new File([blob], "test.png", { type: "image/png" }),
      document.body,
      async () => {},
    );
  });
  const editor = page.getByRole("dialog", { name: "Редактор изображений" });
  await editor.getByText(/Изменения видны только вам/).waitFor();
  await editor.getByText("Повернуть ↻").click();
  const dimensions = () => editor.locator("canvas").evaluate((c) => [c.width, c.height]);
  assert.deepEqual(await dimensions(), [40, 80]);
  const shortcut = (opts) => editor.dispatchEvent("keydown", { bubbles: true, cancelable: true, ...opts });
  await shortcut({ key: "я", code: "KeyZ", ctrlKey: true });
  assert.deepEqual(await dimensions(), [80, 40]);
  await shortcut({ key: "Я", code: "KeyZ", ctrlKey: true, shiftKey: true });
  assert.deepEqual(await dimensions(), [40, 80]);
  await shortcut({ key: "ז", code: "KeyZ", metaKey: true });
  assert.deepEqual(await dimensions(), [80, 40]);
  await shortcut({ key: "н", code: "KeyY", ctrlKey: true });
  assert.deepEqual(await dimensions(), [40, 80]);
  await page.keyboard.press("Escape");
  await editor.waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log(
    "Chromium",
    context.browser().version(),
    "Ember",
    version,
    "worker, settings, storage, popup and Twitch bridge OK",
  );
} finally {
  await context.close();
}
