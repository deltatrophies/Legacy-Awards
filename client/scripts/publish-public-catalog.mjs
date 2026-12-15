import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { withCdnImages } from "../../shared/media/assets.js";

const source = JSON.parse(await fs.readFile(new URL("../src/data/catalogSnapshot.json", import.meta.url), "utf8"));
const catalog = { products: source.products.filter(item => item.isActive !== false).map(withCdnImages), categories: source.categories.filter(item => item.isActive !== false) };
await fs.mkdir(new URL("../public/catalog/", import.meta.url), { recursive: true });
const bytes = JSON.stringify(catalog);
await fs.writeFile(new URL("../public/catalog/public.json", import.meta.url), bytes);
console.log(`Published backend-independent catalogue: ${catalog.products.length} products; sha256 ${createHash("sha256").update(bytes).digest("hex")}.`);
