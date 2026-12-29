// Rasterises public/icon.svg into the PNG/ICO app icons and og-image.png using Playwright's Chromium.
// Usage: node scripts/generate-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = readFileSync(join(publicDir, 'icon.svg'), 'utf8');

// Maskable variant: full-bleed square background, glyph scaled into the 80% safe zone.
const glyph = svg.match(/<g id="glyph">[\s\S]*?<\/g>/)[0];
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0f172a"/>
  <g transform="translate(256 256) scale(0.78) translate(-256 -270)">${glyph}</g>
</svg>`;

const targets = [
  { file: 'logo192.png', size: 192, source: svg },
  { file: 'logo512.png', size: 512, source: svg },
  { file: 'apple-touch-icon.png', size: 180, source: maskableSvg },
  { file: 'maskable-512.png', size: 512, source: maskableSvg },
];
const icoSizes = [16, 32, 48];

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(source, size) {
  await page.setViewportSize({ width: size, height: size });
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><img src="${dataUrl}" width="${size}" height="${size}" style="display:block"></body></html>`,
  );
  await page.waitForFunction(() => document.images[0].complete);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

for (const { file, size, source } of targets) {
  writeFileSync(join(publicDir, file), await render(source, size));
}

// Open Graph / Twitter share image (1200x630).
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><body style="margin:0">
  <div style="width:1200px;height:630px;box-sizing:border-box;padding:0 96px;display:flex;align-items:center;gap:72px;
              background:radial-gradient(circle at 20% 30%, #1e293b 0%, #0f172a 60%);color:#f8fafc;
              font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="360" height="360"
         style="flex:none;border-radius:80px;box-shadow:0 24px 64px rgba(0,0,0,0.45)">
    <div>
      <div style="font-size:96px;font-weight:800;letter-spacing:-2px;line-height:1.05">Focus &amp; Fit</div>
      <div style="margin-top:24px;font-size:44px;font-weight:500;color:#93c5fd">Social timers &amp; focus rooms</div>
      <div style="margin-top:32px;width:120px;height:10px;border-radius:5px;background:#3b82f6"></div>
    </div>
  </div></body></html>`);
await page.waitForFunction(() => document.images[0].complete);
writeFileSync(join(publicDir, 'og-image.png'), await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } }));

// ICO container with embedded PNG images (supported by all modern browsers).
const pngs = [];
for (const size of icoSizes) pngs.push({ size, data: await render(svg, size) });
await browser.close();

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
const entries = pngs.map(({ size, data }) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(data.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += data.length;
  return entry;
});
writeFileSync(join(publicDir, 'favicon.ico'), Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]));
console.log('Icons written to', publicDir);
