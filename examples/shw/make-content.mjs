// Writes content/content.js from content/process.json so the page opens from disk
// (fetch() of a JSON file fails on file://). Run after every edit of process.json:
//   node examples/shw/make-content.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "content", "process.json"), "utf8"));
const out =
  "// Generated from process.json by make-content.mjs. Do not edit by hand.\n" +
  "window.PROCESS = " + JSON.stringify(data, null, 1) + ";\n";
writeFileSync(join(here, "content", "content.js"), out, "utf8");
console.log("content.js written:", data.events.length, "events,", Object.keys(data.pictures).length, "pictures");
