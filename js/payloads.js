/*
 * Content types: form fields and the text each one encodes into the QR code.
 * Formats follow the conventions phone camera apps understand
 * (see the ZXing "Barcode Contents" wiki, RFC 2426 for vCard, RFC 5545 for events).
 */
(function (global) {
  'use strict';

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
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // "1.25" -> "1250000000000000000" (exact decimal -> wei, no floating point)
  function toWei(v) {
    var s = String(v == null ? '' : v).trim();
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
  function query(params) {
    var parts = [];
    Object.keys(params).forEach(function (k) {
      if (params[k]) parts.push(k + '=' + encodeURIComponent(params[k]));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  var TYPES = [
    {
      id: 'url', label: 'Website', icon: 'link',
      fields: [
        { id: 'url', label: 'Website URL', type: 'url', placeholder: 'https://example.com', required: true, value: 'https://example.com' }
      ],
      build: function (f) { return normalizeUrl(f.url); }
    },
    {
      id: 'text', label: 'Text', icon: 'text',
      fields: [
        { id: 'text', label: 'Your text', type: 'textarea', placeholder: 'Type any message', required: true }
      ],
      build: function (f) { return f.text || ''; }
    },
    {
      id: 'wifi', label: 'WiFi', icon: 'wifi',
      fields: [
        { id: 'ssid', label: 'Network name (SSID)', type: 'text', placeholder: 'MyHomeWiFi', required: true },
        { id: 'password', label: 'Password', type: 'text', placeholder: 'WiFi password' },
        { id: 'enc', label: 'Security', type: 'select', options: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'None (open network)']], value: 'WPA' },
        { id: 'hidden', label: 'Hidden network', type: 'checkbox' }
      ],
      build: function (f) {
        if (!f.ssid) return '';
        var s = 'WIFI:T:' + (f.enc || 'WPA') + ';S:' + escWifi(f.ssid) + ';';
        if (f.enc !== 'nopass' && f.password) s += 'P:' + escWifi(f.password) + ';';
        if (f.hidden) s += 'H:true;';
        return s + ';';
      }
    },
    {
      id: 'vcard', label: 'Contact', icon: 'user',
      fields: [
        { id: 'first', label: 'First name', type: 'text', half: true, required: true },
        { id: 'last', label: 'Last name', type: 'text', half: true },
        { id: 'mobile', label: 'Mobile', type: 'tel', half: true, placeholder: '+1 555 123 4567' },
        { id: 'work', label: 'Work phone', type: 'tel', half: true },
        { id: 'email', label: 'Email', type: 'email', placeholder: 'name@example.com' },
        { id: 'org', label: 'Company', type: 'text', half: true },
        { id: 'title', label: 'Job title', type: 'text', half: true },
        { id: 'website', label: 'Website', type: 'url', placeholder: 'https://' },
        { id: 'street', label: 'Street', type: 'text' },
        { id: 'city', label: 'City', type: 'text', half: true },
        { id: 'region', label: 'State / Region', type: 'text', half: true },
        { id: 'zip', label: 'ZIP / Postcode', type: 'text', half: true },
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
      }
    },
    {
      id: 'email', label: 'Email', icon: 'mail',
      fields: [
        { id: 'to', label: 'Send to', type: 'email', placeholder: 'name@example.com', required: true },
        { id: 'subject', label: 'Subject', type: 'text' },
        { id: 'body', label: 'Message', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.to) return '';
        return 'mailto:' + f.to.trim() + query({ subject: f.subject, body: f.body });
      }
    },
    {
      id: 'sms', label: 'SMS', icon: 'sms',
      fields: [
        { id: 'number', label: 'Phone number', type: 'tel', placeholder: '+1 555 123 4567', required: true },
        { id: 'message', label: 'Message', type: 'textarea' }
      ],
      build: function (f) {
        if (!f.number) return '';
        return 'SMSTO:' + phone(f.number) + ':' + (f.message || '');
      }
    },
    {
      id: 'phone', label: 'Phone', icon: 'phone',
      fields: [
        { id: 'number', label: 'Phone number', type: 'tel', placeholder: '+1 555 123 4567', required: true }
      ],
      build: function (f) { return f.number ? 'tel:' + phone(f.number) : ''; }
    },
    {
      id: 'whatsapp', label: 'WhatsApp', icon: 'chat',
      fields: [
        { id: 'number', label: 'WhatsApp number (with country code)', type: 'tel', placeholder: '+1 555 123 4567', required: true },
        { id: 'message', label: 'Pre-filled message', type: 'textarea' }
      ],
      build: function (f) {
        var n = digits(f.number);
        if (!n) return '';
        return 'https://wa.me/' + n + query({ text: f.message });
      }
    },
    {
      id: 'location', label: 'Location', icon: 'pin',
      fields: [
        { id: 'lat', label: 'Latitude', type: 'number', half: true, placeholder: '40.7484', step: 'any', required: true },
        { id: 'lng', label: 'Longitude', type: 'number', half: true, placeholder: '-73.9857', step: 'any', required: true },
        { id: 'format', label: 'Open with', type: 'select', options: [['gmaps', 'Google Maps link (works everywhere)'], ['geo', 'geo: URI (phone default maps app)']], value: 'gmaps' }
      ],
      build: function (f) {
        var lat = parseFloat(f.lat), lng = parseFloat(f.lng);
        if (isNaN(lat) || isNaN(lng)) return '';
        if (f.format === 'geo') return 'geo:' + lat + ',' + lng;
        return 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
      }
    },
    {
      id: 'event', label: 'Event', icon: 'calendar',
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
          if (e) L.push('DTEND:' + e);
        }
        if (f.location) L.push('LOCATION:' + escV(f.location));
        if (f.description) L.push('DESCRIPTION:' + escV(f.description));
        L.push('END:VEVENT', 'END:VCALENDAR');
        return L.join('\r\n');
      }
    },
    {
      id: 'crypto', label: 'Crypto', icon: 'coin',
      fields: [
        { id: 'coin', label: 'Currency', type: 'select', options: [['bitcoin', 'Bitcoin (BTC)'], ['ethereum', 'Ethereum (ETH)'], ['litecoin', 'Litecoin (LTC)'], ['bitcoincash', 'Bitcoin Cash (BCH)']], value: 'bitcoin' },
        { id: 'address', label: 'Wallet address', type: 'text', required: true },
        { id: 'amount', label: 'Amount (optional)', type: 'number', step: 'any', half: true },
        { id: 'label', label: 'Label (optional)', type: 'text', half: true }
      ],
      build: function (f) {
        var coin = f.coin || 'bitcoin';
        // people often paste "bitcoincash:q..." style addresses; don't double the prefix
        var a = String(f.address || '').trim().replace(new RegExp('^' + coin + ':', 'i'), '');
        if (!a) return '';
        if (coin === 'ethereum') {
          var wei = f.amount ? toWei(f.amount) : '';
          return 'ethereum:' + a + (wei ? '?value=' + wei : ''); // EIP-681: value is in wei
        }
        return coin + ':' + a + query({ amount: f.amount, label: f.label });
      }
    }
  ];

  global.QRPayloads = {
    TYPES: TYPES,
    byId: function (id) {
      for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
      return TYPES[0];
    },
    normalizeUrl: normalizeUrl,
    toWei: toWei,
    _escWifi: escWifi,
    _escV: escV
  };
})(window);
