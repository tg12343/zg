import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svgPath = join(root, "public/brand/zingpay-z.svg");
const svg = readFileSync(svgPath);

async function png(size, out, pad = 0) {
  const canvas = size;
  const inner = Math.max(1, size - pad * 2);
  const mark = await sharp(svg).resize(inner, inner).png().toBuffer();
  const buf = await sharp({
    create: {
      width: canvas,
      height: canvas,
      channels: 4,
      background: pad ? { r: 0, g: 180, b: 160, alpha: 1 } : { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: mark, left: pad, top: pad }])
    .png()
    .toBuffer();
  writeFileSync(out, buf);
  return buf;
}

/** Minimal multi-size ICO from PNG buffers (PNG-compressed entries). */
function pngsToIco(pngBuffers) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = 6 + count * 16;
  for (const png of pngBuffers) {
    const meta = Buffer.alloc(16);
    // size encoded from IHDR
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    meta[0] = w >= 256 ? 0 : w;
    meta[1] = h >= 256 ? 0 : h;
    meta[2] = 0;
    meta[3] = 0;
    meta.writeUInt16LE(1, 4);
    meta.writeUInt16LE(32, 6);
    meta.writeUInt32LE(png.length, 8);
    meta.writeUInt32LE(offset, 12);
    entries.push(meta);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

const iconsDir = join(root, "public/icons");
await png(192, join(iconsDir, "icon-192.png"));
await png(512, join(iconsDir, "icon-512.png"));
await png(512, join(iconsDir, "icon-maskable-512.png"), 48);

const icoPngs = await Promise.all(
  [16, 32, 48].map((s) => sharp(svg).resize(s, s).png().toBuffer()),
);
writeFileSync(join(root, "src/app/favicon.ico"), pngsToIco(icoPngs));

// Keep a copy next to brand for manual use
await png(512, join(root, "public/brand/zingpay-z.png"));

console.log("Brand icons + favicon.ico updated from zingpay-z.svg");
