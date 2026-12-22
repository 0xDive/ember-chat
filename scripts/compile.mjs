import { build } from "esbuild";
import { readFileSync, rmSync, cpSync } from "node:fs";

const { version } = JSON.parse(readFileSync("package.json"));
const twirClientId = process.env.TWIR_CLIENT_ID?.trim() || "";
if (twirClientId && !/^[a-zA-Z0-9_-]{1,160}$/.test(twirClientId)) throw Error("Invalid TWIR_CLIENT_ID");
const entries = [
  "main.js",
  "kick.js",
  "iso.js",
  "kick-iso.js",
  "bg.js",
  "page.css",
  "kick.css",
  "ui.css",
  "pages/page.js",
  "pages/pages.css",
];

export const output = "dist/firefox";
rmSync(output, { recursive: true, force: true });
cpSync("extension", output, { recursive: true });
await build({
  entryPoints: entries.map((file) => ({
    in: "src/entries/" + file.split("/").pop(),
    out: file.replace(/\.[^.]+$/, ""),
  })),
  outdir: output,
  bundle: true,
  format: "iife",
  banner: { js: '"use strict";' },
  charset: "utf8",
  target: ["firefox142", "chrome120"],
  external: ["*.woff2", "*.svg"],
  define: { __TWIR_CLIENT_ID__: JSON.stringify(twirClientId), __VERSION__: JSON.stringify(version) },
});
