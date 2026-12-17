/* FreeQR app: UI state, live preview, self-scan check, downloads, sharing, history, bulk. */
(function () {
  'use strict';

  var O = window.QROutput;
  var P = window.QRPayloads, R = window.QRRender, X = window.QRExport, D = window.QRDesign, LG = window.QRLogo;
  var LOCALE = navigator.language || '';
  // a mouse or trackpad: safe to put the cursor in a field without popping up a phone keyboard
  var finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- icons (24x24, stroked) ---------- */
  var ICONS = {
    link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2',
    text: 'M5 6h14M5 11h14M5 16h9',
    wifi: 'M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0M12 19.5h.01',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    mail: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3.5 6.5 12 13l8.5-6.5',
    sms: 'M4 5h16v11H9l-5 4zM8 10.5h8',
    phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    chat: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM9 9.5c0 3 2.5 5.5 5.5 5.5',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
    coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 8h4a2 2 0 0 1 0 4h-4h4.5a2 2 0 0 1 0 4h-4.5zM9.5 8v8M11 6.5V8M11 16v1.5',
    app: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6M14 17h6',
    social: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1',
    wallet: 'M4 7a2 2 0 0 1 2-2h12v4M4 7v10a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2zM16 14h.01',
    heart: 'M12 20s-7.5-4.8-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.2 12 20 12 20z',
    star: 'M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
    play: 'M8.5 5.5v13l10-6.5z',
    camera: 'M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'
  };
  function iconSvg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
  }
  function logoIconDataUrl(name, color) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="240" height="240">' +
      '<circle cx="24" cy="24" r="24" fill="' + color + '"/>' +
      '<g transform="translate(11 11) scale(1.083)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[name] + '"/></g></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ---------- state ---------- */
  var state = {
    mode: 'single',
    type: 'url',
    fields: {},
    design: D.defaults(), // always valid: only ever replaced by QRDesign functions
    output: O.defaults(LOCALE), // download size; always valid: only ever replaced by QROutput functions
    tab: 'colors',
    format: 'png'
  };

  var FRAME_TEXTS = ['SCAN ME', 'MENU', 'FREE WIFI', 'CONTACT ME', 'VISIT US', 'PAY HERE', 'REVIEW US', 'FOLLOW US'];

  /* ---------- logo image ---------- */
  // The loaded logo, ready to draw: an <img> of the final picture (with its background removed
  // if the design asks for that), plus its outline for clearing dots around its shape.
  // info says what the uploaded picture's background is, for the logo controls.
  var logoImg = null, logoMask = null, logoInfo = null;
  function logoSrc() {
    var l = state.design.logo;
    if (l.kind === 'icon' && l.icon) return logoIconDataUrl(l.icon, D.iconColor(state.design));
    if (l.kind === 'upload' && l.src) return l.src;
    return null;
  }
  function wantsBgRemoved() {
    var l = state.design.logo;
    return l.kind === 'upload' && l.removeBg;
  }
  // identifies the logo image the current design needs: its source, and whether its background is removed
  function logoKey() {
    var src = logoSrc();
    return src ? (wantsBgRemoved() ? 'nobg:' : 'asis:') + src : null;
  }
  function loadImage(src, ok, fail) {
    var img = new Image();
    img.onload = function () { ok(img); };
    img.onerror = fail;
    img.src = src;
  }
  // pixels of an image, at most `max` px on its longest side
  function pixelsOf(img, max) {
    var w = img.naturalWidth || img.width || 1, h = img.naturalHeight || img.height || 1;
    var k = Math.min(1, max / Math.max(w, h));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    try { return { canvas: c, ctx: ctx, data: ctx.getImageData(0, 0, c.width, c.height) }; } catch (e) { return null; }
  }
  function refreshLogo(cb) {
    var key = logoKey(), src = logoSrc(), removeBg = wantsBgRemoved();
    if (!key) { logoImg = null; logoMask = null; logoInfo = null; if (cb) cb(); return; }
    if (logoImg && logoImg._key === key) { if (cb) cb(); return; }
    function failed() {
      if (logoKey() !== key) return; // a newer logo was chosen meanwhile
      logoImg = null; logoMask = null; logoInfo = null;
      toast('That image could not be loaded'); if (cb) cb();
    }
    loadImage(src, function (img) {
      if (logoKey() !== key) return;
      var px = pixelsOf(img, 1200);
      var info = px ? analysed(src, px.data) : { background: 'none' };
      function done(finalImg, pixels) {
        if (logoKey() !== key) return;
        finalImg._key = key;
        finalImg._src = finalImg.src;
        logoImg = finalImg;
        logoMask = pixels ? LG.outline(pixels, 64) : null;
        logoInfo = info;
        if (cb) cb();
      }
      var removing = removeBg && info.background === 'solid';
      // built-in icons are drawn centred already; uploads are trimmed
      var trim = state.design.logo.kind === 'upload' && (removing || info.background === 'transparent');
      if (!px || !trim) return done(img, px && px.data);
      var pixels = px.data;
      if (removing) {
        pixels = LG.removeBackground(px.data, info.color);
        px.ctx.putImageData(new ImageData(pixels.data, pixels.width, pixels.height), 0, 0);
      }
      // cut off empty see-through margins, so the logo is centred by what you see
      var b = LG.bounds(pixels);
      var whole = !b || (b.w === pixels.width && b.h === pixels.height);
      if (whole && !removing) return done(img, pixels);
      var c = px.canvas;
      if (!whole) {
        c = document.createElement('canvas'); c.width = b.w; c.height = b.h;
        c.getContext('2d').drawImage(px.canvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
        pixels = c.getContext('2d').getImageData(0, 0, b.w, b.h);
      }
      loadImage(c.toDataURL('image/png'), function (clean) { done(clean, pixels); }, failed);
    }, failed);
  }
  // the loaded logo as the renderer needs it; the aspect ratio comes from the image, never from saved state
  function logoImage() {
    if (!logoImg) return null;
    var w = logoImg.naturalWidth, h = logoImg.naturalHeight;
    return { src: logoImg._src, aspect: w && h ? w / h : 1, mask: logoMask };
  }
  // after any design change: load the logo if it changed, then refresh the controls and preview
  function designChanged(after) {
    refreshLogo(function () { syncDesignUI(); schedule(); if (after) after(); });
  }

  /* ---------- payload ---------- */
  function fieldsFor(typeId) {
    if (!state.fields[typeId]) state.fields[typeId] = P.defaults(typeId);
    return state.fields[typeId];
  }
  // split one CSV line into (name, rest) honouring "quoted, values"
  function splitNamed(line) {
    var name = '', i = 0;
    if (line[0] === '"') {
      i = 1;
      while (i < line.length) {
        if (line[i] === '"' && line[i + 1] === '"') { name += '"'; i += 2; continue; }
        if (line[i] === '"') { i++; break; }
        name += line[i++];
      }
      while (i < line.length && line[i] !== ',') i++;
      if (line[i] !== ',') return null;
    } else {
      i = line.indexOf(',');
      if (i <= 0) return null;
      name = line.slice(0, i);
    }
    var rest = line.slice(i + 1).trim();
    if (rest.length > 1 && rest[0] === '"' && rest[rest.length - 1] === '"') rest = rest.slice(1, -1).replace(/""/g, '"');
    return { name: name.trim(), content: rest };
  }
  function bulkItems() {
    var raw = $('bulk-input').value.split(/\r?\n/);
    var named = $('bulk-named') && $('bulk-named').checked;
    var kind = $('bulk-kind').value;
    var items = [];
    raw.forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var name = '', content = line;
      if (named) {
        var sp = splitNamed(line);
        if (sp) { name = sp.name; content = sp.content; }
      }
      if (!content) return;
      var payload = P.fromLine(kind, content);
      if (payload) items.push({ name: name, content: content, payload: payload });
    });
    return items.slice(0, 500);
  }
  function currentPayload() {
    if (state.mode === 'bulk') {
      var items = bulkItems();
      return items.length ? items[0].payload : '';
    }
    return P.payload(state.type, fieldsFor(state.type));
  }
  function effectiveEc() {
    return D.effectiveEc(state.design);
  }
  function renderOpts() {
    return D.renderOptions(state.design, logoImage());
  }

  /* ---------- preview ---------- */
  var preview = $('preview');
  var lastModel = null, lastPayload = '', renderTimer = 0, scanTimer = 0;
  var pending = false;
  function schedule() {
    clearTimeout(renderTimer);
    pending = true;
    setScan('wait', 'Checking that it scans…');
    renderTimer = setTimeout(render, 40);
  }
  // make sure downloads never use a code from before the latest keystroke
  function flush() {
    if (pending) { clearTimeout(renderTimer); render(); }
  }
  // Shown faintly behind the empty-state message, so the design controls still have something to show.
  var GHOST = 'https://freeqr.example/your-code';
  function emptyText() {
    if (state.mode === 'bulk') return 'Paste your list to see the first code';
    var t = P.byId(state.type);
    return t.prompt || 'Fill in the ' + t.label.toLowerCase() + ' details to make your code';
  }
  function showEmpty(text, scanKind, scanText) {
    lastModel = null;
    $('empty-msg').textContent = text;
    $('empty-msg').classList.remove('hidden');
    preview.classList.remove('hidden');
    preview.classList.add('ghost');
    try { var gm = R.buildMatrix(GHOST, effectiveEc()); R.toCanvas(gm, renderOpts(), R.crispWidth(gm, renderOpts(), 720), logoImg, preview); } catch (e) { preview.classList.add('hidden'); }
    setScan(scanKind, scanText);
    setMeta('');
    updateDock();
    autosave();
  }
  function render() {
    pending = false;
    var payload = currentPayload();
    lastPayload = payload;
    var stage = $('preview-stage');
    setDownloadsEnabled(false);
    $('warn').classList.add('hidden');
    stage.classList.toggle('transparent', state.design.transparent);
    if (!payload) return showEmpty(emptyText(), 'wait', 'Waiting for content');
    try {
      lastModel = R.buildMatrix(payload, effectiveEc());
    } catch (e) {
      return showEmpty('That is too much content for one QR code. Try shortening it or lowering error correction.', 'bad', 'Too much content');
    }
    $('empty-msg').classList.add('hidden');
    var wasGhost = preview.classList.contains('ghost');
    preview.classList.remove('hidden', 'ghost');
    // the preview's pixel width is picked so its border is exact; on screen it is always the same size
    R.toCanvas(lastModel, renderOpts(), R.crispWidth(lastModel, renderOpts(), 720), logoImg, preview);
    if (wasGhost) { preview.classList.remove('pop'); void preview.offsetWidth; preview.classList.add('pop'); }
    drawMini();
    stage.dataset.payload = payload;
    setDownloadsEnabled(true);
    updateMeta();
    updateWarnings();
    syncOutputUI();
    setScan('wait', 'Checking that it scans…');
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanCheck, 160);
    autosave();
  }
  // Phones: a small bar with the code and a download button, shown while the preview is scrolled away
  var previewAway = false;
  function drawMini() {
    var mc = $('mini-canvas'), ctx = mc.getContext('2d');
    var k = Math.min(mc.width / preview.width, mc.height / preview.height);
    ctx.clearRect(0, 0, mc.width, mc.height);
    ctx.drawImage(preview, (mc.width - preview.width * k) / 2, (mc.height - preview.height * k) / 2, preview.width * k, preview.height * k);
    updateDock();
  }
  function updateDock() {
    var on = previewAway && !!lastModel && state.mode === 'single' && window.innerWidth <= 960;
    $('dock').classList.toggle('hidden', !on);
    document.body.classList.toggle('has-dock', on);
    $('toast').classList.toggle('above-dock', on);
    $('dock-title').textContent = lastModel ? (P.label(state.type, fieldsFor(state.type)) || 'Your QR code') : 'Your QR code';
  }
  // checked on scroll rather than with an IntersectionObserver, which misses a jump straight past the preview
  var dockFrame = 0;
  function checkPreviewAway() {
    dockFrame = 0;
    var away = $('preview-stage').getBoundingClientRect().bottom < 0;
    if (away !== previewAway) { previewAway = away; updateDock(); }
  }
  window.addEventListener('scroll', function () { if (!dockFrame) dockFrame = requestAnimationFrame(checkPreviewAway); }, { passive: true });
  window.addEventListener('resize', function () { checkPreviewAway(); updateDock(); });
  $('mini-preview').onclick = function () { $('preview-stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  function setDownloadsEnabled(on) {
    ['download', 'dock-download', 'copy-img', 'share-link', 'share-native'].forEach(function (id) { $(id).disabled = !on; });
  }
  function setMeta(text, summary) {
    $('meta').textContent = text;
    $('meta-sum').textContent = summary || '';
    $('details-box').classList.toggle('hidden', !text);
  }
  function updateMeta() {
    var m = lastModel, d = state.design, unit = state.output.unit;
    var mods = m.n + 2 * R.layout(m, renderOpts(), O.pixels(state.output)).margin;
    var minCm = Math.max(2, Math.ceil(mods * 0.05 * 10) / 10);
    var minText = unit === 'in' ? (Math.ceil(minCm / 2.54 * 10) / 10).toFixed(1) + ' in' : minCm.toFixed(1) + ' cm';
    var chars = new TextEncoder().encode(lastPayload).length;
    setMeta('Version ' + m.version + ' · ' + m.n + '×' + m.n + ' modules · error correction ' + m.ec + (D.hasLogo(d) && d.ec !== 'H' ? ' (auto, for the logo)' : '') +
      ' · ' + chars + ' bytes · print at least ' + minText + ' wide',
      'Version ' + m.version + ' · ' + chars + ' bytes');
  }
  function updateWarnings() {
    var d = state.design, msgs = [];
    var bg = d.transparent ? '#ffffff' : d.bg;
    var colors = [d.fg];
    if (d.gradient.on) colors.push(d.gradient.c2);
    if (d.eyeColor.custom) colors.push(d.eyeColor.frame, d.eyeColor.ball);
    var minC = Math.min.apply(null, colors.map(function (c) { return R.contrast(c, bg); }));
    if (minC < 3) msgs.push('Low contrast (' + minC.toFixed(1) + ':1). Use a darker code color or lighter background so every phone can read it.');
    if (R.luminance(d.fg) > R.luminance(bg)) msgs.push('Light code on a dark background is "inverted". Many phones read it, but some scanners can\'t.');
    if (d.transparent) msgs.push('Transparent background: place it on a light surface so the code stays readable.');
    if (d.margin === 0) msgs.push('With no margin the code can be hard to scan if it touches other graphics.');
    var o = state.output, across = lastModel.n + 2 * R.layout(lastModel, renderOpts(), O.pixels(o)).margin;
    if (O.tooSmallToPrint(o, across)) msgs.push('Printed at ' + o.size + ' ' + o.unit + ' this code\'s dots are very small. Print it at least ' + O.minPrintWidth(o, across) + ' ' + o.unit + ' wide so phones can read it.');
    // below about 2.5 pixels a dot, an image is too coarse for some scanners to read reliably
    var minPx = Math.ceil(across * 2.5);
    if (O.pixels(o) < minPx) msgs.push('At ' + O.pixels(o) + ' px wide each dot is under 3 pixels, which some scanners can\'t read. Make it at least ' + minPx + ' px, or use SVG, which stays sharp at any size.');
    if (O.limitHit(o) === 'max') msgs.push('That print size at ' + o.dpi + ' DPI needs more than ' + O.LIMITS.px.max + ' pixels, so PNG and JPG are capped at ' + O.LIMITS.px.max + ' px. They still print at ' + o.size + ' ' + o.unit + ', just less sharp. Use SVG or PDF, or a lower DPI, for full sharpness.');
    if (O.limitHit(o) === 'min') msgs.push('That print size at ' + o.dpi + ' DPI needs fewer than ' + O.LIMITS.px.min + ' pixels, so PNG and JPG are made at ' + O.LIMITS.px.min + ' px. They still print at ' + o.size + ' ' + o.unit + '.');
    if (msgs.length) {
      $('warn').innerHTML = msgs.map(function (s) { return '<div>⚠ ' + escHtml(s) + '</div>'; }).join('');
      $('warn').classList.remove('hidden');
    }
  }
  function setScan(kind, text) {
    var el = $('scan-status');
    el.className = 'scan-status ' + kind;
    el.textContent = text;
    el.dataset.state = kind;
    var ds = $('dock-status');
    ds.className = kind;
    ds.textContent = kind === 'ok' ? 'Test scan passed' : kind === 'bad' ? 'Test scan failed' : 'Checking…';
  }

  // Render on white, decode with jsQR and compare against the exact payload bytes.
  function decodeCanvas(model, opts, width, blur) {
    var c = R.toCanvas(model, opts, width, logoImg);
    var flat = document.createElement('canvas');
    flat.width = c.width + 40; flat.height = c.height + 40;
    var ctx = flat.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, flat.width, flat.height);
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.drawImage(c, 20, 20);
    ctx.filter = 'none';
    var img = ctx.getImageData(0, 0, flat.width, flat.height);
    var res = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    if (!res) return null;
    try { return new TextDecoder('utf-8').decode(new Uint8Array(res.binaryData)); } catch (e) { return res.data; }
  }
  // A few attempts: sharp at two sizes, then slightly blurred, the way a phone camera sees
  // round or diamond dots. Real phone scanners are more forgiving than this decoder.
  function verify(model, opts, payload) {
    var tries = [[480, 0], [360, 0], [480, 0.25], [640, 0.35]];
    for (var i = 0; i < tries.length; i++) {
      var w = tries[i][0], cell = R.layout(model, opts, w).cell;
      if (decodeCanvas(model, opts, w, tries[i][1] * cell) === payload) return true;
    }
    return false;
  }
  function scanCheck() {
    if (!lastModel) return;
    var payload = lastPayload;
    var ok = verify(lastModel, renderOpts(), payload);
    if (payload !== lastPayload) return;
    if (ok) setScan('ok', 'Test scan passed');
    else setScan('bad', 'Test scan failed. Try more contrast, a smaller logo or a simpler style');
    $('scan-status').dataset.decoded = ok ? '1' : '0';
  }

  /* ---------- content form ---------- */
  function buildTypeGrid() {
    var g = $('type-grid');
    g.innerHTML = '';
    P.TYPES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'type-btn' + (t.id === state.type ? ' active' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', t.id === state.type);
      b.dataset.type = t.id;
      b.innerHTML = '<span class="tile" style="--tint:' + (t.tint || '#8e8e93') + '">' + iconSvg(t.icon) + '</span><span>' + escHtml(t.label) + '</span>';
      b.onclick = function () {
        if (state.type === t.id) return;
        state.type = t.id; buildTypeGrid(); buildForm(); schedule();
        focusFirstField();
      };
      g.appendChild(b);
    });
  }
  // With a mouse or trackpad, put the cursor in the first empty field so typing just works.
  // On phones this would pop up the keyboard over the page, so it's left to the person.
  function focusFirstField() {
    if (!finePointer || state.mode !== 'single') return;
    var t = P.byId(state.type), vals = fieldsFor(t.id);
    for (var i = 0; i < t.fields.length; i++) {
      var fd = t.fields[i];
      if (fd.autofocus && !vals[fd.id]) {
        var el = $('f-' + t.id + '-' + fd.id);
        if (el) el.focus({ preventScroll: true });
        return;
      }
    }
  }
  // fields whose value decides which other fields show; their value also picks a field's
  // placeholderFor / labelFor entry (the Payment app picks the amount field and the placeholder)
  function drivers(t) {
    var keys = {};
    t.fields.forEach(function (fd) { Object.keys(fd.showIf || {}).forEach(function (k) { keys[k] = 1; }); });
    return keys;
  }
  function buildForm() {
    var t = P.byId(state.type), vals = fieldsFor(t.id), form = $('content-form'), drive = drivers(t);
    var choice = function (map) { if (!map) return null; for (var k in drive) if (map[vals[k]] != null) return map[vals[k]]; return null; };
    form.innerHTML = '';
    t.fields.forEach(function (fd) {
      if (!P.visible(fd, vals)) return;
      var id = 'f-' + t.id + '-' + fd.id, wrap, input;
      if (fd.type === 'checkbox') {
        wrap = document.createElement('label');
        wrap.className = 'check';
        var text = document.createElement('span');
        text.textContent = fd.label;
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!vals[fd.id];
        wrap.appendChild(text);
        wrap.appendChild(input);
      } else {
        wrap = document.createElement('div');
        wrap.className = 'field' + (fd.half ? ' half' : '');
        var lab = document.createElement('label');
        lab.htmlFor = id;
        lab.textContent = choice(fd.labelFor) || fd.label;
        wrap.appendChild(lab);
        if (fd.type === 'textarea') {
          input = document.createElement('textarea');
          input.rows = 3;
        } else if (fd.type === 'select') {
          input = document.createElement('select');
          fd.options.forEach(function (o) {
            var op = document.createElement('option');
            op.value = o[0]; op.textContent = o[1];
            input.appendChild(op);
          });
        } else {
          input = document.createElement('input');
          input.type = fd.type;
          if (fd.step) input.step = fd.step;
          if (fd.type === 'url' || fd.type === 'email') { input.autocapitalize = 'off'; input.spellcheck = false; }
          if (fd.type === 'url') input.inputMode = 'url';
        }
        var ph = choice(fd.placeholderFor) || fd.placeholder;
        if (ph) input.placeholder = ph;
        input.value = vals[fd.id] != null ? vals[fd.id] : '';
        wrap.appendChild(input);
        if (fd.hint) {
          var hint = document.createElement('p');
          hint.className = 'hint';
          hint.textContent = fd.hint;
          wrap.appendChild(hint);
        }
        if (fd.secret) {
          var note = document.createElement('p');
          note.className = 'hint';
          note.textContent = 'Not saved on this device. It goes into the code and share links only.';
          wrap.appendChild(note);
        }
      }
      input.id = id;
      input.name = fd.id;
      function changed() {
        vals[fd.id] = fd.type === 'checkbox' ? input.checked : input.value;
        if (drive[fd.id]) { buildForm(); var again = $(id); if (again) again.focus({ preventScroll: true }); }
        schedule();
      }
      input.addEventListener(fd.type === 'checkbox' || fd.type === 'select' ? 'change' : 'input', changed);
      form.appendChild(wrap);
    });
    if (t.id === 'location') {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn quiet small';
      b.textContent = 'Use my current location';
      b.style.gridColumn = '1 / -1';
      b.style.justifySelf = 'start';
      b.onclick = function () {
        if (!navigator.geolocation) return toast('Location is not available in this browser');
        navigator.geolocation.getCurrentPosition(function (p) {
          vals.lat = p.coords.latitude.toFixed(6); vals.lng = p.coords.longitude.toFixed(6);
          buildForm(); schedule();
        }, function () { toast('Could not get your location'); });
      };
      form.appendChild(b);
    }
  }

  /* ---------- design controls ---------- */
  var SAMPLE = [
    [1, 0, 1, 1, 0],
    [1, 1, 0, 1, 1],
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [1, 1, 0, 1, 1]
  ];
  function dotThumb(style) {
    var s = 8, d = '';
    function dk(r, c) { return r >= 0 && c >= 0 && r < 5 && c < 5 && SAMPLE[r][c]; }
    for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) {
      if (!dk(r, c)) continue;
      d += R.dotPath(style, c * s, r * s, s, s, { t: dk(r - 1, c), r: dk(r, c + 1), b: dk(r + 1, c), l: dk(r, c - 1) });
    }
    return '<svg viewBox="-2 -2 44 44"><path d="' + d + '" fill="currentColor"/></svg>';
  }
  function eyeThumb(kind, style) {
    var c = 6, g = [0, 6, 12, 18, 24, 30, 36, 42]; // an eye's 8 grid lines
    if (kind === 'frame') return '<svg viewBox="-2 -2 46 46"><path d="' + R.eyeFramePath(style, g, g, c, 'tl') + '" fill="currentColor" fill-rule="evenodd"/><path d="' + R.eyeBallPath('square', g, g, c, 'tl') + '" fill="currentColor" opacity=".3"/></svg>';
    return '<svg viewBox="-2 -2 46 46"><path d="' + R.eyeFramePath('square', g, g, c, 'tl') + '" fill="currentColor" fill-rule="evenodd" opacity=".3"/><path d="' + R.eyeBallPath(style, g, g, c, 'tl') + '" fill="currentColor"/></svg>';
  }
  var sampleModel = R.buildMatrix('FreeQR', 'L');
  function svgDataUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  function frameThumb(style) {
    var svg = R.toSVG(sampleModel, { fg: '#374151', bg: '#ffffff', margin: 2, frame: { style: style, text: 'SCAN ME', color: '#4f46e5', textColor: '#ffffff' } }, 120);
    return '<img alt="" src="' + svgDataUrl(svg) + '">';
  }
  function optGrid(el, list, key, thumb) {
    el.innerHTML = '';
    list.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (getKey(key) === o[0] ? ' active' : '');
      b.dataset.value = o[0];
      b.innerHTML = thumb(o[0]) + '<span>' + o[1] + '</span>';
      b.setAttribute('aria-pressed', getKey(key) === o[0]);
      b.onclick = function () { setKey(key, o[0]); syncDesignUI(); schedule(); };
      el.appendChild(b);
    });
  }
  function getKey(path) {
    return path.split('.').reduce(function (o, k) { return o[k]; }, state.design);
  }
  // e.g. setKey('gradient.angle', 90): the Design module clamps and validates the value
  function setKey(path, v) {
    var patch = {}, o = patch, ks = path.split('.');
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]] = {};
    o[ks[ks.length - 1]] = v;
    state.design = D.update(state.design, patch);
  }
  function buildDesignControls() {
    var cat = D.CATALOGUE;
    optGrid($('dot-styles'), cat.dotStyles, 'dotStyle', dotThumb);
    optGrid($('eye-frames'), cat.eyeFrames, 'eyeFrame', function (s) { return eyeThumb('frame', s); });
    optGrid($('eye-balls'), cat.eyeBalls, 'eyeBall', function (s) { return eyeThumb('ball', s); });
    optGrid($('frame-styles'), cat.frames, 'frame.style', frameThumb);

    var li = $('logo-icons');
    li.innerHTML = '';
    cat.logoIcons.forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (state.design.logo.kind === 'icon' && state.design.logo.icon === name ? ' active' : '');
      b.dataset.value = name;
      b.title = name;
      b.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="currentColor"/><g transform="translate(11 11) scale(1.083)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[name] + '"/></g></svg>';
      b.onclick = function () {
        uploads++;
        state.design = D.withLogo(state.design, { icon: name });
        designChanged();
      };
      li.appendChild(b);
    });

    var sw = $('color-presets');
    sw.innerHTML = '';
    D.PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.title = p.name;
      b.setAttribute('aria-label', p.name);
      b.style.background = p.c2 ? 'linear-gradient(135deg,' + p.fg + ',' + p.c2 + ')' : p.fg;
      b.onclick = function () {
        state.design = D.withPreset(state.design, p.name);
        designChanged();
      };
      sw.appendChild(b);
    });

    var ch = $('frame-text-chips');
    ch.innerHTML = '';
    FRAME_TEXTS.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = t;
      b.onclick = function () {
        state.design = D.withFrameText(state.design, t);
        syncDesignUI(); schedule();
      };
      ch.appendChild(b);
    });

    buildTemplates();
  }
  function buildTemplates() {
    var el = $('templates');
    el.innerHTML = '';
    D.TEMPLATES.forEach(function (t) {
      var d = D.update(D.withTemplate(D.defaults(), t.name), { margin: 2 });
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tpl'; b.title = t.name + ' style';
      var c = R.toCanvas(sampleModel, D.renderOptions(d, null), 140, null);
      b.appendChild(c);
      var s = document.createElement('span'); s.textContent = t.name;
      b.appendChild(s);
      b.onclick = function () {
        state.design = D.withTemplate(state.design, t.name);
        designChanged();
      };
      el.appendChild(b);
    });
  }

  // two-way color input (picker + hex text)
  function bindColor(id, path) {
    var picker = $(id), hex = $(id + '-hex');
    picker.addEventListener('input', function () { setKey(path, picker.value); hex.value = picker.value.toUpperCase(); onColorChange(); });
    hex.addEventListener('input', function () {
      var v = hex.value.trim();
      if (v[0] !== '#') v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) { setKey(path, v.toLowerCase()); picker.value = v.toLowerCase(); onColorChange(); }
    });
  }
  function onColorChange() {
    if (state.design.logo.kind === 'icon') refreshLogo(schedule); else schedule();
    updateIconColor();
  }
  function updateIconColor() {
    $('logo-icons').style.color = state.design.fg;
  }
  function bindCheck(id, path, after) {
    $(id).addEventListener('change', function () { setKey(path, $(id).checked); if (after) after(); syncDesignUI(); onColorChange(); });
  }

  function marginText(d) { return d.margin + '%'; }
  function syncDesignUI() {
    var d = state.design;
    [['fg', d.fg], ['bg', d.bg], ['grad-c2', d.gradient.c2], ['eye-frame-c', d.eyeColor.frame], ['eye-ball-c', d.eyeColor.ball],
     ['frame-color', d.frame.color], ['frame-text-color', d.frame.textColor]].forEach(function (p) {
      $(p[0]).value = p[1]; $(p[0] + '-hex').value = p[1].toUpperCase();
    });
    $('transparent').checked = d.transparent;
    $('grad-on').checked = d.gradient.on;
    $('grad-opts').classList.toggle('hidden', !d.gradient.on);
    $('grad-type').value = d.gradient.type;
    $('grad-angle').value = d.gradient.angle;
    $('grad-angle-out').textContent = d.gradient.angle + '°';
    $('grad-angle').disabled = d.gradient.type === 'radial';
    $('eye-custom').checked = d.eyeColor.custom;
    $('eye-opts').classList.toggle('hidden', !d.eyeColor.custom);
    $('logo-size').value = Math.round(d.logo.size * 100);
    $('logo-size-out').textContent = Math.round(d.logo.size * 100) + '%';
    syncLogoUI(d);
    $('frame-text').value = d.frame.text;
    $('frame-opts').classList.toggle('hidden', d.frame.style === 'none');
    $('frame-text-color').closest('.field').classList.toggle('hidden', d.frame.style === 'outline');
    $('ec').value = d.ec;
    $('margin').value = d.margin;
    $('margin-out').textContent = marginText(d);
    $('transparent-quick').checked = d.transparent;
    [['dot-styles', d.dotStyle], ['eye-frames', d.eyeFrame], ['eye-balls', d.eyeBall], ['frame-styles', d.frame.style],
     ['logo-icons', d.logo.kind === 'icon' ? d.logo.icon : null]].forEach(function (p) {
      Array.prototype.forEach.call($(p[0]).children, function (b) {
        var on = b.dataset.value === p[1];
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on);
      });
    });
    paintRanges();
    updateIconColor();
  }

  // The logo panel: the drop area when there's no uploaded logo, otherwise the current logo with
  // Replace / Remove; options for size, the dots behind it, its background and a white backing.
  function syncLogoUI(d) {
    var up = d.logo.kind === 'upload';
    $('dropzone').classList.toggle('hidden', up);
    $('logo-current').classList.toggle('hidden', !up);
    $('logo-opts').classList.toggle('hidden', !d.logo.kind);
    if (up && logoImg) $('logo-thumb').src = logoImg._src;
    var bg = up && logoInfo ? logoInfo.background : null;
    $('logo-cur-note').textContent = !up ? '' : bg === 'transparent' ? 'Transparent background' :
      bg === 'solid' ? (d.logo.removeBg ? 'Background removed' : 'Solid background') : 'Uploaded image';
    // only an upload with one solid background color can have it removed
    $('logo-removebg-row').classList.toggle('hidden', !(up && bg === 'solid'));
    $('logo-removebg').checked = d.logo.removeBg;
    $('logo-backdrop').checked = d.logo.backdrop;
    Array.prototype.forEach.call($('logo-clear').children, function (b) { b.setAttribute('aria-checked', b.dataset.value === d.logo.clear); });
    $('logo-clear-hint').textContent = D.CATALOGUE.logoClear.filter(function (o) { return o[0] === d.logo.clear; })[0][2];
  }

  function bindDesign() {
    bindColor('fg', 'fg');
    bindColor('bg', 'bg');
    bindColor('grad-c2', 'gradient.c2');
    bindColor('eye-frame-c', 'eyeColor.frame');
    bindColor('eye-ball-c', 'eyeColor.ball');
    bindColor('frame-color', 'frame.color');
    bindColor('frame-text-color', 'frame.textColor');
    bindCheck('transparent', 'transparent');
    bindCheck('grad-on', 'gradient.on');
    bindCheck('eye-custom', 'eyeColor.custom');
    bindCheck('logo-backdrop', 'logo.backdrop');
    $('logo-removebg').onchange = function () { state.design = D.withLogoBackgroundRemoved(state.design, this.checked); designChanged(); };
    var lc = $('logo-clear');
    D.CATALOGUE.logoClear.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.value = o[0]; b.textContent = o[1]; b.title = o[2];
      b.onclick = function () { setKey('logo.clear', o[0]); syncDesignUI(); schedule(); };
      lc.appendChild(b);
    });
    $('logo-replace').onclick = function () { $('logo-file').click(); };
    var lim = D.LIMITS;
    $('grad-angle').min = lim.angle.min; $('grad-angle').max = lim.angle.max;
    $('logo-size').min = Math.round(lim.logoSize.min * 100); $('logo-size').max = Math.round(lim.logoSize.max * 100);
    $('margin').min = lim.margin.min; $('margin').max = lim.margin.max;
    $('frame-text').maxLength = lim.frameText;
    $('grad-type').onchange = function () { setKey('gradient.type', this.value); syncDesignUI(); schedule(); };
    $('grad-angle').oninput = function () { setKey('gradient.angle', +this.value); $('grad-angle-out').textContent = this.value + '°'; schedule(); };
    $('logo-size').oninput = function () { setKey('logo.size', this.value / 100); $('logo-size-out').textContent = this.value + '%'; schedule(); };
    $('frame-text').oninput = function () { setKey('frame.text', this.value); schedule(); };
    $('ec').onchange = function () { setKey('ec', this.value); schedule(); };
    $('margin').oninput = function () { setKey('margin', +this.value); $('margin-out').textContent = marginText(state.design); schedule(); };
    $('transparent-quick').onchange = function () { setKey('transparent', this.checked); syncDesignUI(); onColorChange(); };
    $('goto-advanced').onclick = function () {
      document.querySelector('.dtab[data-tab="advanced"]').click();
      $('design-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    $('reset-design').onclick = function () {
      state.design = D.defaults();
      designChanged();
      toast('Design reset');
    };
    $('logo-remove').onclick = function () {
      uploads++;
      state.design = D.withLogo(state.design, null);
      designChanged();
    };

    // design tabs
    Array.prototype.forEach.call(document.querySelectorAll('.dtab'), function (t) {
      t.onclick = function () {
        state.tab = t.dataset.tab;
        Array.prototype.forEach.call(document.querySelectorAll('.dtab'), function (x) {
          x.classList.toggle('active', x === t); x.setAttribute('aria-selected', x === t);
        });
        Array.prototype.forEach.call(document.querySelectorAll('.dpanel'), function (p) {
          p.classList.toggle('hidden', p.dataset.panel !== t.dataset.tab);
        });
      };
    });

    // logo upload
    var dz = $('dropzone'), file = $('logo-file');
    dz.onclick = function () { file.click(); };
    dz.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
    file.onchange = function () { if (file.files[0]) loadLogoFile(file.files[0]); file.value = ''; };
    dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = function () { dz.classList.remove('drag'); };
    dz.ondrop = function (e) {
      e.preventDefault(); dz.classList.remove('drag');
      if (e.dataTransfer.files[0]) loadLogoFile(e.dataTransfer.files[0]);
    };
  }

  function loadLogoFile(f) {
    if (!/^image\//.test(f.type)) return toast('Please choose an image file');
    if (f.size > 8 * 1024 * 1024) return toast('That image is larger than 8 MB');
    var rd = new FileReader();
    rd.onload = function () {
      var src = rd.result;
      if (f.type === 'image/svg+xml') return useLogo(src);
      // shrink big photos so they stay light in history and share links
      var img = new Image();
      img.onload = function () {
        var max = 600, w = img.naturalWidth, h = img.naturalHeight;
        if (w <= max && h <= max) return useLogo(src);
        var k = max / Math.max(w, h), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        useLogo(c.toDataURL('image/png'));
      };
      img.src = src;
    };
    rd.readAsDataURL(f);
  }
  // A new upload: if it sits on a plain light background (a logo saved as JPG, say), that
  // background is removed straight away so the logo floats on the code. A dark or colored
  // background is kept, since it may be part of the logo; the switch can remove it.
  var lastAnalysis = null, uploads = 0;
  // the background of an image, looked at once per image
  function analysed(src, pixels) {
    if (!lastAnalysis || lastAnalysis.src !== src) lastAnalysis = { src: src, info: LG.analyse(pixels) };
    return lastAnalysis.info;
  }
  function useLogo(src) {
    var mine = ++uploads; // if another image is chosen while this one loads, the newer one wins
    loadImage(src, function (img) {
      if (mine !== uploads) return;
      var px = pixelsOf(img, 600), info = px ? analysed(src, px.data) : { background: 'none' };
      var auto = info.background === 'solid' && info.light;
      state.design = D.withLogo(state.design, { src: src, removeBg: auto, seeThrough: info.background === 'transparent' });
      designChanged(function () { toast(auto ? 'Logo added. Its white background was removed.' : 'Logo added'); });
    }, function () { if (mine === uploads) toast('That image could not be loaded'); });
  }

  /* ---------- downloads ---------- */
  function slug() {
    return P.fileName(state.type, fieldsFor(state.type));
  }
  function exportCanvas(flatten) {
    var c = R.toCanvas(lastModel, renderOpts(), O.pixels(state.output), logoImg);
    if (!flatten) return c;
    var f = document.createElement('canvas');
    f.width = c.width; f.height = c.height;
    var ctx = f.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, f.width, f.height);
    ctx.drawImage(c, 0, 0);
    return f;
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) {
        if (b) return res(b);
        toast('That size is too large for this device. Try a smaller size.');
        rej(new Error('canvas too large'));
      }, type, q);
    });
  }
  // In print mode, PNG/JPG record the resolution that makes them print at the chosen size.
  // Pixel-size downloads record none.
  function withDpi(bytes, type) {
    var dpi = O.fileDpi(state.output);
    if (!dpi) return bytes;
    return type === 'image/png' ? X.withPngDpi(bytes, dpi) : X.withJpegDpi(bytes, dpi);
  }
  function imageBlob(flatten, type) {
    return toBlob(exportCanvas(flatten), type, 0.95).then(function (b) { return b.arrayBuffer(); }).then(function (ab) {
      return new Blob([withDpi(new Uint8Array(ab), type)], { type: type });
    });
  }
  function heightRatio() {
    var L = R.layout(lastModel, renderOpts(), 1000);
    return L.H / L.T;
  }
  // One download button for the chosen format (remembered on this device).
  var FORMATS = {
    png: function () { return imageBlob(false, 'image/png'); },
    jpg: function () { return imageBlob(true, 'image/jpeg'); },
    svg: function () {
      var svg = R.toSVG(lastModel, renderOpts(), O.pixels(state.output), O.svgWidth(state.output));
      return Promise.resolve(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml' }));
    },
    pdf: function () {
      var c = exportCanvas(true);
      var bytes = X.dataUrlToBytes(c.toDataURL('image/jpeg', 0.95));
      return Promise.resolve(X.makePdf(bytes, c.width, c.height, O.pdfInches(state.output)));
    }
  };
  function download(format) {
    flush();
    if (!lastModel || !FORMATS[format]) return;
    FORMATS[format]().then(function (b) { X.download(b, 'qr-' + slug() + '.' + format); saved(format.toUpperCase()); }, function () {});
  }
  function setFormat(f) {
    if (!FORMATS[f]) f = 'png';
    state.format = f;
    Array.prototype.forEach.call(document.querySelectorAll('[data-format]'), function (b) { b.setAttribute('aria-checked', b.dataset.format === f); });
    $('download').textContent = 'Download ' + f.toUpperCase();
    $('dock-download').setAttribute('aria-label', 'Download ' + f.toUpperCase());
  }
  function bindDownloads() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-format]'), function (b) {
      b.onclick = function () { setFormat(b.dataset.format); autosave(); };
    });
    $('download').onclick = function () { download(state.format); };
    $('dock-download').onclick = function () { download(state.format); };
    $('copy-img').onclick = function () {
      flush();
      if (!lastModel) return;
      if (!navigator.clipboard || !window.ClipboardItem) return toast('Your browser can\'t copy images. Use Download instead.');
      var p = toBlob(exportCanvas(false), 'image/png');
      navigator.clipboard.write([new ClipboardItem({ 'image/png': p })]).then(function () {
        toast('Image copied. Paste it anywhere.'); addHistory();
      }, function () { toast('Copy was blocked by the browser. Use Download instead.'); });
    };
    $('share-link').onclick = function () {
      flush();
      if (!lastModel) return;
      copyText(shareUrl()).then(function () {
        toast(state.design.logo.kind === 'upload' ? 'Link copied (uploaded logos are not included in links)' : 'Link copied. Anyone with it can open and download this QR code.');
        addHistory();
      });
    };
    $('share-native').onclick = function () {
      flush();
      if (!lastModel) return;
      toBlob(exportCanvas(false), 'image/png').then(function (b) {
        var file = new File([b], 'qr-' + slug() + '.png', { type: 'image/png' });
        var data = { files: [file], title: 'QR code', text: 'Scan this QR code' };
        if (navigator.canShare && navigator.canShare(data)) {
          navigator.share(data).then(addHistory, function () {});
        } else if (navigator.share) {
          navigator.share({ title: 'QR code', url: shareUrl() }).then(addHistory, function () {});
        } else {
          copyText(shareUrl()).then(function () { toast('Sharing isn\'t supported here, so the link was copied instead'); });
        }
      }, function () {});
    };
  }
  /* ---------- download size ---------- */
  function setOutput(patch) {
    state.output = O.update(state.output, patch);
    syncOutputUI();
    if (lastModel) { $('warn').classList.add('hidden'); updateWarnings(); updateMeta(); }
    autosave();
  }
  function syncOutputUI() {
    var o = state.output;
    Array.prototype.forEach.call(document.querySelectorAll('[data-size-mode]'), function (b) {
      b.setAttribute('aria-checked', b.dataset.sizeMode === o.mode);
    });
    $('size-px').classList.toggle('hidden', o.mode !== 'px');
    $('size-print').classList.toggle('hidden', o.mode !== 'print');
    if (document.activeElement !== $('px-input')) $('px-input').value = o.px;
    if (document.activeElement !== $('print-size')) $('print-size').value = o.size;
    $('print-unit').value = o.unit;
    $('print-dpi').value = o.dpi;
    buildChips($('px-chips'), O.PRESETS.px, function (v) { return v + ' px'; }, o.mode === 'px' ? o.px : null, function (v) { setOutput({ px: v }); });
    buildChips($('print-chips'), O.PRESETS[o.unit], function (v) { return v + ' ' + o.unit; }, o.mode === 'print' ? o.size : null, function (v) { setOutput({ size: v }); });
    $('size-out').textContent = lastModel ? O.describe(o, heightRatio()) : O.describe(o, 1);
    $('size-sum').textContent = o.mode === 'px' ? o.px + ' × ' + o.px + ' px' : o.size + ' ' + o.unit + ' · ' + o.dpi + ' DPI';
  }
  function buildChips(el, values, label, current, pick) {
    el.innerHTML = '';
    values.forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = label(v);
      b.setAttribute('aria-pressed', v === current);
      b.onclick = function () { pick(v); };
      el.appendChild(b);
    });
  }
  function bindOutput() {
    $('print-dpi').innerHTML = O.LIMITS.dpi.options.map(function (d) { return '<option value="' + d + '">' + d + ' DPI</option>'; }).join('');
    $('px-input').min = O.LIMITS.px.min; $('px-input').max = O.LIMITS.px.max;
    Array.prototype.forEach.call(document.querySelectorAll('[data-size-mode]'), function (b) {
      b.onclick = function () { setOutput({ mode: b.dataset.sizeMode }); };
    });
    // apply typed numbers as they change, but only re-format the box when the person leaves it
    $('px-input').oninput = function () { if (+this.value >= O.LIMITS.px.min) setOutput({ px: +this.value }); };
    $('px-input').onchange = function () { if (+this.value > 0) setOutput({ px: +this.value }); this.value = state.output.px; };
    $('print-size').oninput = function () { if (+this.value > 0) setOutput({ size: +this.value }); };
    $('print-size').onchange = function () { setOutput({ size: +this.value }); this.value = state.output.size; };
    $('print-unit').onchange = function () { setOutput({ unit: this.value }); $('print-size').value = state.output.size; };
    $('print-dpi').onchange = function () { setOutput({ dpi: +this.value }); };
  }

  function saved(fmt) { toast(fmt + ' downloaded'); addHistory(); }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).catch(fallback);
    return fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      ta.remove();
      return Promise.resolve();
    }
  }

  /* ---------- share links ---------- */
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function shareUrl() {
    var s = { v: 1, t: state.type, f: fieldsFor(state.type), d: D.portable(state.design) };
    return location.origin + location.pathname + '#s=' + b64urlEncode(JSON.stringify(s));
  }
  // true when a share link was loaded, 'old' when it was for a type FreeQR no longer has
  // (its design still loads), false when there is no share link
  function loadFromHash() {
    var m = location.hash.match(/#s=([A-Za-z0-9_-]+)/);
    if (!m) return false;
    try {
      var s = JSON.parse(b64urlDecode(m[1]));
      if (!applySaved(s.t, s.f, s.d)) return 'old';
      return true;
    } catch (e) { return false; }
  }
  // Returns false when the saved code is of a type FreeQR no longer has (its design still loads).
  function applySaved(type, fields, design) {
    var u = P.upgrade(type, fields), ok = !!type && P.byId(u.type).id === u.type;
    if (ok) {
      state.type = u.type;
      state.fields[u.type] = P.sanitizeFields(u.type, u.fields);
    }
    if (design) state.design = D.sanitize(design);
    return ok;
  }

  /* ---------- autosave + history ---------- */
  var LS_STATE = 'freeqr.state.v1', LS_HIST = 'freeqr.history.v1';
  var saveTimer = 0;
  // what gets saved on the device: every type's fields, minus secrets such as WiFi passwords
  function savedFields() {
    var out = {};
    Object.keys(state.fields).forEach(function (t) { out[t] = P.withoutSecrets(t, state.fields[t]); });
    return out;
  }
  function autosave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var fields = savedFields();
      try {
        localStorage.setItem(LS_STATE, JSON.stringify({ v: D.SAVE_VERSION, type: state.type, fields: fields, design: state.design, output: state.output, format: state.format }));
      } catch (e) {
        try {
          var d = D.portable(state.design);
          localStorage.setItem(LS_STATE, JSON.stringify({ v: D.SAVE_VERSION, type: state.type, fields: fields, design: d, output: state.output, format: state.format }));
        } catch (e2) { /* storage full or blocked */ }
      }
    }, 300);
  }
  function loadAutosave() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_STATE) || 'null');
      if (!s) return;
      state.fields = {};
      var saved = P.upgradeSaved(s.fields); // fields saved by older versions
      P.TYPES.forEach(function (t) { if (saved[t.id]) state.fields[t.id] = P.withoutSecrets(t.id, saved[t.id]); });
      if (s.type) state.type = P.byId(P.upgrade(s.type).type).id;
      if (s.design) state.design = D.upgradeSaved(s.design, s.v);
      state.output = O.sanitize(s.output != null ? s.output : s.exportSize, LOCALE); // exportSize: saved by older versions
      if (s.format) state.format = s.format;
    } catch (e) { /* ignore */ }
  }
  function getHistory() {
    try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch (e) { return []; }
  }
  function setHistory(h) {
    while (h.length) {
      try { localStorage.setItem(LS_HIST, JSON.stringify(h)); return; } catch (e) { h.pop(); }
    }
    try { localStorage.removeItem(LS_HIST); } catch (e) { /* ignore */ }
  }
  // A recent-codes entry never holds a secret: not in its fields, its payload or its thumbnail
  // (a thumbnail of a WiFi code would itself contain the password).
  function historyEntry(type, fields, design, opts, img) {
    var safe = P.withoutSecrets(type, fields), payload = P.payload(type, safe);
    if (!payload) return null;
    var model;
    try { model = R.buildMatrix(payload, D.effectiveEc(design)); } catch (e) { return null; }
    if (design.logo.kind === 'upload' && design.logo.src.length > 250000) design = D.portable(design);
    return {
      id: Date.now(), type: type, label: P.label(type, safe), payload: payload, fields: safe, design: design,
      thumb: R.toCanvas(model, opts, 160, img).toDataURL('image/png')
    };
  }
  // entries saved before passwords stopped being kept: rebuild them without the secret
  function scrubHistory() {
    var h = getHistory(), changed = false;
    h = h.map(function (x) {
      if (!x || !P.hasSecrets(x.type, x.fields)) return x;
      changed = true;
      var d = D.sanitize(x.design), e = historyEntry(x.type, x.fields, d, D.renderOptions(d, null), null);
      if (e) e.id = x.id;
      return e;
    }).filter(Boolean);
    if (changed) setHistory(h);
  }
  function addHistory() {
    if (state.mode !== 'single' || !lastModel) return;
    var entry = historyEntry(state.type, fieldsFor(state.type), state.design, renderOpts(), logoImg);
    if (!entry) return;
    var h = getHistory().filter(function (x) { return !(x.payload === entry.payload && JSON.stringify(x.design) === JSON.stringify(entry.design)); });
    h.unshift(entry);
    setHistory(h.slice(0, 16));
    renderHistory();
  }
  function renderHistory() {
    var h = getHistory(), el = $('history');
    el.innerHTML = '';
    $('history-empty').classList.toggle('hidden', h.length > 0);
    $('clear-history').classList.toggle('hidden', !h.length);
    h.forEach(function (x) {
      var d = document.createElement('div');
      d.className = 'hist';
      d.tabIndex = 0;
      d.title = x.label + ' (click to open)';
      d.innerHTML = '<img alt=""><span></span><button class="del" type="button" aria-label="Remove">×</button>';
      d.querySelector('img').src = x.thumb;
      d.querySelector('span').textContent = x.label || x.type;
      d.onclick = function (e) {
        if (e.target.classList.contains('del')) {
          setHistory(getHistory().filter(function (y) { return y.id !== x.id; }));
          return renderHistory();
        }
        var known = P.upgrade(x.type).type;
        if (P.byId(known).id !== known) return toast('FreeQR no longer makes this kind of code, but the code itself still works.');
        setMode('single');
        applySaved(x.type, x.fields, x.design);
        buildTypeGrid(); buildForm();
        designChanged();
        toast('Opened "' + (x.label || x.type) + '"' + (P.byId(state.type).fields.some(function (fd) { return fd.secret; }) ? '. Type the password again.' : ''));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
      d.onkeydown = function (e) { if (e.key === 'Enter') d.onclick(e); };
      el.appendChild(d);
    });
  }

  /* ---------- bulk ---------- */
  function setMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll('.mode-tab'), function (t) {
      var on = t.dataset.mode === mode;
      t.classList.toggle('active', on); t.setAttribute('aria-selected', on);
    });
    $('single-pane').classList.toggle('hidden', mode !== 'single');
    $('bulk-card').classList.toggle('hidden', mode !== 'bulk');
    $('download-box').classList.toggle('hidden', mode === 'bulk');
    $('bulk-note').classList.toggle('hidden', mode !== 'bulk');
    schedule();
  }
  function bindBulk() {
    Array.prototype.forEach.call(document.querySelectorAll('.mode-tab'), function (t) {
      t.onclick = function () { setMode(t.dataset.mode); };
    });
    // "name, content" toggle, inserted after the textarea
    var lab = document.createElement('label');
    lab.className = 'check';
    lab.innerHTML = '<span>Lines start with a file name <small>Like <code>menu, example.com/menu</code></small></span><input type="checkbox" id="bulk-named">';
    $('bulk-input').closest('.field').after(lab);
    var userTouched = false;
    $('bulk-named').onchange = function () { userTouched = true; schedule(); };
    $('bulk-input').oninput = function () {
      if (!userTouched) {
        var lines = this.value.split(/\r?\n/).filter(function (l) { return l.trim(); });
        var kind = $('bulk-kind').value;
        var withComma = lines.filter(function (l) { return l.indexOf(',') > 0; });
        $('bulk-named').checked = kind !== 'text' && withComma.length > 0 && withComma.every(function (l) {
          var sp = splitNamed(l.trim());
          if (!sp || !sp.name || !sp.content) return false;
          // the name part must not itself look like the content (e.g. "example.com/?q=40.7,-73.9")
          return sp.name.length <= 60 && !P.looksLike(kind, sp.name) && !/[\/:@?]/.test(sp.name) && P.looksLike(kind, sp.content);
        });
      }
      schedule();
    };
    $('bulk-kind').onchange = function () { $('bulk-input').oninput.call($('bulk-input')); };
    $('bulk-file').onchange = function () {
      var f = this.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { $('bulk-input').value = String(rd.result); $('bulk-input').oninput.call($('bulk-input')); };
      rd.readAsText(f);
      this.value = '';
    };
    $('bulk-go').onclick = runBulk;
  }
  function runBulk() {
    var items = bulkItems();
    var st = $('bulk-status');
    if (!items.length) { st.textContent = 'Add at least one line first.'; return; }
    var fmt = $('bulk-format').value, size = O.pixels(state.output), opts = renderOpts(), ec = effectiveEc();
    var files = [], failed = [], used = {}, i = 0;
    $('bulk-go').disabled = true;
    st.innerHTML = '<div>Making ' + items.length + ' QR codes…</div><div class="bar"><i></i></div>';
    var bar = st.querySelector('i');
    function name(it, idx) {
      var base = (it.name || it.content).replace(/^https?:\/\//i, '').toLowerCase().replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'qr';
      if (!it.name) base = String(idx + 1).padStart(3, '0') + '-' + base;
      var n = base, k = 2;
      while (used[n]) n = base + '-' + (k++);
      used[n] = 1;
      return n + '.' + fmt;
    }
    function step() {
      var end = Math.min(items.length, i + 4);
      var jobs = [];
      for (; i < end; i++) {
        (function (it, idx) {
          var model;
          try { model = R.buildMatrix(it.payload, ec); } catch (e) { failed.push(it.content + ' (too long)'); return; }
          if (!verify(model, opts, it.payload)) failed.push(it.content + ' (test scan failed)');
          var fn = name(it, idx);
          if (fmt === 'svg') {
            files.push({ name: fn, data: new TextEncoder().encode(R.toSVG(model, opts, size, O.svgWidth(state.output))) });
          } else {
            jobs.push(toBlob(R.toCanvas(model, opts, size, logoImg), 'image/png').then(function (b) { return b.arrayBuffer(); })
              .then(function (ab) { files.push({ name: fn, data: withDpi(new Uint8Array(ab), 'image/png'), idx: idx }); },
                function () { failed.push(it.content + ' (too large to render)'); }));
          }
        })(items[i], i);
      }
      Promise.all(jobs).then(function () {
        bar.style.width = (100 * i / items.length) + '%';
        if (i < items.length) return setTimeout(step, 0);
        files.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        X.download(X.makeZip(files), 'qr-codes.zip');
        $('bulk-go').disabled = false;
        var ok = items.length - failed.length;
        st.innerHTML = '<div class="scan-status ' + (failed.length ? 'bad' : 'ok') + '" id="bulk-result" data-ok="' + ok + '" data-total="' + items.length + '">' +
          (failed.length ? '✗ ' : '✓ ') + 'Made ' + files.length + ' QR codes. ' + ok + ' of ' + items.length + ' passed the test scan.</div>' +
          (failed.length ? '<p class="hint">Check: ' + failed.map(escHtml).join(', ') + '</p>' : '');
      });
    }
    setTimeout(step, 30);
  }

  /* ---------- misc ---------- */
  function escHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  var toastTimer = 0;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  $('clear-history').onclick = function () { setHistory([]); renderHistory(); toast('History cleared'); };

  // Sliders show their filled part in the accent color (WebKit has no built-in way to do that)
  function paintRanges() {
    Array.prototype.forEach.call(document.querySelectorAll('input[type=range]'), function (r) {
      var min = +r.min || 0, max = +r.max || 100;
      r.style.setProperty('--pct', (100 * (r.value - min) / (max - min || 1)) + '%');
    });
  }
  document.addEventListener('input', function (e) { if (e.target.type === 'range') paintRanges(); });

  // Fields that start filled in (frame label, colors, sizes) select their text when you click in,
  // so typing replaces it instead of adding to it.
  function selectOnFocus(el) {
    el.addEventListener('focus', function () { setTimeout(function () { if (document.activeElement === el) el.select(); }, 0); });
  }
  ['frame-text', 'px-input', 'print-size', 'fg-hex', 'bg-hex', 'grad-c2-hex', 'eye-frame-c-hex', 'eye-ball-c-hex', 'frame-color-hex', 'frame-text-color-hex']
    .forEach(function (id) { selectOnFocus($(id)); });

  /* ---------- boot ---------- */
  loadAutosave();
  scrubHistory();
  var fromLink = loadFromHash();
  buildTypeGrid();
  buildForm();
  buildDesignControls();
  bindDesign();
  bindDownloads();
  bindOutput();
  bindBulk();
  setFormat(state.format);
  syncDesignUI();
  renderHistory();
  refreshLogo(function () { syncDesignUI(); render(); });
  if (!location.hash) focusFirstField();
  var OLD_LINK = 'This link is for a kind of code FreeQR no longer makes. Its design was loaded.';
  if (fromLink) {
    toast(fromLink === 'old' ? OLD_LINK : 'Loaded a shared QR code');
    history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', function () {
    var got = loadFromHash();
    if (got) { buildTypeGrid(); buildForm(); designChanged(); if (got === 'old') toast(OLD_LINK); }
  });
  // exposed for automated tests
  window.FreeQR = { state: state, currentPayload: currentPayload, render: render, logoInfo: function () { return logoInfo; } };
})();
