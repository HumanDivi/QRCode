/*
 * The Output size module: how big a downloaded code is, with no DOM.
 *
 * An output size is plain JSON. In "px" mode the person types the image width in pixels.
 * In "print" mode they give a printed width in cm or inches plus a DPI, and the pixel width
 * follows from those. QR codes are square, so one number sets the width; a frame label
 * makes the image taller, never wider.
 *
 * Every function returns a new value and never changes its input.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QROutput = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CM_PER_IN = 2.54;
  var LIMITS = {
    px: { min: 64, max: 6000, dflt: 1024 },
    size: { cm: { min: 0.5, max: 100, dflt: 5 }, in: { min: 0.2, max: 40, dflt: 2 } },
    dpi: [72, 150, 300, 600],
    dpiDflt: 300
  };
  var PRESETS = {
    px: [512, 1024, 2048, 4096],
    cm: [2, 3, 5, 10, 20],
    in: [1, 1.5, 2, 4, 8]
  };
  // A module (one QR square) should print at least this wide for phones to read it easily.
  var MIN_MODULE_MM = 0.5;

  function clamp(v, lim) { return Math.min(lim.max, Math.max(lim.min, v)); }
  function round(v, places) { var k = Math.pow(10, places); return Math.round(v * k) / k; }

  function defaults() {
    return { mode: 'px', px: LIMITS.px.dflt, unit: 'cm', size: LIMITS.size.cm.dflt, dpi: LIMITS.dpiDflt };
  }

  // Anything (autosave, an old saved number of pixels, junk) -> a valid output size.
  function sanitize(raw) {
    var o = defaults();
    if (typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '')) raw = { px: raw };
    if (!raw || typeof raw !== 'object') return o;
    o.mode = raw.mode === 'print' ? 'print' : 'px';
    var px = Math.round(+raw.px);
    if (isFinite(px) && px > 0) o.px = clamp(px, LIMITS.px);
    o.unit = raw.unit === 'in' ? 'in' : 'cm';
    var size = +raw.size;
    o.size = isFinite(size) && size > 0 ? round(clamp(size, LIMITS.size[o.unit]), 2) : LIMITS.size[o.unit].dflt;
    o.dpi = LIMITS.dpi.indexOf(+raw.dpi) >= 0 ? +raw.dpi : LIMITS.dpiDflt;
    return o;
  }

  function update(o, patch) {
    var prev = sanitize(o), next = sanitize(o);
    patch = patch || {};
    Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
    // switching units keeps the same physical width
    if (patch.unit && patch.size == null && patch.unit !== prev.unit) {
      next.size = patch.unit === 'in' ? round(prev.size / CM_PER_IN, 2) : round(prev.size * CM_PER_IN, 1);
    }
    return sanitize(next);
  }

  function wantedPixels(o) {
    o = sanitize(o);
    if (o.mode === 'px') return o.px;
    return Math.round(inches(o) * o.dpi);
  }

  // The image width in pixels.
  function pixels(o) { return clamp(wantedPixels(o), LIMITS.px); }

  // True when a print size at this DPI needs more (or fewer) pixels than we can make.
  function clamped(o) { return wantedPixels(o) !== pixels(o); }

  // Printed width in inches: exact in print mode; in px mode, the width at the chosen DPI.
  function inches(o) {
    o = sanitize(o);
    if (o.mode === 'px') return o.px / o.dpi;
    return o.unit === 'in' ? o.size : o.size / CM_PER_IN;
  }

  function fmt(v) { return String(round(v, v < 10 ? 2 : 1)); }

  // "1024 × 1229 px" or "591 × 591 px · 5 × 5 cm at 300 DPI". heightRatio = image height / width.
  function describe(o, heightRatio) {
    o = sanitize(o);
    var r = heightRatio > 0 ? heightRatio : 1;
    var w = pixels(o), h = Math.round(w * r);
    var s = w + ' × ' + h + ' px';
    if (o.mode === 'print') {
      var pw = o.unit === 'in' ? inches(o) : inches(o) * CM_PER_IN;
      s += ' · ' + fmt(pw) + ' × ' + fmt(pw * r) + ' ' + o.unit + ' at ' + o.dpi + ' DPI';
    }
    return s;
  }

  // The smallest printed width (in the output's unit) that keeps modules readable.
  function minPrintWidth(o, modulesAcross) {
    o = sanitize(o);
    var cm = Math.max(2, modulesAcross * MIN_MODULE_MM / 10);
    return o.unit === 'in' ? round(cm / CM_PER_IN, 2) : round(cm, 1);
  }
  function tooSmallToPrint(o, modulesAcross) {
    o = sanitize(o);
    if (o.mode !== 'print') return false;
    return o.size + 1e-9 < minPrintWidth(o, modulesAcross);
  }

  // Physical width/height attributes for an SVG in print mode, so design apps import it at size.
  function svgSize(o, heightRatio) {
    o = sanitize(o);
    if (o.mode !== 'print') return null;
    var r = heightRatio > 0 ? heightRatio : 1;
    var w = o.unit === 'in' ? inches(o) : inches(o) * CM_PER_IN;
    return { width: round(w, 3) + o.unit, height: round(w * r, 3) + o.unit };
  }

  return {
    LIMITS: LIMITS,
    PRESETS: PRESETS,
    defaults: defaults,
    sanitize: sanitize,
    update: update,
    pixels: pixels,
    clamped: clamped,
    inches: inches,
    describe: describe,
    minPrintWidth: minPrintWidth,
    tooSmallToPrint: tooSmallToPrint,
    svgSize: svgSize
  };
});
