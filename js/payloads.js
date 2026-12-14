/*
 * The Content type module: everything about what a QR code holds.
 *
 * Each content type owns its form fields and defaults, how its fields are checked, the
 * payload it encodes, its history label and file name, and (for some types) how one line
 * of a bulk list maps to its fields. Callers use the module functions at the bottom,
 * which always check fields before building, so a crafted share link or old saved state
 * can't make a type build from values its form could never produce.
 *
 * Formats follow the conventions phone camera apps understand
 * (see the ZXing "Barcode Contents" wiki, RFC 2426 for vCard, RFC 5545 for events).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QRPayloads = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_FIELD = 4000; // characters per field

  // WiFi / MECARD escaping: backslash-escape \ ; , " :
  function escWifi(s) {
    return String(s || '').replace(/([\\;,":])/g, '\\$1');
  }
  // vCard / iCalendar text escaping
  function escV(s) {
    return String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }
  function digits(s) {
    return String(s || '').replace(/[^\d]/g, '');
  }
  function phone(s) {
    // keep a leading + and digits only
    var t = String(s || '').trim();
    var plus = t.charAt(0) === '+' ? '+' : '';
    return plus + digits(t);
  }
  function normalizeUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    // only an explicit scheme counts: "example.com:8080/menu" still needs https://
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u) && !/^(mailto|tel|sms|smsto|geo|bitcoin|ethereum|litecoin|bitcoincash|data|market):/i.test(u)) {
      u = 'https://' + u;
    }
    return u;
  }
  // "1e-3" -> "0.001", "2.50" -> "2.5"; anything that isn't a plain non-negative number -> ''
  function decimal(v) {
    var m = String(v == null ? '' : v).trim().toLowerCase().match(/^(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,2}))?$/);
    if (!m || !(m[1] + (m[2] || ''))) return '';
    var digits = m[1] + (m[2] || ''), point = m[1].length + (+m[3] || 0);
    var out;
    if (point <= 0) out = '0.' + new Array(1 - point).join('0') + digits;
    else if (point >= digits.length) out = digits + new Array(point - digits.length + 1).join('0');
    else out = digits.slice(0, point) + '.' + digits.slice(point);
    if (out.indexOf('.') >= 0) out = out.replace(/0+$/, '').replace(/\.$/, '');
    return out.replace(/^0+(?=\d)/, '');
  }
  function stripScheme(payload) {
    return String(payload || '').replace(/^(https?:\/\/|[a-z]+:)/i, '');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // "1.25" -> "1250000000000000000" (exact decimal -> wei, no floating point)
  function toWei(v) {
    var s = decimal(v);
    if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return '';
    var parts = s.split('.'), whole = parts[0] || '0', frac = (parts[1] || '').slice(0, 18);
    while (frac.length < 18) frac += '0';
    var wei = (whole + frac).replace(/^0+/, '');
    return wei || '';
  }
  function addDay(yyyymmdd) {
    var d = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8) + 1));
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
  }
  // datetime-local value -> UTC iCalendar stamp
  function icsDate(v, allDay) {
    if (!v) return '';
    if (allDay) return v.slice(0, 10).replace(/-/g, '');
    var d = new Date(v);
    if (isNaN(d)) return '';
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' +
      pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z';
  }
  // "@name", "name" or a full profile link -> the bare handle (or '' if it was a link)
  function handle(v) {
    return String(v || '').trim().replace(/^@+/, '').replace(/[\s/?#]+$/, '');
  }
  function isLink(v) {
    v = String(v || '').trim();
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(v);
  }
  function query(params) {
    var parts = [];
    Object.keys(params).forEach(function (k) {
      if (params[k]) parts.push(k + '=' + encodeURIComponent(params[k]));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  // Profile links for social networks; {u} is the handle without "@".
  var SOCIAL = [
    ['instagram', 'Instagram', 'https://instagram.com/{u}'],
    ['facebook', 'Facebook', 'https://facebook.com/{u}'],
    ['x', 'X (Twitter)', 'https://x.com/{u}'],
    ['tiktok', 'TikTok', 'https://www.tiktok.com/@{u}'],
    ['youtube', 'YouTube', 'https://www.youtube.com/@{u}'],
    ['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/{u}'],
    ['threads', 'Threads', 'https://www.threads.net/@{u}'],
    ['snapchat', 'Snapchat', 'https://www.snapchat.com/add/{u}'],
    ['pinterest', 'Pinterest', 'https://www.pinterest.com/{u}'],
    ['telegram', 'Telegram', 'https://t.me/{u}'],
    ['github', 'GitHub', 'https://github.com/{u}'],
    ['bluesky', 'Bluesky', 'https://bsky.app/profile/{u}'],
    ['vk', 'VK', 'https://vk.com/{u}'],
    ['line', 'LINE', 'https://line.me/ti/p/~{u}']
  ];
  // Extra domains a network or store also uses for its links.
  var ALSO = { facebook: ['fb.com', 'fb.me'], x: ['twitter.com'], youtube: ['youtu.be'], threads: ['threads.com'], telegram: ['telegram.me'] };
  var STORE_HOSTS = ['apps.apple.com', 'itunes.apple.com', 'play.google.com'];
  function bareHost(url) { return new URL(url).hostname.replace(/^www\./, ''); }
  var SOCIAL_HOSTS = SOCIAL.reduce(function (all, n) { return all.concat(bareHost(n[2].replace('{u}', 'x')), ALSO[n[0]] || []); }, []);
  // A pasted link, accepted only if it is an http(s) link to one of the given domains
  // (or their subdomains). Anything else, such as a look-alike domain or javascript:, gives ''.
  function linkTo(v, hosts) {
    var u;
    try { u = new URL(normalizeUrl(v)); } catch (e) { return ''; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    var h = u.hostname.toLowerCase();
    var ok = hosts.some(function (d) { return h === d || h.slice(-d.length - 1) === '.' + d; });
    return ok ? u.href : '';
  }
  // Payment amounts: a plain decimal above zero and at most 10 million, or ''.
  var MAX_AMOUNT = 10000000;
  function amount(v) {
    var a = decimal(v);
    return a && +a > 0 && +a <= MAX_AMOUNT ? a : '';
  }
  // the bit of a pasted link after its domain, for file names
  function afterHost(v) { return String(v || '').trim().replace(/^(https?:\/\/)?[^/]+\//i, ''); }

  // The currencies PayPal.Me links accept, in alphabetical order (no country comes first).
  var CURRENCIES = ['AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'EUR', 'GBP', 'HKD', 'HUF', 'ILS', 'JPY', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'SEK', 'SGD', 'THB', 'TWD', 'USD'];

  // Payment apps that have a public "pay me" link. link: the profile link, where {u} is the
  // handle; hosts: the domains its links use; handle: what a handle may look like; amount:
  // whether the link can carry an amount (paypal.me/you/5). "link" takes any https payment
  // link (Stripe, Square, Ko-fi, a bank's own page...).
  var PAY = [
    { id: 'paypal', label: 'PayPal', link: 'https://paypal.me/{u}', hosts: ['paypal.me', 'paypal.com'], handle: /^[a-z0-9]{1,20}$/i, placeholder: 'yourname', amount: true },
    { id: 'venmo', label: 'Venmo', link: 'https://venmo.com/u/{u}', hosts: ['venmo.com'], handle: /^[a-z0-9_-]{2,30}$/i, placeholder: 'your-name' },
    { id: 'cashapp', label: 'Cash App', link: 'https://cash.app/${u}', hosts: ['cash.app'], handle: /^[a-z][a-z0-9_]{0,19}$/i, placeholder: '$yourname', amount: true },
    { id: 'revolut', label: 'Revolut', link: 'https://revolut.me/{u}', hosts: ['revolut.me', 'revolut.com'], handle: /^[a-z0-9._-]{2,40}$/i, placeholder: 'yourname' },
    { id: 'wise', label: 'Wise', link: 'https://wise.com/pay/me/{u}', hosts: ['wise.com'], handle: /^[a-z0-9._-]{2,40}$/i, placeholder: 'yourname' },
    { id: 'monzo', label: 'Monzo', link: 'https://monzo.me/{u}', hosts: ['monzo.me'], handle: /^[a-z0-9._-]{2,40}$/i, placeholder: 'yourname', amount: true },
    { id: 'link', label: 'Other payment link', placeholder: 'https://pay.example.com/you' }
  ];
  // the path in front of the handle in a pasted profile link: venmo.com/u/x, wise.com/pay/me/x, paypal.com/paypalme/x
  var PAY_PATH = /^(u|pay\/me|paypalme)\//i;
  function payApp(id) {
    for (var i = 0; i < PAY.length; i++) if (PAY[i].id === id) return PAY[i];
    return PAY[0];
  }
  // a payment link without its scheme, domain and the path in front of the handle: "jdoe/5EUR"
  function payTail(p) { return stripScheme(p).replace(/^[^/]+\//, '').replace(PAY_PATH, ''); }
  var WITH_AMOUNT = PAY.filter(function (a) { return a.amount; }).map(function (a) { return a.id; });

  var TYPES = [
    {
      id: 'url', label: 'Website', icon: 'link', tint: '#007aff', prompt: 'Type a website address to make your code',
      fields: [
        { id: 'url', label: 'Website address', type: 'url', placeholder: 'example.com', required: true, autofocus: true }
      ],
      build: function (f) { return normalizeUrl(f.url); },
      historyLabel: function (f, payload) { try { return new URL(payload).hostname.replace(/^www\./, ''); } catch (e) { return payload; } },
      bulk: { field: 'url', looksLike: function (s) { return /^\S+\.\S+$/.test(s) || /^[a-z][a-z0-9+.-]*:\/\//i.test(s); } }
    },
    {
      id: 'text', label: 'Text', icon: 'text', tint: '#8e8e93',
      fields: [
        { id: 'text', label: 'Your text', type: 'textarea', placeholder: 'Type any message', required: true, autofocus: true }
      ],
      build: function (f) { return f.text || ''; },
      fileName: function (f) { return f.text; },
      bulk: { field: 'text', looksLike: function (s) { return !!s; } }
    },
    {
      id: 'wifi', label: 'WiFi', icon: 'wifi', tint: '#32ade6',
      fields: [
        { id: 'ssid', label: 'Network name (SSID)', type: 'text', placeholder: 'Network name', required: true, autofocus: true },
        { id: 'password', label: 'Password', type: 'text', placeholder: 'Password', secret: true },
        { id: 'enc', label: 'Security', type: 'select', options: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'None (open network)']], value: 'WPA' },
        { id: 'hidden', label: 'Hidden network', type: 'checkbox' }
      ],
      build: function (f) {
        if (!f.ssid) return '';
        var s = 'WIFI:T:' + (f.enc || 'WPA') + ';S:' + escWifi(f.ssid) + ';';
        if (f.enc !== 'nopass' && f.password) s += 'P:' + escWifi(f.password) + ';';
        if (f.hidden) s += 'H:true;';
        return s + ';';
      },
      historyLabel: function (f) { return 'WiFi: ' + f.ssid; },
      fileName: function (f) { return f.ssid; } // never the password
    },
    {
      id: 'vcard', label: 'Contact', icon: 'user', tint: '#ff9500',
      fields: [
        { id: 'first', label: 'First name', type: 'text', half: true, required: true },
        { id: 'last', label: 'Last name', type: 'text', half: true },
        { id: 'mobile', label: 'Mobile', type: 'tel', half: true, placeholder: '+ country code and number' },
        { id: 'work', label: 'Work phone', type: 'tel', half: true },
        { id: 'email', label: 'Email', type: 'email', placeholder: 'name@example.com' },
        { id: 'org', label: 'Company', type: 'text', half: true },
        { id: 'title', label: 'Job title', type: 'text', half: true },
        { id: 'website', label: 'Website', type: 'url', placeholder: 'example.com' },
        { id: 'street', label: 'Street', type: 'text' },
        { id: 'city', label: 'City', type: 'text', half: true },
        { id: 'region', label: 'State / Province / Region', type: 'text', half: true },
        { id: 'zip', label: 'Postal code', type: 'text', half: true },
        { id: 'country', label: 'Country', type: 'text', half: true },
        { id: 'note', label: 'Note', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.first && !f.last && !f.org) return '';
        var L = ['BEGIN:VCARD', 'VERSION:3.0'];
        L.push('N:' + escV(f.last) + ';' + escV(f.first) + ';;;');
        L.push('FN:' + escV([f.first, f.last].filter(Boolean).join(' ') || f.org));
        if (f.org) L.push('ORG:' + escV(f.org));
        if (f.title) L.push('TITLE:' + escV(f.title));
        if (f.mobile) L.push('TEL;TYPE=CELL:' + phone(f.mobile));
        if (f.work) L.push('TEL;TYPE=WORK:' + phone(f.work));
        if (f.email) L.push('EMAIL;TYPE=INTERNET:' + f.email.trim());
        if (f.street || f.city || f.region || f.zip || f.country) {
          L.push('ADR;TYPE=WORK:;;' + [f.street, f.city, f.region, f.zip, f.country].map(escV).join(';'));
        }
        if (f.website) L.push('URL:' + normalizeUrl(f.website));
        if (f.note) L.push('NOTE:' + escV(f.note));
        L.push('END:VCARD');
        return L.join('\r\n');
      },
      historyLabel: function (f) { return [f.first, f.last].filter(Boolean).join(' ') || f.org; }
    },
    {
      id: 'email', label: 'Email', icon: 'mail', tint: '#5e5ce6',
      fields: [
        { id: 'to', label: 'Send to', type: 'email', placeholder: 'name@example.com', required: true },
        { id: 'subject', label: 'Subject', type: 'text' },
        { id: 'body', label: 'Message', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.to) return '';
        return 'mailto:' + f.to.trim() + query({ subject: f.subject, body: f.body });
      },
      historyLabel: function (f) { return String(f.to).trim(); },
      bulk: { field: 'to', looksLike: function (s) { return /^[^\s@]+@[^\s@]+$/.test(s); } }
    },
    {
      id: 'sms', label: 'SMS', icon: 'sms', tint: '#34c759',
      fields: [
        { id: 'number', label: 'Phone number', type: 'tel', placeholder: '+ country code and number', required: true },
        { id: 'message', label: 'Message', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.number) return '';
        return 'SMSTO:' + phone(f.number) + ':' + (f.message || '');
      },
      historyLabel: function (f) { return 'SMS ' + phone(f.number); },
      fileName: function (f) { return phone(f.number); }
    },
    {
      id: 'phone', label: 'Phone', icon: 'phone', tint: '#00c7be',
      fields: [
        { id: 'number', label: 'Phone number', type: 'tel', placeholder: '+ country code and number', required: true }
      ],
      build: function (f) { return f.number ? 'tel:' + phone(f.number) : ''; },
      historyLabel: function (f) { return phone(f.number); },
      bulk: { field: 'number', looksLike: function (s) { return /^\+?[\d\s().-]{5,}$/.test(s); } }
    },
    {
      id: 'whatsapp', label: 'WhatsApp', icon: 'chat', tint: '#30b956',
      fields: [
        { id: 'number', label: 'WhatsApp number (with country code)', type: 'tel', placeholder: '+ country code and number', required: true },
        { id: 'message', label: 'Pre-filled message', type: 'textarea' }
      ],
      build: function (f) {
        var n = digits(f.number);
        if (!n) return '';
        return 'https://wa.me/' + n + query({ text: f.message });
      },
      historyLabel: function (f) { return 'WhatsApp +' + digits(f.number); },
      fileName: function (f) { return digits(f.number); }
    },
    {
      id: 'location', label: 'Location', icon: 'pin', tint: '#ff3b30',
      fields: [
        { id: 'lat', label: 'Latitude', type: 'number', half: true, placeholder: '-90 to 90', step: 'any', required: true },
        { id: 'lng', label: 'Longitude', type: 'number', half: true, placeholder: '-180 to 180', step: 'any', required: true },
        { id: 'format', label: 'Open with', type: 'select', options: [['gmaps', 'Google Maps'], ['apple', 'Apple Maps'], ['geo', 'The phone\'s own maps app (geo: link)']], value: 'gmaps' }
      ],
      build: function (f) {
        var lat = parseFloat(f.lat), lng = parseFloat(f.lng);
        if (isNaN(lat) || isNaN(lng)) return '';
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return '';
        if (f.format === 'geo') return 'geo:' + lat + ',' + lng;
        if (f.format === 'apple') return 'https://maps.apple.com/?ll=' + lat + ',' + lng + '&q=' + lat + ',' + lng;
        return 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
      },
      historyLabel: function (f) { return parseFloat(f.lat) + ', ' + parseFloat(f.lng); }
    },
    {
      id: 'event', label: 'Event', icon: 'calendar', tint: '#ff2d55',
      fields: [
        { id: 'summary', label: 'Event title', type: 'text', required: true },
        { id: 'start', label: 'Starts', type: 'datetime-local', half: true },
        { id: 'end', label: 'Ends', type: 'datetime-local', half: true },
        { id: 'allday', label: 'All-day event', type: 'checkbox' },
        { id: 'location', label: 'Location', type: 'text' },
        { id: 'description', label: 'Description', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.summary) return '';
        var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'SUMMARY:' + escV(f.summary)];
        var s = icsDate(f.start, f.allday), e = icsDate(f.end, f.allday);
        if (f.allday) {
          // all-day DTEND is exclusive: an event on the 20th ends on the 21st
          if (s) {
            L.push('DTSTART;VALUE=DATE:' + s);
            L.push('DTEND;VALUE=DATE:' + addDay(e && e >= s ? e : s));
          }
        } else {
          if (s) L.push('DTSTART:' + s);
          if (e && (!s || e > s)) L.push('DTEND:' + e); // an end before the start is dropped
        }
        if (f.location) L.push('LOCATION:' + escV(f.location));
        if (f.description) L.push('DESCRIPTION:' + escV(f.description));
        L.push('END:VEVENT', 'END:VCALENDAR');
        return L.join('\r\n');
      },
      historyLabel: function (f) { return f.summary; }
    },
    {
      id: 'crypto', label: 'Crypto', icon: 'coin', tint: '#ff9f0a',
      fields: [
        { id: 'coin', label: 'Currency', type: 'select', options: [['bitcoin', 'Bitcoin (BTC)'], ['ethereum', 'Ethereum (ETH)'], ['litecoin', 'Litecoin (LTC)'], ['bitcoincash', 'Bitcoin Cash (BCH)']], value: 'bitcoin' },
        { id: 'address', label: 'Wallet address', type: 'text', required: true },
        { id: 'amount', label: 'Amount (optional)', type: 'number', step: 'any', half: true },
        { id: 'label', label: 'Label (optional)', type: 'text', half: true }
      ],
      build: function (f) {
        var coin = f.coin || 'bitcoin';
        // people often paste "bitcoincash:q..." style addresses; don't double the prefix
        var a = String(f.address || '').trim();
        if (a.toLowerCase().indexOf(coin + ':') === 0) a = a.slice(coin.length + 1);
        if (!a) return '';
        if (coin === 'ethereum') {
          var wei = f.amount ? toWei(f.amount) : '';
          return 'ethereum:' + a + (wei ? '?value=' + wei : ''); // EIP-681: value is in wei
        }
        return coin + ':' + a + query({ amount: decimal(f.amount), label: f.label });
      },
      historyLabel: function (f) { return f.coin + ' ' + String(f.address).trim().slice(0, 12); },
      fileName: function (f) { return f.coin; }
    },
    {
      id: 'app', label: 'App store', icon: 'app', tint: '#0a7aff',
      fields: [
        { id: 'store', label: 'Store', type: 'select', options: [['apple', 'Apple App Store (iPhone, iPad, Mac)'], ['google', 'Google Play (Android)']], value: 'apple' },
        { id: 'app', label: 'App link or ID', type: 'text', required: true, placeholder: 'id310633997, com.whatsapp, or the store link',
          hint: 'Paste the app\'s store link, or just its ID: the number after "id" in an App Store link, or the package name in a Google Play link. One code can open one store; sending iPhone and Android users to different stores needs a redirect server, which FreeQR doesn\'t use.' }
      ],
      build: function (f) {
        var a = String(f.app || '').trim();
        if (!a) return '';
        if (isLink(a)) return linkTo(a, STORE_HOSTS);
        if (f.store === 'google') {
          return /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(a) ? 'https://play.google.com/store/apps/details?id=' + a : '';
        }
        var id = a.replace(/^id/i, '');
        return /^\d{5,}$/.test(id) ? 'https://apps.apple.com/app/id' + id : '';
      },
      historyLabel: function (f) { return (f.store === 'google' ? 'Google Play ' : 'App Store ') + String(f.app).trim().replace(/^https?:\/\//, '').slice(0, 24); },
      fileName: function (f) { return f.store + '-' + afterHost(f.app); }
    },
    {
      id: 'social', label: 'Social', icon: 'social', tint: '#bf5af2',
      fields: [
        { id: 'network', label: 'Network', type: 'select', options: SOCIAL.map(function (n) { return [n[0], n[1]]; }), value: 'instagram' },
        { id: 'user', label: 'Username or profile link', type: 'text', required: true, placeholder: '@yourname' }
      ],
      build: function (f) {
        var v = String(f.user || '').trim();
        if (!v) return '';
        if (isLink(v)) return linkTo(v, SOCIAL_HOSTS);
        var u = handle(v);
        if (!u || /[\s/?#]/.test(u)) return '';
        for (var i = 0; i < SOCIAL.length; i++) if (SOCIAL[i][0] === f.network) return SOCIAL[i][2].replace('{u}', encodeURIComponent(u).replace(/%40/g, '@'));
        return '';
      },
      historyLabel: function (f, p) {
        var v = String(f.user).trim();
        return isLink(v) ? stripScheme(p) : f.network + ' @' + handle(v);
      },
      fileName: function (f) { return f.network + '-' + handle(afterHost(f.user)); }
    },
    {
      id: 'pay', label: 'Payment', icon: 'wallet', tint: '#00a383',
      fields: [
        { id: 'app', label: 'Pay with', type: 'select', options: PAY.map(function (a) { return [a.id, a.label]; }), value: 'paypal' },
        { id: 'user', label: 'Username or payment link', type: 'text', required: true, autofocus: true,
          placeholder: PAY[0].placeholder, placeholderFor: PAY.reduce(function (o, a) { o[a.id] = a.placeholder; return o; }, {}),
          labelFor: { link: 'Payment link' },
          hint: 'A static code can only hold a link, so it opens your payment page and the payer confirms there. Nothing is charged by scanning.' },
        { id: 'amount', label: 'Amount (optional)', type: 'number', step: 'any', half: true, showIf: { app: WITH_AMOUNT } },
        { id: 'currency', label: 'Currency', type: 'select', half: true, showIf: { app: ['paypal'] },
          options: [['', 'Payer chooses']].concat(CURRENCIES.map(function (c) { return [c, c]; })), value: '' }
      ],
      build: function (f) {
        var a = payApp(f.app), v = String(f.user || '').trim();
        if (!v) return '';
        if (a.id === 'link') {
          var u;
          try { u = new URL(normalizeUrl(v)); } catch (e) { return ''; }
          return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
        }
        var pasted = isLink(v);
        if (pasted && !linkTo(v, a.hosts)) return ''; // a link to some other site, or a look-alike domain
        // "yourname", "@yourname", "$yourname" or a pasted link, which may carry an amount: paypal.me/yourname/5
        var rest = pasted ? afterHost(v).replace(PAY_PATH, '') : v;
        var parts = rest.replace(/^[@$~]+/, '').split(/[/?#]/);
        var h = parts[0];
        if (!a.handle.test(h)) return '';
        var amt = a.amount ? amount(f.amount) || amount((parts[1] || '').replace(/[a-z]+$/i, '')) : '';
        var link = a.link.replace('{u}', h);
        if (!amt) return link;
        return link + '/' + amt + (a.id === 'paypal' ? f.currency || '' : '');
      },
      historyLabel: function (f, p) { return f.app === 'link' ? stripScheme(p) : payApp(f.app).label + ' ' + payTail(p); },
      fileName: function (f, p) { return f.app + '-' + payTail(p); }
    }
  ];

  /* ---------- the module's interface ---------- */
  // Types that were renamed or folded into another: old share links and saved codes still open.
  // PayPal became one app of the Payment type.
  function upgrade(typeId, raw) {
    if (typeId === 'paypal') {
      var f = raw && typeof raw === 'object' ? raw : {};
      return { type: 'pay', fields: { app: 'paypal', user: f.user, amount: f.amount, currency: f.currency } };
    }
    return { type: typeId, fields: raw };
  }

  // Every type's saved fields from an older version -> fields this version understands:
  // PayPal's fields move to the Payment type, and the website field, which used to start
  // filled in with https://example.com, starts empty.
  function upgradeSaved(byType) {
    var out = {};
    if (!byType || typeof byType !== 'object') return out;
    Object.keys(byType).forEach(function (t) {
      var u = upgrade(t, byType[t]);
      if (byId(u.type).id === u.type && !(u.type in out && t !== u.type)) out[u.type] = u.fields;
    });
    if (out.url && out.url.url === 'https://example.com') { out.url = Object.assign({}, out.url); delete out.url.url; }
    return out;
  }

  // Whether a field shows for the current values of the others (the Payment amount only for apps whose links carry one).
  function visible(fd, raw) {
    if (!fd.showIf) return true;
    return Object.keys(fd.showIf).every(function (k) { return fd.showIf[k].indexOf(raw && raw[k]) >= 0; });
  }

  function byId(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return TYPES[0];
  }

  // A fresh set of fields for a type, with its defaults filled in.
  function defaults(typeId) {
    var o = {};
    byId(typeId).fields.forEach(function (fd) {
      if (fd.value != null) o[fd.id] = fd.value;
      else if (fd.type === 'checkbox') o[fd.id] = false;
    });
    return o;
  }

  // Any input (share link, autosave, history) -> fields the type's form could have produced:
  // known fields only, checkboxes as booleans, choices from the field's own options, text capped.
  function sanitizeFields(typeId, raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    byId(typeId).fields.forEach(function (fd) {
      var v = raw[fd.id];
      if (fd.type === 'checkbox') out[fd.id] = v === true;
      else if (fd.type === 'select') {
        if (fd.options.some(function (o) { return o[0] === v; })) out[fd.id] = v;
        else if (fd.value != null) out[fd.id] = fd.value;
      } else if (typeof v === 'string' || typeof v === 'number') out[fd.id] = String(v).slice(0, MAX_FIELD);
    });
    return out;
  }

  // Fields that are fine to keep on the device: the same fields minus secrets (the WiFi password).
  // A secret still goes into the code and into share links, which the person shares on purpose.
  function withoutSecrets(typeId, raw) {
    var f = sanitizeFields(typeId, raw);
    byId(typeId).fields.forEach(function (fd) { if (fd.secret) delete f[fd.id]; });
    return f;
  }
  function hasSecrets(typeId, raw) {
    return byId(typeId).fields.some(function (fd) { return fd.secret && raw && raw[fd.id]; });
  }

  function checked(typeId, raw) {
    var f = sanitizeFields(typeId, raw), d = defaults(typeId);
    Object.keys(d).forEach(function (k) { if (!(k in f)) f[k] = d[k]; });
    return f;
  }

  // The exact text to encode, or '' when the form isn't filled in enough yet.
  function payload(typeId, raw) {
    return byId(typeId).build(checked(typeId, raw));
  }

  // A short name for the history list.
  function label(typeId, raw) {
    var t = byId(typeId), f = checked(typeId, raw), p = t.build(f);
    if (!p) return '';
    return String((t.historyLabel && t.historyLabel(f, p)) || stripScheme(p)).slice(0, 40);
  }

  // A file name without extension, such as "url-example-com-menu".
  function fileName(typeId, raw) {
    var t = byId(typeId), f = checked(typeId, raw), p = t.build(f);
    var stem = !p ? '' : t.fileName ? t.fileName(f, p) : (t.historyLabel ? t.historyLabel(f, p) : '');
    if (!stem || t.id === 'url') stem = stripScheme(p);
    return (t.id + '-' + stem).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'qr';
  }

  // Bulk mode: the content types a list can hold, and one line of the list as a payload.
  function bulkTypes() {
    return TYPES.filter(function (t) { return t.bulk; }).map(function (t) { return t.id; });
  }
  function looksLike(typeId, s) {
    var t = byId(typeId);
    return !!t.bulk && t.bulk.looksLike(String(s || '').trim());
  }
  function fromLine(typeId, line) {
    var t = byId(typeId), f = {};
    if (!t.bulk || t.id !== typeId) return '';
    f[t.bulk.field] = String(line || '').trim();
    return payload(typeId, f);
  }

  return {
    TYPES: TYPES,
    byId: byId,
    upgrade: upgrade,
    upgradeSaved: upgradeSaved,
    visible: visible,
    defaults: defaults,
    sanitizeFields: sanitizeFields,
    withoutSecrets: withoutSecrets,
    hasSecrets: hasSecrets,
    payload: payload,
    label: label,
    fileName: fileName,
    bulkTypes: bulkTypes,
    looksLike: looksLike,
    fromLine: fromLine
  };
});
