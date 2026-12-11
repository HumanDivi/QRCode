// Tests for the Content type module (js/payloads.js). Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../js/payloads.js');

test('each content type encodes the format phones expect', () => {
  const cases = [
    ['url', { url: 'example.com/menu' }, 'https://example.com/menu'],
    ['url', { url: 'mailto:a@b.co' }, 'mailto:a@b.co'],
    ['text', { text: 'hello' }, 'hello'],
    ['wifi', { ssid: 'My;Net', password: 'p:a,s"s\\', enc: 'WPA', hidden: true }, 'WIFI:T:WPA;S:My\\;Net;P:p\\:a\\,s\\"s\\\\;H:true;;'],
    ['wifi', { ssid: 'Open', password: 'ignored', enc: 'nopass' }, 'WIFI:T:nopass;S:Open;;'],
    ['vcard', { first: 'Ada', last: 'Lovelace', mobile: '+44 (20) 1234', org: 'A, B' },
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:A\\, B\r\nTEL;TYPE=CELL:+44201234\r\nEND:VCARD'],
    ['email', { to: ' a@b.co ', subject: 'Hi there', body: 'x&y' }, 'mailto:a@b.co?subject=Hi%20there&body=x%26y'],
    ['sms', { number: '+1 (555) 123', message: 'yo' }, 'SMSTO:+1555123:yo'],
    ['phone', { number: '+1 555-123' }, 'tel:+1555123'],
    ['whatsapp', { number: '+1 555 123', message: 'hi you' }, 'https://wa.me/1555123?text=hi%20you'],
    ['location', { lat: '40.7484', lng: '-73.9857' }, 'https://www.google.com/maps/search/?api=1&query=40.7484,-73.9857'],
    ['location', { lat: '1', lng: '2', format: 'geo' }, 'geo:1,2'],
    ['event', { summary: 'Party', start: '2026-12-20T10:00', allday: true },
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Party\r\nDTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221\r\nEND:VEVENT\r\nEND:VCALENDAR'],
    ['crypto', { coin: 'bitcoin', address: 'bitcoin:bc1qxyz', amount: '0.5', label: 'Tip jar' }, 'bitcoin:bc1qxyz?amount=0.5&label=Tip%20jar'],
    ['crypto', { coin: 'ethereum', address: '0xAbC', amount: '1.25' }, 'ethereum:0xAbC?value=1250000000000000000'],
    ['app', { store: 'apple', app: 'id310633997' }, 'https://apps.apple.com/app/id310633997'],
    ['app', { store: 'apple', app: '310633997' }, 'https://apps.apple.com/app/id310633997'],
    ['app', { store: 'google', app: 'com.whatsapp' }, 'https://play.google.com/store/apps/details?id=com.whatsapp'],
    ['app', { store: 'google', app: 'play.google.com/store/apps/details?id=com.x' }, 'https://play.google.com/store/apps/details?id=com.x'],
    ['app', { store: 'google', app: 'not a package' }, ''],
    ['app', { store: 'apple', app: '12' }, ''],
    ['social', { network: 'instagram', user: '@nasa' }, 'https://instagram.com/nasa'],
    ['social', { network: 'tiktok', user: 'nasa' }, 'https://www.tiktok.com/@nasa'],
    ['social', { network: 'youtube', user: '@NASA' }, 'https://www.youtube.com/@NASA'],
    ['social', { network: 'linkedin', user: 'jane-doe' }, 'https://www.linkedin.com/in/jane-doe'],
    ['social', { network: 'x', user: 'https://x.com/nasa' }, 'https://x.com/nasa'],
    ['social', { network: 'x', user: 'two words' }, ''],
    ['social', { network: 'bluesky', user: '@jay.bsky.social' }, 'https://bsky.app/profile/jay.bsky.social'],
    ['location', { lat: '51.5', lng: '-0.12', format: 'apple' }, 'https://maps.apple.com/?ll=51.5,-0.12&q=51.5,-0.12'],
    ['location', { lat: '91', lng: '0' }, ''],
    ['pay', { user: 'jdoe' }, 'https://paypal.me/jdoe'],
    ['pay', { app: 'paypal', user: 'https://www.paypal.me/jdoe', amount: '12.50', currency: 'EUR' }, 'https://paypal.me/jdoe/12.5EUR'],
    ['pay', { app: 'paypal', user: 'jdoe', amount: '5' }, 'https://paypal.me/jdoe/5'],
    ['pay', { app: 'paypal', user: 'not ok!' }, ''],
    ['pay', { app: 'cashapp', user: '$Jane', amount: '5' }, 'https://cash.app/$Jane/5'],
    ['pay', { app: 'venmo', user: '@jane-d', amount: '5' }, 'https://venmo.com/u/jane-d'],
    ['pay', { app: 'venmo', user: 'https://account.venmo.com/u/jane-d' }, 'https://venmo.com/u/jane-d'],
    ['pay', { app: 'revolut', user: 'jane' }, 'https://revolut.me/jane'],
    ['pay', { app: 'wise', user: 'wise.com/pay/me/janed' }, 'https://wise.com/pay/me/janed'],
    ['pay', { app: 'monzo', user: 'jane', amount: '9.5' }, 'https://monzo.me/jane/9.5'],
    ['pay', { app: 'link', user: 'buy.stripe.com/abc' }, 'https://buy.stripe.com/abc']
  ];
  for (const [type, fields, expected] of cases) assert.equal(P.payload(type, fields), expected, type);
});

test('an empty form builds nothing', () => {
  for (const t of P.TYPES) assert.equal(P.payload(t.id, {}), '', t.id);
});

test('choices are checked against the field options (crafted share links)', () => {
  // these used to throw (an unescaped RegExp) or inject into the payload
  assert.equal(P.payload('crypto', { coin: '(', address: 'abc' }), 'bitcoin:abc');
  assert.equal(P.payload('wifi', { ssid: 'a', enc: 'WPA;S:evil', password: 'p' }), 'WIFI:T:WPA;S:a;P:p;;');
  assert.equal(P.payload('location', { lat: '1', lng: '2', format: 'javascript' }), P.payload('location', { lat: '1', lng: '2' }));
  assert.deepEqual(P.sanitizeFields('wifi', { enc: 'nope', hidden: 'true', ssid: 5, extra: 'x' }), { ssid: '5', enc: 'WPA', hidden: false });
});

test('no content type throws, whatever the fields hold', () => {
  const junk = [null, undefined, '', ' ', '(', '[', '\\', '0', '-1', '1e400', 'NaN', '<script>', '\u0000', 'x'.repeat(5000), 42, true, {}, []];
  for (const t of P.TYPES) {
    for (const v of junk) {
      const f = {};
      t.fields.forEach(fd => { f[fd.id] = v; });
      assert.doesNotThrow(() => { P.payload(t.id, f); P.label(t.id, f); P.fileName(t.id, f); }, `${t.id} with ${String(v).slice(0, 10)}`);
    }
  }
  assert.doesNotThrow(() => P.payload('crypto', null));
});

test('amounts in scientific notation become plain decimals', () => {
  assert.equal(P.payload('crypto', { address: 'x', amount: '1e-3' }), 'bitcoin:x?amount=0.001');
  assert.equal(P.payload('crypto', { coin: 'ethereum', address: '0x1', amount: '1e-3' }), 'ethereum:0x1?value=1000000000000000');
  assert.equal(P.payload('crypto', { address: 'x', amount: '-1' }), 'bitcoin:x');
  assert.equal(P.payload('crypto', { address: 'x', amount: 'abc' }), 'bitcoin:x');
});

test('a timed event ending before it starts has no end', () => {
  const p = P.payload('event', { summary: 'x', start: '2026-12-20T10:00', end: '2026-12-20T09:00' });
  assert.match(p, /DTSTART:/);
  assert.doesNotMatch(p, /DTEND/);
});

test('labels and file names come from each type, never from secrets', () => {
  const wifi = { ssid: 'Home', password: 'hunter2', enc: 'WPA' };
  assert.equal(P.label('wifi', wifi), 'WiFi: Home');
  assert.equal(P.fileName('wifi', wifi), 'wifi-home');
  assert.equal(P.label('url', { url: 'https://www.example.com/menu' }), 'example.com');
  assert.equal(P.fileName('url', { url: 'https://example.com/menu' }), 'url-example-com-menu');
  assert.equal(P.label('vcard', { org: 'Acme' }), 'Acme');
  assert.equal(P.label('text', { text: 'x'.repeat(100) }).length, 40);
  assert.equal(P.fileName('text', {}), 'text');
  for (const t of P.TYPES) assert.match(P.fileName(t.id, {}), /^[a-z0-9-]+$/);
});

test('a bulk line encodes exactly like the single form', () => {
  assert.equal(P.fromLine('phone', '1+2'), P.payload('phone', { number: '1+2' }));
  assert.equal(P.fromLine('phone', '+1 555 123'), 'tel:+1555123');
  assert.equal(P.fromLine('url', 'example.com'), 'https://example.com');
  assert.equal(P.fromLine('email', 'a@b.co'), 'mailto:a@b.co');
  assert.equal(P.fromLine('text', 'hi'), 'hi');
  assert.equal(P.fromLine('wifi', 'x'), '');
  assert.equal(P.looksLike('email', 'menu'), false);
  assert.equal(P.looksLike('url', 'example.com/?q=40.7,-73.9'), true);
});

test('the bulk list only offers types that support bulk', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const select = html.match(/<select id="bulk-kind">([\s\S]*?)<\/select>/)[1];
  const kinds = [...select.matchAll(/value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...kinds].sort(), P.bulkTypes().sort());
});

test('defaults survive sanitising, and field ids are unique per type', () => {
  for (const t of P.TYPES) {
    assert.deepEqual(P.sanitizeFields(t.id, P.defaults(t.id)), P.defaults(t.id), t.id);
    const ids = t.fields.map(f => f.id);
    assert.equal(new Set(ids).size, ids.length, t.id);
  }
});

test('secrets are never kept on the device, but still go into the code', () => {
  const wifi = { ssid: 'Home', password: 'hunter2', enc: 'WPA' };
  assert.deepEqual(P.withoutSecrets('wifi', wifi), { ssid: 'Home', enc: 'WPA', hidden: false });
  assert.equal(P.hasSecrets('wifi', wifi), true);
  assert.equal(P.hasSecrets('wifi', { ssid: 'Home' }), false);
  assert.equal(P.hasSecrets('url', { url: 'x' }), false);
  assert.match(P.payload('wifi', wifi), /P:hunter2;/);
  assert.doesNotMatch(P.payload('wifi', P.withoutSecrets('wifi', wifi)), /hunter2/);
  for (const t of P.TYPES) for (const fd of t.fields) if (fd.secret) assert.equal(t.id + '.' + fd.id, 'wifi.password', 'only the WiFi password is secret');
});

test('store and social links must point at a real store or network', () => {
  assert.equal(P.payload('social', { network: 'instagram', user: 'evil.com/x' }), '');
  assert.equal(P.payload('social', { network: 'instagram', user: 'https://instagram.com.evil.com/nasa' }), '');
  assert.equal(P.payload('social', { network: 'instagram', user: 'javascript://alert(1)' }), '');
  assert.equal(P.payload('social', { network: 'instagram', user: 'https://www.instagram.com/nasa' }), 'https://www.instagram.com/nasa');
  assert.equal(P.payload('social', { network: 'x', user: 'twitter.com/nasa' }), 'https://twitter.com/nasa');
  assert.equal(P.payload('app', { store: 'apple', app: 'https://evil.example/phish' }), '');
  assert.equal(P.payload('app', { store: 'apple', app: 'apps.apple.com/us/app/x/id310633997' }), 'https://apps.apple.com/us/app/x/id310633997');
  assert.equal(P.payload('app', { store: 'google', app: 'https://play.google.com/store/apps/details?id=com.whatsapp' }), 'https://play.google.com/store/apps/details?id=com.whatsapp');
});

test('payment amounts are plain, positive and at most 10 million', () => {
  assert.equal(P.payload('pay', { user: 'johndoe', amount: '1e99' }), 'https://paypal.me/johndoe');
  assert.equal(P.payload('pay', { user: 'johndoe', amount: '2.5e2' }), 'https://paypal.me/johndoe/250');
  assert.equal(P.payload('pay', { user: 'johndoe', amount: '10000000' }), 'https://paypal.me/johndoe/10000000');
});

test('payment links keep a pasted amount and only point at the chosen app', () => {
  assert.equal(P.payload('pay', { user: 'https://paypal.me/johndoe/5' }), 'https://paypal.me/johndoe/5');
  assert.equal(P.payload('pay', { user: 'paypal.me/johndoe/5', amount: '7' }), 'https://paypal.me/johndoe/7');
  assert.equal(P.payload('pay', { app: 'cashapp', user: 'https://cash.app/$jane/7' }), 'https://cash.app/$jane/7');
  assert.equal(P.payload('pay', { app: 'revolut', user: 'evil.com/jane' }), '');
  assert.equal(P.payload('pay', { app: 'paypal', user: 'https://paypal.me.evil.com/jdoe' }), '');
  assert.equal(P.payload('pay', { app: 'link', user: 'javascript:alert(1)' }), '');
  assert.equal(P.payload('pay', { app: 'link', user: 'ftp://x.example/pay' }), '');
});

test('nothing in a content type assumes one country', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'payloads.js'), 'utf8');
  assert.doesNotMatch(src, /upi|INR|₹|rupee/i);
  for (const t of P.TYPES) for (const fd of t.fields) if (fd.type === 'tel') assert.doesNotMatch(fd.placeholder || '', /\d/, t.id + '.' + fd.id);
});

test('old PayPal share links and saved codes open as a Payment', () => {
  const u = P.upgrade('paypal', { user: 'jdoe', amount: '5', currency: 'EUR' });
  assert.equal(u.type, 'pay');
  assert.equal(P.payload(u.type, u.fields), 'https://paypal.me/jdoe/5EUR');
  assert.deepEqual(P.upgrade('url', { url: 'x' }), { type: 'url', fields: { url: 'x' } });
  assert.doesNotThrow(() => P.upgrade('paypal', null));
});

test('fields saved by older versions are upgraded', () => {
  const u = P.upgradeSaved({ paypal: { user: 'jdoe' }, url: { url: 'https://example.com' }, upi: { vpa: 'x@y' }, text: { text: 'hi' } });
  assert.deepEqual(u, { pay: { app: 'paypal', user: 'jdoe', amount: undefined, currency: undefined }, url: {}, text: { text: 'hi' } });
  assert.deepEqual(P.upgradeSaved({ url: { url: 'https://example.com/menu' } }), { url: { url: 'https://example.com/menu' } });
  assert.equal(P.upgradeSaved({ paypal: { user: 'old' }, pay: { app: 'venmo', user: 'new' } }).pay.user, 'new', 'a saved Payment wins');
  assert.deepEqual(P.upgradeSaved(null), {});
});

test('every content type has an icon and a tile color', () => {
  for (const t of P.TYPES) { assert.ok(t.icon, t.id); assert.match(t.tint, /^#[0-9a-f]{6}$/, t.id); }
});

test('a field can show only when another field has certain values', () => {
  const amountField = P.byId('pay').fields.find(f => f.id === 'amount');
  assert.equal(P.visible(amountField, { app: 'paypal' }), true);
  assert.equal(P.visible(amountField, { app: 'venmo' }), false);
  assert.equal(P.visible(P.byId('url').fields[0], {}), true);
});
