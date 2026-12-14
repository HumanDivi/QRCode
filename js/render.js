/*
 * Styled QR rendering. One geometry model drives two outputs:
 *  - SVG markup (vector download, crisp at any size)
 *  - Canvas (preview, PNG / JPG / PDF, self-scan check)
 * Shapes are SVG path strings; Canvas draws them with Path2D so both match exactly.
 */
(function (global) {
  'use strict';

  /* global qrcode */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  // defaults and limits come from the Design module, so they can't drift from the controls
  var LIMITS = global.QRDesign.LIMITS;

  var FONT = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  function f(n) { return Math.round(n * 100) / 100; }

  /* ---------- QR matrix ---------- */
  function buildMatrix(text, ec) {
    var qr = qrcode(0, ec || 'M');
    qr.addData(text, 'Byte');
    qr.make();
    var n = qr.getModuleCount();
    var m = [];
    for (var r = 0; r < n; r++) {
      var row = [];
      for (var c = 0; c < n; c++) row.push(qr.isDark(r, c));
      m.push(row);
    }
    return { matrix: m, n: n, version: (n - 17) / 4, ec: ec || 'M' };
  }

  function inFinder(r, c, n) {
    return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  }

  /* ---------- path helpers ---------- */
  // rectangle with per-corner radii [tl, tr, br, bl]
  function rectPath(x, y, w, h, rad) {
    var tl = rad ? rad[0] : 0, tr = rad ? rad[1] : 0, br = rad ? rad[2] : 0, bl = rad ? rad[3] : 0;
    var d = 'M' + f(x + tl) + ' ' + f(y);
    d += 'H' + f(x + w - tr);
    if (tr) d += 'A' + f(tr) + ' ' + f(tr) + ' 0 0 1 ' + f(x + w) + ' ' + f(y + tr);
    d += 'V' + f(y + h - br);
    if (br) d += 'A' + f(br) + ' ' + f(br) + ' 0 0 1 ' + f(x + w - br) + ' ' + f(y + h);
    d += 'H' + f(x + bl);
    if (bl) d += 'A' + f(bl) + ' ' + f(bl) + ' 0 0 1 ' + f(x) + ' ' + f(y + h - bl);
    d += 'V' + f(y + tl);
    if (tl) d += 'A' + f(tl) + ' ' + f(tl) + ' 0 0 1 ' + f(x + tl) + ' ' + f(y);
    return d + 'Z';
  }
  function circlePath(cx, cy, r) {
    return 'M' + f(cx - r) + ' ' + f(cy) +
      'a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(2 * r) + ' 0' +
      'a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(-2 * r) + ' 0Z';
  }
  function diamondPath(x, y, s) {
    var h = s / 2;
    return 'M' + f(x + h) + ' ' + f(y) + 'L' + f(x + s) + ' ' + f(y + h) +
      'L' + f(x + h) + ' ' + f(y + s) + 'L' + f(x) + ' ' + f(y + h) + 'Z';
  }

  /* ---------- module (dot) shapes ---------- */
  function dotPath(style, x, y, s, nb) {
    // nb = neighbours {t, r, b, l} (true when the neighbour module is dark)
    var h = s / 2;
    switch (style) {
      case 'dots':
        return circlePath(x + h, y + h, s * 0.45);
      case 'small':
        return rectPath(x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76);
      case 'diamond':
        return diamondPath(x, y, s);
      case 'rounded':
        return rectPath(x, y, s, s, [
          !nb.t && !nb.l ? h : 0, !nb.t && !nb.r ? h : 0,
          !nb.b && !nb.r ? h : 0, !nb.b && !nb.l ? h : 0
        ]);
      case 'classy':
        return rectPath(x, y, s, s, [
          !nb.t && !nb.l ? h : 0, 0, !nb.b && !nb.r ? h : 0, 0
        ]);
      case 'lines': {
        var w = s * 0.78, ox = x + (s - w) / 2, r = w / 2;
        return rectPath(ox, y, w, s, [nb.t ? 0 : r, nb.t ? 0 : r, nb.b ? 0 : r, nb.b ? 0 : r]);
      }
      default:
        return rectPath(x, y, s, s);
    }
  }

  // corner index (tl=0, tr=1, br=2, bl=3) of an eye that faces the code's centre
  function innerCorner(which) {
    return which === 'tl' ? 2 : which === 'tr' ? 3 : 1;
  }
  function radii(all, sharpIndex) {
    var a = [all, all, all, all];
    if (sharpIndex != null) a[sharpIndex] = 0;
    return a;
  }

  function eyeFramePath(style, x, y, c, which) {
    var o = 7 * c, i = 5 * c;
    switch (style) {
      case 'rounded':
        return rectPath(x, y, o, o, radii(c * 2.4)) + rectPath(x + c, y + c, i, i, radii(c * 1.4));
      case 'circle':
        return circlePath(x + o / 2, y + o / 2, o / 2) + circlePath(x + o / 2, y + o / 2, i / 2);
      case 'leaf': {
        var k = innerCorner(which);
        return rectPath(x, y, o, o, radii(c * 2.8, k)) + rectPath(x + c, y + c, i, i, radii(c * 1.8, k));
      }
      case 'soft':
        return rectPath(x, y, o, o, radii(c * 1.2)) + rectPath(x + c, y + c, i, i, radii(c * 0.5));
      default:
        return rectPath(x, y, o, o) + rectPath(x + c, y + c, i, i);
    }
  }

  function eyeBallPath(style, x, y, c, which) {
    var s = 3 * c, bx = x + 2 * c, by = y + 2 * c;
    switch (style) {
      case 'rounded':
        return rectPath(bx, by, s, s, radii(c * 0.9));
      case 'circle':
        return circlePath(bx + s / 2, by + s / 2, s / 2);
      case 'leaf':
        return rectPath(bx, by, s, s, radii(c * 1.3, innerCorner(which)));
      default:
        return rectPath(bx, by, s, s);
    }
  }

  /* ---------- layout ---------- */
  var FRAME = {
    none: { wf: 1, hf: 1 },
    bottom: { wf: 1.06, hf: 1.26 },
    top: { wf: 1.06, hf: 1.26 },
    outline: { wf: 1.06, hf: 1.24 },
    pill: { wf: 1, hf: 1.22 }
  };

  // output width -> QR width + full canvas layout
  function layout(model, opts, outWidth) {
    var fs = (opts.frame && FRAME[opts.frame.style]) ? opts.frame.style : 'none';
    var F = FRAME[fs];
    var W = outWidth / F.wf;               // QR square incl. quiet zone
    var bw = (W * (F.wf - 1)) / 2;         // frame border width
    var T = outWidth, H = W * F.hf;
    var qx = bw, qy = bw, band = null;
    if (fs === 'bottom') band = { x: 0, y: bw + W, w: T, h: H - W - bw };
    if (fs === 'top') { qy = H - W - bw; band = { x: 0, y: 0, w: T, h: qy }; }
    if (fs === 'outline') band = { x: 0, y: bw + W, w: T, h: H - W - 2 * bw };
    if (fs === 'pill') { qx = 0; qy = 0; band = { x: 0, y: W, w: T, h: H - W }; }
    if (fs === 'none') { qx = 0; qy = 0; }
    var margin = Math.max(0, opts.margin == null ? LIMITS.margin.dflt : +opts.margin);
    var cell = W / (model.n + 2 * margin);
    // Whole-pixel modules: a module 2.4 px wide gets blurry, part-grey edges that scanners
    // misread in small images. Rounding it down to whole pixels (and putting the leftover
    // pixels into the quiet zone) keeps every edge sharp, as long as the code shrinks by at
    // most a fifth. Big images barely change; vector output stays exact either way.
    var whole = Math.floor(cell);
    if (margin > 0 && whole >= 2 && whole / cell >= 0.8) cell = whole; // with no quiet zone there is nowhere to put the leftover
    var ox = qx + (W - model.n * cell) / 2, oy = qy + (W - model.n * cell) / 2;
    if (cell === whole) { ox = Math.round(ox); oy = Math.round(oy); }
    return {
      frame: fs, T: T, H: H, W: W, bw: bw, qx: qx, qy: qy, band: band,
      margin: margin, cell: cell,
      ox: ox, oy: oy
    };
  }

  var LOGO_SPAN = 0.6;
  var WIDE_COST = 0.15; // each step of extra width costs a little more, since a wide box crosses more codewords
  // logo box in canvas coordinates
  function logoBox(model, opts, L) {
    if (!opts.logo || !opts.logo.src) return null;
    var size = Math.min(LIMITS.logoSize.max, Math.max(LIMITS.logoSize.min, +opts.logo.size || LIMITS.logoSize.dflt));
    var area = model.n * L.cell;
    // A logo of any shape hides as many dots as a square one of the same size, counting the
    // gap cleared around it, so a wide wordmark gets taller (and easier to read) instead of a
    // thin strip. It never spans more than LOGO_SPAN of the code, and with its cleared gap it
    // stays inside the timing lines 7 dots in from the edges, which small codes need to scan.
    var aspect = opts.logo.aspect > 0 ? opts.logo.aspect : 1, side = area * size, pad = L.cell * 0.6;
    var span = Math.min(area * LOGO_SPAN, (model.n - 14) * L.cell - 2 * pad), a = Math.max(aspect, 1 / aspect), budget = (side + 2 * pad) * (side + 2 * pad) / (1 + WIDE_COST * (a - 1));
    // the long side is a times the short one: solve (a*t + 2*pad) * (t + 2*pad) = budget for t
    var B = 2 * pad * (a + 1), C = 4 * pad * pad - budget;
    var t = (-B + Math.sqrt(B * B - 4 * a * C)) / (2 * a);
    var w = aspect >= 1 ? a * t : t, h = aspect >= 1 ? t : a * t;
    if (w > span) { w = span; h = w / aspect; }
    if (h > span) { h = span; w = h * aspect; }
    var cx = L.ox + area / 2, cy = L.oy + area / 2;
    return { x: cx - w / 2, y: cy - h / 2, w: w, h: h, pad: pad };
  }

  // A logo outline: { w, h, on } with on[y * w + x] truthy where the logo has visible pixels.
  function validMask(mk) {
    if (!mk || !(mk.w > 0) || !(mk.h > 0) || !mk.on || mk.on.length !== mk.w * mk.h) return null;
    return mk;
  }
  // Does any visible logo pixel fall inside the rectangle (canvas coordinates)?
  function maskHits(mk, logo, x0, y0, x1, y1) {
    var sx = mk.w / logo.w, sy = mk.h / logo.h;
    var i0 = Math.max(0, Math.floor((x0 - logo.x) * sx)), i1 = Math.min(mk.w - 1, Math.ceil((x1 - logo.x) * sx) - 1);
    var j0 = Math.max(0, Math.floor((y0 - logo.y) * sy)), j1 = Math.min(mk.h - 1, Math.ceil((y1 - logo.y) * sy) - 1);
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) if (mk.on[j * mk.w + i]) return true;
    return false;
  }

  /* ---------- geometry ---------- */
  function geometry(model, opts, outWidth) {
    var L = layout(model, opts, outWidth);
    var n = model.n, m = model.matrix, c = L.cell;
    var logo = logoBox(model, opts, L);
    var mode = !logo ? 'none' : opts.logo.clear === false || opts.logo.clear === 'none' ? 'none' : opts.logo.clear === 'shape' ? 'shape' : 'box';
    var clear = mode !== 'none' ? {
      x0: logo.x - logo.pad, y0: logo.y - logo.pad, x1: logo.x + logo.w + logo.pad, y1: logo.y + logo.h + logo.pad
    } : null;
    var mask = mode === 'shape' ? validMask(opts.logo.mask) : null;
    // 'shape' clears only modules that come within `hug` of a visible logo pixel, so dots wrap
    // around a round or transparent logo, and show between the lines of a wordmark. Without a mask
    // (an image with no outline) it is a box.
    var covered = {}, hug = c * 0.3;
    function dark(r, cc) {
      return r >= 0 && cc >= 0 && r < n && cc < n && m[r][cc] && !inFinder(r, cc, n) && !cleared(r, cc);
    }
    function cleared(r, cc) {
      if (!clear) return false;
      var x = L.ox + cc * c, y = L.oy + r * c;
      if (!(x + c > clear.x0 && x < clear.x1 && y + c > clear.y0 && y < clear.y1)) return false;
      if (!mask) return true;
      var k = r * n + cc;
      if (!(k in covered)) covered[k] = maskHits(mask, logo, x - hug, y - hug, x + c + hug, y + c + hug);
      return covered[k];
    }
    var style = opts.dotStyle || 'square';
    var dots = [];
    for (var r = 0; r < n; r++) {
      for (var cc = 0; cc < n; cc++) {
        if (!dark(r, cc)) continue;
        dots.push(dotPath(style, L.ox + cc * c, L.oy + r * c, c, {
          t: dark(r - 1, cc), r: dark(r, cc + 1), b: dark(r + 1, cc), l: dark(r, cc - 1)
        }));
      }
    }
    var eyes = [['tl', 0, 0], ['tr', 0, n - 7], ['bl', n - 7, 0]];
    var frames = '', balls = '';
    eyes.forEach(function (e) {
      var x = L.ox + e[2] * c, y = L.oy + e[1] * c;
      frames += eyeFramePath(opts.eyeFrame || 'square', x, y, c, e[0]);
      balls += eyeBallPath(opts.eyeBall || 'square', x, y, c, e[0]);
    });
    return { L: L, dots: dots.join(''), frames: frames, balls: balls, logo: logo, clear: clear };
  }

  function gradientCoords(opts, L) {
    var g = opts.gradient || {};
    var cx = L.qx + L.W / 2, cy = L.qy + L.W / 2;
    if (g.type === 'radial') return { type: 'radial', cx: cx, cy: cy, r: L.W * 0.62 };
    var a = ((+g.angle || 0) - 90) * Math.PI / 180; // CSS convention: 0deg runs bottom -> top, 90deg left -> right
    var half = L.W / 2;
    var dx = Math.cos(a) * half, dy = Math.sin(a) * half;
    return { type: 'linear', x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
  }

  function fitFont(text, maxW, maxH) {
    var ctx = fitFont.ctx || (fitFont.ctx = document.createElement('canvas').getContext('2d'));
    var size = maxH;
    ctx.font = '800 ' + size + 'px ' + FONT;
    var w = ctx.measureText(text).width + size * 0.08 * text.length;
    if (w > maxW) size = size * maxW / w;
    return size;
  }

  function frameShapes(L, opts) {
    // returns {outer, inner, pill, text:{x,y,size,color}} in canvas coords
    var fr = opts.frame || {};
    var text = (fr.text || '').slice(0, LIMITS.frameText);
    var out = { text: null };
    var R = L.W * 0.06;
    if (L.frame === 'bottom' || L.frame === 'top') {
      out.outer = rectPath(0, 0, L.T, L.H, radii(R));
      out.inner = rectPath(L.qx, L.qy, L.W, L.W, radii(R * 0.6));
      out.innerFill = true;
    } else if (L.frame === 'outline') {
      var sw = L.bw * 0.55;
      out.outer = rectPath(sw / 2, sw / 2, L.T - sw, L.H - sw, radii(R));
      out.stroke = sw;
    } else if (L.frame === 'pill') {
      var ph = L.band.h * 0.72, pw = L.W * 0.78;
      out.pill = rectPath((L.T - pw) / 2, L.band.y + (L.band.h - ph) / 2 - L.band.h * 0.08, pw, ph, radii(ph / 2));
      out.pillBox = { x: (L.T - pw) / 2, y: L.band.y + (L.band.h - ph) / 2 - L.band.h * 0.08, w: pw, h: ph };
    }
    if (text && L.band) {
      var box = out.pillBox || L.band;
      var size = fitFont(text, box.w * 0.84, box.h * 0.5);
      out.text = {
        // letter-spacing adds trailing space after the last glyph; shift right to stay centred
        value: text, x: box.x + box.w / 2 + size * 0.04, y: box.y + box.h / 2, size: size,
        color: L.frame === 'outline' ? (fr.color || '#000') : (fr.textColor || '#fff')
      };
    }
    return out;
  }

  /* ---------- SVG ---------- */
  function escXml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // physical (optional): { width: 5, unit: 'cm' | 'in' } sets a printed size; the height follows the frame
  function toSVG(model, opts, outWidth, physical) {
    var G = geometry(model, opts, outWidth), L = G.L;
    var unit = physical && (physical.unit === 'cm' || physical.unit === 'in') && +physical.width > 0 ? physical.unit : null;
    function sizeAttr(px) { return unit ? f(+physical.width * px / L.T) + unit : Math.round(px); }
    var fg = escXml(opts.fg || '#000000'), bg = escXml(opts.bg || '#ffffff');
    var parts = [];
    var defs = '';
    var fill = fg;
    if (opts.gradient && opts.gradient.on) {
      var gc = gradientCoords(opts, L);
      var stops = '<stop offset="0" stop-color="' + fg + '"/><stop offset="1" stop-color="' + escXml(opts.gradient.c2 || fg) + '"/>';
      defs += gc.type === 'radial'
        ? '<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="' + f(gc.cx) + '" cy="' + f(gc.cy) + '" r="' + f(gc.r) + '">' + stops + '</radialGradient>'
        : '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="' + f(gc.x1) + '" y1="' + f(gc.y1) + '" x2="' + f(gc.x2) + '" y2="' + f(gc.y2) + '">' + stops + '</linearGradient>';
      fill = 'url(#g)';
    }
    var fr = frameShapes(L, opts);
    var frameColor = escXml((opts.frame && opts.frame.color) || '#000000');
    if (L.frame === 'bottom' || L.frame === 'top') {
      parts.push('<path d="' + fr.outer + '" fill="' + frameColor + '"/>');
      parts.push('<path d="' + fr.inner + '" fill="' + (opts.transparent ? '#ffffff' : bg) + '"/>');
    } else if (L.frame === 'outline') {
      if (!opts.transparent) parts.push('<path d="' + fr.outer + '" fill="' + bg + '"/>');
      parts.push('<path d="' + fr.outer + '" fill="none" stroke="' + frameColor + '" stroke-width="' + f(fr.stroke) + '"/>');
    } else if (!opts.transparent) {
      parts.push('<rect width="' + f(L.T) + '" height="' + f(L.H) + '" fill="' + bg + '"/>');
    }
    if (fr.pill) parts.push('<path d="' + fr.pill + '" fill="' + frameColor + '"/>');
    if (fr.text) {
      parts.push('<text x="' + f(fr.text.x) + '" y="' + f(fr.text.y) + '" fill="' + escXml(fr.text.color) +
        '" font-family=\'' + FONT.replace(/'/g, '') + '\' font-weight="800" font-size="' + f(fr.text.size) +
        '" letter-spacing="' + f(fr.text.size * 0.08) + '" text-anchor="middle" dominant-baseline="central">' + escXml(fr.text.value) + '</text>');
    }
    var ec = opts.eyeColor || {};
    parts.push('<path d="' + G.dots + '" fill="' + fill + '"/>');
    parts.push('<path d="' + G.frames + '" fill="' + (ec.custom ? escXml(ec.frame) : fill) + '" fill-rule="evenodd"/>');
    parts.push('<path d="' + G.balls + '" fill="' + (ec.custom ? escXml(ec.ball) : fill) + '"/>');
    if (G.logo) {
      var lb = G.logo;
      if (opts.logo.backdrop) {
        parts.push('<path d="' + rectPath(lb.x - lb.pad * 0.6, lb.y - lb.pad * 0.6, lb.w + lb.pad * 1.2, lb.h + lb.pad * 1.2, radii(lb.pad)) + '" fill="#ffffff"/>');
      }
      parts.push('<image href="' + escXml(opts.logo.src) + '" xlink:href="' + escXml(opts.logo.src) + '" x="' + f(lb.x) + '" y="' + f(lb.y) + '" width="' + f(lb.w) + '" height="' + f(lb.h) + '" preserveAspectRatio="xMidYMid meet"/>');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + f(L.T) + ' ' + f(L.H) +
      '" width="' + sizeAttr(L.T) + '" height="' + sizeAttr(L.H) + '" shape-rendering="geometricPrecision">' +
      (defs ? '<defs>' + defs + '</defs>' : '') + parts.join('') + '</svg>';
  }

  /* ---------- Canvas ---------- */
  function toCanvas(model, opts, outWidth, logoImg, canvas) {
    var G = geometry(model, opts, outWidth), L = G.L;
    canvas = canvas || document.createElement('canvas');
    canvas.width = Math.round(L.T);
    canvas.height = Math.round(L.H);
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var fg = opts.fg || '#000000', bg = opts.bg || '#ffffff';
    var fill = fg;
    if (opts.gradient && opts.gradient.on) {
      var gc = gradientCoords(opts, L);
      fill = gc.type === 'radial'
        ? ctx.createRadialGradient(gc.cx, gc.cy, 0, gc.cx, gc.cy, gc.r)
        : ctx.createLinearGradient(gc.x1, gc.y1, gc.x2, gc.y2);
      fill.addColorStop(0, fg);
      fill.addColorStop(1, opts.gradient.c2 || fg);
    }
    var fr = frameShapes(L, opts);
    var frameColor = (opts.frame && opts.frame.color) || '#000000';
    if (L.frame === 'bottom' || L.frame === 'top') {
      ctx.fillStyle = frameColor; ctx.fill(new Path2D(fr.outer));
      ctx.fillStyle = opts.transparent ? '#ffffff' : bg; ctx.fill(new Path2D(fr.inner));
    } else if (L.frame === 'outline') {
      var op = new Path2D(fr.outer);
      if (!opts.transparent) { ctx.fillStyle = bg; ctx.fill(op); }
      ctx.strokeStyle = frameColor; ctx.lineWidth = fr.stroke; ctx.stroke(op);
    } else if (!opts.transparent) {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (fr.pill) { ctx.fillStyle = frameColor; ctx.fill(new Path2D(fr.pill)); }
    if (fr.text) {
      ctx.fillStyle = fr.text.color;
      ctx.font = '800 ' + fr.text.size + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = (fr.text.size * 0.08) + 'px';
      ctx.fillText(fr.text.value, fr.text.x, fr.text.y);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    var ec = opts.eyeColor || {};
    ctx.fillStyle = fill; ctx.fill(new Path2D(G.dots));
    ctx.fillStyle = ec.custom ? ec.frame : fill; ctx.fill(new Path2D(G.frames), 'evenodd');
    ctx.fillStyle = ec.custom ? ec.ball : fill; ctx.fill(new Path2D(G.balls));
    if (G.logo && logoImg && logoImg.complete && logoImg.naturalWidth) {
      var lb = G.logo;
      if (opts.logo.backdrop) {
        ctx.fillStyle = '#ffffff';
        ctx.fill(new Path2D(rectPath(lb.x - lb.pad * 0.6, lb.y - lb.pad * 0.6, lb.w + lb.pad * 1.2, lb.h + lb.pad * 1.2, radii(lb.pad))));
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(logoImg, lb.x, lb.y, lb.w, lb.h);
    }
    return canvas;
  }

  /* ---------- colour helpers ---------- */
  function hexToRgb(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
    var v = parseInt(h, 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function luminance(h) {
    var c = hexToRgb(h).map(function (x) {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  global.QRRender = {
    buildMatrix: buildMatrix,
    toSVG: toSVG,
    toCanvas: toCanvas,
    layout: layout,
    dotPath: dotPath,
    eyeFramePath: eyeFramePath,
    eyeBallPath: eyeBallPath,
    contrast: contrast,
    luminance: luminance,
    FRAME_STYLES: Object.keys(FRAME)
  };
})(window);
