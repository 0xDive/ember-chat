const { test } = require("node:test");
const assert = require("node:assert/strict");
const { runInNewContext } = require("node:vm");
const { buildSync } = require("esbuild");

const bundle = buildSync({
  entryPoints: ["src/bg/settings.js"],
  format: "iife",
  globalName: "settingsModule",
  bundle: true,
  write: false,
}).outputFiles[0].text;

function profile() {
  const recovery = new Map();
  let fail = false;
  const stored = { settings: { "chat.width": 490, "ui.sideSortMig": 1, "player.catchupMig": 1 } };
  function start() {
    const context = {
      location: { protocol: "moz-extension:" },
      localStorage: { getItem: (k) => recovery.get(k), setItem: (k, v) => recovery.set(k, v) },
      chrome: {
        runtime: { onMessage: { addListener() {} } },
        storage: {
          local: {
            get: async () => structuredClone(stored),
            set: async (values) => {
              if (fail) {
                fail = false;
                throw new Error("storage full");
              }
              Object.assign(stored, structuredClone(values));
            },
          },
        },
      },
    };
    const cpx = { world: "bg", log: () => ({ warn() {}, debug() {} }), router: { handle() {}, broadcast() {} } };
    require("../src/common/emitter.js").default(cpx);
    require("../src/common/i18n.js").default(cpx);
    require("../src/common/settings/defs.js").default(cpx);
    cpx.defineSettings("chat", [
      { key: "chat.width", def: 380, type: "int" },
      { key: "chat.stripes", def: false, type: "bool" },
      { key: "ui.sideSortMig", def: 0, type: "int" },
      { key: "player.catchupMig", def: 0, type: "int" },
    ]);
    runInNewContext(bundle + ";settingsModule.default", context)(cpx);
    return cpx.settings;
  }
  return {
    start,
    stored,
    failNext: () => {
      fail = true;
    },
  };
}

test("Firefox upgrades recover missing settings without undoing a reset", async () => {
  const p = profile();
  const initial = p.start();
  await initial.load();
  await Promise.all([initial.set({ "general.lang": "ru" }), initial.set({ "chat.stripes": true })]);
  delete p.stored.settings;
  const restored = await p.start().load();
  assert.equal(restored["chat.width"], 490);
  assert.equal(restored["general.lang"], "ru");
  assert.equal(restored["chat.stripes"], true);
  assert.equal(p.stored.settings["chat.width"], 490);
  p.stored.settings = {};
  assert.equal((await p.start().load())["chat.width"], 380);
  delete p.stored.settings;
  assert.equal((await p.start().load())["chat.width"], 380);
});

test("Failed writes stay retryable and do not enter the recovery copy", async () => {
  const p = profile();
  const settings = p.start();
  await settings.load();
  p.failNext();
  await assert.rejects(settings.set({ "chat.width": 500 }), /storage full/);
  assert.equal(settings.get("chat.width"), 490);
  delete p.stored.settings;
  assert.equal((await p.start().load())["chat.width"], 490);
  await settings.set({ "chat.width": 500 });
  assert.equal(p.stored.settings["chat.width"], 500);
});
