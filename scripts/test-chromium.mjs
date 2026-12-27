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
  assert.equal(await page.locator("#s-chat-confirmUpload").isChecked(), true);
  const channel = page.locator(".personal-actions input");
  await channel.fill("profiletest");
  await channel.press("Enter");
  const profile = page.locator(".personal-form .personal-form");
  await profile.locator('input[type="range"]').first().press("ArrowRight");
  await profile.locator("select").first().selectOption("20");
  assert.equal(await profile.locator(".chat-sample").evaluate((el) => el.style.fontSize), "20px");
  await profile.getByRole("button", { name: /^Сохранить$|^Save$/ }).click();
  await page.getByText("#profiletest", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("#profiletest", { exact: true }).click();
  assert.equal(await profile.locator("select").first().inputValue(), "20");
  const previewStyle = (node) => {
    const css = getComputedStyle(node);
    return [
      css.backgroundColor,
      css.color,
      css.borderRadius,
      css.width,
      css.fontSize,
      getComputedStyle(node.querySelector(".cpx-name")).color,
    ];
  };
  const chatStyle = await page.locator(".chat-sample:not(.personal-form *)").evaluate(previewStyle);
  await page.goto(base + manifest.options_ui.page + "#mod");
  const demo = page.locator(".mod-pv");
  await demo.waitFor();
  assert.deepEqual(await demo.evaluate(previewStyle), chatStyle);
  const spam = demo.locator(".cpx-msg").filter({ hasText: "spam_bot_3000" });
  const dragSlider = async (row, distance, label) => {
    await row.locator(".cpx-sl-pill").waitFor({ state: "detached" });
    const handle = row.locator(".cpx-sl");
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + distance, y, { steps: 6 });
    assert.match(await row.locator(".cpx-sl-pill").getAttribute("aria-label"), label);
    await page.mouse.up();
  };
  const original = await spam.allTextContents();
  await dragSlider(spam.first(), 320, /^(Бан|Ban)$/);
  assert.equal(await spam.locator(".cpx-sl--banned").count(), 2);
  await dragSlider(spam.last(), -48, /^(Разбан|Unban)$/);
  await demo.locator(".cpx-sl-pill").waitFor({ state: "detached" });
  assert.deepEqual(await spam.allTextContents(), original);
  assert.equal(await demo.locator(".cpx-mod-dim, .cpx-del, .cpx-sl--banned").count(), 0);
  await dragSlider(spam.last(), 70, /^30 /);
  await dragSlider(spam.first(), -48, /^(Размут|Remove timeout)$/);
  await demo.locator(".cpx-sl-pill").waitFor({ state: "detached" });
  assert.deepEqual(await spam.allTextContents(), original);
  await dragSlider(spam.first(), 26, /^(Удалить|Delete)$/);
  await dragSlider(spam.last(), 46, /^1 /);
  await spam.last().locator(".cpx-sl--banned").waitFor({ state: "detached" });
  assert.equal(await demo.locator(".cpx-mod-dim").count(), 1);
  assert.equal(await spam.last().textContent(), original[1]);
  await page.goto(base + manifest.options_ui.page + "#input");
  const focusKey = page.getByRole("button", { name: /^Назначить$|^Assign$/ }).first();
  await focusKey.click();
  await page.keyboard.press("Control+Shift+KeyY");
  await page.getByText("Ctrl+Shift+Y", { exact: true }).waitFor();
  await page.goto(base + manifest.options_ui.page + "#chat");
  const service = page.locator("#upload-service");
  await page.waitForFunction(() => document.querySelector("#upload-service")?.value === "ruina");
  const uploader = page.locator(".uploaders").first();
  assert.equal(await uploader.locator("#ruina-mode, a").count(), 0);
  assert.equal(await uploader.locator(".fld.cpx-t-field").count(), 2);
  await uploader.locator('input[type="password"]').fill("Authorization: Bearer pat_test");
  await uploader.getByRole("button", { name: /Сохранить ключ|Save key/ }).click();
  await uploader.getByRole("button", { name: /Удалить ключ|Remove key/ }).waitFor();
  assert.equal(await uploader.locator('input[type="password"]').inputValue(), "pat_test");
  await worker.evaluate(() => {
    const fetcher = globalThis.fetch;
    let slots = 0;
    globalThis.fetch = (url, init) => {
      if (url === "https://i.ruina.team/api/v1/posts") return Promise.resolve(Response.json({ id: "test" }));
      if (url === "https://i.ruina.team/api/v1/posts/test")
        return Promise.resolve(Response.json({ state: "published", items: [{}, {}], url: "/gallery" }));
      if (url === "https://i.ruina.team/api/v1/uploads") return Promise.resolve(Response.json({ id: String(++slots) }));
      if (String(url).startsWith("https://i.ruina.team/api/v1/uploads/")) {
        if (init.method === "PUT" && init.body.size !== 3) throw new Error("Wrong blob");
        return Promise.resolve(Response.json({ status: "ready" }));
      }
      if (url !== "https://i.ruina.team/api/v1/compat/upload?preview=1") return fetcher(url, init);
      if (init.headers.Authorization !== "Bearer pat_test" || init.body.get("file").size !== 3)
        throw new Error("Bad upload");
      return Promise.resolve(
        Response.json(
          { postUrl: "https://i.ruina.team/quick", url: "https://i.ruina.team/quick.png" },
          { status: 201 },
        ),
      );
    };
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
  let opened = 0;
  const countPages = () => opened++;
  context.on("page", countPages);
  assert.deepEqual(await sendUpload(), { ok: true, url: "https://i.ruina.team/quick.png" });
  context.off("page", countPages);
  assert.equal(opened, 0);
  const gallery = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: "https://www.twitch.tv/test-uploads" });
    const [entry] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () =>
        new Promise((resolve) => {
          const port = chrome.runtime.connect({ name: "ember-media" });
          port.onDisconnect.addListener(() => resolve("Disconnected"));
          port.onMessage.addListener((msg) => {
            if (msg.index !== undefined) port.postMessage({ data: "YWJj" });
            else {
              resolve(msg);
              port.disconnect();
            }
          });
          port.postMessage({
            files: [
              { type: "image/gif", size: 3 },
              { type: "audio/mpeg", size: 3 },
            ],
          });
        }),
    });
    return entry.result;
  });
  assert.deepEqual(gallery, { url: "https://i.ruina.team/gallery" });
  await chat.close();
  await page.locator('label[for="s-chat-twir"]').click();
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
  let checks = 0;
  await page.route("https://api.github.com/repos/0xDive/ember-chat/releases/latest", (route) => {
    checks++;
    return route.fulfill({ json: { tag_name: "v999.0.0" }, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.goto(base + manifest.action.default_popup);
  await page.getByRole("button", { name: /Ember v999/ }).waitFor();
  await page.waitForFunction(() => chrome.storage.local.get("emberRelease").then((v) => !!v.emberRelease));
  await page.reload();
  await page.getByRole("button", { name: /Ember v999/ }).waitFor();
  assert.equal(checks, 1);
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
    const input = document.createElement("div");
    input.className = "chat-wysiwyg-input__editor";
    input.contentEditable = "true";
    document.body.append(input);
  });
  await page.keyboard.press("Control+Shift+KeyY");
  await page.waitForFunction(() => document.activeElement.matches(".chat-wysiwyg-input__editor"));
  await page.locator(".chat-wysiwyg-input__editor").evaluate((el) => el.remove());
  await page.evaluate(() => history.pushState(null, "", "/profiletest"));
  await page.waitForFunction(
    (value) =>
      getComputedStyle(document.querySelector(".channel-root__right-column")).getPropertyValue("--cpx-cw").trim() ===
      value + "px",
    Number(changed) + 10,
  );
  const settingsPage = await context.newPage();
  await settingsPage.goto(base + manifest.options_ui.page + "#chat");
  await settingsPage.evaluate(() =>
    chrome.runtime.sendMessage({ cpxCall: 1, m: "settings.profileWidth", p: { login: "profiletest", width: 540 } }),
  );
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".channel-root__right-column")).getPropertyValue("--cpx-cw").trim() ===
      "540px",
  );
  await settingsPage.close();
  await page.evaluate(() => history.pushState(null, "", "/test"));
  await page.waitForFunction(
    (value) =>
      getComputedStyle(document.querySelector(".channel-root__right-column")).getPropertyValue("--cpx-cw").trim() ===
      value + "px",
    changed,
  );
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
    let paste, drop;
    const listen = document.addEventListener;
    document.addEventListener = function (type, fn, ...args) {
      if (type === "paste") paste = fn;
      else if (type === "drop") drop = fn;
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
    window.reviewGallery = () => {
      sync({ ruina: true, "general.lang": "ru", "chat.twir": true });
      paste({
        ...event,
        clipboardData: {
          items: [],
          files: [...event.clipboardData.files, new File(["abc"], "sample.mp3", { type: "audio/mpeg" })],
        },
      });
    };
    window.dropImage = async () => {
      sync({ "general.lang": "ru", "chat.twir": true });
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 160;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 160, 160);
      ctx.fillStyle = "black";
      ctx.fillRect(160, 0, 160, 160);
      const blob = await new Promise((r) => canvas.toBlob(r));
      drop({
        type: "drop",
        isTrusted: true,
        composedPath: () => [container],
        preventDefault() {},
        stopImmediatePropagation() {},
        dataTransfer: { items: [], files: [new File([blob], "drop.png", { type: "image/png" })] },
      });
    };
    sync({ "chat.twir": true, "chat.twirInsert": true, "chat.confirmUpload": false });
    paste({ ...event, isTrusted: false });
    paste(event);
  });
  await page.waitForFunction(() => document.querySelector("#test-draft").value === "https://twir.app/u/test");
  assert.deepEqual(await page.evaluate(() => window.uploads), ["YWJj"]);
  assert.equal(await page.evaluate(() => window.__CPX__ === undefined && window.CPX === undefined), true);
  await page.evaluate(() => window.reviewGallery());
  await page.locator(".ember-media-review").waitFor({ state: "attached" });
  await page.keyboard.press("Escape");
  await page.locator(".ember-media-review").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.uploads.length), 1);
  const review = page.getByRole("dialog", { name: "Редактор изображений" });
  await page.evaluate(() => window.dropImage());
  await review.getByText(/Изменения видны только вам/).waitFor();
  assert.equal(await page.evaluate(() => window.uploads.length), 1);
  await page.keyboard.press("Escape");
  await review.waitFor({ state: "detached" });
  await page.evaluate(() => window.dropImage());
  await review.getByText(/Изменения видны только вам/).waitFor();
  const surface = review.locator("canvas");
  const drag = async (tool) => {
    await review.getByText(tool, { exact: true }).click();
    const box = await surface.boundingBox();
    await page.mouse.move(box.x + 85, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 245, box.y + 120, { steps: 4 });
    await page.mouse.up();
  };
  await drag("Размытие");
  const pixel = await surface.evaluate((c) => c.getContext("2d").getImageData(160, 80, 1, 1).data[0]);
  assert.ok(pixel > 0 && pixel < 255);
  await drag("Стрелка");
  await review.getByText("Текст", { exact: true }).click();
  await review.getByPlaceholder("Введите текст").fill("Привет");
  await surface.click({ position: { x: 10, y: 15 } });
  assert.equal(await page.evaluate(() => window.uploads.length), 1);
  await review.getByText("Загрузить результат").click();
  await review.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.uploads.length), 2);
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
