import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const { version } = JSON.parse(readFileSync("package.json"));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Expected major.minor.patch");
const path = "extension/manifest.json";
const manifest = JSON.parse(readFileSync(path));
manifest.version = version;
writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
if (existsSync(".git") && (process.env.npm_config_git_tag_version ?? "true") === "true") {
  execFileSync("git", ["add", "--", path]);
}
