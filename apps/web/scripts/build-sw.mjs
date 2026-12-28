import { readFile, writeFile, readdir } from "node:fs/promises";
const version = (await readFile(".next/BUILD_ID", "utf8")).trim();
const files = (await readdir(".next/static", { recursive: true })).map((f) =>
  f.replaceAll("\\", "/"),
);
const shell = [
  "/",
  "/manifest.webmanifest",
  ...[180, 192, 512].map((n) => "/praxis-" + n + ".png"),
  ...files
    .filter((f) => /\.(js|css|woff2)$/.test(f))
    .map((f) => "/_next/static/" + f),
];
const worker = await readFile("scripts/worker.js", "utf8");
await writeFile(
  "public/sw.js",
  "const version=" +
    JSON.stringify(version) +
    ",shell=" +
    JSON.stringify(shell) +
    ";\n" +
    worker,
);
console.log("PWA · " + shell.length + " archivos públicos");
