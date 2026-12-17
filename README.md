# FreeQR

A free QR code generator that runs entirely in your browser. No signup, no watermark, and codes never expire.

**Live:** https://humandivi.github.io/QRCode/

## Why

Many "free" QR generators create *dynamic* codes that point at their own redirect server, then switch them off when a trial ends or put vector downloads behind a paywall. FreeQR makes *static* codes: your link or details are stored in the code itself, so nothing can expire. There is no backend, so WiFi passwords, contacts and logos never leave your device.

## Features

- **14 content types:** website, text, WiFi, contact card (vCard), email, SMS, phone call, WhatsApp, location (Google Maps, Apple Maps or the phone's own maps app), calendar event, crypto payment (BTC, ETH, LTC, BCH), app store link (App Store or Google Play), social profile (Instagram, TikTok, YouTube, LinkedIn, X, Bluesky, LINE, VK and more) and payment link (PayPal, Venmo, Cash App, Revolut, Wise, Monzo, or any payment page such as Stripe or Square)
- **Works anywhere:** no country is assumed. Phone fields take any country code, currencies are listed alphabetically, and print sizes start in inches only where inches are used (US, Liberia, Myanmar), going by the browser's language setting
- **Design:** 8 one-click styles, color presets, any code/background color, linear or radial gradients, transparent background, separate corner colors
- **Shapes:** 7 dot styles (square, rounded, dots, classy, tiny, lines, diamond) and 5 corner frame and 4 corner center styles
- **Logo:** upload your own (PNG, JPG, SVG, WebP) or pick a built-in icon; size slider. Dots behind the logo can stay, be cleared in a box, or be cleared around the logo's own outline so a round or transparent logo floats on the code. A plain white background around an uploaded logo (a JPG, say) is removed automatically, and any other solid background can be removed with one switch. Optional white backing. Error correction goes to High automatically.
- **Frames:** label below, label above, outline, or button, with your own text ("SCAN ME", "MENU", "FREE WIFI"…) and colors
- **Downloads:** PNG, SVG (vector), JPG, PDF; copy image to clipboard; native share on phones
- **Exact sizes:** type any size from 64 to 6000 px, or choose a print size in cm or inches at 72 to 600 DPI. The DPI is saved inside PNG, JPG and PDF files, print-mode SVGs carry their physical size, and you're warned if a print would be too small to scan.
- **Built-in test scan:** every preview is decoded in the browser, with warnings for low contrast, inverted colors and a too-small quiet zone
- **Share links:** copy a link that reopens the same code and design for someone else
- **Design:** light and dark mode follow your system; on phones a small bar keeps your code and the download button in reach while you design
- **Recent codes:** the last 16 codes you downloaded or shared are kept on your device
- **Bulk mode:** paste a list or load a CSV and download a ZIP of test-scanned codes (optional `name, content` per line for file names)

## Install it as an app

FreeQR works fully in the browser; installing is optional. It is an installable web app (PWA): once installed it opens in its own window and works with no internet connection. The page says so under the headline and in an "Install it, if you like" section near the bottom, which highlights the steps for the browser you're using and offers the browser's own install prompt where there is one.

- **Chrome or Edge (Windows, Mac, Linux, Android, ChromeOS):** click **Install app** in the page header, or the install icon in the address bar.
- **Safari on iPhone or iPad:** tap **Share**, then **Add to Home Screen**.
- **Safari on Mac:** choose **File > Add to Dock**.

The service worker (`sw.js`) caches every file on first visit. Later visits load from the cache instantly and check for updates in the background, so a new version appears on the next launch. If you add a new file the app needs, add it to `FILES` in `sw.js` and bump `VERSION`. `npm test` fails if a file the page loads is missing from `FILES`.

## Run it

It's a static site with no build step. Open `index.html`, or serve the folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

To host it for free, enable GitHub Pages for the repository (Settings > Pages > Deploy from a branch > `main`, `/ (root)`).

## Tests

The fast tests use Node's built-in runner, with nothing to install (Node 18 or newer):

```sh
npm test
```

They cover the rules of each module, and that what a person sees stays put when only the link changes: the border, where the code sits and how big the logo is, at every frame and size (`tests/consistency.test.js`).

The browser tests use the app the way a person would, in Chromium: they fill in every kind of code, try every style, frame and kind of logo, download the files and read them back with ZXing, and measure the border in the preview and in downloads. Run them before every release:

```sh
npm install
npx playwright install chromium   # once
npm run test:browser              # or npm run test:all for both
```

## Project layout

| Path | What it does |
|---|---|
| `index.html`, `css/styles.css` | Page and styles |
| `js/payloads.js` | The Content type module: each type's form fields, field checks, the exact text it encodes (WIFI:, vCard 3.0, mailto:, SMSTO:, iCalendar, BIP21, EIP-681…), history label, file name and bulk line. No DOM. |
| `js/design.js` | The Design module: defaults, the catalogue of styles, limits, sanitising, named changes (template, preset, logo, frame label) and derived values (error correction, render options, share-link form). No DOM. |
| `js/render.js` | Styled rendering: one geometry model drawn as SVG and on canvas |
| `js/export.js` | Dependency-free ZIP and PDF writers, and DPI metadata for PNG and JPG |
| `js/output.js` | Download size: exact pixels, or print size in cm/inches at a DPI |
| `js/logo.js` | The Logo image module: finds a logo's background, removes a solid one, and traces the logo's outline for clearing dots. Works on plain pixel data, no DOM. |
| `js/app.js` | UI state, live preview, test scan, downloads, share links, history, bulk |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Install button, offline cache and app manifest |
| `tests/` | Node tests (`npm test`); `tests/browser/` has the browser tests (`npm run test:browser`) |
| `GLOSSARY.md` | The words this codebase uses for its concepts |
| `vendor/` | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) for encoding and [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) for the test scan |

QR Code is a registered trademark of DENSO WAVE INCORPORATED.
