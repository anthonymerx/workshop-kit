// Fails when the settings and navigation code a workshop ships, minified and
// gzipped (JavaScript plus CSS), passes the 15 KB budget set in officina-1mgq.1.
import { gzipSync } from "node:zlib";
import { build, type Rolldown } from "vite";

const BUDGET = 15 * 1024;
const result = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    write: false,
    minify: true,
    cssMinify: true,
    lib: { entry: "scripts/size-entry.ts", formats: ["es"], fileName: "kit" },
  },
});
const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
let total = 0;
for (const output of outputs) {
  for (const item of output.output) {
    const source = item.type === "chunk" ? item.code : item.source;
    const gz = gzipSync(source).length;
    total += gz;
    console.log(`${item.fileName.padEnd(16)} ${(gz / 1024).toFixed(2)} KB gzipped`);
  }
}
console.log(`total            ${(total / 1024).toFixed(2)} KB gzipped (budget ${BUDGET / 1024} KB)`);
if (total > BUDGET) process.exit(1);
