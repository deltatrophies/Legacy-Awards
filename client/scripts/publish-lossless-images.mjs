import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import { chromium } from "@playwright/test";

sharp.concurrency(1);

dotenv.config({ path: "server/.env" });
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
const assets = JSON.parse(await fs.readFile("shared/media/cloudinaryAssets.json", "utf8"));
const snapshot = JSON.parse(await fs.readFile("client/src/data/catalogSnapshot.json", "utf8"));
const target = "shared/media/losslessAssets.json";
let manifest = {};
try { manifest = JSON.parse(await fs.readFile(target, "utf8")); } catch {}
const localByUrl = new Map(Object.entries(assets).map(([local, item]) => [item.url, `client/public${local}`]));
const originalHashes = new Map(Object.values(assets).map(item => [item.url, item.sha256]));
const sourceFiles = new Map();
async function indexSources(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await indexSources(file);
    else if (/\.(jpe?g|png|webp)$/i.test(entry.name)) {
      const key = entry.name.toLowerCase();
      sourceFiles.set(key, [...(sourceFiles.get(key) || []), file]);
    }
  }
}
for (const directory of process.argv.slice(2)) await indexSources(directory);
const urls = [...new Set([...snapshot.products.flatMap(item => [item.image, ...(item.images || []).map(image => image.url || image)]), ...localByUrl.keys()])].filter(Boolean);
const hash = value => createHash("sha256").update(value).digest("hex");
// Use the browser's actual colour-managed rendering as the reference. Some
// source ICC profiles render differently through libvips; those differences
// must never silently alter the website's trophy colours.
const browser = await chromium.launch({ headless: true });
const pixels = async (page, bytes, mime) => {
  const rendered = await page.evaluate(async src => {
    const image = new Image(); image.src = src; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { colorSpace: "srgb" }); context.drawImage(image, 0, 0);
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let binary = "";
    for (let offset = 0; offset < rgba.length; offset += 16384) binary += String.fromCharCode(...rgba.subarray(offset, offset + 16384));
    return { width: canvas.width, height: canvas.height, data: btoa(binary) };
  }, `data:${mime};base64,${bytes.toString("base64")}`);
  const data = Buffer.from(rendered.data, "base64");
  return { data, hash: hash(data), width: rendered.width, height: rendered.height };
};
let next = 0, completed = 0, save = Promise.resolve();
await fs.mkdir("output/media-cache", { recursive: true });
async function worker() {
  const page = await browser.newPage();
  try {
  while (next < urls.length) {
    const original = urls[next++];
    if (manifest[original]?.verified && manifest[original]?.algorithm === "browser-pixels-v1") { completed++; continue; }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const local = localByUrl.get(original);
        let source = local ? await fs.readFile(local) : null;
        if (source && hash(source) !== originalHashes.get(original)) source = null;
        if (!source) {
          const candidates = sourceFiles.get(decodeURIComponent(new URL(original).pathname.split("/").pop()).toLowerCase()) || [];
          if (candidates.length) {
            const response = await fetch(original, { method: "HEAD", signal: AbortSignal.timeout(20000) });
            const etag = response.headers.get("etag")?.replaceAll('"', "");
            for (const file of candidates) {
              const bytes = await fs.readFile(file);
              if (response.ok && createHash("md5").update(bytes).digest("hex") === etag) { source = bytes; break; }
            }
          }
        }
        if (!source) {
          const response = await fetch(original, { signal: AbortSignal.timeout(45000) });
          if (!response.ok) throw new Error("Original download failed");
          source = Buffer.from(await response.arrayBuffer());
        }
        const metadata = await sharp(source).metadata();
        if (metadata.format === "svg" || metadata.pages > 1 || (metadata.depth && metadata.depth !== "uchar")) {
          manifest[original] = { url: original, originalBytes: source.length, bytes: source.length, verified: true, unchanged: true, algorithm: "browser-pixels-v1" };
        } else {
          const before = await pixels(page, source, `image/${metadata.format === "jpg" ? "jpeg" : metadata.format}`);
          const encoded = await sharp(before.data, { raw: { width: before.width, height: before.height, channels: 4 } }).webp({ lossless: true, effort: 6 }).toBuffer();
          const after = await pixels(page, encoded, "image/webp");
          const identical = before.hash === after.hash && before.width === after.width && before.height === after.height;
          const entry = { originalBytes: source.length, bytes: source.length, hash: before.hash, width: before.width, height: before.height, verified: true, url: original, unchanged: true, algorithm: "browser-pixels-v1", pixelIdentical: identical };
          if (identical && encoded.length < source.length * .98) {
            const digest = hash(encoded);
            const base = decodeURIComponent(new URL(original).pathname.split("/").pop()).replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "-");
            const upload = await new Promise((resolve, reject) => {
              cloudinary.uploader.upload_stream({ public_id: `award-arts/lossless/${digest.slice(0, 24)}/${base}`, overwrite: false, resource_type: "image", timeout: 60000 }, (error, result) => error ? reject(error) : resolve(result)).end(encoded);
            });
            const delivered = await fetch(upload.secure_url, { signal: AbortSignal.timeout(45000) });
            if (!delivered.ok || hash(Buffer.from(await delivered.arrayBuffer())) !== digest) throw new Error("CDN byte verification failed");
            await fs.writeFile(`output/media-cache/${digest}.webp`, encoded);
            Object.assign(entry, { url: upload.secure_url, bytes: encoded.length, sha256: digest, unchanged: false });
          }
          manifest[original] = entry;
        }
        save = save.catch(() => {}).then(async () => {
          for (let retry = 0; retry < 10; retry++) {
            try {
              await fs.writeFile(`${target}.tmp`, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n");
              await fs.rename(`${target}.tmp`, target);
              break;
            } catch (error) {
              if (retry === 9) throw error;
              await new Promise(resolve => setTimeout(resolve, 100 * (retry + 1)));
            }
          }
        });
        await save;
        console.log(`Verified ${++completed}/${urls.length}: ${new URL(original).pathname.split("/").pop()} (${manifest[original].originalBytes} -> ${manifest[original].bytes})`);
        break;
      } catch (error) {
        if (attempt === 2) throw new Error(`Could not verify ${original}; original retained. Provider credentials and response details were not logged.`);
      }
    }
  }
  } finally { await page.close(); }
}
const workers = Math.max(1, Math.min(32, Number(process.env.LOSSLESS_WORKERS) || 8));
try { await Promise.all(Array.from({ length: workers }, worker)); }
finally { await browser.close(); }
const records = Object.values(manifest);
console.log(JSON.stringify({ count: records.length, originals: records.reduce((n, x) => n + x.originalBytes, 0), delivered: records.reduce((n, x) => n + x.bytes, 0), pixelComparisons: records.filter(x => x.hash).length, pixelIdenticalCopies: records.filter(x => !x.unchanged && x.pixelIdentical).length }));
