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

test("Ruina uses the Chatterino endpoint and direct URL for ready and processing uploads", async () => {
  const { uploadFile } = viewer("upload");
  const { defaults } = viewer("uploaders");
  const file = new File(["abc"], "p.png", { type: "image/png" });
  await assert.rejects(uploadFile(file, assert.fail), /pat_/);
  for (const status of [201, 202]) {
    const url = await uploadFile(
      file,
      async (endpoint, init) => {
        assert.equal(endpoint, "https://i.ruina.team/api/v1/compat/upload?preview=1");
        assert.equal(init.headers.Authorization, "Bearer pat_example");
        assert.equal(init.body.get("file").name, "p.png");
        assert.equal(init.redirect, "error");
        return Response.json({ url: "https://i.ruina.team/a.png", postUrl: "https://i.ruina.team/a" }, { status });
      },
      5000,
      "twir-secret",
      { ...defaults, ruinaToken: "pat_example" },
    );
    assert.equal(url, "https://i.ruina.team/a.png");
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

test("Ruina accepts a Chatterino key or copied header and ignores obsolete Twitch credentials", () => {
  const { defaults, selectedUploader } = viewer("uploaders");
  assert.throws(() => selectedUploader({ ...defaults, ruinaAccount: { token: "pat_old" } }), /Chatterino/);
  for (const raw of ["pat_sample", "Bearer pat_sample", "Authorization: Bearer pat_sample"]) {
    assert.equal(selectedUploader({ ...defaults, ruinaToken: raw }).value, "Bearer pat_sample");
  }
});

test("Ruina distinguishes rejected keys from connection errors", async () => {
  const { uploadFile } = viewer("upload");
  const file = new File(["abc"], "a.png", { type: "image/png" });
  const upload = (fetcher) => uploadFile(file, fetcher, 5000, undefined, { active: "ruina", ruinaToken: "pat_test" });
  await assert.rejects(
    upload(async () => new Response(null, { status: 401 })),
    /Chatterino/,
  );
  await assert.rejects(
    upload(async () => {
      throw new TypeError("NetworkError");
    }),
    /i.ruina.team/,
  );
});

test("Ruina checks media limits before publishing", () => {
  const { validateMedia } = viewer("ruina");
  const image = { type: "image/gif", size: 20 * 1048576 };
  const video = { type: "video/mp4", size: 250 * 1048576 };
  const audio = { type: "audio/mpeg", size: 50 * 1048576 };
  assert.equal(validateMedia([...Array(8).fill(image), video, audio]).length, 10);
  for (const files of [
    [video, video],
    Array(11).fill(image),
    [{ type: "text/html", size: 1 }],
    ...[image, video, audio].map((f) => [{ ...f, size: f.size + 1 }]),
  ])
    assert.throws(() => validateMedia(files));
});

test("Ruina reserves all slots, returns one gallery or the raw file and cleans up failures", async () => {
  const { publishMedia } = viewer("ruina");
  for (const count of [1, 3, -1]) {
    let slots = 0,
      puts = 0,
      deleted = 0;
    const files = ["audio/mpeg", "image/gif", "video/mp4"].slice(0, Math.abs(count)).map((type) => ({ type, size: 1 }));
    const run = publishMedia(
      files,
      async () => new Blob(["x"]),
      "Bearer pat_test",
      new AbortController().signal,
      async (url, init) => {
        assert.equal(init.headers.Authorization, "Bearer pat_test");
        assert.equal(init.redirect, "error");
        const path = new URL(url).pathname.slice(8);
        if (init.method === "DELETE") {
          deleted++;
          return new Response();
        }
        if (path === "posts") return Response.json({ id: "abc" });
        if (path === "uploads") {
          assert.equal(JSON.parse(init.body).postId, "abc");
          return Response.json({ id: String(++slots) });
        }
        if (init.method === "PUT") {
          assert.equal(slots, files.length);
          puts++;
          return new Response();
        }
        if (path.startsWith("uploads/")) return Response.json({ status: count < 0 ? "failed" : "ready" });
        assert.equal(path, "posts/abc");
        return Response.json({
          state: "published",
          url: "/gallery",
          items: files.map(() => ({ rawUrl: "/raw.mp3", url: "/page" })),
        });
      },
    );
    if (count < 0) {
      await assert.rejects(run);
      assert.equal(deleted, 2);
    } else {
      assert.equal(await run, "https://i.ruina.team/" + (count === 1 ? "raw.mp3" : "gallery"));
      assert.equal(puts, count);
    }
  }
});
test("Ember release check compares numeric versions and rejects malformed tags", () => {
  const { newerVersion } = require("../src/pages/updates.js");
  assert.equal(newerVersion("v0.10.0", "0.9.9"), true);
  assert.equal(newerVersion("v0.1.0", "0.1.0"), false);
  assert.equal(newerVersion("0.1.1", "1.0.0"), false);
  assert.throws(() => newerVersion("v1.0.0-beta", "0.1.0"));
});
