// Tarball smoke test: packs the package, asserts dist/ and fixtures/ are shipped,
// installs the tarball into a temp project and runs the packed CLI offline.
// Usage: npm run build && node scripts/release-smoke.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"], ...opts });

const packOut = JSON.parse(run(npm, ["pack", "--json", "--ignore-scripts"]));
const { filename, files } = packOut[0];
const tarball = path.resolve(filename);
const paths = files.map((f) => f.path);

const required = ["dist/index.js", "dist/cli/index.js", "fixtures/sample-invoke.json", "fixtures/soroban-budget.example.json", "README.md", "LICENSE"];
const missing = required.filter((p) => !paths.includes(p));
if (missing.length > 0) {
  console.error(`Tarball is missing: ${missing.join(", ")}`);
  fs.rmSync(tarball, { force: true });
  process.exit(1);
}
console.log(`Tarball ${filename} includes dist/ and fixtures/ (${paths.length} files).`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "soroban-trace-smoke-"));
try {
  run(npm, ["init", "-y"], { cwd: tmp });
  run(npm, ["install", "--ignore-scripts", "--no-audit", "--no-fund", tarball], { cwd: tmp });
  const pkgDir = path.join(tmp, "node_modules", "@soroban-relay-labs", "soroban-trace");
  const out = run(process.execPath, [path.join(pkgDir, "dist", "cli", "index.js"), "decode", path.join(pkgDir, "fixtures", "sample-invoke.json"), "--format", "text"]);
  if (out.trim().length === 0) throw new Error("CLI printed no output for fixtures/sample-invoke.json");
  console.log("Packed CLI decoded fixtures/sample-invoke.json offline.");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(tarball, { force: true });
}
