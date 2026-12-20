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
  await page.locator('label[for="s-ui-sideNoActive"]').click();
  await page.waitForFunction(() =>
    chrome.storage.local.get("settings").then(({ settings }) => settings?.["ui.sideNoActive"]),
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
  const active = page
    .locator(".side-nav-section")
    .filter({ has: page.locator("[data-test-selector=recommended-channel]") });
  await active.waitFor({ state: "attached" });
  await active.waitFor({ state: "hidden" });
  assert.ok(await page.getByText("Categories").isVisible());
  await active.evaluate((node) => node.setAttribute("aria-label", "Active channels"));
  assert.equal(await active.isVisible(), false);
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
