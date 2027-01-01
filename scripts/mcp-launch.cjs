const { spawnSync } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const compiler = path.join(root, "node_modules", "typescript", "bin", "tsc");
const config = path.join(root, "scripts", "tsconfig.mcp.json");
const result = spawnSync(process.execPath, [compiler, "-p", config], { cwd: root, encoding: "utf8" });
if (result.error || result.status !== 0) { process.stderr.write(result.stdout || ""); process.stderr.write(result.stderr || ""); if (result.error) console.error(result.error); process.exit(result.status || 1); }
require(path.join(root, "node_modules", ".cache", "pagecraft-mcp", "scripts", "mcp.js"));