// Fails when the README's Node.js badge no longer matches engines.node in
// package.json, so the badge can't drift when the supported Node changes.
import fs from "node:fs";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf-8"));
const readme = fs.readFileSync("README.md", "utf-8");
const errors = [];

const engines = pkg.engines?.node;
const nodeBadge = readme.match(/img\.shields\.io\/badge\/node-([^-?)]+)-/);
if (!engines) {
  errors.push("package.json has no engines.node.");
} else if (!nodeBadge) {
  errors.push("README.md has no Node.js badge (img.shields.io/badge/node-...).");
} else {
  // Shields escapes "-" as "--" and "_" as "__" in static badge text.
  const shown = decodeURIComponent(nodeBadge[1]).replace(/--/g, "-").replace(/__/g, "_");
  if (shown !== engines) {
    errors.push(`README.md Node.js badge says "${shown}" but package.json engines.node is "${engines}".`);
  }
}

// The version badge reads package.json from GitHub, so it must name this
// repository or it shows another project's version.
const repo = pkg.repository?.url?.match(/github\.com\/([^/]+\/[^/.]+)/)?.[1];
const versionBadge = readme.match(/img\.shields\.io\/github\/package-json\/v\/([^/?)]+\/[^/?)]+)/);
if (versionBadge && repo && versionBadge[1] !== repo) {
  errors.push(`README.md version badge reads ${versionBadge[1]} but package.json repository is ${repo}.`);
}

if (errors.length > 0) {
  for (const e of errors) console.error(e);
  process.exit(1);
}
console.log(`Badges match package.json (node ${engines}).`);
