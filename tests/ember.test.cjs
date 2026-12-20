const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {JSDOM} = require("jsdom");
const read = f => fs.readFileSync("extension/" + f, "utf8");
const manifest = JSON.parse(read("manifest.json"));

test("only expected URL hosts, including escaped host patterns", () => {
  const allowed = new Set(require("./hosts.json"));
  for (const f of fs.readdirSync("extension", {recursive:true})) {
    if (/\.(js|html|json|css|svg)$/.test(f)) {
      const code = read(f);
      if (f.endsWith(".js")) new Function(code);
      for (const [,host] of code.replaceAll('\\.', '.').matchAll(/(?:https?|wss?):\/\/([\w.*-]+)/gi)) {
        assert.ok(allowed.has(host), f + " " + host);
      }
    }
  }
});

for(const lang of ["ru","en"]) for(const page of ["options", "popup"]) test("Ember " + page + " " + lang, async t => {
  const {window:w} = new JSDOM(read("pages/"+page+".html"), {url:"https://extension.test/pages/"+page+".html",runScripts:"outside-only",pretendToBeVisual:true});
  t.after(()=>w.close());
  const event = {addListener(){}};
  w.chrome = {
    runtime:{getManifest:()=>manifest, getURL:p=>"https://extension.test/"+p,
      connect:()=>({onMessage:event,onDisconnect:event}),
      sendMessage:({m},cb)=>cb({ok:true,r:m==="settings.getAll"?{"general.lang":lang}:null})},
    i18n:{getUILanguage:()=>"ru"},storage:{onChanged:event,local:{get:async()=>({})}},
    permissions:{contains:async()=>false,onAdded:event,onRemoved:event}
  };
  w.HTMLElement.prototype.scrollIntoView = ()=>{};
  w.eval(read("pages/page.js").replace("const CPX = Object.create(null);","const CPX = window.testAPI = Object.create(null);"));
  await new Promise(resolve=>setTimeout(resolve,80));
  const api = w.testAPI;
  assert.ok(api.settingsDefs.size>130);
  assert.equal(api.settingsCoerce("general.consent",true,true),false);
  assert.equal(api.settingsCoerce("eblo.upload",true,true),false);
  assert.equal(api.settingsCoerce("chat.fontSize","16",true),"16");
  const doc = w.document;
  if(page==="options"){
    const width = doc.querySelector("#s-chat-width");
    width.value = "500";
    width.dispatchEvent(new w.Event("input"));
    assert.equal(width.closest(".range").style.getPropertyValue("--progress"), "50%");
    assert.match(width.getAttribute("aria-valuetext"), /500/);
    const limit = doc.querySelector("#s-chat-maxLines");
    limit.dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowDown"}));
    assert.equal(limit.value,"190");
    limit.closest(".fld").querySelector("button:last-child").click();
    assert.equal(limit.value,"200");
    assert.ok(limit.closest(".fld").querySelector("button svg path"));
    const buttons = [...doc.querySelectorAll("#set-cats button")];
    assert.ok(buttons.length>=6,doc.body.textContent.slice(0,200));
    let roles = false;
    for (const button of buttons) {
      button.click();
      assert.ok(doc.querySelector("#settings h1"));
      assert.equal(button.getAttribute("aria-selected"), "true");
      roles ||= !!doc.querySelector("#s-card-otherRoles");
      assert.doesNotMatch(doc.querySelector("#settings").textContent,/offline\.invalid|relay\.invalid|\bPLUS\b/);
    }
    assert.ok(roles);
  } else assert.ok(doc.querySelector("#main .card"));
});

test("roles remain opt-in with matching Firefox permissions", () => {
  const scopes = JSON.parse(read("pages/page.js").match(/CPX\.ROLE_DATA = (\[.*?\]);/)[1]);
  assert.deepEqual(scopes, manifest.browser_specific_settings.gecko.data_collection_permissions.optional);
  assert.ok(manifest.optional_host_permissions.includes("https://roles.tv/*"));
  assert.ok(!manifest.host_permissions.includes("https://roles.tv/*"));
  assert.ok(manifest.content_security_policy.extension_pages.includes("https://roles.tv"));
});

for (const [file,url] of [["main.js","https://www.twitch.tv/test"],["kick.js","https://kick.com/test"]]) {
  test(file+" initializes without the subscriber roster", t=>{
    const {window:w}=new JSDOM("<!doctype html><body><div id=root></div>",{
      url,runScripts:"outside-only",pretendToBeVisual:true
    });
    t.after(()=>w.close());
    w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
    w.ResizeObserver=w.IntersectionObserver=class{observe(){} unobserve(){} disconnect(){}};
    w.TextEncoder=TextEncoder;
    w.TextDecoder=TextDecoder;
    w.eval(read(file).replace("const CPX = Object.create(null);","const CPX = window.testAPI = Object.create(null);")
      .replace("items.push({ name, fn, order });",'if (name === "list:highlights") CPX.initFilter=fn; items.push({ name, fn, order });'));
    const api=w.testAPI;
    const icon=api.el.trusted('<svg viewBox="0 0 24 24"><path d="M1 1h2"/></svg>');
    assert.equal(icon.namespaceURI,"http://www.w3.org/2000/svg");
    assert.equal(icon.ownerDocument,w.document);
    assert.throws(()=>api.el.trusted("<div/>"), /Invalid Ember icon/);
    assert.equal(api.version,manifest.version);
    assert.equal(api.cosm.plusBadge(),null);
    assert.equal(api.cosm.plusPaint(1),null);
    assert.equal(typeof api.cosm.paint7,"function");
    if(file==="main.js"){
      const kit=api.listKit;
      kit.fbContainer=()=>w.document.body;
      kit.heldOwn=()=>true;
      const route=kit.evRoute(kit.T().AutoMod);
      assert.equal(route.fn({}),null); // preserve the Twitch node
      kit.fbContainer=()=>null;
      assert.equal(route.fn({}),kit.EV_SKIP);
      const el = {line:w.document.createElement("div"),name:w.document.createElement("span"),body:w.document.createElement("span")};
      const ctx = {msg:{id:"blocked"},user:{login:"viewer"},flags:{deleted:true},_reveal:true,el};
      kit.buffer=()=>({messageIncludesBlockedUser:m=>m.id==="blocked"});
      assert.equal(kit.blockedMsg({id:"ordinary"}),false);
      let filter;
      const get = api.settings.get;
      let hide = true;
      api.settings.get = key=>key==="chat.hideBlocked"?hide:get(key);
      api.settings.on = (key,fn)=>{if(key==="chat.hideBlocked") filter=fn};
      api.list.each = fn=>fn(ctx);
      api.line.refresh = ({test})=>{if(test(ctx)) {kit.renderName(ctx);kit.renderBody(ctx)}};
      api.initFilter();
      filter();
      assert.ok(el.line.classList.contains("cpx-gone"));
      assert.equal(ctx._reveal,false);
      hide=false;
      filter();
      assert.ok(!el.line.classList.contains("cpx-gone"));
      assert.ok(el.body.querySelector("[data-cpx-reveal-line]"));
      assert.ok(el.name.querySelector(".cpx-name__hidden"));
    }
  });
}

test("native Twitch moderation dispatch and error handling", async () => {
  const src = read("main.js");
  const sent = [];
  const api = {sendMessage: text => sent.push(text)};
  const CPX = {chat:{controller:()=>({props:{chatConnectionAPI:api}})}, report(){}, t:key=>key};
  const functions = ["nativeCommand","ban","unban","del","unrestrict","automod"].map(name=>{
    const start=src.indexOf("  async function "+name+"(");
    assert.ok(start>0);
    return src.slice(start,src.indexOf("\n  }",start)+4);
  }).join("\n");
  const mod = new Function("CPX", `
    const curId=()=>"17", stats={viaChat:0,fails:0}, loggedIn=()=>true;
    const target=x=>x, fill=target, who=target, busy=()=>{}, twitchDuration=String;
    const LOGIN_RE=/^[a-z0-9_]{1,25}$/, ID_RE=/^[0-9]+$/, MAX_SEC=1209600;
    const fail=(kind,code)=>({ok:false,code}), DOC={}, log={info(){},warn(){}};
    const runMutation=async()=>({data:CPX.mock});
    ${functions}
    return {nativeCommand,ban,unban,del,unrestrict,automod};
  `)(CPX);
  const user={login:"viewer",id:"33"};
  await mod.ban("17",user,{duration:60,reason:"spam"});
  await mod.ban("17",user);
  await mod.unban("17",user);
  await mod.del("17","abc-12");
  await mod.unrestrict("17",user);
  assert.equal((await mod.ban("17",user,{duration:-1})).ok,false);
  assert.equal(await mod.nativeCommand("18","/ban viewer",user),null);
  assert.equal(await mod.nativeCommand("17","/ban viewer\n/clear",user),null);
  assert.deepEqual(sent,["/timeout viewer 60 spam","/ban viewer","/unban viewer","/delete abc-12","/unrestrict viewer"]);
  api.sendMessage=async()=>{throw new Error("offline")};
  assert.equal((await mod.unban("17",user)).ok,false);
  CPX.mock={denyRejectedChatMessage:{message:{id:"other"}}};
  assert.equal((await mod.automod("abc",false)).ok,false);
  CPX.mock.denyRejectedChatMessage.message.id="abc";
  assert.equal((await mod.automod("abc",false)).ok,true);
});

test("card uses highest resolution, then retries smaller sources",()=>{
  const fn = read("main.js").match(/function imgSet\(img, u\) \{[\s\S]*?\n  \}/)[0];
  const set = new Function("CPX","return "+fn)({safe:{imgUrl:s=>s}});
  const img = {};
  assert.ok(set(img,{1:"small",2:"medium",4:"large"}));
  assert.equal(img.src,"large");
  img.onerror();
  assert.equal(img.src,"medium");
  img.onerror();
  assert.equal(img.src,"small");
  assert.doesNotMatch(read("ui.css"),/\.cpx-card__(btile|bbig) \{[^}]*clip-path/);
});
