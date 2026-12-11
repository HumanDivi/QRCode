/* FreeQR app: UI state, live preview, self-scan check, downloads, sharing, history, bulk. */
(function () {
  'use strict';

  var P = window.QRPayloads, R = window.QRRender, X = window.QRExport;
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

  /* ---------- defaults ---------- */
  function defaultDesign() {
    return {
      fg: '#111827', bg: '#ffffff', transparent: false,
      gradient: { on: false, type: 'linear', c2: '#4f46e5', angle: 45 },
      eyeColor: { custom: false, frame: '#4f46e5', ball: '#111827' },
      dotStyle: 'square', eyeFrame: 'square', eyeBall: 'square',
      logo: { kind: null, icon: null, src: null, aspect: 1, size: 0.22, clear: true, backdrop: false },
      frame: { style: 'none', text: 'SCAN ME', color: '#111827', textColor: '#ffffff' },
      ec: 'M', margin: 4
    };
  }
  var state = {
    mode: 'single',
    type: 'url',
    fields: {},
    design: defaultDesign(),
    exportSize: 1024,
    tab: 'colors'
  };

  var DOT_STYLES = [['square', 'Square'], ['rounded', 'Rounded'], ['dots', 'Dots'], ['classy', 'Classy'], ['small', 'Tiny'], ['lines', 'Lines'], ['diamond', 'Diamond']];
  var EYE_FRAMES = [['square', 'Square'], ['soft', 'Soft'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['leaf', 'Leaf']];
  var EYE_BALLS = [['square', 'Square'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['leaf', 'Leaf']];
  var FRAMES = [['none', 'No frame'], ['bottom', 'Label below'], ['top', 'Label above'], ['outline', 'Outline'], ['pill', 'Button']];
  var FRAME_TEXTS = ['SCAN ME', 'MENU', 'FREE WIFI', 'CONTACT ME', 'VISIT US', 'PAY HERE', 'REVIEW US', 'FOLLOW US'];
  var LOGO_ICONS = ['link', 'wifi', 'pin', 'mail', 'phone', 'chat', 'calendar', 'user', 'heart', 'star', 'play', 'camera'];
  var COLOR_PRESETS = [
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

  /* ---------- logo image ---------- */
  var logoImg = null;
  function logoSrc() {
    var l = state.design.logo;
    if (l.kind === 'icon' && l.icon) return logoIconDataUrl(l.icon, state.design.eyeColor.custom ? state.design.eyeColor.frame : state.design.fg);
    if (l.kind === 'upload' && l.src) return l.src;
    return null;
  }
  function refreshLogo(cb) {
    var src = logoSrc();
    if (!src) { logoImg = null; if (cb) cb(); return; }
    if (logoImg && logoImg._src === src) { if (cb) cb(); return; }
    var img = new Image();
    img._src = src;
    img.onload = function () {
      if (img._src !== logoSrc()) return; // a newer logo was chosen meanwhile
      if (state.design.logo.kind === 'upload') {
        state.design.logo.aspect = (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 1;
      } else state.design.logo.aspect = 1;
      logoImg = img;
      if (cb) cb();
    };
    img.onerror = function () {
      if (img._src !== logoSrc()) return;
      logoImg = null; toast('That image could not be loaded'); if (cb) cb(); };
    img.src = src;
  }

  /* ---------- payload ---------- */
  function fieldsFor(typeId) {
    if (!state.fields[typeId]) {
      var t = P.byId(typeId), o = {};
      t.fields.forEach(function (fd) { if (fd.value != null) o[fd.id] = fd.value; });
      state.fields[typeId] = o;
    }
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
  function looksLike(kind, s) {
    s = s.trim();
    if (kind === 'url') return /^\S+\.\S+$/.test(s) || /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
    if (kind === 'email') return /^[^\s@]+@[^\s@]+$/.test(s);
    if (kind === 'phone') return /^\+?[\d\s().-]{5,}$/.test(s);
    return !!s;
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
      var payload = content;
      if (kind === 'url') payload = P.normalizeUrl(content);
      if (kind === 'phone') payload = 'tel:' + content.replace(/[^\d+]/g, '');
      if (kind === 'email') payload = 'mailto:' + content;
      items.push({ name: name, content: content, payload: payload });
    });
    return items.slice(0, 500);
  }
  function currentPayload() {
    if (state.mode === 'bulk') {
      var items = bulkItems();
      return items.length ? items[0].payload : 'https://example.com';
    }
    return P.byId(state.type).build(fieldsFor(state.type));
  }
  function effectiveEc() {
    return logoSrc() ? 'H' : state.design.ec;
  }
  function renderOpts(design) {
    var d = design || state.design;
    var o = JSON.parse(JSON.stringify(d));
    o.logo.src = design ? null : logoSrc();
    if (!o.logo.src) o.logo = null;
    return o;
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
  function render() {
    pending = false;
    var payload = currentPayload();
    lastPayload = payload;
    var stage = $('preview-stage');
    setDownloadsEnabled(false);
    $('warn').classList.add('hidden');
    if (!payload) {
      lastModel = null;
      preview.classList.add('hidden');
      $('empty-msg').classList.remove('hidden');
      $('empty-msg').textContent = 'Fill in the form to see your QR code';
      setScan('wait', 'Waiting for content');
      $('meta').textContent = '';
      autosave();
      return;
    }
    try {
      lastModel = R.buildMatrix(payload, effectiveEc());
    } catch (e) {
      lastModel = null;
      preview.classList.add('hidden');
      $('empty-msg').classList.remove('hidden');
      $('empty-msg').textContent = 'That is too much content for one QR code. Try shortening it or lowering error correction.';
      setScan('bad', 'Too much content');
      $('meta').textContent = '';
      autosave();
      return;
    }
    $('empty-msg').classList.add('hidden');
    $('empty-msg').textContent = 'Fill in the form to see your QR code';
    preview.classList.remove('hidden');
    R.toCanvas(lastModel, renderOpts(), 720, logoImg, preview);
    drawMini();
    stage.dataset.payload = payload;
    setDownloadsEnabled(true);
    updateMeta();
    updateWarnings();
    setScan('wait', 'Checking that it scans…');
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanCheck, 160);
    autosave();
  }
  // small floating copy of the preview for phones, shown while the real one is scrolled away
  var miniVisible = false;
  function drawMini() {
    var mc = $('mini-canvas'), ctx = mc.getContext('2d');
    var k = Math.min(mc.width / preview.width, mc.height / preview.height);
    ctx.clearRect(0, 0, mc.width, mc.height);
    ctx.drawImage(preview, (mc.width - preview.width * k) / 2, (mc.height - preview.height * k) / 2, preview.width * k, preview.height * k);
    updateMini();
  }
  function updateMini() {
    $('mini-preview').classList.toggle('hidden', !(miniVisible && lastModel && window.innerWidth <= 960));
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      miniVisible = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
      updateMini();
    }).observe($('preview-stage'));
    window.addEventListener('resize', updateMini);
  }
  $('mini-preview').onclick = function () { $('preview-stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  function setDownloadsEnabled(on) {
    ['dl-png', 'dl-svg', 'dl-jpg', 'dl-pdf', 'copy-img', 'share-link', 'share-native'].forEach(function (id) { $(id).disabled = !on; });
  }
  function updateMeta() {
    var m = lastModel, d = state.design;
    var mods = m.n + 2 * d.margin;
    var minCm = Math.max(2, Math.ceil(mods * 0.05 * 10) / 10);
    var chars = new TextEncoder().encode(lastPayload).length;
    $('meta').textContent = 'Version ' + m.version + ' · ' + m.n + '×' + m.n + ' modules · error correction ' + m.ec + (logoSrc() && state.design.ec !== 'H' ? ' (auto, for the logo)' : '') +
      ' · ' + chars + ' bytes · print at least ' + minCm.toFixed(1) + ' cm wide';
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
    if (d.margin < 2) msgs.push('A very small quiet zone can make the code hard to scan if it touches other graphics.');
    if (msgs.length) {
      $('warn').innerHTML = msgs.map(function (s) { return '<div>⚠ ' + escHtml(s) + '</div>'; }).join('');
      $('warn').classList.remove('hidden');
    }
  }
  function setScan(kind, text) {
    var el = $('scan-status');
    el.className = 'scan-status ' + kind;
    el.textContent = (kind === 'ok' ? '✓ ' : kind === 'bad' ? '✗ ' : '') + text;
    el.dataset.state = kind;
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
      var w = tries[i][0], cell = w / (model.n + 2 * (opts.margin == null ? 4 : opts.margin));
      if (decodeCanvas(model, opts, w, tries[i][1] * cell) === payload) return true;
    }
    return false;
  }
  function scanCheck() {
    if (!lastModel) return;
    var payload = lastPayload;
    var ok = verify(lastModel, renderOpts(), payload);
    if (payload !== lastPayload) return;
    if (ok) setScan('ok', 'Test scan passed: phones will read this code');
    else setScan('bad', 'Test scan could not read this. Try more contrast, a smaller logo or a simpler style');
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
      b.innerHTML = iconSvg(t.icon) + '<span>' + t.label + '</span>';
      b.onclick = function () { state.type = t.id; buildTypeGrid(); buildForm(); schedule(); };
      g.appendChild(b);
    });
  }
  function buildForm() {
    var t = P.byId(state.type), vals = fieldsFor(t.id), form = $('content-form');
    form.innerHTML = '';
    t.fields.forEach(function (fd) {
      var id = 'f-' + t.id + '-' + fd.id, wrap, input;
      if (fd.type === 'checkbox') {
        wrap = document.createElement('label');
        wrap.className = 'check';
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!vals[fd.id];
        wrap.appendChild(input);
        wrap.appendChild(document.createTextNode(' ' + fd.label));
      } else {
        wrap = document.createElement('div');
        wrap.className = 'field' + (fd.half ? ' half' : '');
        var lab = document.createElement('label');
        lab.htmlFor = id;
        lab.textContent = fd.label;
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
          if (fd.type === 'password') input.autocomplete = 'off';
        }
        if (fd.placeholder) input.placeholder = fd.placeholder;
        input.value = vals[fd.id] != null ? vals[fd.id] : '';
        wrap.appendChild(input);
      }
      input.id = id;
      input.name = fd.id;
      input.addEventListener('input', function () {
        vals[fd.id] = fd.type === 'checkbox' ? input.checked : input.value;
        schedule();
      });
      input.addEventListener('change', function () {
        vals[fd.id] = fd.type === 'checkbox' ? input.checked : input.value;
        schedule();
      });
      form.appendChild(wrap);
    });
    if (t.id === 'location') {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost small';
      b.textContent = 'Use my current location';
      b.style.gridColumn = 'span 2';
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
      d += R.dotPath(style, c * s, r * s, s, { t: dk(r - 1, c), r: dk(r, c + 1), b: dk(r + 1, c), l: dk(r, c - 1) });
    }
    return '<svg viewBox="-2 -2 44 44"><path d="' + d + '" fill="currentColor"/></svg>';
  }
  function eyeThumb(kind, style) {
    var c = 6;
    if (kind === 'frame') return '<svg viewBox="-2 -2 46 46"><path d="' + R.eyeFramePath(style, 0, 0, c, 'tl') + '" fill="currentColor" fill-rule="evenodd"/><path d="' + R.eyeBallPath('square', 0, 0, c, 'tl') + '" fill="currentColor" opacity=".3"/></svg>';
    return '<svg viewBox="-2 -2 46 46"><path d="' + R.eyeFramePath('square', 0, 0, c, 'tl') + '" fill="currentColor" fill-rule="evenodd" opacity=".3"/><path d="' + R.eyeBallPath(style, 0, 0, c, 'tl') + '" fill="currentColor"/></svg>';
  }
  var sampleModel = R.buildMatrix('FreeQR', 'L');
  function svgDataUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  function frameThumb(style) {
    var svg = R.toSVG(sampleModel, { fg: '#374151', bg: '#ffffff', margin: 2, frame: { style: style, text: 'SCAN ME', color: '#4f46e5', textColor: '#ffffff' } }, 120);
    return '<img alt="" src="' + svgDataUrl(svg) + '" style="height:60px;width:auto">';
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
  function setKey(path, v) {
    var ks = path.split('.'), o = state.design;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }
  function buildDesignControls() {
    optGrid($('dot-styles'), DOT_STYLES, 'dotStyle', dotThumb);
    optGrid($('eye-frames'), EYE_FRAMES, 'eyeFrame', function (s) { return eyeThumb('frame', s); });
    optGrid($('eye-balls'), EYE_BALLS, 'eyeBall', function (s) { return eyeThumb('ball', s); });
    optGrid($('frame-styles'), FRAMES, 'frame.style', frameThumb);

    var li = $('logo-icons');
    li.innerHTML = '';
    LOGO_ICONS.forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (state.design.logo.kind === 'icon' && state.design.logo.icon === name ? ' active' : '');
      b.dataset.value = name;
      b.title = name;
      b.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="currentColor"/><g transform="translate(11 11) scale(1.083)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[name] + '"/></g></svg>';
      b.onclick = function () {
        var l = state.design.logo;
        l.kind = 'icon'; l.icon = name; l.src = null;
        refreshLogo(function () { syncDesignUI(); schedule(); });
      };
      li.appendChild(b);
    });

    var sw = $('color-presets');
    sw.innerHTML = '';
    COLOR_PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.title = p.name;
      b.setAttribute('aria-label', p.name);
      b.style.background = p.c2 ? 'linear-gradient(135deg,' + p.fg + ',' + p.c2 + ')' : p.fg;
      b.onclick = function () {
        var d = state.design;
        d.fg = p.fg;
        d.bg = p.bg || '#ffffff';
        d.gradient.on = !!p.c2;
        if (p.c2) d.gradient.c2 = p.c2;
        d.eyeColor.custom = false;
        if (d.frame.style !== 'none') d.frame.color = p.c2 || p.fg;
        refreshLogo(function () { syncDesignUI(); schedule(); });
      };
      sw.appendChild(b);
    });

    var ch = $('frame-text-chips');
    ch.innerHTML = '';
    FRAME_TEXTS.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = t;
      b.onclick = function () {
        state.design.frame.text = t;
        if (state.design.frame.style === 'none') state.design.frame.style = 'bottom';
        syncDesignUI(); schedule();
      };
      ch.appendChild(b);
    });

    buildTemplates();
  }
  // Designs can come from share links, so accept only known values.
  function sanitizeDesign(raw) {
    var d = defaultDesign();
    if (!raw || typeof raw !== 'object') return d;
    function color(v, dflt) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : dflt; }
    function oneOf(v, list, dflt) { return list.some(function (o) { return o[0] === v; }) ? v : dflt; }
    function bool(v, dflt) { return typeof v === 'boolean' ? v : dflt; }
    function num(v, lo, hi, dflt) { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; }
    var g = raw.gradient || {}, e = raw.eyeColor || {}, l = raw.logo || {}, fr = raw.frame || {};
    d.fg = color(raw.fg, d.fg);
    d.bg = color(raw.bg, d.bg);
    d.transparent = bool(raw.transparent, false);
    d.gradient = { on: bool(g.on, false), type: g.type === 'radial' ? 'radial' : 'linear', c2: color(g.c2, d.gradient.c2), angle: num(g.angle, 0, 360, 45) };
    d.eyeColor = { custom: bool(e.custom, false), frame: color(e.frame, d.eyeColor.frame), ball: color(e.ball, d.eyeColor.ball) };
    d.dotStyle = oneOf(raw.dotStyle, DOT_STYLES, 'square');
    d.eyeFrame = oneOf(raw.eyeFrame, EYE_FRAMES, 'square');
    d.eyeBall = oneOf(raw.eyeBall, EYE_BALLS, 'square');
    d.logo.size = num(l.size, 0.1, 0.32, 0.22);
    d.logo.clear = bool(l.clear, true);
    d.logo.backdrop = bool(l.backdrop, false);
    if (l.kind === 'icon' && ICONS[l.icon] && LOGO_ICONS.indexOf(l.icon) >= 0) { d.logo.kind = 'icon'; d.logo.icon = l.icon; }
    if (l.kind === 'upload' && typeof l.src === 'string' && /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/.test(l.src)) { d.logo.kind = 'upload'; d.logo.src = l.src; }
    d.frame = { style: oneOf(fr.style, FRAMES, 'none'), text: typeof fr.text === 'string' ? fr.text.slice(0, 40) : 'SCAN ME', color: color(fr.color, d.frame.color), textColor: color(fr.textColor, d.frame.textColor) };
    d.ec = /^[LMQH]$/.test(raw.ec) ? raw.ec : 'M';
    d.margin = Math.round(num(raw.margin, 0, 10, 4));
    return d;
  }
  function sanitizeFields(type, raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    P.byId(type).fields.forEach(function (fd) {
      var v = raw[fd.id];
      if (fd.type === 'checkbox') out[fd.id] = v === true;
      else if (typeof v === 'string' || typeof v === 'number') out[fd.id] = String(v).slice(0, 4000);
    });
    return out;
  }
  function mergeDesign(base, patch) {
    Object.keys(patch).forEach(function (k) {
      if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])) {
        base[k] = base[k] || {};
        mergeDesign(base[k], patch[k]);
      } else base[k] = patch[k];
    });
    return base;
  }
  function buildTemplates() {
    var el = $('templates');
    el.innerHTML = '';
    TEMPLATES.forEach(function (t) {
      var d = mergeDesign(defaultDesign(), JSON.parse(JSON.stringify(t.d)));
      d.margin = 2;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tpl'; b.title = t.name + ' style';
      var c = R.toCanvas(sampleModel, renderOpts(d), 140, null);
      b.appendChild(c);
      var s = document.createElement('span'); s.textContent = t.name;
      b.appendChild(s);
      b.onclick = function () {
        var cur = state.design;
        var next = mergeDesign(defaultDesign(), JSON.parse(JSON.stringify(t.d)));
        next.logo = cur.logo;
        next.frame.text = cur.frame.text || 'SCAN ME';
        next.ec = cur.ec; next.margin = cur.margin;
        state.design = next;
        refreshLogo(function () { syncDesignUI(); schedule(); });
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
    $('logo-clear').checked = d.logo.clear;
    $('logo-backdrop').checked = d.logo.backdrop;
    $('logo-opts').classList.toggle('hidden', !d.logo.kind);
    $('frame-text').value = d.frame.text;
    $('frame-opts').classList.toggle('hidden', d.frame.style === 'none');
    $('frame-text-color').closest('.field').classList.toggle('hidden', d.frame.style === 'outline');
    $('ec').value = d.ec;
    $('margin').value = d.margin;
    $('margin-out').textContent = d.margin;
    $('export-size').value = state.exportSize;
    $('bulk-size').value = Math.min(2048, state.exportSize);
    [['dot-styles', d.dotStyle], ['eye-frames', d.eyeFrame], ['eye-balls', d.eyeBall], ['frame-styles', d.frame.style],
     ['logo-icons', d.logo.kind === 'icon' ? d.logo.icon : null]].forEach(function (p) {
      Array.prototype.forEach.call($(p[0]).children, function (b) {
        var on = b.dataset.value === p[1];
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on);
      });
    });
    updateIconColor();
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
    bindCheck('logo-clear', 'logo.clear');
    bindCheck('logo-backdrop', 'logo.backdrop');
    $('grad-type').onchange = function () { state.design.gradient.type = this.value; syncDesignUI(); schedule(); };
    $('grad-angle').oninput = function () { state.design.gradient.angle = +this.value; $('grad-angle-out').textContent = this.value + '°'; schedule(); };
    $('logo-size').oninput = function () { state.design.logo.size = this.value / 100; $('logo-size-out').textContent = this.value + '%'; schedule(); };
    $('frame-text').oninput = function () { state.design.frame.text = this.value; schedule(); };
    $('ec').onchange = function () { state.design.ec = this.value; schedule(); };
    $('margin').oninput = function () { state.design.margin = +this.value; $('margin-out').textContent = this.value; schedule(); };
    $('export-size').onchange = function () { state.exportSize = +this.value; $('bulk-size').value = Math.min(2048, state.exportSize); autosave(); };
    $('bulk-size').onchange = function () { state.exportSize = +this.value; $('export-size').value = this.value; autosave(); };
    $('reset-design').onclick = function () {
      state.design = defaultDesign();
      refreshLogo(function () { syncDesignUI(); schedule(); });
      toast('Design reset');
    };
    $('logo-remove').onclick = function () {
      var l = state.design.logo;
      l.kind = null; l.icon = null; l.src = null;
      refreshLogo(function () { syncDesignUI(); schedule(); });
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
  function useLogo(src) {
    var l = state.design.logo;
    l.kind = 'upload'; l.src = src; l.icon = null;
    refreshLogo(function () { syncDesignUI(); schedule(); toast('Logo added'); });
  }

  /* ---------- downloads ---------- */
  function slug() {
    var p = lastPayload.replace(/^(https?:\/\/|mailto:|tel:|SMSTO:|WIFI:T:\w+;S:)/i, '');
    return (state.type + '-' + p).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'qr';
  }
  function exportCanvas(flatten) {
    var c = R.toCanvas(lastModel, renderOpts(), state.exportSize, logoImg);
    if (!flatten) return c;
    var f = document.createElement('canvas');
    f.width = c.width; f.height = c.height;
    var ctx = f.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, f.width, f.height);
    ctx.drawImage(c, 0, 0);
    return f;
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (res) { canvas.toBlob(res, type, q); });
  }
  function bindDownloads() {
    $('dl-png').onclick = function () {
      flush();
      if (!lastModel) return;
      toBlob(exportCanvas(false), 'image/png').then(function (b) { X.download(b, 'qr-' + slug() + '.png'); saved('PNG'); });
    };
    $('dl-jpg').onclick = function () {
      flush();
      if (!lastModel) return;
      toBlob(exportCanvas(true), 'image/jpeg', 0.95).then(function (b) { X.download(b, 'qr-' + slug() + '.jpg'); saved('JPG'); });
    };
    $('dl-svg').onclick = function () {
      flush();
      if (!lastModel) return;
      var svg = R.toSVG(lastModel, renderOpts(), state.exportSize);
      X.download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svg], { type: 'image/svg+xml' }), 'qr-' + slug() + '.svg');
      saved('SVG');
    };
    $('dl-pdf').onclick = function () {
      flush();
      if (!lastModel) return;
      var c = exportCanvas(true);
      var bytes = X.dataUrlToBytes(c.toDataURL('image/jpeg', 0.95));
      X.download(X.makePdf(bytes, c.width, c.height, 4), 'qr-' + slug() + '.pdf');
      saved('PDF');
    };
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
      });
    };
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
  function portableDesign() {
    var d = JSON.parse(JSON.stringify(state.design));
    if (d.logo.kind === 'upload') d.logo = mergeDesign(defaultDesign().logo, { size: d.logo.size });
    d.logo.src = null;
    return d;
  }
  function shareUrl() {
    var s = { v: 1, t: state.type, f: fieldsFor(state.type), d: portableDesign() };
    return location.origin + location.pathname + '#s=' + b64urlEncode(JSON.stringify(s));
  }
  function loadFromHash() {
    var m = location.hash.match(/#s=([A-Za-z0-9_-]+)/);
    if (!m) return false;
    try {
      var s = JSON.parse(b64urlDecode(m[1]));
      applySaved(s.t, s.f, s.d);
      return true;
    } catch (e) { return false; }
  }
  function applySaved(type, fields, design) {
    if (type && P.byId(type).id === type) {
      state.type = type;
      state.fields[type] = sanitizeFields(type, fields);
    }
    if (design) state.design = sanitizeDesign(design);
  }

  /* ---------- autosave + history ---------- */
  var LS_STATE = 'freeqr.state.v1', LS_HIST = 'freeqr.history.v1';
  var saveTimer = 0;
  function autosave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(LS_STATE, JSON.stringify({ type: state.type, fields: state.fields, design: state.design, exportSize: state.exportSize }));
      } catch (e) {
        try {
          var d = portableDesign();
          localStorage.setItem(LS_STATE, JSON.stringify({ type: state.type, fields: state.fields, design: d, exportSize: state.exportSize }));
        } catch (e2) { /* storage full or blocked */ }
      }
    }, 300);
  }
  function loadAutosave() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_STATE) || 'null');
      if (!s) return;
      state.fields = {};
      P.TYPES.forEach(function (t) { if (s.fields && s.fields[t.id]) state.fields[t.id] = sanitizeFields(t.id, s.fields[t.id]); });
      if (s.type) state.type = P.byId(s.type).id;
      if (s.design) state.design = sanitizeDesign(s.design);
      if ([512, 1024, 2048, 4096].indexOf(+s.exportSize) >= 0) state.exportSize = +s.exportSize;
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
  function label() {
    var f = fieldsFor(state.type);
    switch (state.type) {
      case 'url': try { return new URL(lastPayload).hostname.replace(/^www\./, ''); } catch (e) { return lastPayload; }
      case 'wifi': return 'WiFi: ' + f.ssid;
      case 'vcard': return [f.first, f.last].filter(Boolean).join(' ') || f.org;
      case 'email': return f.to;
      case 'event': return f.summary;
      default: return lastPayload.replace(/^[a-z]+:/i, '').slice(0, 30);
    }
  }
  function addHistory() {
    if (state.mode !== 'single' || !lastModel) return;
    var thumb = R.toCanvas(lastModel, renderOpts(), 160, logoImg).toDataURL('image/png');
    var design = JSON.parse(JSON.stringify(state.design));
    if (design.logo.kind === 'upload' && design.logo.src && design.logo.src.length > 250000) design = portableDesign();
    var entry = { id: Date.now(), type: state.type, label: label(), payload: lastPayload, fields: JSON.parse(JSON.stringify(fieldsFor(state.type))), design: design, thumb: thumb };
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
        setMode('single');
        applySaved(x.type, x.fields, x.design);
        buildTypeGrid(); buildForm();
        refreshLogo(function () { syncDesignUI(); schedule(); });
        toast('Opened "' + (x.label || x.type) + '"');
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
    $('content-card').classList.toggle('hidden', mode !== 'single');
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
    lab.innerHTML = '<input type="checkbox" id="bulk-named"> Lines may start with a file name, like <code>menu, example.com/menu</code>';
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
          return sp.name.length <= 60 && !looksLike(kind, sp.name) && !/[\/:@?]/.test(sp.name) && looksLike(kind, sp.content);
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
    var fmt = $('bulk-format').value, size = +$('bulk-size').value, opts = renderOpts(), ec = effectiveEc();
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
            files.push({ name: fn, data: new TextEncoder().encode(R.toSVG(model, opts, size)) });
          } else {
            jobs.push(toBlob(R.toCanvas(model, opts, size, logoImg), 'image/png').then(function (b) { return b.arrayBuffer(); })
              .then(function (ab) { files.push({ name: fn, data: new Uint8Array(ab), idx: idx }); }));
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

  /* ---------- boot ---------- */
  loadAutosave();
  var fromLink = loadFromHash();
  buildTypeGrid();
  buildForm();
  buildDesignControls();
  bindDesign();
  bindDownloads();
  bindBulk();
  syncDesignUI();
  renderHistory();
  refreshLogo(render);
  if (fromLink) {
    toast('Loaded a shared QR code');
    history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', function () {
    if (loadFromHash()) { buildTypeGrid(); buildForm(); refreshLogo(function () { syncDesignUI(); schedule(); }); }
  });
  // exposed for automated tests
  window.FreeQR = { state: state, currentPayload: currentPayload, render: render };
})();
