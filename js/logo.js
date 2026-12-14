/*
 * The Logo image module: looks at a logo's pixels, with no DOM.
 *
 * It works on plain pixel data ({ width, height, data } with RGBA bytes, like a canvas
 * ImageData), so it runs the same in the browser and in tests:
 *  - analyse(): does the logo already have a transparent background, a solid one, or neither?
 *  - removeBackground(): makes a solid background transparent, the way a "magic wand" does:
 *    starting from the edges, it clears every connected pixel close to the background color,
 *    and softens the outline so it doesn't look cut out with scissors.
 *  - outline(): a small grid of where the logo has visible pixels, which the renderer uses to
 *    clear dots around the logo's own shape.
 *  - bounds(): the smallest rectangle holding every visible pixel, so empty transparent margins
 *    can be cut off and the logo is centred by what you see, not by its canvas.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QRLogo = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SEEN = 16;          // alpha at or below this counts as transparent
  var TOLERANCE = 48;     // RGB distance that still counts as "the background color"
  var SOFT = 2.2;         // pixels up to SOFT * TOLERANCE away on the outline are partly faded
  var UNIFORM = 0.85;     // share of edge pixels that must match for a background to be "solid"
  var FLAT = 12;          // how far, on average, those edge pixels may stray from the background color

  function dist(d, i, c) {
    var r = d[i] - c[0], g = d[i + 1] - c[1], b = d[i + 2] - c[2];
    return Math.sqrt(r * r + g * g + b * b);
  }
  // indices of every pixel on the image's border, each once
  function edgePixels(w, h) {
    var out = [], x, y;
    for (x = 0; x < w; x++) { out.push(x); if (h > 1) out.push((h - 1) * w + x); }
    for (y = 1; y < h - 1; y++) { out.push(y * w); if (w > 1) out.push(y * w + w - 1); }
    return out;
  }
  function valid(img) {
    return !!img && img.width > 0 && img.height > 0 && img.data && img.data.length === img.width * img.height * 4;
  }

  // -> { background: 'transparent' | 'solid' | 'none', color: [r, g, b] | null, light: boolean }
  // 'solid' means the border is (almost) all one opaque color, which removeBackground can clear.
  function analyse(img) {
    if (!valid(img)) return { background: 'none', color: null, light: false };
    var d = img.data, edge = edgePixels(img.width, img.height), clear = 0, sum = [0, 0, 0], n = 0;
    edge.forEach(function (p) {
      var i = p * 4;
      if (d[i + 3] <= SEEN) { clear++; return; }
      sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++;
    });
    if (clear >= edge.length * 0.5) return { background: 'transparent', color: null, light: false };
    var mean = sum.map(function (s) { return s / n; });
    // the most common edge color, not the mean, so a logo touching one side doesn't skew it
    var best = mean, bestCount = -1;
    for (var k = 0; k < edge.length; k += Math.max(1, Math.floor(edge.length / 64))) {
      var i = edge[k] * 4;
      if (d[i + 3] <= SEEN) continue;
      var c = [d[i], d[i + 1], d[i + 2]], count = 0;
      edge.forEach(function (p) { if (d[p * 4 + 3] > SEEN && dist(d, p * 4, c) <= TOLERANCE) count++; });
      if (count > bestCount) { bestCount = count; best = c; }
    }
    if (bestCount < n * UNIFORM) return { background: 'none', color: null, light: false };
    // a flat color, not a photo or texture that only averages out to one: the matching edge
    // pixels must sit close to it (JPEG noise on a plain background stays well under this)
    var spread = 0;
    edge.forEach(function (p) { if (d[p * 4 + 3] > SEEN) { var dd = dist(d, p * 4, best); if (dd <= TOLERANCE) spread += dd; } });
    if (spread / bestCount > FLAT) return { background: 'none', color: null, light: false };
    var lum = (0.2126 * best[0] + 0.7152 * best[1] + 0.0722 * best[2]) / 255;
    return { background: 'solid', color: best.map(Math.round), light: lum > 0.85 };
  }

  // A copy of the pixels with the solid background (connected to the border) made transparent.
  // Pixels inside the logo that happen to share the color (the hole in an "O") are kept.
  function removeBackground(img, color) {
    if (!valid(img)) return img;
    var a = analyse(img);
    color = color || a.color;
    var w = img.width, h = img.height, src = img.data;
    var out = new Uint8ClampedArray(src);
    if (!color) return { width: w, height: h, data: out };
    var bg = new Uint8Array(w * h), stack = [];
    edgePixels(w, h).forEach(function (p) {
      if (src[p * 4 + 3] <= SEEN || dist(src, p * 4, color) <= TOLERANCE) { bg[p] = 1; stack.push(p); }
    });
    while (stack.length) {
      var p = stack.pop(), x = p % w, y = (p - x) / w;
      var nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (var k = 0; k < 4; k++) {
        var q = nb[k];
        if (q < 0 || bg[q]) continue;
        if (src[q * 4 + 3] <= SEEN || dist(src, q * 4, color) <= TOLERANCE) { bg[q] = 1; stack.push(q); }
      }
    }
    for (var i = 0; i < w * h; i++) {
      if (bg[i]) { out[i * 4 + 3] = 0; continue; }
      // the logo's outline: pixels next to the cleared background are part logo, part background
      var x2 = i % w, y2 = (i - x2) / w;
      var touches = (x2 > 0 && bg[i - 1]) || (x2 < w - 1 && bg[i + 1]) || (y2 > 0 && bg[i - w]) || (y2 < h - 1 && bg[i + w]);
      if (!touches) continue;
      var dd = dist(src, i * 4, color);
      if (dd >= TOLERANCE * SOFT) continue;
      var alpha = Math.max(0.05, (dd - TOLERANCE * 0.5) / (TOLERANCE * (SOFT - 0.5)));
      // take the background color back out of the blended pixel so no halo is left
      for (var c = 0; c < 3; c++) out[i * 4 + c] = Math.round((src[i * 4 + c] - (1 - alpha) * color[c]) / alpha);
      out[i * 4 + 3] = Math.round(src[i * 4 + 3] * alpha);
    }
    return { width: w, height: h, data: out };
  }

  // Where the logo has visible pixels, as a grid at most `size` cells wide or tall:
  // { w, h, on } with on[y * w + x] = 1 if any pixel in that cell is visible.
  function outline(img, size) {
    if (!valid(img)) return null;
    size = size || 64;
    var W = img.width, H = img.height, d = img.data;
    var k = Math.min(1, size / Math.max(W, H));
    var w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    var on = new Array(w * h);
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) {
        var x0 = Math.floor(i * W / w), x1 = Math.max(x0 + 1, Math.floor((i + 1) * W / w));
        var y0 = Math.floor(j * H / h), y1 = Math.max(y0 + 1, Math.floor((j + 1) * H / h));
        var hit = 0;
        for (var y = y0; y < y1 && !hit; y++) for (var x = x0; x < x1; x++) if (d[(y * W + x) * 4 + 3] > SEEN * 2) { hit = 1; break; }
        on[j * w + i] = hit;
      }
    }
    return { w: w, h: h, on: on };
  }

  // { x, y, w, h } around every visible pixel, or null if nothing is visible
  function bounds(img) {
    if (!valid(img)) return null;
    var W = img.width, H = img.height, d = img.data, x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] <= SEEN * 2) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  return { analyse: analyse, removeBackground: removeBackground, outline: outline, bounds: bounds };
});
