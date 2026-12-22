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
