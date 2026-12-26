import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(join(dir, entry.name)) : [join(dir, entry.name)]))).flat();
}
const staticRoot = join(".next", "static");
const assets = [
  "/", "/collection", "/playlists", "/discover", "/profile", "/decision", "/offline-title",
  "/brand/wahhlist-logo.png", "/film-reel.webp", "/fixtures/catalog.webp",
  "/fixtures/film-frames.webp", "/fixtures/poster-neon-city.svg",
  "/fixtures/poster-orbit-fall.svg", "/fixtures/poster-paper-moon.svg",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png",
  ...(await files(staticRoot)).filter(path => !path.endsWith(".map"))
    .map(path => "/_next/static/" + relative(staticRoot, path).split(sep).join("/")),
].sort();
const template = await readFile("scripts/sw-template.js", "utf8");
const version = createHash("sha256").update(await readFile(".next/BUILD_ID"))
  .update(template).update(JSON.stringify(assets)).digest("hex").slice(0, 20);
await writeFile("public/sw.js", template.replace("__VERSION__", JSON.stringify(version))
  .replace("__ASSETS__", JSON.stringify(assets)));
console.log("PWA shell prepared (" + assets.length + " assets).");
