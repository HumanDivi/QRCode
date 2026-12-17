/*
 * The Design module: everything about how a QR code looks, with no DOM.
 *
 * A design is plain JSON (colors, shapes, logo choice, frame, error correction, quiet zone).
 * Every function here returns a new, valid design and never changes the one passed in,
 * so the app can rely on one invariant: the design it holds is always valid.
 *
 * The logo *image* is not part of a design. A design only names the logo (a built-in icon
 * or an uploaded data URL); the loaded image and its aspect ratio are passed to
 * renderOptions() by whoever loaded it.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QRDesign = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- limits and catalogue ---------- */
  var LIMITS = {
    margin: { min: 0, max: 20, dflt: 4 },        // quiet zone, in % of the code's width on each side (never under 1 dot)
    logoSize: { min: 0.1, max: 0.32, dflt: 0.22 }, // logo width as a share of the code
    angle: { min: 0, max: 360, dflt: 45 },        // linear gradient angle, degrees
    frameText: 40                                 // characters
  };

  // [id, label] pairs, in the order the UI shows them. Every id has a shape in render.js.
  var CATALOGUE = {
    dotStyles: [['square', 'Square'], ['rounded', 'Rounded'], ['dots', 'Dots'], ['classy', 'Classy'], ['small', 'Tiny'], ['lines', 'Lines'], ['diamond', 'Diamond']],
    eyeFrames: [['square', 'Square'], ['soft', 'Soft'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['leaf', 'Leaf']],
    eyeBalls: [['square', 'Square'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['leaf', 'Leaf']],
    frames: [['none', 'No frame'], ['bottom', 'Label below'], ['top', 'Label above'], ['outline', 'Outline'], ['pill', 'Button']],
    logoIcons: ['link', 'wifi', 'pin', 'mail', 'phone', 'chat', 'calendar', 'user', 'heart', 'star', 'play', 'camera'],
    ecLevels: ['L', 'M', 'Q', 'H'],
    // what happens to the dots behind a logo: kept, cleared around the logo's own outline, or cleared
    // in a white box. Each has a label and a one-line description of how it looks.
    logoClear: [
      ['none', 'Show dots', 'Your logo sits right on the dots. Only bold logos stay easy to read.'],
      ['shape', 'Hug logo', 'Dots stop just short of your logo, so they show through its see-through parts.'],
      ['box', 'White box', 'Your logo sits in a clear white box.']
    ]
  };

  var PRESETS = [
    { name: 'Classic black', fg: '#111827' },
    { name: 'Indigo', fg: '#4f46e5' },
    { name: 'Ocean', fg: '#0284c7', c2: '#1e3a8a' },
    { name: 'Sunset', fg: '#ea580c', c2: '#be185d' },
    { name: 'Forest', fg: '#047857', c2: '#14532d' },
    { name: 'Grape', fg: '#7c3aed', c2: '#3b0764' },
    { name: 'Cherry', fg: '#be123c' },
    { name: 'Coffee', fg: '#78350f', bg: '#fffbeb' },
    { name: 'Teal', fg: '#0f766e', c2: '#0e7490' },
    { name: 'Night', fg: '#0f172a', c2: '#334155' }
  ];

  var TEMPLATES = [
    { name: 'Classic', d: {} },
    { name: 'Rounded', d: { fg: '#4f46e5', dotStyle: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded' } },
    { name: 'Dots', d: { fg: '#0284c7', gradient: { on: true, type: 'linear', c2: '#1e3a8a', angle: 135 }, dotStyle: 'dots', eyeFrame: 'circle', eyeBall: 'circle' } },
    { name: 'Scan me', d: { fg: '#ea580c', gradient: { on: true, type: 'linear', c2: '#be185d', angle: 45 }, dotStyle: 'classy', eyeFrame: 'leaf', eyeBall: 'leaf', frame: { style: 'bottom', color: '#be185d', textColor: '#ffffff' } } },
    { name: 'Forest', d: { fg: '#047857', dotStyle: 'rounded', eyeFrame: 'soft', eyeBall: 'rounded', frame: { style: 'pill', color: '#047857', textColor: '#ffffff' } } },
    { name: 'Elegant', d: { fg: '#111827', dotStyle: 'small', eyeFrame: 'soft', eyeBall: 'square', eyeColor: { custom: true, frame: '#b45309', ball: '#111827' }, frame: { style: 'outline', color: '#b45309' } } },
    { name: 'Grape', d: { fg: '#7c3aed', gradient: { on: true, type: 'radial', c2: '#3b0764', angle: 0 }, dotStyle: 'dots', eyeFrame: 'rounded', eyeBall: 'circle', frame: { style: 'top', color: '#3b0764', textColor: '#ffffff' } } },
    { name: 'Lines', d: { fg: '#0f172a', dotStyle: 'lines', eyeFrame: 'rounded', eyeBall: 'circle' } }
  ];

  /* ---------- helpers ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function merge(base, patch) {
    Object.keys(patch).forEach(function (k) {
      if (isObj(patch[k])) {
        if (!isObj(base[k])) base[k] = {};
        merge(base[k], patch[k]);
      } else base[k] = patch[k];
    });
    return base;
  }
  function color(v, dflt) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : dflt; }
  function oneOf(v, ids, dflt) { return ids.indexOf(v) >= 0 ? v : dflt; }
  function idsOf(pairs) { return pairs.map(function (p) { return p[0]; }); }
  function bool(v, dflt) { return typeof v === 'boolean' ? v : dflt; }
  function num(v, lim) {
    v = typeof v === 'number' || typeof v === 'string' ? +v : NaN;
    return isFinite(v) ? Math.min(lim.max, Math.max(lim.min, v)) : lim.dflt;
  }
  function byName(list, name) {
    for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i];
    return null;
  }

  /* ---------- the design ---------- */
  function defaults() {
    return {
      fg: '#111827', bg: '#ffffff', transparent: false,
      gradient: { on: false, type: 'linear', c2: '#4f46e5', angle: LIMITS.angle.dflt },
      eyeColor: { custom: false, frame: '#4f46e5', ball: '#111827' },
      dotStyle: 'square', eyeFrame: 'square', eyeBall: 'square',
      logo: { kind: null, icon: null, src: null, size: LIMITS.logoSize.dflt, clear: 'shape', removeBg: false, backdrop: false },
      frame: { style: 'none', text: 'SCAN ME', color: '#111827', textColor: '#ffffff' },
      ec: 'M', margin: LIMITS.margin.dflt
    };
  }

  // Any input (share link, autosave, history, a half-built object) -> a valid design.
  function sanitize(raw) {
    var d = defaults();
    if (!isObj(raw)) return d;
    var g = isObj(raw.gradient) ? raw.gradient : {}, e = isObj(raw.eyeColor) ? raw.eyeColor : {};
    var l = isObj(raw.logo) ? raw.logo : {}, fr = isObj(raw.frame) ? raw.frame : {};
    d.fg = color(raw.fg, d.fg);
    d.bg = color(raw.bg, d.bg);
    d.transparent = bool(raw.transparent, false);
    d.gradient = { on: bool(g.on, false), type: g.type === 'radial' ? 'radial' : 'linear', c2: color(g.c2, d.gradient.c2), angle: num(g.angle, LIMITS.angle) };
    d.eyeColor = { custom: bool(e.custom, false), frame: color(e.frame, d.eyeColor.frame), ball: color(e.ball, d.eyeColor.ball) };
    d.dotStyle = oneOf(raw.dotStyle, idsOf(CATALOGUE.dotStyles), 'square');
    d.eyeFrame = oneOf(raw.eyeFrame, idsOf(CATALOGUE.eyeFrames), 'square');
    d.eyeBall = oneOf(raw.eyeBall, idsOf(CATALOGUE.eyeBalls), 'square');
    d.logo.size = num(l.size, LIMITS.logoSize);
    // older designs saved clear as true / false. true was the old default, so it becomes today's default.
    d.logo.clear = l.clear === true ? 'shape' : l.clear === false ? 'none' : oneOf(l.clear, idsOf(CATALOGUE.logoClear), d.logo.clear);
    d.logo.removeBg = bool(l.removeBg, false);
    d.logo.backdrop = bool(l.backdrop, false);
    if (l.kind === 'icon' && CATALOGUE.logoIcons.indexOf(l.icon) >= 0) { d.logo.kind = 'icon'; d.logo.icon = l.icon; }
    if (l.kind === 'upload' && typeof l.src === 'string' && /^data:image\/[a-z0-9.+-]+[;,]/i.test(l.src)) { d.logo.kind = 'upload'; d.logo.src = l.src; }
    if (d.logo.kind !== 'upload') d.logo.removeBg = false; // only an uploaded picture has a background to remove
    d.frame = {
      style: oneOf(fr.style, idsOf(CATALOGUE.frames), 'none'),
      text: typeof fr.text === 'string' ? fr.text.slice(0, LIMITS.frameText) : 'SCAN ME',
      color: color(fr.color, d.frame.color),
      textColor: color(fr.textColor, d.frame.textColor)
    };
    d.ec = oneOf(raw.ec, CATALOGUE.ecLevels, 'M');
    d.margin = Math.round(num(raw.margin, LIMITS.margin));
    return d;
  }

  // Edit any part of a design, e.g. update(d, { gradient: { angle: 90 } }).
  // Values outside the limits are clamped; unknown values fall back to defaults.
  function update(design, patch) {
    return sanitize(merge(clone(design), isObj(patch) ? clone(patch) : {}));
  }

  // A design saved on this device, by the app version `version` (missing before version 2).
  // Before version 4 the margin was counted in dots, with a default of 4, then 2, then 1, which
  // almost nobody changed; those become today's default. Any other number of dots becomes about
  // the same share of the image. Share links are left alone: they are a design someone chose to send.
  var SAVE_VERSION = 4;
  function upgradeSaved(raw, version) {
    var d = sanitize(raw);
    if (!(version >= 4) && raw && typeof raw.margin === 'number') {
      var dots = Math.round(raw.margin);
      var oldDefault = dots === 1 || (!(version >= 3) && dots === 2) || (!(version >= 2) && dots === 4);
      d.margin = oldDefault ? LIMITS.margin.dflt : Math.min(LIMITS.margin.max, Math.max(0, Math.round(dots * 3.5)));
    }
    return d;
  }

  /* ---------- named changes ---------- */
  // A one-click style. Keeps the person's logo, frame text, error correction and quiet zone.
  function withTemplate(design, name) {
    var t = byName(TEMPLATES, name);
    if (!t) return sanitize(design);
    var next = merge(defaults(), clone(t.d));
    var cur = sanitize(design);
    next.logo = cur.logo;
    next.frame.text = cur.frame.text || 'SCAN ME';
    next.ec = cur.ec;
    next.margin = cur.margin;
    return sanitize(next);
  }

  // A color preset. Sets code and background colors, turns the gradient on for two-color
  // presets, drops custom corner colors, and recolors an existing frame to match.
  function withPreset(design, name) {
    var p = byName(PRESETS, name), d = sanitize(design);
    if (!p) return d;
    d.fg = p.fg;
    d.bg = p.bg || '#ffffff';
    d.gradient.on = !!p.c2;
    if (p.c2) d.gradient.c2 = p.c2;
    d.eyeColor.custom = false;
    if (d.frame.style !== 'none') d.frame.color = p.c2 || p.fg;
    return sanitize(d);
  }

  // Picking a frame label turns on a frame if there was none.
  function withFrameText(design, text) {
    var d = sanitize(design);
    d.frame.text = text;
    if (d.frame.style === 'none') d.frame.style = 'bottom';
    return sanitize(d);
  }

  // logo: { icon: 'wifi' } | { src: 'data:image/...', removeBg: true } | null to remove. Size and
  // the other options are kept. removeBg (uploads only) says whether to make the image's solid
  // background transparent; whoever loads the image decides that from its pixels.
  // logo is { icon } or { src, removeBg, seeThrough } or null. seeThrough says the picture has a
  // transparent background (its own, or removed): a white box would hide that, so it hugs the logo instead.
  function withLogo(design, logo) {
    var d = sanitize(design);
    d.logo.kind = null; d.logo.icon = null; d.logo.src = null; d.logo.removeBg = false;
    if (logo && logo.icon) { d.logo.kind = 'icon'; d.logo.icon = logo.icon; }
    else if (logo && logo.src) {
      d.logo.kind = 'upload'; d.logo.src = logo.src; d.logo.removeBg = logo.removeBg === true;
      if (logo.seeThrough === true || d.logo.removeBg) d = hugLogo(d);
    }
    return sanitize(d);
  }
  // Turn removing the uploaded logo's background on or off. Turning it on also stops a white box
  // from hiding the background that was just removed.
  function withLogoBackgroundRemoved(design, on) {
    var d = update(design, { logo: { removeBg: on === true } });
    return d.logo.removeBg ? hugLogo(d) : d;
  }
  function hugLogo(d) {
    if (d.logo.clear === 'box') d.logo.clear = 'shape';
    return d;
  }

  /* ---------- derived values ---------- */
  function hasLogo(design) {
    var l = sanitize(design).logo;
    return l.kind !== null;
  }

  // A logo hides part of the code, so it always gets the highest error correction.
  function effectiveEc(design) {
    return hasLogo(design) ? 'H' : sanitize(design).ec;
  }

  // The thinnest margin that always scans, in dots: 1, or 2 for frames with a colored border
  // right around the code, where a 1-dot gap can look like an extra ring to a scanner. A margin
  // of 0 is the person's explicit choice, except where the frame needs its 2.
  var FRAME_MIN_MARGIN = { bottom: 2, top: 2, outline: 2 };
  function minMargin(design) {
    var d = sanitize(design);
    return Math.max(d.margin > 0 ? 1 : 0, FRAME_MIN_MARGIN[d.frame.style] || 0);
  }

  // Built-in icons are drawn in the corner color when corners have their own color.
  function iconColor(design) {
    var d = sanitize(design);
    return d.eyeColor.custom ? d.eyeColor.frame : d.fg;
  }

  // What goes into a share link: uploaded images stay on this device, the logo size is kept.
  function portable(design) {
    var d = sanitize(design);
    if (d.logo.kind === 'upload') d = withLogo(d, null);
    return d;
  }

  // Options for QRRender.toSVG / toCanvas. image is the loaded logo or null:
  // { src, aspect, mask } where mask (optional) is the logo's outline as { w, h, on: [0|1...] },
  // used when clearing dots to follow the logo.
  function renderOptions(design, image) {
    var o = sanitize(design);
    // the renderer gets the margin as a share of the image, with its minimum in dots
    o.border = o.margin / 100;
    o.minMargin = minMargin(o);
    delete o.margin;
    if (o.logo.kind && image && image.src) {
      o.logo.src = image.src;
      o.logo.aspect = image.aspect > 0 ? image.aspect : 1;
      o.logo.mask = o.logo.clear === 'shape' && image.mask ? image.mask : null;
    } else o.logo = null;
    return o;
  }

  return {
    LIMITS: LIMITS,
    CATALOGUE: CATALOGUE,
    PRESETS: PRESETS,
    TEMPLATES: TEMPLATES,
    defaults: defaults,
    sanitize: sanitize,
    update: update,
    withTemplate: withTemplate,
    withPreset: withPreset,
    withFrameText: withFrameText,
    withLogo: withLogo,
    SAVE_VERSION: SAVE_VERSION,
    upgradeSaved: upgradeSaved,
    withLogoBackgroundRemoved: withLogoBackgroundRemoved,
    hasLogo: hasLogo,
    effectiveEc: effectiveEc,
    minMargin: minMargin,
    iconColor: iconColor,
    portable: portable,
    renderOptions: renderOptions
  };
});
