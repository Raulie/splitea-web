import { cpSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = join(root, "node_modules", "pdfjs-dist");
const { version } = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));

for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(join(source, folder), join(root, "dist", "pdfjs", version, folder), {
    recursive: true,
    filter: (file) => !basename(file).startsWith("quickjs"),
  });
}
console.log(`copied pdfjs ${version} resources`);
