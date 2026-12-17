// Shared set-up for the browser tests: serve the site, open it in Chromium, download codes the
// way the app does, and read them back with ZXing (the decoder behind many Android scanners).
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const Z = require('@zxing/library');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

function serve() {
  const server = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = p.endsWith(path.sep) ? path.join(p, 'index.html') : p;
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

// Chromium from the installed Playwright, or a copy already on the machine (PW_CHROMIUM).
async function launch() {
  try { return await chromium.launch(); } catch (e) {
    const exe = process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium';
    if (fs.existsSync(exe)) return chromium.launch({ executablePath: fs.statSync(exe).isDirectory() ? undefined : exe });
    throw e;
  }
}

// A fresh page on the app, with downloads captured in the page instead of saved to disk.
async function openApp(browser, site, options) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }, options));
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(site.url);
  await page.waitForFunction(() => window.FreeQR && window.QRExport);
  await page.evaluate(() => {
    QRExport.download = (blob, name) => { const r = new FileReader(); r.onload = () => { window.__dl = { data: r.result, name }; }; r.readAsDataURL(blob); };
  });
  return page;
}

// Press Download in the chosen format and return the file's bytes.
async function download(page, format) {
  if (format) await page.click(`[data-format="${format}"]`);
  await page.evaluate(() => { window.__dl = null; document.getElementById('download').click(); });
  const dl = await page.waitForFunction(() => window.__dl, null, { timeout: 15000 }).then(h => h.jsonValue());
  return Buffer.from(dl.data.split(',')[1], 'base64');
}

function pixels(buf) {
  if (buf[0] === 0x89) return PNG.sync.read(buf);
  return jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 2048 });
}

// Decode an image's QR code with ZXing; transparency is flattened onto white. '' when unreadable.
function decode(img) {
  const { width, height, data } = img, lum = new Uint8ClampedArray(width * height);
  for (let i = 0; i < width * height; i++) {
    const a = data[i * 4 + 3] / 255;
    lum[i] = ((data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000) * a + 255 * (1 - a);
  }
  try {
    const hints = new Map([[Z.DecodeHintType.TRY_HARDER, true], [Z.DecodeHintType.CHARACTER_SET, 'UTF-8']]);
    return new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(lum, width, height))), hints).getText();
  } catch (e) { return ''; }
}

// The white border: pixels from the left edge to the leftmost dark pixel in the top half
// (the corner square's left side is always dark).
function borderPx(img) {
  const { width, data } = img;
  let best = width;
  for (let row = 0; row < img.height / 2; row++) {
    for (let x = 0; x < best; x++) {
      const i = (row * width + x) * 4, a = data[i + 3] / 255;
      const lum = ((data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000) * a + 255 * (1 - a);
      if (lum < 128) { best = x; break; }
    }
  }
  return best;
}

async function setRange(page, id, value) {
  await page.$eval('#' + id, (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, value);
}

async function scanState(page) {
  await page.waitForFunction(() => document.getElementById('scan-status').dataset.state !== 'wait', null, { timeout: 8000 }).catch(() => {});
  return page.evaluate(() => document.getElementById('scan-status').dataset.state);
}

module.exports = { serve, launch, openApp, download, pixels, decode, borderPx, setRange, scanState };
