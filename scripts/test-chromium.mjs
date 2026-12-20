import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
  await page.goto("https://www.twitch.tv/test");
  await page.waitForFunction((v) => window.bridgeConnected && document.documentElement.dataset.cpx === v, version);
  await page.waitForFunction((width) => {
    const column = document.querySelector(".channel-root__right-column");
    return getComputedStyle(column).getPropertyValue("--cpx-cw").trim() === width + "px";
  }, changed);
  const luna = page.locator('[data-test-selector="luna-side-nav-section"]');
  await luna.waitFor({ state: "attached" });
  await luna.waitFor({ state: "hidden" });
  assert.ok(await page.getByText("Channel", { exact: true }).isVisible());
  assert.ok(await page.getByText("Categories").isVisible());
  const options = await context.newPage();
  await options.goto(base + manifest.options_ui.page + "#ui");
  const toggle = options.locator('label[for="s-ui-sideNoLuna"]');
  await toggle.click();
  await luna.waitFor({ state: "visible" });
  await luna.evaluate((node) => node.removeAttribute("aria-label"));
  await toggle.click();
  await luna.waitFor({ state: "hidden" });
  await options.close();
  assert.equal(await page.evaluate(() => window.__CPX__ === undefined && window.CPX === undefined), true);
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
