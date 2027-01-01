import * as esbuild from "esbuild";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
rmSync("site/dist", { recursive: true, force: true }); mkdirSync("site/dist", { recursive: true });
for (const f of ["index.html", "policies.json"]) cpSync(`site/${f}`, `site/dist/${f}`); if (existsSync("docs/shots")) cpSync("docs/shots", "site/dist/shots", { recursive: true });
await esbuild.build({ entryPoints: ["site/src/main.ts", "site/src/style.css"], bundle: true, minify: true, outdir: "site/dist", loader: { ".woff2": "file", ".woff": "empty" }, assetNames: "fonts/[name]" });
