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
  const service = page.locator("#upload-service");
  await page.waitForFunction(() => document.querySelector("#upload-service")?.value === "ruina");
  const uploader = page.locator(".uploaders").first();
  const mode = page.locator("#ruina-mode");
  assert.equal(await mode.inputValue(), "anonymous");
  // Exercise the real extension messaging and tab flow against an offline Ruina fixture.
  // Extension-initiated first navigations can precede Playwright routing.
  // Start on a blank tab so even the OAuth redirect stays inside this fixture.
  const routeNewTabs = () => {
    const create = chrome.tabs.create.bind(chrome.tabs);
    chrome.tabs.create = async (options) => {
      if (!options.url.startsWith("https://i.ruina.team/")) return create(options);
      const tab = await create({ ...options, url: "about:blank" });
      await new Promise((resolve) => setTimeout(resolve, 300));
      return chrome.tabs.update(tab.id, { url: options.url });
    };
  };
  await worker.evaluate(() => {
    const create = chrome.windows.create.bind(chrome.windows);
    chrome.windows.create = async (options) => {
      if (options.type !== "popup") throw new Error("Expected verification popup");
      const popup = await create({ ...options, url: "about:blank" });
      await new Promise((resolve) => setTimeout(resolve, 300));
      await chrome.tabs.update(popup.tabs[0].id, { url: options.url });
      return popup;
    };
    const fetcher = globalThis.fetch;
    globalThis.fetch = (url, init) => {
      if (url !== "https://i.ruina.team/api/v1/compat/upload") return fetcher(url, init);
      if (init.headers.Authorization !== "Bearer pat_ember" || init.body.get("file").size !== 3)
        throw new Error("Bad upload");
      return Promise.resolve(Response.json({ url: "https://i.ruina.team/quick.png" }, { status: 201 }));
    };
  });
  await worker.evaluate(routeNewTabs);
  await page.evaluate(routeNewTabs);
  let signedIn = false;
  let received = 0;
  let revoked = false;
  let replaced = false;
  await context.route("https://i.ruina.team/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/auth/twitch") {
      signedIn = true;
      return route.fulfill({
        contentType: "text/html",
        body: `<script>location.replace(${JSON.stringify(url.searchParams.get("return_to"))})</script>`,
      });
    }
    if (url.pathname === "/api/v1/me")
      return route.fulfill(signedIn ? { json: { id: "test-account", login: "viewer" } } : { status: 401 });
    if (url.pathname === "/api/v1/me/keys") {
      assert.equal(route.request().headers()["x-csrf-token"], "test");
      assert.deepEqual(route.request().postDataJSON(), { name: "Ember", scopes: ["upload"], expiresInDays: null });
      return route.fulfill({ json: { key: { id: "ember-key" }, secret: "pat_ember" } });
    }
    if (url.pathname === "/api/v1/me/keys/old-key" && route.request().method() === "DELETE") {
      replaced = true;
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === "/api/v1/me/keys/ember-key" && route.request().method() === "DELETE") {
      revoked = true;
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === "/auth/logout" && route.request().headers()["x-csrf-token"] === "test") {
      signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === "/received") {
      received++;
      return route.fulfill({ status: 204 });
    }
    if (url.pathname !== "/") return route.abort();
    return route.fulfill({
      contentType: "text/html",
      body: `<main><form>
      <input id="files" type="file" ${signedIn ? "multiple" : ""}>
      ${signedIn ? '<select><option value="unlisted">Unlisted</option></select>' : ""}
      <button type="submit" disabled>Upload</button></form></main>
      <script>
      document.cookie = 'csrf=test; path=/';
      const form=document.querySelector('form');
      files.onchange=()=>{ if (files.files[0].size===3) setTimeout(()=>form.querySelector('button').disabled=false,100) };
      form.onsubmit=async e=>{
        e.preventDefault();
        await fetch('/received');
        document.querySelector('main').innerHTML='<input id="share-url" value="https://i.ruina.team/abcde"><details><ul><li><input readonly value="https://i.ruina.team/abcde.png"></li></ul></details>';
      };
      </script>`,
    });
  });
  const chat = await context.newPage();
  await chat.route("https://www.twitch.tv/test-uploads", (route) =>
    route.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await chat.goto("https://www.twitch.tv/test-uploads");
  await page.locator('label[for="s-chat-twir"]').click();
  await page.waitForFunction(() => chrome.storage.local.get("settings").then(({ settings }) => settings["chat.twir"]));
  const sendUpload = () =>
    worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: "https://www.twitch.tv/test-uploads" });
      const [entry] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () =>
          chrome.runtime.sendMessage({
            type: "upload-image",
            image: { name: "test.png", mimeType: "image/png", base64: "YWJj" },
          }),
      });
      return entry.result;
    });
  assert.deepEqual(await sendUpload(), { ok: true, url: "https://i.ruina.team/abcde.png" });
  await page.evaluate(() =>
    chrome.storage.local.set({
      uploaders: {
        active: "ruina",
        custom: [],
        ruinaToken: "",
        ruinaMode: "twitch",
        ruinaAccount: { id: "test-account", login: "viewer", keyId: "old-key", token: "pat_old" },
      },
    }),
  );
  const migration = uploader.getByText(/временный ключ|current key is temporary/);
  await migration.waitFor();
  await uploader.getByRole("button", { name: /Повторить вход через Twitch|Sign in again via Twitch/ }).click();
  await migration.waitFor({ state: "detached" });
  assert.equal(replaced, true);
  await page.waitForFunction(() => document.querySelector("#ruina-mode").value === "twitch");
  await uploader.getByText(/· viewer/).waitFor();
  assert.equal(
    await page.evaluate(async () => (await chrome.storage.local.get("uploaders")).uploaders.ruinaAccount.expiresAt),
    null,
  );
  let opened = 0;
  const countPages = () => opened++;
  context.on("page", countPages);
  assert.deepEqual(await sendUpload(), { ok: true, url: "https://i.ruina.team/quick.png" });
  context.off("page", countPages);
  assert.equal(opened, 0);
  await mode.selectOption("anonymous");
  await page.waitForFunction(() =>
    chrome.storage.local.get("uploaders").then(({ uploaders }) => uploaders.ruinaMode === "anonymous"),
  );
  assert.equal((await sendUpload()).ok, false);
  assert.equal(received, 1);
  page.once("dialog", (dialog) => dialog.accept());
  await uploader.getByRole("button", { name: /Выйти из Ruina|Sign out of Ruina/ }).click();
  await uploader.getByText(/· viewer/).waitFor({ state: "detached" });
  assert.equal(
    await page.evaluate(async () => (await chrome.storage.local.get("uploaders")).uploaders.ruinaAccount),
    null,
  );
  assert.equal(signedIn, false);
  assert.equal(revoked, true);
  await chat.close();
  await page.locator('label[for="s-chat-twir"]').click();
  await mode.selectOption("token");
  await uploader.locator('input[type="password"]').fill("pat_test");
  await uploader.getByRole("button", { name: /Сохранить токен|Save token/ }).click();
  await page.waitForFunction(() =>
    chrome.storage.local.get("uploaders").then(({ uploaders }) => uploaders?.ruinaToken === "pat_test"),
  );
  await uploader.getByRole("button", { name: /Добавить сервис|Add service/ }).click();
  await uploader.getByLabel(/Название|Name/).fill("Example");
  // Use an already granted host to avoid requesting real browser permissions.
  await uploader.locator('input[type="url"]').fill("https://i.ruina.team/test");
  const saveProfile = uploader.getByRole("button", { name: /Сохранить и выбрать|Save and select/ });
  await saveProfile.click();
  await page.waitForFunction(() => document.querySelector("#upload-service option:checked")?.textContent === "Example");
  await uploader.getByLabel(/Название|Name/).fill("Edited");
  await saveProfile.click();
  await page.waitForFunction(() => document.querySelector("#upload-service option:checked")?.textContent === "Edited");
  page.once("dialog", (dialog) => dialog.accept());
  await uploader.getByRole("button", { name: /Удалить|Delete/ }).click();
  await page.waitForFunction(() => document.querySelector("#upload-service").value === "ruina");
  assert.equal(await uploader.locator('input[type="password"]').inputValue(), "pat_test");
  await service.selectOption("twir");
  await page.waitForFunction(() =>
    chrome.storage.local.get("uploaders").then(({ uploaders }) => uploaders?.active === "twir"),
  );
  await page.reload();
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
  await page.locator('label[for="s-chat-previewMetadata"]').click();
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
  // A page without CORS headers can only be read by the extension worker.
  await page.route("https://t.me/linarchannel", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  await worker.evaluate(() => {
    const original = globalThis.fetch;
    globalThis.fetch = (url, init) =>
      url === "https://t.me/linarchannel"
        ? Promise.resolve(
            new Response('<meta property="og:image" content="https://images.example.org/cover">', {
              headers: { "content-type": "text/html" },
            }),
          )
        : original(url, init);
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
  await page.evaluate(() => {
    const row = document.createElement("div");
    row.className = "cpx-msg";
    row.dataset.user = "TwirApp";
    row.innerHTML = '<a class="cpx-link" href="https://t.me/linarchannel">Telegram</a>';
    document.body.append(row);
  });
  await page
    .locator('.cpx-msg[data-user="TwirApp"] [data-imageuploader-preview] img[src="https://images.example.org/cover"]')
    .waitFor();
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
