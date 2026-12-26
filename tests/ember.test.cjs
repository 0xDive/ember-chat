const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const read = (f) => fs.readFileSync("dist/firefox/" + f, "utf8");
const manifest = JSON.parse(read("manifest.json"));

test("only expected URL hosts, including escaped host patterns", () => {
  const allowed = new Set(require("./hosts.json"));
  for (const f of fs.readdirSync("dist/firefox", { recursive: true })) {
    if (/\.(js|html|json|css|svg)$/.test(f)) {
      const code = read(f);
      if (f.endsWith(".js")) new Function(code);
      for (const [, host] of code.replaceAll("\\.", ".").matchAll(/(?:https?|wss?):\/\/([\w.*-]+)/gi)) {
        assert.ok(allowed.has(host), f + " " + host);
      }
    }
  }
});

function loadEntry(w, file) {
  const { outputFiles } = require("esbuild").buildSync({
    entryPoints: ["src/entries/" + file.split("/").pop()],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "testEntry",
    define: { __VERSION__: JSON.stringify(manifest.version) },
  });
  return w.eval(outputFiles[0].text + "\ntestEntry.CPX");
}

function mainWorld(t, file = "main.js", url = "https://www.twitch.tv/test") {
  const { window: w } = new JSDOM("<!doctype html><body><div id=root></div>", {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  t.after(() => w.close());
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.ResizeObserver = w.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  w.TextEncoder = TextEncoder;
  w.TextDecoder = TextDecoder;
  return loadEntry(w, file);
}

for (const lang of ["ru", "en"])
  for (const page of ["options", "popup"])
    test("Ember " + page + " " + lang, async (t) => {
      const { window: w } = new JSDOM(read("pages/" + page + ".html"), {
        url: "https://extension.test/pages/" + page + ".html",
        runScripts: "outside-only",
        pretendToBeVisual: true,
      });
      t.after(() => w.close());
      const event = { addListener() {} };
      w.chrome = {
        runtime: {
          getManifest: () => manifest,
          getURL: (p) => "https://extension.test/" + p,
          connect: () => ({ onMessage: event, onDisconnect: event }),
          sendMessage: ({ m }, cb) => cb({ ok: true, r: m === "settings.getAll" ? { "general.lang": lang } : null }),
        },
        i18n: { getUILanguage: () => "ru" },
        storage: { onChanged: event, local: { get: async () => ({}) } },
        permissions: { contains: async () => false, onAdded: event, onRemoved: event },
      };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      const api = loadEntry(w, "pages/page.js");
      await new Promise((resolve) => setTimeout(resolve, 80));
      assert.ok(api.settingsDefs.size > 130);
      assert.equal(api.settingsCoerce("general.consent", true, true), false);
      assert.equal(api.settingsCoerce("eblo.upload", true, true), false);
      assert.equal(api.settingsCoerce("chat.fontSize", "16", true), "16");
      const doc = w.document;
      if (page === "options") {
        const width = doc.querySelector("#s-chat-width");
        width.value = "500";
        width.dispatchEvent(new w.Event("input"));
        assert.equal(width.closest(".range").style.getPropertyValue("--progress"), "50%");
        assert.match(width.getAttribute("aria-valuetext"), /500/);
        const limit = doc.querySelector("#s-chat-maxLines");
        limit.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowDown" }));
        assert.equal(limit.value, "190");
        limit.closest(".fld").querySelector("button:last-child").click();
        assert.equal(limit.value, "200");
        assert.ok(limit.closest(".fld").querySelector("button svg path"));
        const buttons = [...doc.querySelectorAll("#set-cats button")];
        assert.ok(buttons.length >= 6, doc.body.textContent.slice(0, 200));
        let roles = false;
        for (const button of buttons) {
          button.click();
          assert.ok(doc.querySelector("#settings h1"));
          assert.equal(button.getAttribute("aria-selected"), "true");
          roles ||= !!doc.querySelector("#s-card-otherRoles");
          assert.doesNotMatch(doc.querySelector("#settings").textContent, /offline\.invalid|relay\.invalid|\bPLUS\b/);
        }
        assert.ok(roles);
      } else assert.ok(doc.querySelector("#main .card"));
    });

test("roles remain opt-in with matching Firefox permissions", () => {
  const runtime = { defineSettings() {}, i18n: { add() {} } };
  require("../src/common/settings/card.js").default(runtime);
  assert.deepEqual(runtime.ROLE_DATA, manifest.browser_specific_settings.gecko.data_collection_permissions.optional);
  assert.ok(manifest.optional_host_permissions.includes("https://roles.tv/*"));
  assert.ok(!manifest.host_permissions.includes("https://roles.tv/*"));
  assert.ok(manifest.content_security_policy.extension_pages.includes("connect-src 'self' https: "));
});

for (const [file, url] of [
  ["main.js", "https://www.twitch.tv/test"],
  ["kick.js", "https://kick.com/test"],
]) {
  test(file + " initializes without the subscriber roster", (t) => {
    const api = mainWorld(t, file, url);
    const w = api.el("div").ownerDocument.defaultView;
    assert.equal(api.diag().uiOpen.toasts, 0);
    const icon = api.el.trusted('<svg viewBox="0 0 24 24"><path d="M1 1h2"/></svg>');
    assert.equal(icon.namespaceURI, "http://www.w3.org/2000/svg");
    assert.equal(icon.ownerDocument, w.document);
    assert.throws(() => api.el.trusted("<div/>"), /Invalid Ember icon/);
    assert.equal(api.version, manifest.version);
    assert.equal("plusBadge" in api.cosm, false);
    assert.equal("plusPaint" in api.cosm, false);
    assert.equal(typeof api.cosm.paint7, "function");
    if (file === "main.js") {
      const kit = api.listKit;
      kit.fbContainer = () => w.document.body;
      kit.heldOwn = () => true;
      const route = kit.evRoute(kit.T().AutoMod);
      assert.equal(route.fn({}), null); // preserve the Twitch node
      kit.fbContainer = () => null;
      assert.equal(route.fn({}), kit.EV_SKIP);
      const el = {
        line: w.document.createElement("div"),
        name: w.document.createElement("span"),
        body: w.document.createElement("span"),
      };
      const ctx = { msg: { id: "blocked" }, user: { login: "viewer" }, flags: { deleted: true }, _reveal: true, el };
      kit.buffer = () => ({ messageIncludesBlockedUser: (m) => m.id === "blocked" });
      assert.equal(kit.blockedMsg({ id: "ordinary" }), false);
      let filter;
      const get = api.settings.get;
      let hide = true;
      api.settings.get = (key) => (key === "chat.hideBlocked" ? hide : get(key));
      api.settings.on = (key, fn) => {
        if (key === "chat.hideBlocked") filter = fn;
      };
      api.list.each = (fn) => fn(ctx);
      api.line.refresh = ({ test }) => {
        if (test(ctx)) {
          kit.renderName(ctx);
          kit.renderBody(ctx);
        }
      };
      require("../src/main/list/line.js").watchBlockedUsers(api);
      filter();
      assert.ok(el.line.classList.contains("cpx-gone"));
      assert.equal(ctx._reveal, false);
      hide = false;
      filter();
      assert.ok(!el.line.classList.contains("cpx-gone"));
      assert.ok(el.body.querySelector("[data-cpx-reveal-line]"));
      assert.ok(el.name.querySelector(".cpx-name__hidden"));
    }
  });
}

test("native Twitch moderation dispatch and error handling", async (t) => {
  const CPX = mainWorld(t);
  const sent = [];
  const api = { sendMessage: (text) => sent.push(text) };
  CPX.chat = { state: { channelId: "17" }, controller: () => ({ props: { chatConnectionAPI: api } }) };
  CPX.twitch.me = () => ({ id: "1" });
  CPX.line.refresh = () => {};
  CPX.gql.mutate = async () => CPX.mock;
  CPX.report = () => {};
  const mod = CPX.mod;
  const user = { login: "viewer", id: "33" };
  await mod.ban("17", user, { duration: 60, reason: "spam" });
  await mod.ban("17", user);
  await mod.unban("17", user);
  await mod.del("17", "abc-12");
  await mod.unrestrict("17", user);
  assert.equal((await mod.ban("17", user, { duration: -1 })).ok, false);
  await mod.ban("18", user);
  await mod.ban("17", user, { reason: "spam\n/clear" });
  assert.deepEqual(sent, [
    "/timeout viewer 60 spam",
    "/ban viewer",
    "/unban viewer",
    "/delete abc-12",
    "/unrestrict viewer",
  ]);
  api.sendMessage = async () => {
    throw new Error("offline");
  };
  assert.equal((await mod.unban("17", user)).ok, false);
  CPX.mock = { denyRejectedChatMessage: { message: { id: "other" } } };
  assert.equal((await mod.automod("abc", false)).ok, false);
  CPX.mock.denyRejectedChatMessage.message.id = "abc";
  assert.equal((await mod.automod("abc", false)).ok, true);
});

test("card uses highest resolution, then retries smaller sources", () => {
  const { setCardImage } = require("../src/main/card/image.js");
  const set = (img, urls) => setCardImage(img, urls, (s) => s);
  const img = {};
  assert.ok(set(img, { 1: "small", 2: "medium", 4: "large" }));
  assert.equal(img.src, "large");
  img.onerror();
  assert.equal(img.src, "medium");
  img.onerror();
  assert.equal(img.src, "small");
  assert.doesNotMatch(read("ui.css"), /\.cpx-card__(btile|bbig) \{[^}]*clip-path/);
});

for (const [file, url] of [
  ["iso.js", "https://www.twitch.tv/test"],
  ["kick-iso.js", "https://kick.com/test"],
]) {
  test(file + " connects to the background without loading the settings UI", (t) => {
    const { window: w } = new JSDOM("<!doctype html>", { url, runScripts: "outside-only" });
    t.after(() => w.close());
    const messages = [];
    const connections = [];
    const event = { addListener() {} };
    w.postMessage = (m) => messages.push(m);
    w.chrome = {
      runtime: {
        id: "ember",
        connect: ({ name }) => {
          connections.push(name);
          return { onMessage: event, onDisconnect: event };
        },
      },
    };
    const api = loadEntry(w, file);
    assert.deepEqual(connections, ["cpx-tab"]);
    assert.equal(messages[0].cpxBridge, "iso-ready");
    assert.equal(messages[0].b, require("../src/common/bridge.js").BRIDGE_ID);
    assert.equal(api.settingsDefs, undefined);
    assert.equal(api.diag().iso.dead, false);
  });
}

test("Twitch skips both content scripts on annual recap", (t) => {
  for (const file of ["main.js", "iso.js"]) {
    const { window: w } = new JSDOM("<!doctype html>", {
      url: "https://www.twitch.tv/annual-recap",
      runScripts: "outside-only",
    });
    t.after(() => w.close());
    const api = loadEntry(w, file);
    assert.equal(api.bg, undefined);
    assert.equal(api.iso, undefined);
    assert.equal(w.document.documentElement.dataset.cpx, undefined);
  }
});

test("background skips disabled integrations while preserving startup order", async () => {
  const runtime = { world: "bg" };
  require("../src/common/boot.js").default(runtime);
  const started = [];
  for (const [name, order] of [
    ["last", 50],
    ["mirror", 1],
    ["ws", 2],
    ["plus-roster", 3],
    ["first", 4],
  ]) {
    runtime.boot.add(name, () => started.push(name), order);
  }
  await runtime.boot.run();
  assert.deepEqual(started, ["first", "last"]);
});

test("default spam exceptions include twirapp and dotboty", (t) => {
  const bots = mainWorld(t).settingsDefaults()["spam.ignoreUsers"].split(" ");
  for (const login of ["twirapp", "dotboty"]) assert.ok(bots.includes(login));
});

test("7TV images release queue slots on completion and cancellation", (t) => {
  const api = mainWorld(t);
  const img = api.el("img");
  const w = img.ownerDocument.defaultView;
  const url = "https://cdn.7tv.app/emote/ABC/1x.webp";
  assert.equal(api.imgRoute.load(img, "https://example.com/x"), false);
  assert.ok(api.imgRoute.load(img, url));
  assert.equal(api.imgRoute.pending(0), 1);
  img.dispatchEvent(new w.Event("load"));
  assert.equal(api.imgRoute.pending(0), 0);
  assert.ok(api.imgRoute.load(img, url + "?v=2"));
  assert.ok(api.imgRoute.cancel(img));
  img.dispatchEvent(new w.Event("error"));
  assert.equal(api.imgRoute.pending(0), 0);
  assert.equal(api.diag().images.stats.retry, 0);
});

test("BTTV effects still apply and retired codes stay literal", (t) => {
  const api = mainWorld(t);
  const opts = { isEmote: (word) => word === "Wave" };
  assert.equal(api.input.normalizeEffects("Wave w!", opts), "w! Wave");
  assert.equal(api.input.normalizeEffects("+spin Wave", opts), "+spin Wave");
  assert.equal(api.fx.recipe(["wide"], "Wave"), "w! Wave");
  const out = api.emoteTransform([
    { kind: "text", text: "w!", cpxFx: { src: "bttv", effect: "wide" } },
    { kind: "emote", provider: "bttv", name: "Wave" },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].fx[0], "wide");
});

test("clip player uses the clip volume setting", (t) => {
  const api = mainWorld(t);
  const video = api.el("video");
  const w = video.ownerDocument.defaultView;
  video.pause = video.load = () => {};
  const build = require("esbuild").buildSync({
    entryPoints: ["src/main/clip/player.js"],
    bundle: true,
    format: "iife",
    write: false,
    globalName: "clip",
  });
  const player = w.eval(build.outputFiles[0].text + "\nclip.default")(api);
  api.settings.get = (key) => (key === "ui.clipVolume" ? 37 : undefined);
  const view = player.create(video);
  assert.equal(video.volume, 0.37);
  assert.ok(view.el.contains(video));
  view.destroy();
});

test("multi-channel moderation is available from the user card and excludes self", async () => {
  let context;
  const api = {
    log: () => ({}),
    i18n: { add() {} },
    t: (k) => k,
    boot: { add: (_, fn) => fn() },
    diag: { add() {} },
    chat: { on() {} },
    bg: { on() {}, call: async () => ({ channels: [] }) },
    card: {
      on: (name, fn) => {
        if (name === "banContext") context = fn;
      },
    },
    twitch: { me: () => ({ id: "42", login: "owner" }) },
    settings: { get: () => [] },
  };
  require("../src/common/core.js").default(api);
  let menu;
  api.ui = { menu: (o) => (menu = o) };
  require("../src/main/mod/multiban.js").default(api);
  assert.equal(context({ user: { id: "42" } }), false);
  assert.equal(context({ user: { id: "99", login: "viewer" } }), true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(menu.items.some((item) => item.label === "sbm.one"));
});

test("7TV requests use the original URL and reuse a cached ETag", async (t) => {
  const api = { log: () => ({}), clock: { fromResponse() {} }, diag: { add() {} } };
  require("../src/bg/net.js").default(api);
  const endpoint = "https://7tv.io/v3/emote-sets/global";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push([url, init.headers["If-None-Match"]]);
    if (calls.length === 1) return Response.json({ name: "global" }, { headers: { ETag: '"v1"' } });
    return new Response(null, { status: 304 });
  });
  const result = await api.net.json(endpoint, { etag: true });
  assert.deepEqual(result, { name: "global" });
  assert.deepEqual(await api.net.json(endpoint, { etag: true }), result);
  assert.deepEqual(calls, [
    [endpoint, undefined],
    [endpoint, '"v1"'],
  ]);
});

test("retired services and their browser permissions stay out of the extension", (t) => {
  for (const name of ["alarms", "declarativeNetRequestWithHostAccess", "nativeMessaging"])
    assert.ok(!manifest.permissions.includes(name));
  const api = mainWorld(t);
  for (const key of [
    "emotes.stvPresence",
    "channel.nowPlaying",
    "chat.raiders",
    "mod.typing",
    "sharedbans.show",
    "native.watching",
    "eblo.previews",
  ])
    assert.ok(!api.settingsDefs.has(key), key);
  for (const key of ["nowPlaying", "typingLine", "listRaiders", "sharedBans", "ebloView", "ebloPosts", "account"])
    assert.ok(!(key in api), key);
  for (const key of [
    "emotes.paints",
    "ui.clipVolume",
    "sharedbans.mbConfirm",
    "sharedbans.mbExcluded",
    "card.otherRoles",
  ])
    assert.ok(api.settingsDefs.has(key), key);
});

test("emote tabs isolate providers and streamers, while search includes all sets", async (t) => {
  const api = mainWorld(t);
  const native = (id, name, tokens) => ({
    id,
    owner: { id, login: name },
    emotes: tokens.map((token) => ({ id: token, token, type: "SUBSCRIPTIONS" })),
  });
  let inputSets = [native("1", "alice", ["aliceOne", "aliceTwo"]), native("2", "bob", ["bobWave"])];
  api.chat = {
    state: { channelId: "1", login: "alice", me: { id: "3" } },
    controller: () => ({ props: { emoteSetsData: { emoteSets: [native("1", "alice", ["aliceOne", "aliceThree"])] } } }),
  };
  api.input.provider = () => ({ props: { emotes: inputSets } });
  api.twitchEmoteSets.load = async () => {};
  api.cosm.personalSets = () => [];
  api.cosm.user = () => {};
  const catalog = (scope) => {
    const data = { v: 1, merged: new Map() };
    for (const [key, p] of [
      ["stv", "7tv"],
      ["bttv", "bttv"],
      ["ffz", "ffz"],
    ]) {
      const item = { p, n: "Same", i: scope + p, w: 28, h: 28 };
      data[key] = new Map([[item.n, item]]);
      data.merged.set(item.n, item);
    }
    return data;
  };
  const channel = catalog("channel"),
    global = catalog("global");
  api.emotes.channel = () => channel;
  api.emotes.global = () => global;
  const model = api.emoteMenu.model({ q: "same" });
  assert.equal(model.results.length, 6);
  assert.equal(api.emoteMenu.model({ q: "ыфьу" }).results.length, 6);
  const [first, second] = model.results;
  let saved = [];
  const baseGet = api.settings.get;
  api.settings.get = (k) => (k === "input.menuFav" ? saved : baseGet(k));
  api.settings.set = async (k, v) => {
    if (k === "input.menuFav") saved = v;
  };
  api.emoteMenu.toggleFav(first);
  api.emoteMenu.toggleFav(second);
  api.emoteMenu.setFolder(second.k, "Любимые");
  api.emoteMenu.moveFavorite(second.k, first.k);
  const favorites = api.emoteMenu.model().sections;
  assert.equal(favorites.find((s) => s.id === "fav").items[0].k, second.k);
  assert.equal(favorites.find((s) => s.id === "fav:Любимые").items[0].k, second.k);
  assert.equal(saved[0].folder, "Любимые");
  assert.equal(model.sections.find((s) => s.id === "tw:o:1").items.length, 3);
  assert.equal(model.sections.find((s) => s.id === "tw:o:2").items[0].n, "bobWave");
  inputSets = [inputSets[0], native("2", "bob", ["bobNew"])];
  assert.equal(api.emoteMenu.model({ q: "bobNew" }).results.length, 1);
  let menu, closedFor;
  api.ui.popover = ({ content }) => {
    menu = content;
    content.ownerDocument.body.append(content);
    for (const scroll of menu.querySelectorAll(".cpx-emm-scroll"))
      Object.defineProperty(scroll, "clientWidth", { value: 330 });
    return { open: true, close: (reason) => (closedFor = reason) };
  };
  api.emoteMenu.open();
  const select = (id) => menu.querySelector('[data-nav="' + id + '"]').click();
  const active = () => menu.querySelector('.cpx-emm-sideb[aria-selected="true"]')?.dataset.nav;
  assert.equal(active(), "ch:7tv");
  for (const id of ["ch:bttv", "gl:ffz", "tw:o:1", "tw:o:2"]) {
    select(id);
    assert.equal(active(), id);
    assert.equal(menu.querySelectorAll(".cpx-emm-head").length, 1);
    assert.equal(menu.querySelector(".cpx-emm-head__n").textContent, id === "tw:o:1" ? "3" : "1");
  }
  const input = menu.querySelector(".cpx-emm-search input");
  input.value = "same";
  input.dispatchEvent(new menu.ownerDocument.defaultView.Event("input", { bubbles: true }));
  assert.equal(menu.querySelector(".cpx-emm-head__n").textContent, "6");
  select("gl:bttv");
  assert.equal(input.value, "");
  assert.equal(active(), "gl:bttv");
  const tab = menu.querySelector('.cpx-emm-sideb[aria-selected="true"]');
  tab.dispatchEvent(new menu.ownerDocument.defaultView.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(active(), "gl:ffz");
  select("ch:7tv");
  assert.ok(menu.querySelector(".cpx-emm-cell").dataset.cpxTip.includes("FFZ"));
  channel.stv.set("OtherCode", { ...channel.stv.get("Same"), n: "OtherCode" });
  assert.equal(api.emoteMenu.model({ q: "OtherCode" }).results.length, 1);
  select("fav");
  const cell = menu.querySelector(".cpx-emm-cell");
  assert.ok(cell.draggable);
  const mouse = (type) => new menu.ownerDocument.defaultView.MouseEvent(type, { bubbles: true, cancelable: true });
  menu.parentElement.addEventListener("mousedown", (e) => e.preventDefault());
  assert.equal(cell.dispatchEvent(mouse("mousedown")), true);
  let modal;
  api.ui.menu = ({ onSelect }) => onSelect({ id: "folder" });
  api.ui.modal = (options) => (modal = options);
  cell.dispatchEvent(mouse("contextmenu"));
  assert.equal(closedFor, "folder");
  assert.ok(modal.body[0].querySelector("input"));
});

test("anonymous Twitch picker exposes global emotes without private sets", (t) => {
  const api = mainWorld(t);
  api.chat = { state: null };
  api.twitch.me = () => null;
  api.input.provider = () => ({
    props: {
      emotes: [
        {
          id: "0",
          emotes: [
            { id: "25", token: "Kappa", type: "GLOBALS" },
            { id: "33", token: "memberOnly", type: "SUBSCRIPTIONS" },
          ],
        },
      ],
    },
  });
  const sets = api.twitchEmoteSets.sets();
  assert.equal(sets.length, 1);
  assert.equal(sets[0].emotes.length, 1);
  assert.equal(sets[0].emotes[0].token, "Kappa");
});
