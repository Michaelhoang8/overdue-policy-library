// shelf.css -> css.ts, so the web part carries its own styles. Run by `npm run build`.
import { readFileSync, writeFileSync } from "node:fs";
const css = readFileSync("src/shelf/shelf.css", "utf8").replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
writeFileSync("src/shelf/css.ts", `// Made from shelf.css. Edit that instead.\nexport const CSS = \`${css}\`;\n`);
