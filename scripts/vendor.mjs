// Copies axe-core's prebuilt bundle into public/ so the builder can load it, unminified by
// Next, into the canvas frame. The `axe.source` string does not survive bundling.
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const src = join(dirname(require.resolve("axe-core/package.json")), "axe.min.js");
const dest = join(root, "public", "vendor", "axe.min.js");
await mkdir(dirname(dest), { recursive: true });
await copyFile(src, dest);
console.log(`vendor: ${src} -> ${dest}`);
