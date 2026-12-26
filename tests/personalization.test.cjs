const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { swapLayout, chord, profileFor } = require("../src/common/personalization.js");
const { createCopies } = require("../src/main/list/copies.js");
const workspace = require("../src/main/input/workspace.js").default;
const installPeople = require("../src/main/card/people.js").default;
const { EventEmitter } = require("node:events");
const { setTimeout: wait } = require("node:timers/promises");

test("Russian and English emote codes, shortcuts and profile overrides", () => {
  assert.equal(swapLayout("Лфззф 123 😎"), "Kappa 123 😎");
  assert.equal(swapLayout("Ghbdtn"), "Привет");
  assert.equal(swapLayout("k.,k."), "люблю");
  assert.equal(swapLayout("люблю"), "k.,k.");
  assert.equal(chord({ code: "KeyZ", key: "я", ctrlKey: true, shiftKey: true }), "Ctrl+Shift+Z");
  assert.equal(chord({ code: "KeyZ", key: "я" }), "");
  const runtime = { i18n: { add() {} } };
  require("../src/common/settings/defs.js").default(runtime);
  require("../src/common/settings/chat.js").default(runtime);
  const profiles = [{ login: "a", values: { "chat.width": 900, "chat.twir": true, "chat.stripes": false } }];
  assert.deepEqual(profileFor(runtime, profiles, "a"), { "chat.width": 700, "chat.stripes": false });
  assert.deepEqual(profileFor(runtime, profiles, "b"), {});
  assert.equal(runtime.settingsDefaults()["chat.confirmUpload"], true);
});

test("folded rows survive toggles, moderation and pruning without hiding mentions", (t) => {
  const { window } = new JSDOM("<div></div>");
  t.after(() => window.close());
  const doc = window.document;
  const box = doc.querySelector("div");
  let enabled = true;
  const copies = createCopies({
    settings: { get: () => enabled },
    i18n: { lang: "ru" },
    el: (tag, attrs) => Object.assign(doc.createElement(tag), { className: attrs.class }),
  });
  function add(flags = {}, channelId = "1") {
    const row = doc.createElement("div"),
      body = doc.createElement("span");
    row.append(body);
    row._cpxRec = { kind: "msg", ctx: { user: {}, flags, channelId, el: { body }, msg: { messageBody: "Same" } } };
    box.append(row);
    copies.add(row);
    return row;
  }
  const a = add(),
    b = add(),
    c = add();
  const mention = add({ mention: true });
  add();
  add({}, "2");
  assert.equal(box.querySelectorAll("button").length, 1);
  assert.equal(a.querySelector("button").textContent, "×3");
  assert.equal(mention.className, "");
  a.querySelector("button").click();
  assert.equal(c.className, "");
  a.querySelector("button").click();
  a.remove();
  copies.rebuild(box);
  assert.equal(b.querySelector("button").textContent, "×2");
  assert.ok(c.classList.contains("cpx-copy-hidden"));
  b._cpxRec.ctx.flags.deleted = true;
  copies.rebuild(box);
  assert.equal(c.className, "");
  assert.equal(box.querySelector("button"), null);
  add({}, "2");
  enabled = false;
  copies.rebuild(box);
  assert.equal(box.querySelector(".cpx-copy-hidden,button"), null);
});

test("drafts follow the channel and account, clear on send, and never replace fresh text", async (t) => {
  const { window } = new JSDOM("<textarea></textarea>");
  t.after(() => window.close());
  const editor = window.document.querySelector("textarea");
  const input = Object.assign(new EventEmitter(), {
    editorEl: () => editor,
    getText: () => editor.value,
    setText: (x) => {
      editor.value = x;
    },
  });
  const chat = new EventEmitter();
  const settings = Object.assign(new EventEmitter(), { get: () => true });
  workspace({ input, chat, settings, boot: { add: (id, fn) => fn() } }, window);
  const change = async (channelId, account = "one") => {
    chat.state = { channelId, me: { id: account } };
    chat.emit("attach");
    input.emit("attach");
    await wait(125);
  };
  await change("a");
  editor.value = "hello";
  editor.dispatchEvent(new window.Event("input", { bubbles: true }));
  await wait(10);
  await change("b");
  assert.equal(editor.value, "");
  input.emit("edited", "second");
  await change("a");
  assert.equal(editor.value, "hello");
  await change("a", "two");
  assert.equal(editor.value, "");
  await change("a");
  assert.equal(editor.value, "hello");
  input.emit("sent", { channelId: "a" });
  editor.value = "";
  await change("b");
  assert.equal(editor.value, "second");
  editor.value = "fresh";
  await change("a");
  assert.equal(editor.value, "fresh");
  editor.value = "";
  await change("a");
  assert.equal(editor.value, "");
});

test("aliases are local display values keyed by Twitch user ID", (t) => {
  const { window } = new JSDOM("<span></span>");
  t.after(() => window.close());
  const name = window.document.querySelector("span");
  let data = [{ id: "1", alias: "<b>Лис</b>", note: "Private", color: "#ffaa00" }];
  const settings = Object.assign(new EventEmitter(), { get: (k) => (k === "chat.people" ? data : false) });
  const api = {
    settings,
    line: { refresh() {} },
    boot: { add() {} },
    listKit: {
      nameColor: (c) => c,
      span: (cls, text) => Object.assign(window.document.createElement("span"), { className: cls, textContent: text }),
    },
  };
  require("../src/common/safe.js").default(api);
  installPeople(api);
  require("../src/main/list/line.js").default(api);
  const ctx = { el: { name }, data: {}, user: { id: "1", login: "real", displayName: "Real" }, msg: {} };
  api.listKit.renderName(ctx);
  assert.equal(name.textContent, "<b>Лис</b>");
  assert.equal(name.querySelector("b"), null);
  assert.match(name.title, /@real/);
  assert.equal(ctx.user.login, "real");
  assert.equal(ctx.data.nameColor, "#ffaa00");
  assert.doesNotMatch(name.outerHTML, /Private/);
  data = [];
  settings.emit("chat.people");
  api.listKit.renderName(ctx);
  assert.equal(name.textContent, "Real");
  assert.equal(name.title, "");
});
