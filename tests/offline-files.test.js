// The installed app only works offline if the service worker caches every file the page loads.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function cachedFiles() {
  const m = read('sw.js').match(/var FILES = \[([\s\S]*?)\];/);
  assert.ok(m, 'sw.js has a FILES list');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
}

test('every file the page loads is cached for offline use', () => {
  const html = read('index.html');
  const local = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1].replace(/^\.\//, ''))
    .filter(f => f && !f.startsWith('http'));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  const icons = (manifest.icons || []).map(i => i.src.replace(/^\.\//, ''));
  const cached = new Set(cachedFiles());
  for (const f of [...local, ...icons]) assert.ok(cached.has(f), `${f} is loaded but not in FILES in sw.js`);
});

test('every cached file exists', () => {
  for (const f of cachedFiles()) {
    if (f === './') continue;
    assert.ok(fs.existsSync(path.join(root, f)), `${f} is in FILES in sw.js but doesn't exist`);
  }
});
