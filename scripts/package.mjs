import { output } from "./compile.mjs";
import { execFileSync, spawnSync } from "node:child_process";
import { deepStrictEqual } from "node:assert";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { buffer } from "node:stream/consumers";
import { openPromise } from "yauzl";

const mode = process.argv[2];
if (!["sign", "build", "chromium"].includes(mode)) throw Error("Expected sign, build or chromium");
const chromium = mode === "chromium";
const sign = mode === "sign";
const { version } = JSON.parse(readFileSync("package.json"));
if (sign && process.env.GITHUB_ACTIONS === "true") {
  const inputs = ["extension", "src", "scripts", "package.json", "package-lock.json"];
  execFileSync("git", ["diff", "--exit-code", "v" + version, "HEAD", "--", ...inputs], { stdio: "inherit" });
}
const manifest = JSON.parse(readFileSync(join(output, "manifest.json")));
if (manifest.version !== version) throw Error("Version mismatch");
function credential(name) {
  const raw = (process.env[name] || "").trim();
  const value = raw
    .replace(new RegExp("^" + name + "\\s*=\\s*"), "")
    .replace(/^(['"])(.*)\1$/, "$2")
    .trim();
  if (!value || /\s/.test(value)) throw Error("Check the value of " + name);
  return value;
}

const files = new Set();
for (const entry of readdirSync(output, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const file = relative(output, join(entry.parentPath, entry.name)).replaceAll("\\", "/");
  if (!entry.isFile() || !/^[\w/-]+\.(js|css|html|json|txt|svg|png|woff2)$/.test(file))
    throw Error("Unexpected extension file: " + file);
  if (file.endsWith(".js") && !readFileSync(join(output, file), "utf8").includes('.version = "' + version + '";'))
    throw Error("Version mismatch: " + file);
  files.add(file);
}

mkdirSync("dist", { recursive: true });
const temp = mkdtempSync(resolve("dist", "build-"));
try {
  const source = chromium ? join(temp, "chromium") : output;
  if (chromium) {
    cpSync(output, source, { recursive: true });
    // Pin the OAuth redirect host for unpacked Chromium installs across paths.
    manifest.key =
      "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArOFSCfCiKCHKUT/T/LgrlvsRQk1lftuC3d8ut4JW6t4ZODW+iVVbAFpjWKMHmLe+xFp+N6++xsRFcYiBuFQOGg+EVZkZ94squtIp2B8LDwXAE3rveuvYTHCs2yMMBSBX+It7VwobHG3qkEierD9QyV0s+OVUVzAQsytnA3tneUklg6zht3acXoDgHrind8x/HPKotqXU8dxNG7ciBpfUAp8R3ascAXdMCsoDuAeegqtSaM57u76WFpkRP62xJz377/kprJs9n44BhQlyya100/6BxT2RCfY+kWIB7nLogREsFa1EcBDcfgO3dCcVMJDHJa6QvpgvAgcjwhwa+DiejwIDAQAB";
    delete manifest.browser_specific_settings;
    delete manifest.page_action;
    manifest.background = { service_worker: "bg.js" };
    manifest.permissions.push("declarativeContent");
    writeFileSync(join(source, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  }
  const suffix = chromium ? ".zip" : ".xpi";
  const args = ["node_modules/web-ext/bin/web-ext.js", sign ? "sign" : "build", "-s", source, "-a", temp];
  const env = { ...process.env };
  if (sign) {
    args.push("--channel", "unlisted", "--timeout", "900000");
    env.WEB_EXT_API_KEY = credential("AMO_JWT_ISSUER");
    env.WEB_EXT_API_SECRET = credential("AMO_JWT_SECRET");
    if (env.WEB_EXT_API_KEY === env.WEB_EXT_API_SECRET) throw Error("AMO issuer and secret must be different");
  } else args.push("--filename", "ember" + suffix);
  if (sign && env.AMO_RECOVER === "true") {
    const { default: Client, JwtApiAuth } = await import("../node_modules/web-ext/lib/util/submit-addon.js");
    const client = new Client({
      apiAuth: new JwtApiAuth({ apiKey: env.WEB_EXT_API_KEY, apiSecret: env.WEB_EXT_API_SECRET }),
      baseUrl: new URL("https://addons.mozilla.org/api/v5/"),
      downloadDir: temp,
    });
    const id = manifest.browser_specific_settings.gecko.id;
    const url = new URL("addon/" + encodeURIComponent(id) + "/versions/" + version + "/", client.apiUrl);
    const approved = await client.fetchJson(url);
    const file = new URL(approved.file.url);
    if (
      approved.version !== version ||
      approved.channel !== "unlisted" ||
      approved.file.status !== "public" ||
      file.origin !== client.apiUrl.origin
    )
      throw Error("Expected approved unlisted version from Mozilla");
    await client.downloadSignedFile(file, id);
  } else {
    const result = spawnSync(process.execPath, args, { env, stdio: "inherit" });
    if (result.status !== 0) throw result.error || Error("web-ext failed");
  }
  const packages = readdirSync(temp).filter((name) => name.endsWith(suffix));
  if (packages.length !== 1) throw Error("Expected one " + suffix);
  const path = join(temp, packages[0]);
  const zip = await openPromise(path, { lazyEntries: true });
  let signature = false;
  try {
    for await (const entry of zip.eachEntry()) {
      const file = entry.fileName;
      if (file.endsWith("/")) continue;
      if (sign && file.startsWith("META-INF/")) {
        if (file === "META-INF/mozilla.rsa") signature = true;
        continue;
      }
      if (!files.delete(file)) throw Error("Unexpected entry: " + file);
      const content = await buffer(await zip.openReadStreamPromise(entry));
      if (sign && file === "manifest.json") deepStrictEqual(JSON.parse(content), manifest);
      else if (!content.equals(readFileSync(join(source, file)))) throw Error("Changed entry: " + file);
    }
  } finally {
    zip.close();
  }
  if (files.size) throw Error("Missing entries: " + [...files].join(", "));
  if (sign && !signature) throw Error("Missing Mozilla signature");
  if (chromium) {
    rmSync("dist/chromium", { recursive: true, force: true });
    cpSync(source, "dist/chromium", { recursive: true });
  }
  const name = "ember-" + version + (chromium ? "-chromium" : sign ? "" : "-unsigned") + suffix;
  const data = readFileSync(path);
  const hash = createHash("sha256").update(data).digest("hex");
  writeFileSync(join("dist", name), data);
  writeFileSync(join("dist", name + ".sha256"), hash + "  " + name + "\n");
  console.log(name, hash);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
