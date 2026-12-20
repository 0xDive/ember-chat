import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const path = resolve('dist/chromium');
const { version } = JSON.parse(readFileSync('package.json'));
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ['--disable-extensions-except=' + path, '--load-extension=' + path]
});
try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', {timeout: 15000});
  const base = new URL('/', worker.url()).href;
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
  assert.equal(manifest.version, version);
  assert.equal(manifest.background.service_worker, 'bg.js');
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(base + manifest.options_ui.page + '#chat');
  const width = page.locator('#s-chat-width');
  await width.waitFor();
  assert.ok(await page.locator('#set-cats button').count() >= 6);
  await width.focus();
  await width.press('ArrowRight');
  const changed = await width.inputValue();
  await page.waitForFunction(value => chrome.storage.local.get('settings')
    .then(({settings}) => String(settings?.['chat.width']) === value), changed);
  await page.reload();
  await page.waitForFunction(value => document.querySelector('#s-chat-width')?.value === value, changed);
  await page.goto(base + manifest.action.default_popup);
  await page.locator('#open-settings').filter({hasText: /\S/}).waitFor();
  assert.deepEqual(errors, []);
  console.log('Chromium', context.browser().version(), 'Ember', version, 'worker, settings, storage and popup OK');
} finally {
  await context.close();
}
