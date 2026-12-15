import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";

dotenv.config({ path: "server/.env" });
const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
if (!cloud_name || !api_key || !api_secret) throw new Error("Configure Cloudinary credentials in the server environment; no credentials belong in client code.");
cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
const target = "shared/media/cloudinaryAssets.json";
await fs.mkdir(path.dirname(target), { recursive: true });
let manifest = {};
try { manifest = JSON.parse(await fs.readFile(target, "utf8")); } catch {}
const walk = async directory => (await Promise.all((await fs.readdir(directory, { withFileTypes: true })).map(entry => entry.isDirectory() ? walk(path.join(directory, entry.name)) : path.join(directory, entry.name)))).flat();
const files = (await walk("client/public")).filter(file => /\.(png|jpe?g|webp|svg|avif|gif|ico)$/i.test(file)).sort();
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
let next = 0, completed = 0;
let saveQueue = Promise.resolve();
async function worker() {
  while (next < files.length) {
    const file = files[next++];
    const local = "/" + path.relative("client/public", file).replaceAll("\\", "/");
    const bytes = await fs.readFile(file), sha256 = hash(bytes);
    if (manifest[local]?.sha256 === sha256 && manifest[local]?.verified) { completed++; continue; }
    const publicId = `award-arts/site-assets/${local.slice(1).replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9/_-]/g, "-")}-${sha256.slice(0, 16)}`;
    let uploaded, verified = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        uploaded = await cloudinary.uploader.upload(path.resolve(file), { public_id: publicId, overwrite: false, resource_type: "image", timeout: 60000 });
        const response = await fetch(uploaded.secure_url, { signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error("Original delivery verification failed");
        verified = hash(Buffer.from(await response.arrayBuffer())) === sha256;
        if (!verified) throw new Error("Delivered original does not match source bytes");
        break;
      } catch {
        if (attempt === 2) throw new Error(`Upload/original-byte verification failed for ${local}; credentials and response details were not logged.`);
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
    manifest[local] = { url: uploaded.secure_url, publicId: uploaded.public_id, sha256, bytes: bytes.length, width: uploaded.width, height: uploaded.height, format: uploaded.format, verified };
    // Each completed entry is resumable; serialize manifest writes across workers.
    saveQueue = saveQueue.then(() => fs.writeFile(target, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n"));
    await saveQueue;
    completed++;
    console.log(`Verified original ${completed}/${files.length}: ${local}`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`Complete: ${files.length} originals on Cloudinary; SHA-256 matches verified, no resize or quality transformations.`);
