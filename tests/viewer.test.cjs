const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
function viewer(name) {
  const { outputFiles } = buildSync({
    entryPoints: ["src/viewer/" + name + ".ts"],
    bundle: true,
    write: false,
    format: "cjs",
    platform: "node",
  });
  const mod = {};
  new Function("module", outputFiles[0].text)(mod);
  return mod.exports;
}
test("Twir uploads omit credentials, bind bearer tokens to the uploader and validate public links", async () => {
  const { uploadFile, parseUploadUrl, decodeImage } = viewer("upload");
  const file = decodeImage({ name: "test.png", mimeType: "image/png", base64: "YWJj" });
  for (const token of [undefined, "test-token"]) {
    const link = await uploadFile(
      file,
      async (url, init) => {
        assert.equal(url, "https://twir.app/api/v1/uploader/files");
        assert.equal(init.redirect, "error");
        assert.equal(init.credentials, "omit");
        assert.equal(init.headers?.Authorization, token && "Bearer " + token);
        assert.equal(init.body.get("file").size, 3);
        return Response.json({ data: { link: "http://twir.app/u/test_1?extra=1" } });
      },
      5000,
      token,
      { active: "twir" },
    );
    assert.equal(link, "https://twir.app/u/test_1");
  }
  for (const link of ["https://twir.app/api", "https://twir.app.example.com/u/test", "javascript:alert(1)"])
    assert.throws(() => parseUploadUrl({ data: { link } }));
});
test("Page metadata resolves relative images, rejects local URLs and ignores script contents", () => {
  const { extractPreviewImage, getPreviewPageUrl } = viewer("preview-page");
  for (const url of [
    "https://localhost/a",
    "https://127.0.0.1/a",
    "https://[::1]/a",
    "https://user:pass@example.org",
    "file:///tmp/x",
  ])
    assert.equal(getPreviewPageUrl(url), null);
  assert.equal(
    extractPreviewImage(
      '<script><meta property="og:image" content="bad"></script><base href="/images/"><meta property="og:image" content="a.jpg?a=1&amp;b=2">',
      "https://example.org/page",
    ),
    "https://example.org/images/a.jpg?a=1&b=2",
  );
});

test("Twir uses the configured client for both PKCE steps and rejects missing configuration", async () => {
  const { createTwirAuth } = viewer("twir-auth");
  let record = {},
    session = {};
  const deps = {
    store: {
      read: async () => record,
      write: async (v) => {
        record = v;
      },
      readSession: async () => session,
      writeSession: async (v) => {
        session = v;
      },
    },
    redirectUri: () => "https://ember.chromiumapp.org/",
    launch: async (url) => {
      const query = new URL(url).searchParams;
      assert.equal(query.get("client_id"), "ember-public");
      assert.equal(query.get("scope"), "files:edit");
      assert.equal(query.get("code_challenge_method"), "S256");
      assert.ok(query.get("code_challenge"));
      return query.get("redirect_uri") + "?code=example&state=" + query.get("state");
    },
    fetcher: async (url, { body }) => {
      assert.equal(url, "https://twir.app/api/oauth/token");
      assert.equal(body.get("client_id"), "ember-public");
      assert.equal(body.get("resource"), "https://twir.app/api");
      assert.ok(body.get("code_verifier"));
      return Response.json({
        token_type: "Bearer",
        scope: "files:edit",
        access_token: "test-access",
        refresh_token: "test-refresh",
        expires_in: 3600,
      });
    },
  };
  await assert.rejects(createTwirAuth({ ...deps, clientId: "" }).connect(), /unavailable/);
  const auth = createTwirAuth({ ...deps, clientId: "ember-public" });
  await auth.connect();
  assert.equal(await auth.status(), "connected");
  assert.equal(await createTwirAuth({ ...deps, clientId: "another" }).status(), "reconnect-required");
});

test("Firefox OAuth redirect matches the published registration instructions", () => {
  const id = require("../extension/manifest.json").browser_specific_settings.gecko.id;
  const hash = require("node:crypto").createHash("sha1").update(id).digest("hex");
  assert.ok(
    require("node:fs")
      .readFileSync("docs/release.md", "utf8")
      .includes("https://" + hash + ".extensions.allizom.org/"),
  );
});

test("Ruina token mode uses authenticated compat uploads and uses the public link for processing files", async () => {
  const { uploadFile } = viewer("upload");
  const { defaults } = viewer("uploaders");
  const file = new File(["abc"], "p.png", { type: "image/png" });
  await assert.rejects(uploadFile(file, assert.fail), /pat_/);
  for (const status of [201, 202]) {
    const url = await uploadFile(
      file,
      async (endpoint, init) => {
        assert.equal(endpoint, "https://i.ruina.team/api/v1/compat/upload");
        assert.equal(init.headers.Authorization, "Bearer pat_example");
        assert.equal(init.body.get("file").name, "p.png");
        assert.equal(init.redirect, "error");
        return Response.json({ url: "https://i.ruina.team/a.png", postUrl: "https://i.ruina.team/a" }, { status });
      },
      5000,
      "twir-secret",
      { ...defaults, ruinaToken: "pat_example" },
    );
    assert.equal(url, status === 201 ? "https://i.ruina.team/a.png" : "https://i.ruina.team/a");
  }
});

test("Custom multipart profiles use their own header and validate JSON and text links", async () => {
  const { uploadFile } = viewer("upload");
  const file = new File(["abc"], "p.png", { type: "image/png" });
  const profile = {
    id: "custom",
    name: "Test",
    endpoint: "https://example.com/upload",
    field: "media",
    path: "data.src",
    header: "X-Key",
    value: "private",
  };
  const upload = (response) =>
    uploadFile(
      file,
      async (endpoint, init) => {
        assert.equal(endpoint, profile.endpoint);
        assert.deepEqual(init.headers, { "X-Key": "private" });
        assert.equal(init.body.get("media").size, 3);
        return response;
      },
      5000,
      "twir-secret",
      { active: "custom", ruinaToken: "pat_example", custom: [profile] },
    );
  const link = "https://cdn.example.com/image.png";
  assert.equal(await upload(Response.json({ data: { src: link } })), link);
  profile.path = "";
  assert.equal(await upload(new Response(link + "\n")), link);
  await assert.rejects(upload(new Response("javascript:alert(1)")), /invalid image link/);
  profile.endpoint = "http://example.com/upload";
  await assert.rejects(upload(new Response(link)), /Invalid uploader/);
});

test("Preview resolution keeps metadata from large pages and retries transient failures", async () => {
  const { loadPreviewPage, extractPreviewImage, createPreviewPageResolver, MAX_PREVIEW_PAGE_SIZE } =
    viewer("preview-page");
  const url = "https://t.me/linarchannel";
  const page = await loadPreviewPage(url, async (_, init) => {
    assert.equal(init.credentials, "omit");
    return new Response(
      '<head><meta property="og:image" content="/image.png"></head>' + "x".repeat(MAX_PREVIEW_PAGE_SIZE),
      { headers: { "Content-Type": "text/html" } },
    );
  });
  assert.equal(extractPreviewImage(page.html, page.url), "https://t.me/image.png");
  let calls = 0;
  const resolve = createPreviewPageResolver(async () => (++calls === 1 ? null : "https://t.me/image.png"));
  assert.equal(await resolve(url), null);
  assert.equal(await resolve(url), "https://t.me/image.png");
  assert.equal(await resolve(url), "https://t.me/image.png");
  assert.equal(calls, 2);
});

test("Ruina defaults to anonymous, preserves existing token mode and rejects non-public links", () => {
  const { defaults, ruinaMode } = viewer("uploaders");
  const { publicRuinaLink } = viewer("ruina");
  assert.equal(ruinaMode(defaults), "anonymous");
  assert.equal(ruinaMode({ ruinaToken: "pat_example" }), "token");
  assert.equal(ruinaMode({ ruinaToken: "pat_example", ruinaMode: "anonymous" }), "anonymous");
  assert.equal(publicRuinaLink("/k7Xm4.png"), "https://i.ruina.team/k7Xm4.png");
  for (const link of ["https://example.com/k7Xm4", "/d/k7Xm4/delete", "/api/v1/me", "javascript:alert(1)", ""]) {
    assert.throws(() => publicRuinaLink(link));
  }
});

test("Ruina Twitch mode never falls back to a manually supplied key", async () => {
  const { uploadFile } = viewer("upload");
  const file = new File(["abc"], "p.png", { type: "image/png" });
  const config = { active: "ruina", ruinaMode: "twitch", ruinaToken: "pat_manual", ruinaAccount: { id: "old" } };
  await assert.rejects(uploadFile(file, assert.fail, 5000, undefined, config), /Twitch/);
  config.ruinaAccount.token = "pat_ember";
  await assert.rejects(
    uploadFile(
      file,
      async (_, init) => {
        assert.equal(init.headers.Authorization, "Bearer pat_ember");
        return new Response(null, { status: 401 });
      },
      5000,
      undefined,
      config,
    ),
    /Twitch/,
  );
});
