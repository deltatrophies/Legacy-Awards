import fs from "node:fs/promises";
import sharp from "sharp";

const source = "C:/Users/new/AppData/Local/Temp/codex-clipboard-4e6e377a-ae53-434b-90f4-72d34be6c5dc.png";
const destination = "client/public/brand";
await fs.mkdir(destination, { recursive: true });
const { data, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const rgba = Buffer.alloc(info.width * info.height * 4);
let solidPixels = 0;
for (let y = 0; y < info.height; y += 1) {
  for (let x = 0; x < info.width; x += 1) {
    const position = y * info.width + x;
    const offset = position * 3;
    const pixel = [data[offset], data[offset + 1], data[offset + 2]];
    const white = pixel.every(value => value === 255);
    let alpha = white ? 0 : 255;
    const border = !white && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= info.width || ny >= info.height) return true;
      const neighbour = (ny * info.width + nx) * 3;
      return data[neighbour] === 255 && data[neighbour + 1] === 255 && data[neighbour + 2] === 255;
    });
    // Unmatte only antialiased boundary pixels. The source RGB is untouched
    // everywhere else; compositing these edges on white reproduces the input.
    if (border || (!white && Math.min(...pixel) > 210)) alpha = 255 - Math.min(...pixel);
    for (let channel = 0; channel < 3; channel += 1) {
      rgba[position * 4 + channel] = alpha > 0 && alpha < 255 ? Math.round((pixel[channel] - 255 + alpha) * 255 / alpha) : pixel[channel];
    }
    rgba[position * 4 + 3] = alpha;
    if (!white && !border) solidPixels += 1;
  }
}
const raw = { width: info.width, height: info.height, channels: 4 };
const full = await sharp(rgba, { raw }).extract({ left: 323, top: 287, width: 2699, height: 1228 }).png().toBuffer();
await fs.writeFile(`${destination}/award-arts-logo.png`, full);
for (const width of [320, 640]) await sharp(full).resize({ width }).png().toFile(`${destination}/award-arts-logo-${width}.png`);
// Navbar-only crop: retain the original symbol and wordmark, omit the tagline.
const navbar = await sharp(full).extract({ left: 0, top: 0, width: 2699, height: 1076 }).png().toBuffer();
await fs.writeFile(`${destination}/award-arts-navbar.png`, navbar);
for (const width of [320, 640]) await sharp(navbar).resize({ width }).png().toFile(`${destination}/award-arts-navbar-${width}.png`);
const symbol = await sharp(rgba, { raw }).extract({ left: 1141, top: 287, width: 1232, height: 719 }).png().toBuffer();
await fs.writeFile(`${destination}/award-arts-symbol.png`, symbol);
for (const size of [32, 64, 180, 192, 512]) {
  await sharp(symbol).resize({ width: Math.round(size * .9), height: Math.round(size * .9), fit: "contain", background: "#00000000" }).extend({ top: Math.floor(size * .05), bottom: size - Math.round(size * .9) - Math.floor(size * .05), left: Math.floor(size * .05), right: size - Math.round(size * .9) - Math.floor(size * .05), background: "#00000000" }).png().toFile(`${destination}/award-arts-icon-${size}.png`);
}
const favicon = await fs.readFile(`${destination}/award-arts-icon-192.png`);
await fs.writeFile("client/public/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><image width="192" height="192" href="data:image/png;base64,${favicon.toString("base64")}"/></svg>`);
const restored = await sharp(full).flatten({ background: "#ffffff" }).raw().toBuffer();
const original = await sharp(source).extract({ left: 323, top: 287, width: 2699, height: 1228 }).raw().toBuffer();
let maximumDifference = 0;
for (let index = 0; index < original.length; index += 1) maximumDifference = Math.max(maximumDifference, Math.abs(restored[index] - original[index]));
await fs.writeFile("output/branding/verification.json", JSON.stringify({ source, method: "Original pixels, white-background removal and edge unmatting; no regeneration or redrawing", bounds: { left: 323, top: 287, width: 2699, height: 1228 }, unchangedInteriorPixels: solidPixels, maximumDifferenceWhenRecompositedOnWhite: maximumDifference, alpha: true }, null, 2));
console.log({ solidPixels, maximumDifference });
