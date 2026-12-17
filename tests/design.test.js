// Tests for the Design module (js/design.js). Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/design.js');

const ids = pairs => pairs.map(p => p[0]);

test('defaults are already valid', () => {
  assert.deepEqual(D.sanitize(D.defaults()), D.defaults());
});

test('sanitize turns anything into a valid design', () => {
  for (const raw of [null, undefined, 42, 'x', [], { gradient: 'no', logo: [], frame: 7 }]) {
    assert.deepEqual(D.sanitize(raw), D.defaults());
  }
  const d = D.sanitize({
    fg: 'red', bg: '#ABCDEF', dotStyle: 'star', eyeFrame: 'diamond', eyeBall: 'diamond',
    gradient: { on: 'yes', type: 'conic', angle: 9999 },
    logo: { kind: 'upload', src: 'javascript:alert(1)', size: 5 },
    frame: { style: 'cloud', text: 'x'.repeat(100) },
    ec: 'Z', margin: -3
  });
  assert.equal(d.fg, D.defaults().fg);
  assert.equal(d.bg, '#abcdef');
  assert.equal(d.dotStyle, 'square');
  assert.equal(d.eyeFrame, 'square');
  assert.equal(d.eyeBall, 'square');
  assert.deepEqual(d.gradient, { on: false, type: 'linear', c2: D.defaults().gradient.c2, angle: D.LIMITS.angle.max });
  assert.equal(d.logo.kind, null);
  assert.equal(d.logo.src, null);
  assert.equal(d.logo.size, D.LIMITS.logoSize.max);
  assert.equal(d.frame.style, 'none');
  assert.equal(d.frame.text.length, D.LIMITS.frameText);
  assert.equal(d.ec, 'M');
  assert.equal(d.margin, D.LIMITS.margin.min);
});

test('sanitize drops runtime data that older versions saved', () => {
  const d = D.sanitize({ logo: { kind: 'icon', icon: 'wifi', aspect: 3, src: 'data:image/png;base64,AA' } });
  assert.equal('aspect' in d.logo, false);
  assert.equal(d.logo.src, null); // icons have no stored image
});

test('update edits one part, clamps it, and never changes its input', () => {
  const before = D.defaults();
  const snapshot = JSON.stringify(before);
  const d = D.update(before, { logo: { size: 0.9 }, gradient: { angle: 90 } });
  assert.equal(d.logo.size, D.LIMITS.logoSize.max);
  assert.equal(d.gradient.angle, 90);
  assert.equal(d.gradient.c2, before.gradient.c2);
  assert.equal(JSON.stringify(before), snapshot);
  assert.equal(D.update(before, { margin: 7.6 }).margin, 8);
});

test('every template sets exactly what it declares', () => {
  function leaves(o, path, out) {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (v && typeof v === 'object') leaves(v, path.concat(k), out);
      else out.push([path.concat(k), v]);
    }
    return out;
  }
  for (const t of D.TEMPLATES) {
    const d = D.withTemplate(D.defaults(), t.name);
    for (const [path, v] of leaves(t.d, [], [])) {
      assert.equal(path.reduce((o, k) => o[k], d), v, `${t.name}: ${path.join('.')}`);
    }
  }
});

test('a template keeps the logo, frame text, error correction and quiet zone', () => {
  let d = D.withLogo(D.defaults(), { icon: 'heart' });
  d = D.update(d, { frame: { text: 'MENU' }, ec: 'Q', margin: 2, dotStyle: 'dots' });
  const t = D.withTemplate(d, 'Scan me');
  assert.equal(t.logo.icon, 'heart');
  assert.equal(t.frame.text, 'MENU');
  assert.equal(t.frame.style, 'bottom');
  assert.equal(t.ec, 'Q');
  assert.equal(t.margin, 2);
  assert.equal(t.dotStyle, 'classy');
  assert.deepEqual(D.withTemplate(d, 'No such template'), d);
});

test('presets set colors and only recolor a frame that is on', () => {
  for (const p of D.PRESETS) {
    const d = D.withPreset(D.update(D.defaults(), { eyeColor: { custom: true } }), p.name);
    assert.equal(d.fg, p.fg);
    assert.equal(d.bg, p.bg || '#ffffff');
    assert.equal(d.gradient.on, !!p.c2);
    assert.equal(d.eyeColor.custom, false);
    assert.equal(d.frame.color, D.defaults().frame.color);
  }
  const framed = D.withPreset(D.update(D.defaults(), { frame: { style: 'pill' } }), 'Ocean');
  assert.equal(framed.frame.color, '#1e3a8a');
});

test('choosing a frame label turns a frame on', () => {
  assert.equal(D.withFrameText(D.defaults(), 'MENU').frame.style, 'bottom');
  const top = D.update(D.defaults(), { frame: { style: 'top' } });
  assert.equal(D.withFrameText(top, 'MENU').frame.style, 'top');
});

test('logos: icon, upload, remove, and error correction goes to High', () => {
  const icon = D.withLogo(D.defaults(), { icon: 'wifi' });
  assert.deepEqual([icon.logo.kind, icon.logo.icon, icon.logo.src], ['icon', 'wifi', null]);
  assert.equal(D.hasLogo(icon), true);
  assert.equal(D.effectiveEc(icon), 'H');
  assert.equal(D.withLogo(D.defaults(), { icon: 'not-an-icon' }).logo.kind, null);

  const up = D.withLogo(D.update(icon, { logo: { size: 0.3 } }), { src: 'data:image/png;base64,AAAA' });
  assert.deepEqual([up.logo.kind, up.logo.icon, up.logo.size], ['upload', null, 0.3]);

  const none = D.withLogo(up, null);
  assert.equal(D.hasLogo(none), false);
  assert.equal(D.effectiveEc(none), 'M');
  assert.equal(none.logo.size, 0.3);
});

test('portable designs leave uploaded images on the device', () => {
  const up = D.withLogo(D.update(D.defaults(), { logo: { size: 0.3 } }), { src: 'data:image/png;base64,AAAA' });
  const p = D.portable(up);
  assert.equal(p.logo.kind, null);
  assert.equal(p.logo.src, null);
  assert.equal(p.logo.size, 0.3);
  const icon = D.withLogo(D.defaults(), { icon: 'star' });
  assert.deepEqual(D.portable(icon), icon);
});

test('icons follow the corner color when corners have their own color', () => {
  assert.equal(D.iconColor(D.defaults()), D.defaults().fg);
  assert.equal(D.iconColor(D.update(D.defaults(), { eyeColor: { custom: true, frame: '#123456' } })), '#123456');
});

test('render options take the logo image and its aspect from the loaded image', () => {
  const icon = D.withLogo(D.defaults(), { icon: 'wifi' });
  assert.equal(D.renderOptions(icon, null).logo, null);
  assert.equal(D.renderOptions(D.defaults(), { src: 'data:x', aspect: 2 }).logo, null);
  const o = D.renderOptions(D.withLogo(D.defaults(), { src: 'data:image/png;base64,AAAA' }), { src: 'data:image/png;base64,AAAA', aspect: 2.5 });
  assert.equal(o.logo.src, 'data:image/png;base64,AAAA');
  assert.equal(o.logo.aspect, 2.5);
});

test('the catalogue only lists valid ids', () => {
  for (const key of ['dotStyles', 'eyeFrames', 'eyeBalls', 'frames']) {
    const list = ids(D.CATALOGUE[key]);
    assert.equal(new Set(list).size, list.length, key + ' has duplicates');
  }
});

test('clearing behind a logo: old true/false designs still load, and removeBg is only for uploads', () => {
  assert.equal(D.defaults().logo.clear, 'shape');
  assert.equal(D.sanitize({ logo: { clear: true } }).logo.clear, 'shape');
  assert.equal(D.sanitize({ logo: { clear: false } }).logo.clear, 'none');
  assert.equal(D.sanitize({ logo: { clear: 'sideways' } }).logo.clear, 'shape');
  assert.deepEqual(D.CATALOGUE.logoClear.map(c => c[0]), ['none', 'shape', 'box']);
  D.CATALOGUE.logoClear.forEach(c => assert.ok(c[1] && c[2], c[0] + ' has a label and a description'));
  const up = D.withLogo(D.defaults(), { src: 'data:image/png;base64,AAAA', removeBg: true });
  assert.equal(up.logo.removeBg, true);
  assert.equal(D.withLogo(up, { icon: 'wifi' }).logo.removeBg, false);
  assert.equal(D.update(D.withLogo(D.defaults(), { icon: 'wifi' }), { logo: { removeBg: true } }).logo.removeBg, false);
  assert.equal(D.sanitize({ logo: { removeBg: true } }).logo.removeBg, false);
  const mask = { w: 1, h: 1, on: [1] };
  assert.equal(D.renderOptions(up, { src: 'data:x', aspect: 1, mask }).logo.mask, mask);
  assert.equal(D.renderOptions(D.update(up, { logo: { clear: 'box' } }), { src: 'data:x', aspect: 1, mask }).logo.mask, null);
});

test('a see-through logo never sits in a white box unless the person picks one afterwards', () => {
  const boxed = D.update(D.defaults(), { logo: { clear: 'box' } });
  const src = 'data:image/png;base64,AAAA';
  assert.equal(D.withLogo(boxed, { src }).logo.clear, 'box', 'an opaque upload keeps the box');
  assert.equal(D.withLogo(boxed, { src, seeThrough: true }).logo.clear, 'shape', 'a transparent upload hugs');
  assert.equal(D.withLogo(boxed, { src, removeBg: true }).logo.clear, 'shape', 'an upload with its background removed hugs');
  assert.equal(D.withLogo(D.update(D.defaults(), { logo: { clear: 'none' } }), { src, seeThrough: true }).logo.clear, 'none', 'showing dots is kept');
  const opaque = D.withLogo(boxed, { src });
  const removed = D.withLogoBackgroundRemoved(opaque, true);
  assert.equal(removed.logo.removeBg, true);
  assert.equal(removed.logo.clear, 'shape');
  const back = D.withLogoBackgroundRemoved(D.update(removed, { logo: { clear: 'box' } }), false);
  assert.equal(back.logo.removeBg, false);
  assert.equal(back.logo.clear, 'box', 'turning removal off leaves the choice alone');
  assert.equal(D.withLogoBackgroundRemoved(D.withLogo(boxed, { icon: 'wifi' }), true).logo.removeBg, false, 'icons have no background to remove');
});

test('the margin is a share of the image; margins saved in dots are converted once', () => {
  assert.equal(D.defaults().margin, 4);
  assert.equal(D.SAVE_VERSION, 4);
  // old defaults (4, then 2, then 1 dot) become today's default
  assert.equal(D.upgradeSaved({ margin: 4 }).margin, 4);
  assert.equal(D.upgradeSaved({ margin: 2 }, 2).margin, 4);
  assert.equal(D.upgradeSaved({ margin: 1 }, 3).margin, 4);
  // a number of dots someone chose becomes about the same share of the image
  assert.equal(D.upgradeSaved({ margin: 4 }, 2).margin, 14);
  assert.equal(D.upgradeSaved({ margin: 3 }, 3).margin, 11);
  assert.equal(D.upgradeSaved({ margin: 10 }, 3).margin, 20);
  assert.equal(D.upgradeSaved({ margin: 0 }, 3).margin, 0);
  // saved by this version: kept as it is
  assert.equal(D.upgradeSaved({ margin: 1 }, 4).margin, 1);
  assert.equal(D.sanitize({ margin: 4 }).margin, 4, 'share links keep what was sent');
  assert.equal(D.upgradeSaved(null).margin, 4);
});

test('the margin never gets thinner than 1 dot, or 2 for frames with a border around the code', () => {
  const d = D.defaults();
  assert.equal(D.minMargin(d), 1);
  assert.equal(D.minMargin(D.update(d, { margin: 0 })), 0, 'no margin is allowed when asked for');
  for (const style of ['bottom', 'top', 'outline']) {
    const f = D.update(d, { frame: { style } });
    assert.equal(D.minMargin(f), 2, style);
    assert.equal(D.minMargin(D.update(f, { margin: 0 })), 2, style + ' needs its 2 even at 0');
    const o = D.renderOptions(f, null);
    assert.equal(o.minMargin, 2); assert.equal(o.border, 0.04);
  }
  assert.equal(D.minMargin(D.update(d, { frame: { style: 'pill' } })), 1);
});
