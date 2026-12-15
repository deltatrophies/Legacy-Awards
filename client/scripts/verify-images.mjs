import fs from "node:fs/promises";
import snapshot from "../src/data/catalogSnapshot.json" with { type: "json" };
import assets from "../../shared/media/cloudinaryAssets.json" with { type: "json" };
import { cdnAsset } from "../../shared/media/assets.js";

await fs.mkdir("output", { recursive: true });
const urls = [...new Set([...Object.values(assets).map(item => item.url), ...snapshot.products.flatMap(item => [item.image, ...(item.images || []).map(image => image.url || image)])].map(cdnAsset))];
let next = 0;
const results = [];
async function worker() {
  while (next < urls.length) {
    const url = urls[next++];
    let result;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) });
        result = { url, status: response.status, bytes: Number(response.headers.get("content-length")), type: response.headers.get("content-type"), cacheControl: response.headers.get("cache-control") };
        if (response.ok) break;
      } catch { result = { url, status: "network-error" }; }
    }
    results.push(result);
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
const failed = results.filter(item => item.status !== 200);
await fs.writeFile("output/cloudinary-image-audit.json", JSON.stringify({ total: urls.length, passed: results.length - failed.length, failed, results: results.sort((a, b) => a.url.localeCompare(b.url)) }, null, 2));
console.log(JSON.stringify({ total: urls.length, passed: results.length - failed.length, failed: failed.map(item => ({ url: item.url, status: item.status })) }));
if (failed.length) process.exitCode = 1;
