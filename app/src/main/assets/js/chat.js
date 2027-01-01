// Tampilan chat. Semua tulisan orang ditaruh sebagai teks biasa, tidak pernah sebagai HTML.
(function () {
  'use strict';
  var A = window.Android, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); };
  var ICONS = {
    foto: 'M4.7 16.5a2.2 2.2 0 01-2.2-2.2V5.7a2.2 2.2 0 012.2-2.2h10.8a2.2 2.2 0 012.2 2.2H7.7a3 3 0 00-3 3zM8.5 7h10.8a2.2 2.2 0 012.2 2.2v8.6a2.2 2.2 0 01-2.2 2.2H8.5a2.2 2.2 0 01-2.2-2.2V9.2A2.2 2.2 0 018.5 7zM16.9 9.7a1.3 1.3 0 100 2.6 1.3 1.3 0 000-2.6zM8 17.7l3.4-4.2 2.3 2.8 1.7-2 3.3 3.4z',
    tempat: 'M12 2.4a6.9 6.9 0 00-6.9 6.9c0 5 5.3 10.8 6.4 11.9a.7.7 0 001 0c1.1-1.1 6.4-6.9 6.4-11.9A6.9 6.9 0 0012 2.4zM12 6.8a2.5 2.5 0 110 5 2.5 2.5 0 010-5z',
    orang: 'M12 2.5a9.5 9.5 0 100 19 9.5 9.5 0 000-19zM12 4.3a7.7 7.7 0 015.9 12.65C16.9 15.4 14.7 14.5 12 14.5s-4.9.9-5.9 2.45A7.7 7.7 0 0112 4.3zM12 6.7a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4z',
    dok: 'M7 2.8h6.4v4.5a1.8 1.8 0 001.8 1.8h4.3v10.1a2 2 0 01-2 2H7a2 2 0 01-2-2V4.8a2 2 0 012-2zM15 3.1l4.2 4.2h-3.7a.5.5 0 01-.5-.5z',
    suara: 'M5.3 6.3h6.9M5.3 12h13.4M5.3 17.7h8.9',
    acara: 'M6 3.8h12a2.3 2.3 0 012.3 2.3v11.8a2.3 2.3 0 01-2.3 2.3H6a2.3 2.3 0 01-2.3-2.3V6.1A2.3 2.3 0 016 3.8zM5.5 8.2v9.4c0 .5.4.9.9.9h11.2c.5 0 .9-.4.9-.9V8.2zM7.9 10.5h1.7v1.7H7.9zM11.15 10.5h1.7v1.7h-1.7zM14.4 10.5h1.7v1.7h-1.7zM7.9 14.2h1.7v1.7H7.9zM11.15 14.2h1.7v1.7h-1.7zM14.4 14.2h1.7v1.7h-1.7z',
    chev: 'M6.500 9.500l5.500 5.500 5.500-5.500',
    horn: 'M3.3 9.9A1.8 1.8 0 015.1 8.1h3.3l6.3-3.2a.5.5 0 01.7.45v12.5a.5.5 0 01-.7.45l-6.3-3.2H5.1a1.8 1.8 0 01-1.8-1.8zM5.9 16.1h2.7l1 3.5a.8.8 0 01-.8 1H7.7a.8.8 0 01-.8-.6z', hornwave: 'M17.7 9.1c.8.7 1.2 1.5 1.2 2.5s-.4 1.8-1.2 2.5M19.9 6.9c1.4 1.2 2.1 2.9 2.1 4.7s-.7 3.5-2.1 4.7', bell: 'M12 3a5.7 5.7 0 00-5.7 5.7v3.6l-1.7 3.1c-.4.7.1 1.5.9 1.5h13c.8 0 1.3-.8.9-1.5l-1.7-3.1V8.7A5.7 5.7 0 0012 3zM9.6 18.3a2.5 2.5 0 004.8 0z',
    camf: 'M8.6 4.5h6.8l1.4 2.2H19a2.5 2.5 0 012.5 2.5v8.3A2.5 2.5 0 0119 20H5a2.5 2.5 0 01-2.5-2.5V9.2A2.5 2.5 0 015 6.7h2.2zM12 8.6a4.6 4.6 0 100 9.2 4.6 4.6 0 000-9.2zM12 10.4a2.8 2.8 0 110 5.6 2.8 2.8 0 010-5.6z', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM19.8 14v.01M14 19.8v.01M7 7v.01M17 7v.01M7 17v.01',
    archive: 'M4 4.5h16v4H4zM5.5 8.5h13v11h-13zM9.5 12.5h5', next: 'M9 5.5l6.5 6.5L9 18.5', star: 'M12 3.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.7l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z', key: 'M12 3.5a4.3 4.3 0 012 8.1v7.4l-2 2-2-2v-1.5l1.3-1.2L10 15v-3.4a4.3 4.3 0 012-8.1zM12 7v.01', lock: 'M6 10.5h12v9.5H6zM8.5 10.5V8a3.5 3.5 0 017 0v2.5M12 14.5v2',
    sync: 'M4.5 10a8 8 0 0114-3.5L20 8M19.5 14a8 8 0 01-14 3.5L4 16M20 4v4h-4M4 20v-4h4', box: 'M4 6.5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6.5v11c0 1.7 3.6 3 8 3s8-1.3 8-3v-11M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', wifi: 'M3.5 9.5a12.5 12.5 0 0117 0M6.7 13a8 8 0 0110.6 0M9.7 16.3a3.6 3.6 0 014.6 0M12 19.5v.01', heart: 'M12 19.5S4 15 4 9.3A4.3 4.3 0 0112 7a4.3 4.3 0 018 2.3C20 15 12 19.5 12 19.5z',
    callout: 'M5.5 5h2.6l1.3 3.4-1.7 1.3a9.5 9.5 0 004.8 4.8l1.3-1.7 3.4 1.3v2.6c0 .9-.7 1.5-1.6 1.4C9 17.5 4.5 13 3.9 6.6 3.8 5.7 4.6 5 5.5 5zM15 4h5v5M20 4l-6 6', callin: 'M5.5 5h2.6l1.3 3.4-1.7 1.3a9.5 9.5 0 004.8 4.8l1.3-1.7 3.4 1.3v2.6c0 .9-.7 1.5-1.6 1.4C9 17.5 4.5 13 3.9 6.6 3.8 5.7 4.6 5 5.5 5zM14 5.5V10h4.5M20 4l-6 6',
    cam: 'M4 8.5A2.5 2.5 0 016.5 6h1.7l1.3-2h5l1.3 2h1.7A2.5 2.5 0 0120 8.5v8a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 16.5zM12 9a3.6 3.6 0 100 7.2A3.6 3.6 0 0012 9z', mic: 'M12 3.5a2.8 2.8 0 00-2.8 2.8v5a2.8 2.8 0 005.6 0v-5A2.8 2.8 0 0012 3.5zM6 11.2a6 6 0 0012 0M12 17.2v3.3',
    sticker: 'M12.8 20H8.5A4.5 4.5 0 014 15.5v-7A4.5 4.5 0 018.5 4h7A4.5 4.5 0 0120 8.5v4.3zM12.8 20v-3.4a3.8 3.8 0 013.8-3.8H20', fwd: 'M13.5 5.5L20.5 12l-7 6.5v-4C8.5 14.3 5.6 16 3.5 19c.4-5.3 3.8-9.3 10-9.6z', doc: 'M7 3.5h7l4.5 4.5v12.5H7zM14 3.5V8h4.5',
    chat: 'M20.5 11.5a8 7.5 0 01-8.5 7.5 9.5 9.5 0 01-2.9-.45L4.5 20l1.3-3.7A7.2 7.2 0 013.5 11.5 8 7.5 0 0112 4a8 7.5 0 018.5 7.5z', chats: 'M9.7 4.2c4.1 0 7.2 2.5 7.2 5.9s-3.1 5.9-7.2 5.9c-.9 0-1.7-.1-2.5-.3L3.3 17.2l1.1-3.2A5.4 5.4 0 012.5 10.1c0-3.4 3.1-5.9 7.2-5.9z', chats2: 'M19 9.3c1.6.9 2.6 2.4 2.6 4.2 0 1.3-.5 2.4-1.4 3.3l.9 2.9-3.4-1.2c-.7.2-1.3.3-2.1.3-1.9 0-3.6-.7-4.7-1.8',
    pen: 'M4 20l1-4.5L14 6.5l3.5 3.5-9 9zM15 5.5l1-1a1.6 1.6 0 012.3 0l1.2 1.2a1.6 1.6 0 010 2.3l-1 1z', camplus: 'M7.7 5.2L8.8 3.8h4.4l1.1 1.4h2.2A2.5 2.5 0 0119 7.7v3.4a5.3 5.3 0 00-6.2 7.4H5A2.5 2.5 0 012.5 16V7.7A2.5 2.5 0 015 5.2zM11 7.8a3.9 3.9 0 100 7.8 3.9 3.9 0 000-7.8zM11 9.5a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4zM18 12.3a4.1 4.1 0 100 8.2 4.1 4.1 0 000-8.2zM17.4 14.2h1.2v1.6h1.6V17h-1.6v1.6h-1.2V17h-1.6v-1.2h1.6z', flip: 'M4.5 11.5a7.6 7.6 0 0113-4.3l2 2M19.5 12.5a7.6 7.6 0 01-13 4.3l-2-2M19.7 4.8v4.5h-4.5M4.3 19.2v-4.5h4.5',
    bolt: 'M13.5 3L5.5 13.5h5L9.5 21l8.5-11h-5.5z', boltoff: 'M13.5 3l-3.2 4.2M8.3 9.8l-2.8 3.7h5L9.5 21l4.6-6M16 12.6l2-2.6h-5.3M4 4l16 16', bolta: 'M11.5 3L4.5 12.5h4.3L8 19l5-6.5M14.5 20l3-8 3 8M15.6 17.3h3.8', moon: 'M19.8 14.3A8.3 8.3 0 019.7 4.2 8.3 8.3 0 1019.8 14.3z', wand: 'M5 19l9.5-9.5M12.6 7.7l3.7 3.7M12 2.8v2.7M4.8 7.2l1.9 1.9M2.8 12.5h2.7M19 3.8l-2 2M20.8 12.5H18M19.3 19.3l-1.9-1.9', gallery: 'M5.5 4.5h13A2.5 2.5 0 0121 7v10a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 17V7a2.5 2.5 0 012.5-2.5zM8.3 8a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zM5 17.3h14l-4.8-6.1-3.6 4.3-2-2z',
    keys: 'M5.5 6.5h13A2.5 2.5 0 0121 9v6.5a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 15.5V9a2.5 2.5 0 012.5-2.5zM6.8 10v.01M10.2 10v.01M13.7 10v.01M17.2 10v.01M6.8 12.7v.01M17.2 12.7v.01M10.2 12.7v.01M13.7 12.7v.01M9 15.2h6', palette: 'M12 3.5a8.5 8.5 0 000 17c1.3 0 1.9-.8 1.9-1.7 0-1.3-1-1.5-1-2.7 0-1 .8-1.7 1.9-1.7h2A3.7 3.7 0 0020.5 11c0-4.2-3.8-7.5-8.5-7.5zM7.5 12v.01M9.5 8v.01M14.5 8v.01', starf: 'M12 3.3l2.7 5.7 6.1.8-4.5 4.2 1.2 6.1L12 17.1l-5.5 3 1.2-6.1-4.5-4.2 6.1-.8z', stack: 'M9 4.5h8A2.5 2.5 0 0119.5 7v.5M7.5 8h10a2.5 2.5 0 012.5 2.5v7a2.5 2.5 0 01-2.5 2.5h-10A2.5 2.5 0 015 17.5v-7A2.5 2.5 0 017.5 8zM12.5 11v6M9.5 14h6', wave: 'M4 10.5v3M7.2 8v8M10.4 5v14M13.6 8.5v7M16.8 6.5v11M20 10.5v3', pair: 'M8.5 11.2a3 3 0 100-6 3 3 0 000 6zM16.5 11.2a2.6 2.6 0 100-5.2 2.6 2.6 0 000 5.2zM2.5 18.8c0-2.9 2.6-4.9 6-4.9s6 2 6 4.9zM16.8 13.9c2.7.1 4.7 1.8 4.7 4.3v.6h-4', gear: 'M4 7.5h8.5M18 7.5h2M4 16.5h2M11.5 16.5H20M15.2 10.2a2.7 2.7 0 100-5.4 2.7 2.7 0 000 5.4zM8.8 19.2a2.7 2.7 0 100-5.4 2.7 2.7 0 000 5.4z', story: 'M12 8.3a3.7 3.7 0 100 7.4 3.7 3.7 0 000-7.4M8.5 4.2a8.6 8.6 0 000 15.6M15.5 4.2a8.6 8.6 0 010 15.6',
    back: 'M15.5 4L7.5 12l8 8', plus: 'M12 5v14M5 12h14', more: 'M5.5 12v.01M12 12v.01M18.5 12v.01', one: 'M5 12.5l4.5 4.5L19 7.5', two: 'M2.5 12.5L7 17l9-9.5M11.5 16.5l.5.5 9.5-9.5', team: 'M12 11a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM5 12.5a2.3 2.3 0 100-4.6 2.3 2.3 0 000 4.6zM19 12.5a2.3 2.3 0 100-4.6 2.3 2.3 0 000 4.6zM6 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5zM1.5 18.5c0-2 1.3-3.5 3.5-3.5M22.5 18.5c0-2-1.3-3.5-3.5-3.5', close: 'M6 6l12 12M18 6L6 18', send: 'M3.6 11.2L19.4 4.3a.7.7 0 01.9.9l-6.9 15.8a.7.7 0 01-1.3 0L9.7 14.3 3.6 12.5a.7.7 0 010-1.3zM9.7 14.3L20 4.5',
    down: 'M12 4v12M6.5 11.5L12 17l5.5-5.5M5 20.5h14', low: 'M6 9l6 6 6-6',
    wait: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z', reply: 'M10 6l-6 6 6 6M4 12h9a7 7 0 017 7',
    copy: 'M9 9h10v11H9zM5 15V4h10', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13', save: 'M12 4v11M7 11l5 5 5-5M5 20h14', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    group: 'M8.3 11.5a3.4 3.4 0 100-6.8 3.4 3.4 0 000 6.8zM8.3 13.2c-3.9 0-6.8 2-6.8 4.7 0 .8.5 1.2 1.3 1.2h11c.8 0 1.3-.4 1.3-1.2 0-2.7-2.9-4.7-6.8-4.7zM16.8 11.5a2.9 2.9 0 100-5.8 2.9 2.9 0 000 5.8zM15.7 13.3c1.3 1 2.1 2.5 2.1 4.2 0 .6-.1 1.1-.3 1.6h3.9c.7 0 1.2-.4 1.2-1.1 0-2.7-2.9-4.9-6.9-4.7z',
    pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', mute: 'M5 10v4h3l4 4V6L8 10zM16 10l4 4M20 10l-4 4', play: 'M8 5.5v13l11-6.5z', pause: 'M7 5.5h3.6v13H7zM13.4 5.5H17v13h-3.6z', find: 'M11 4.5a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.8 15.8L20 20', person: 'M12 11.6a4 4 0 100-8 4 4 0 000 8zM12 13.5c-4.6 0-8 2.5-8 5.7 0 .9.6 1.3 1.5 1.3h13c.9 0 1.5-.4 1.5-1.3 0-3.2-3.4-5.7-8-5.7z',
    call: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 005.5 5.5l1.5-2 4 1.5v3c0 1-.8 1.7-1.8 1.6C10.6 18.5 5.5 13.4 4.9 5.8 4.8 4.8 5.5 4 6.5 4z', film: 'M4 6h11v12H4zM15 10.5l5-3v9l-5-3', phone: 'M8 3h8v18H8zM11 18h2'
  };
  // Pasangan warna tiap orang, gelap untuk lingkarannya dan terang untuk nama dan gambarnya.
  var COLORS = [['#072C3D', '#53BDEB'], ['#34231C', '#FC9775'], ['#36192B', '#FF72A1'], ['#242446', '#A791FF'], ['#0A2B2F', '#42C7B8'], ['#332A12', '#FFD279'], ['#13321F', '#5BD996'], ['#381C1F', '#FF8F8F']];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  var shown = false, isOnline = false, isEnabled = false, trouble = '', ready = !!(A && A.chatCall);
  var version = -1, listBusy = false, chats = [], people = [], statuses = [];
  var filter = 'all', chip = 'semua', sub = null, communities = {}, links = {}, others = {}, stars = [], picking = '', finding = false, carry = null, phoneCalls = [];
  var room = null, roomVersion = 0, limit = 50, hasMore = false, msgs = [], thread = null, open = {}, pending = [], asking = 0, asked = {}, members = {};
  var pins = [], pinAt = 0;
  var replying = null, attached = null, target = '', loading = {}, view = null, drafts = {}, recording = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); p.setAttribute('fill-rule', 'evenodd');
    s.appendChild(p);
    return s;
  }
  function shape(d) { var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p; }
  function put(id, name) { $(id).textContent = ''; $(id).appendChild(icon(name)); }
  function toast(t) { window.Native.toast(t); }

  /* ---------- Permintaan ke mesin ---------- */

  var calls = {}, lastCall = 0;
  window.onChatCall = function (id, err, json) {
    var c = calls[id];
    delete calls[id];
    if (!c) return;
    if (err) c.no(new Error(err)); else c.ok(JSON.parse(json));
  };
  function call(method, args) {
    return new Promise(function (ok, no) {
      if (!ready) return no(new Error('Tidak tersedia'));
      var id = ++lastCall;
      calls[id] = { ok: ok, no: no };
      A.chatCall(id, method, JSON.stringify(args || {}));
    });
  }
  function fail(e) { toast(e.message || 'Gagal, coba lagi'); }

  /* ---------- Waktu, nama, dan tulisan ---------- */

  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clock(at) { var d = new Date(at * 1000); return two(d.getHours()) + '.' + two(d.getMinutes()); }
  function dayGap(at) {
    var d = new Date(at * 1000), n = new Date();
    return Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  }
  function dayName(at) {
    var g = dayGap(at), d = new Date(at * 1000);
    if (g <= 0) return 'Hari ini';
    if (g === 1) return 'Kemarin';
    if (g < 7) return DAYS[d.getDay()];
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function when(at) {
    var g = dayGap(at), d = new Date(at * 1000);
    return g <= 0 ? clock(at) : g < 7 ? dayName(at) : two(d.getDate()) + '/' + two(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
  }
  function size(n) {
    if (!n) return '';
    if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
    return (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace('.', ',') + ' MB';
  }
  function span(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + '.' + two(s % 60); }
  // Nomor ditulis seperti di WhatsApp, misalnya +62 812-3456-7890.
  function phone(n) { return /^62\d{9,}$/.test(n) ? '+62 ' + n.slice(2, 5) + '-' + n.slice(5, 9) + '-' + n.slice(9) : '+' + n; }
  function hue(key) {
    var h = 0;
    for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  // Foto profil baru diambil saat namanya terlihat di layar. Sebelum itu, atau kalau tidak ada, gambar orang atau grup yang tampil.
  var faces = {}, known = {}, tried = {};
  var watcher = new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      if (!e.isIntersecting) return;
      watcher.unobserve(e.target);
      askFace(e.target.dataset.face);
    });
  }, { rootMargin: '80px' });
  function askFace(id) {
    if (!isOnline || id in known || Date.now() - (tried[id] || 0) < 60000) return;
    tried[id] = Date.now();
    call('face', { chat: id }).then(function (r) {
      // Kosong bisa berarti servernya sedang menolak, jadi ditanyakan lagi nanti selama belum ada kepastian.
      if (!r.file) setTimeout(function () { if (!(id in known)) each(id, function (f) { watcher.unobserve(f); watcher.observe(f); }); }, 125000);
      if (faces[id] === r.file) return;
      faces[id] = r.file;
      each(id, dress);
    }, function () {});
  }
  function each(id, run) { document.querySelectorAll('[data-face]').forEach(function (f) { if (f.dataset.face === id) run(f); }); }
  // Foto profil sendiri ukuran penuh. Dipakai juga di tab Anda, dan warnanya jadi cahaya di belakang halaman Anda.
  var mine = '';
  function myPhoto(address, img) {
    mine = address;
    each('aku', dress);
    paintGlow(img);
  }
  function paintGlow(img) {
    try {
      var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      c.width = c.height = 72;
      x.filter = 'blur(9px) saturate(1.7)';
      x.drawImage(img, -14, -14, 100, 100);
      // Foto yang terang diredupkan, supaya nama dan tulisannya tetap terbaca.
      var d = x.getImageData(0, 0, 72, 72).data, sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
      var bright = sum / (d.length / 4);
      if (bright > 74) { x.filter = 'none'; x.fillStyle = 'rgba(0, 0, 0, ' + (1 - 74 / bright).toFixed(3) + ')'; x.fillRect(0, 0, 72, 72); }
      $('glow').style.backgroundImage = 'url(' + c.toDataURL('image/jpeg', .8) + ')';
    } catch (e) { /* tetap memakai cahaya hijau */ }
  }
  function dress(f) {
    var old = f.querySelector('img'), own = f.dataset.face === 'aku' && mine, file = own || faces[f.dataset.face];
    if (old && file && old.getAttribute('src') === (own ? file : A.faceBase() + file)) return;
    if (old) f.removeChild(old);
    if (!file) return;
    var i = el('img');
    i.alt = '';
    i.onerror = function () {
      if (i.parentNode) i.parentNode.removeChild(i);
      if (own && mine) { mine = ''; each('aku', dress); } // unduhannya sudah dihapus, kembali ke yang kecil
    };
    i.src = own ? file : A.faceBase() + file;
    f.appendChild(i);
  }
  function face(id, name, isGroup) {
    var f = el('span', 'wa-face');
    var c = hue(id), i = icon(isGroup ? 'group' : 'person');
    i.classList.add('full');
    f.style.background = c[0];
    f.style.color = c[1];
    f.appendChild(i);
    f.dataset.face = id;
    dress(f);
    if (!(id in known)) watcher.observe(f);
    return f;
  }

  // Menyusun ulang isi kotak tanpa membuat ulang yang tidak berubah, supaya foto tidak berkedip dan suara tidak terputus.
  // keep menyimpan juga yang sedang tidak tampil, supaya pindah tab tidak menyusun ratusan baris dari awal.
  function shelf(keep) {
    var nodes = {};
    return {
      nodes: nodes,
      make: function (id, sig, build) {
        if (!nodes[id] || nodes[id].sig !== sig) nodes[id] = { sig: sig, el: build() };
        nodes[id].used = true;
        return nodes[id].el;
      },
      fill: function (box, want) {
        var ids = Object.keys(nodes), full = !keep || ids.length > want.length + 900;
        ids.forEach(function (id) { if (nodes[id].used) nodes[id].used = false; else if (full) delete nodes[id]; });
        var at = box.firstChild;
        want.forEach(function (n) { if (n === at) at = at.nextSibling; else box.insertBefore(n, at); });
        while (at) { var next = at.nextSibling; box.removeChild(at); at = next; }
      }
    };
  }

  var MARKS = { '*': 'strong', '_': 'em', '~': 's', '`': 'code' };
  var reMark = /(^|[\s([{"'.,;!?*_~\-])([*_~`])(?=[^\s*_~`])([^\n]*?[^\s])\2(?=$|[\s)\]}"'.,;:!?*_~\-])/;
  var reLink = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/;
  // Tebal, miring, coret, kode, dan tautan seperti di WhatsApp, disusun dari simpul teks.
  var tagged = null;
  function write(to, text, tags) {
    tagged = tags && tags.length ? new RegExp(tags.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).sort(function (a, b) { return b.length - a.length; }).join('|')) : null;
    var blocks = text.split('```');
    blocks.forEach(function (part, i) {
      if (i % 2 && i < blocks.length - 1) to.appendChild(el('code', 'block', part.replace(/^\n|\n$/g, '')));
      else inline(to, i % 2 ? '```' + part : part, 0);
    });
  }
  function inline(to, text, depth) {
    while (text) {
      var m = depth < 4 ? reMark.exec(text) : null, l = reLink.exec(text), g = tagged && tagged.exec(text);
      if (g && (!m || g.index <= m.index) && (!l || g.index <= l.index)) {
        to.appendChild(document.createTextNode(text.slice(0, g.index)));
        to.appendChild(el('span', 'wa-at', g[0]));
        text = text.slice(g.index + g[0].length);
        continue;
      }
      if (l && (!m || l.index <= m.index)) {
        to.appendChild(document.createTextNode(text.slice(0, l.index)));
        var a = el('a', '', l[0]);
        a.href = l[0];
        to.appendChild(a);
        text = text.slice(l.index + l[0].length);
      } else if (m) {
        to.appendChild(document.createTextNode(text.slice(0, m.index) + m[1]));
        var n = el(MARKS[m[2]]);
        if (m[2] === '`') n.textContent = m[3]; else inline(n, m[3], depth + 1);
        to.appendChild(n);
        text = text.slice(m.index + m[0].length);
      } else {
        to.appendChild(document.createTextNode(text));
        return;
      }
    }
  }

  var reEmoji = /^(?:(?:\p{RI}\p{RI}|\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]*)*)\s*){1,3}$/u;

  /* ---------- Daftar chat ---------- */

  function stateName(m) { return m.wait ? 'Mengirim' : m.state >= 3 ? 'Dibaca' : m.state === 2 ? 'Sampai' : 'Terkirim'; }
  function tick(state) {
    var t = el('span', state >= 3 ? 'tick read' : 'tick');
    t.appendChild(icon(state >= 2 ? 'two' : 'one'));
    return t;
  }
  function authorOf(m) { return m.mine ? 'Anda' : m.who; }

  // Lingkaran di sekeliling foto, satu potong untuk tiap status. Hijau berarti baru, abu berarti sudah dilihat, merah
  // berarti sudah dihapus orangnya.
  function ringOn(f, items) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), part = 100 / items.length, gap = items.length > 1 ? Math.min(4, part * .3) : 0;
    s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'segs'); s.setAttribute('aria-hidden', 'true');
    items.forEach(function (m, i) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 50); c.setAttribute('cy', 50); c.setAttribute('r', 47.8); c.setAttribute('pathLength', 100);
      c.setAttribute('stroke-dasharray', (part - gap) + ' ' + (100 - part + gap));
      c.setAttribute('stroke-dashoffset', -(i * part + gap / 2));
      c.setAttribute('class', m.del ? 'gone' : m.seen || m.mine ? 'seen' : 'fresh');
      s.appendChild(c);
    });
    f.appendChild(s);
  }
  function storySig(p) { return p ? p.items.map(function (m) { return m.del ? 'x' : m.seen || m.mine ? 's' : 'b'; }).join('') : ''; }
  function goneIn(p) { return p.items.filter(function (m) { return m.del; }).length; }

  function chatRow(c) {
    var b = el('button', 'wa-row' + (c.unread ? ' new' : '') + (room && room.id === c.id ? ' on' : ''));
    b.dataset.id = c.id;
    var f = face(c.id, c.name, c.group), story = !picking && storyOf(c.id);
    if (story) { f.classList.add('ring', story.fresh ? 'fresh' : 'seen'); ringOn(f, story.items); }
    b.appendChild(f);
    var t = el('div', 'wa-txt'), top = el('div'), low = el('div'), p = el('p');
    top.appendChild(el('strong', '', c.name));
    if (c.at) top.appendChild(el('time', '', when(c.at)));
    if (c.kind) {
      if (c.mine && !c.del && c.kind !== 'info' && c.kind !== 'panggilan') p.appendChild(tick(c.state));
      if (c.kind !== 'info' && c.kind !== 'panggilan' && c.group) p.appendChild(el('b', '', (c.mine ? 'Anda' : c.who) + ': '));
      if (c.del) p.appendChild(el('b', 'wa-gone', 'Dihapus '));
      if (SIGNS[c.kind]) p.appendChild(signOf(c.kind === 'panggilan' ? c.mine ? 'callout' : 'callin' : SIGNS[c.kind]));
      p.appendChild(document.createTextNode(c.last));
    } else if (!picking) p.textContent = 'Ketuk untuk memuat pesan lama';
    else if (c.group) p.textContent = 'Grup';
    low.appendChild(p);
    if (c.muted) low.appendChild(icon('mute'));
    if (c.pinned && !picking) { var stuck = icon('pin'); stuck.classList.add('pin'); low.appendChild(stuck); }
    if (c.unread) low.appendChild(el('span', 'wa-badge', c.unread > 99 ? '99+' : c.unread));
    t.appendChild(top); t.appendChild(low);
    b.appendChild(t);
    b.onclick = function (e) { if (story && e.target.closest('.ring')) showStatus(c.id); else enter(c); };
    hold(b, picking ? null : function () { chatOptions(c); }, function () { early = { id: c.id, at: Date.now(), got: call('messages', { chat: c.id, limit: 50, version: 0 }) }; early.got.catch(function () {}); });
    return b;
  }
  var SIGNS = { foto: 'camf', video: 'film', gif: 'film', suara: 'mic', stiker: 'sticker', berkas: 'doc', panggilan: 'call' };
  function signOf(name) { var i = icon(name); i.classList.add('sign'); if (name === 'camf') i.classList.add('full'); return i; }

  // Satu komunitas tampil sebagai satu baris, isinya nama grup di dalamnya.
  function subName(c) { return c.news ? 'Pengumuman' : c.name; }
  function disc(kind, name) {
    var f = el('span', 'wa-face ' + kind), i = icon(name);
    i.classList.add('full');
    if (ICONS[name + 'wave']) i.appendChild(shape(ICONS[name + 'wave'])).setAttribute('class', 'wave');
    f.appendChild(i);
    return f;
  }
  // Baris grup di dalam komunitas. Pengumuman memakai pengeras suara dan selalu disematkan, yang belum dibaca cukup ditandai titik.
  function insideRow(c) {
    var b = chatRow(c), n = b.querySelector('.wa-badge'), low = b.querySelector('.wa-txt > div:last-child'), pin = icon('pin');
    b.classList.add('inside');
    if (c.news) {
      b.replaceChild(disc('horn', 'horn'), b.firstChild);
      b.querySelector('strong').textContent = subName(c);
      pin.classList.add('pin');
      if (!c.pinned) low.insertBefore(pin, n);
    }
    if (n) low.replaceChild(el('span', 'wa-dot'), n);
    return b;
  }
  function communityHead(id) {
    var d = el('div', 'com-head'), b = el('button', '', 'Lihat semua');
    d.appendChild(el('h3', '', communities[id]));
    b.setAttribute('aria-label', 'Lihat semua grup di ' + communities[id]);
    b.onclick = function () { openSub({ kind: 'com', id: id, title: communities[id] }); };
    d.appendChild(b);
    return d;
  }
  function linkRow(id, list) {
    var b = el('button', 'wa-row inside note');
    b.appendChild(disc('bell', 'bell'));
    b.appendChild(el('p', '', 'Grup baru "' + list[0].name + '"' + (list.length > 1 ? ' dan ' + (list.length - 1) + ' lainnya' : '') + ' ditambahkan'));
    b.appendChild(el('span', 'wa-dot'));
    b.onclick = function () { openSub({ kind: 'com', id: id, title: communities[id] }); };
    return b;
  }
  // Grup sekomunitas yang belum diikuti. Bergabungnya tetap dari HP utama.
  function otherRow(g) {
    var b = el('div', 'wa-row inside other'), t = el('div', 'wa-txt'), top = el('div'), low = el('div');
    b.appendChild(face(g.id, g.name, true));
    top.appendChild(el('strong', '', g.name));
    low.appendChild(el('p', '', 'Belum diikuti'));
    t.appendChild(top); t.appendChild(low); b.appendChild(t);
    return b;
  }
  function communityRow(id, list) {
    var b = el('button', 'wa-row com'), t = el('div', 'wa-txt'), top = el('div'), low = el('div');
    var n = list.reduce(function (sum, c) { return sum + (c.muted ? 0 : c.unread || 0); }, 0);
    var f = face(id, communities[id], true);
    f.classList.add('stack');
    b.appendChild(f);
    top.appendChild(el('strong', '', communities[id]));
    var next = icon('next'); next.classList.add('next');
    top.appendChild(next);
    low.appendChild(el('p', '', list.map(subName).join(', ')));
    if (n) low.appendChild(el('span', 'wa-badge', n > 99 ? '99+' : n));
    t.appendChild(top); t.appendChild(low); b.appendChild(t);
    b.onclick = function () { openSub({ kind: 'com', id: id, title: communities[id] }); };
    return b;
  }
  function membersOf(id) {
    return chats.filter(function (c) { return c.parent === id && !c.archived; }).sort(function (a, b) { return (b.news ? 1 : 0) - (a.news ? 1 : 0) || b.at - a.at; });
  }

  // Halaman lanjutan di dalam daftar, misalnya arsip, isi komunitas, dan bagian Pengaturan.
  function openSub(o) {
    if (!sub) subTop = $('chatScroll').scrollTop;
    sub = o;
    drawTabs(); drawList();
    $('chatScroll').scrollTop = 0;
    swap(1, 54);
    if (o.kind === 'com') {
      if (links[o.id]) { delete links[o.id]; call('seeCommunity', { chat: o.id }).catch(function () { /* dicoba lagi saat dibuka berikutnya */ }); }
      if (isOnline) call('otherGroups', { chat: o.id }).then(function (r) { others[o.id] = r.groups; if (sub === o) drawList(); }, function () { /* yang diikuti tetap tampil */ });
    }
    if (o.kind === 'star') call('starred').then(function (r) { stars = r.starred; drawList(); }, fail);
    if (o.kind === 'pane' && window.onSettings) window.onSettings();
  }
  function storyOf(id) { return statuses.filter(function (p) { return p.chat === id && !p.mine; })[0]; }

  function callRow(c) {
    var b = el('button', 'wa-row call' + (c.note ? ' miss' : '')), t = el('div', 'wa-txt'), top = el('div'), low = el('div'), p = el('p');
    b.appendChild(face(c.chat, c.name, c.group));
    top.appendChild(el('strong', '', c.name));
    top.appendChild(el('time', '', when(c.at)));
    p.appendChild(icon(/video/.test(c.text) ? 'film' : c.mine ? 'callout' : 'callin'));
    p.appendChild(document.createTextNode((c.mine ? 'Keluar' : 'Masuk') + (c.note ? ', ' + c.note.toLowerCase() : '')));
    low.appendChild(p); t.appendChild(top); t.appendChild(low); b.appendChild(t);
    b.onclick = function () { enter(chats.filter(function (x) { return x.id === c.chat; })[0] || { id: c.chat, name: c.name, group: c.group }); };
    return b;
  }

  function empty(title, text) {
    var d = el('div', 'wa-empty');
    d.appendChild(el('strong', '', title));
    d.appendChild(document.createTextNode(text));
    return d;
  }

  function digits(s) { return s.replace(/\D/g, '').replace(/^0/, '62'); }
  function matches(c, q) {
    return !q || c.name.toLowerCase().indexOf(q) >= 0 || (digits(q).length > 3 && c.id.indexOf(digits(q)) >= 0);
  }

  // Tab di bawah.
  var TABS = [['status', 'Pembaruan', 'story'], ['call', 'Panggilan', 'call'], ['com', 'Komunitas', 'team'], ['all', 'Chat', 'chats'], ['set', 'Anda', '']];
  function makeTabs() {
    var box = $('chatFilter');
    box.appendChild(el('i'));
    TABS.forEach(function (t) {
      var b = el('button');
      b.dataset.tab = t[0];
      b.appendChild(t[2] ? icon(t[2]) : face('aku', 'Anda', false));
      if (/chats|team|call/.test(t[2])) b.firstChild.classList.add('isi');
      if (t[2] === 'chats') b.firstChild.appendChild(shape(ICONS.chats2));
      if (t[2] === 'story') { var dot = shape('M12 8.300a3.700 3.700 0 100 7.400 3.700 3.700 0 000-7.400z'); dot.setAttribute('class', 'isi'); b.firstChild.appendChild(dot); }
      b.appendChild(el('span', '', t[1]));
      b.onclick = function () {
        if (filter === t[0] && !sub) $('chatScroll').scrollTo({ top: 0, behavior: 'smooth' }); else go(t[0]);
      };
      box.appendChild(b);
    });
  }
  function go(name) {
    var same = filter === name, from = same && sub ? subTop : 0, way = same ? sub ? -1 : 0 : spot(name) - spot(filter);
    filter = name;
    sub = null;
    if (!same && $('chatFind').value) { $('chatFind').value = ''; drawStories(); }
    drawNote(); drawTabs(); drawList();
    $('chatScroll').scrollTop = from;
    if (way) swap(way > 0 ? 1 : -1, same ? 54 : 30);
    $('glow').classList.toggle('on', name === 'set');
    if (name === 'set' && window.onSettings) setTimeout(window.onSettings, 0);
    if (name === 'call') loadCalls();
  }
  function spot(name) { return TABS.map(function (t) { return t[0]; }).indexOf(name); }

  // Isi yang baru masuk dari arah tujuannya. Bilah dan tabnya diam di tempat.
  var swapping = null, subTop = 0, pillAt = -1;
  function swap(way, far) {
    if (!shown) return;
    if (swapping) swapping.stop();
    swapping = Gerak.play($('chatScroll'), [{ opacity: 0, transform: 'translateX(' + way * far + 'px)' }, { opacity: 1, offset: .55 }, { opacity: 1, transform: 'none' }], 320, { done: function () { swapping = null; } });
  }
  // Kaca penanda tab meluncur ke tab yang dipilih, sedikit membesar di tengah jalan seperti tetesan.
  function slidePill(i) {
    if (i === pillAt) return;
    var p = $('chatFilter').firstChild, from = pillAt;
    pillAt = i;
    p.style.transform = 'translateX(' + i * 100 + '%)';
    if (from < 0 || !shown) return;
    Gerak.play(p, [{ transform: 'translateX(' + from * 100 + '%) scale(1, 1)' }, { offset: .42, transform: 'translateX(' + (from + (i - from) * .78) * 100 + '%) scale(1.22, 1.13)' }, { offset: .74, transform: 'translateX(' + (i * 100 + (i > from ? 3 : -3)) + '%) scale(.97, .98)' }, { transform: 'translateX(' + i * 100 + '%) scale(1, 1)' }], 460, { ease: 'linear' });
  }
  function drawTabs() {
    var unread = chats.filter(function (c) { return c.unread && !c.muted && !c.archived; }).length, fresh = statuses.some(function (p) { return p.fresh; });
    TABS.forEach(function (t, i) {
      var b = $('chatFilter').children[i + 1], on = filter === t[0], old = b.querySelector('em');
      if (old) b.removeChild(old);
      if (t[0] === 'all' && unread) b.appendChild(el('em', '', unread > 99 ? '99+' : unread));
      if (t[0] === 'status' && fresh) b.appendChild(el('em'));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      if (on) slidePill(i);
      if (on && !picking) $('chatTitle').textContent = $('chatSmall').textContent = finding ? 'Cari' : sub ? sub.title : t[1];
    });
    var list = !sub && filter === 'all' || !!picking, me = filter === 'set' && !sub && !picking;
    $('chatSeek').hidden = !list && !(filter === 'status' && !sub);
    $('chips').hidden = !list || !!picking || finding;
    [['semua', 'Semua', 0], ['baru', 'Belum dibaca', unread], ['fav', 'Favorit', 0], ['grup', 'Grup', 0]].forEach(function (c, i) {
      var b = $('chips').children[i] || $('chips').appendChild(el('button'));
      b.textContent = c[1] + (c[2] ? ' ' + (c[2] > 99 ? '99+' : c[2]) : '');
      b.className = c[0] === chip ? 'on' : '';
      b.setAttribute('aria-pressed', String(c[0] === chip));
      b.onclick = function () {
        if (chip === c[0]) return;
        chip = c[0]; $('chatScroll').scrollTop = 0; drawTabs(); drawList();
        Gerak.play($('chatList'), [{ opacity: .15 }, { opacity: 1 }], 220);
      };
    });
    var back = !!picking || finding || !!sub;
    $('chatHome').hidden = !back;
    var com = filter === 'com' && !back;
    $('chatMore').hidden = back || me || com;
    $('chatSide').classList.toggle('com', com);
    $('chatLook').hidden = $('myQr').hidden = !me;
    $('chatCam').hidden = $('chatNew').hidden = (filter === 'set' || filter === 'status') && !picking || !!sub;
    if (com) $('chatCam').hidden = true;
    $('chatNew').setAttribute('aria-label', com ? 'Komunitas baru' : 'Chat baru');
    $('chatTitle').hidden = me;
  }

  var rows = shelf(true);
  function drawList() {
    var q = $('chatFind').value.trim().toLowerCase(), want = [];
    function row(c) { return rows.make((picking ? 'pilih ' : sub ? sub.kind + ' ' : '') + c.id, JSON.stringify(c) + storySig(storyOf(c.id)) + !!(room && room.id === c.id) + (c.at ? when(c.at) : ''), function () { return chatRow(c); }); }
    function inside(c) { return rows.make('dalam ' + c.id, JSON.stringify(c) + !!(room && room.id === c.id) + (c.at ? when(c.at) : ''), function () { return insideRow(c); }); }
    function note(id, make) { want.push(rows.make('catatan ' + id, '', make)); }
    var plain = !picking && !finding, status = filter === 'status' && plain, set = filter === 'set' && !picking;
    $('setPane').hidden = !set || !!sub;
    document.querySelectorAll('.wa-pane').forEach(function (p) { p.hidden = !set || !sub || sub.pane !== p.id; });
    if (sub && sub.kind === 'arsip' && plain) {
      want = chats.filter(function (c) { return c.archived; }).map(row);
      if (!want.length) note('arsip', function () { return empty('Arsipnya kosong', 'Chat yang kamu arsipkan di WhatsApp HP akan tampil di sini.'); });
    } else if (sub && sub.kind === 'com' && plain) {
      var mates = membersOf(sub.id), own = mates.filter(function (c) { return !c.news; }), rest = (others[sub.id] || []).filter(function (g) { return !mates.some(function (c) { return c.id === g.id; }); });
      want = mates.filter(function (c) { return c.news; }).map(inside);
      if (own.length) { note('diikuti', function () { return el('h4', '', 'Grup yang kamu ikuti'); }); want = want.concat(own.map(inside)); }
      if (rest.length) {
        note('lainnya', function () { return el('h4', '', 'Grup lain di komunitas ini'); });
        rest.forEach(function (g) { want.push(rows.make('lain ' + g.id, g.name, function () { return otherRow(g); })); });
        note('ikut', function () { return el('p', 'fact com-fact', 'Untuk bergabung, buka komunitasnya di WhatsApp HP utama. Grupnya langsung muncul di sini.'); });
      }
    } else if (sub && sub.kind === 'star' && plain) {
      want = stars.map(function (o) { return rows.make('bintang ' + o.chat + o.msg.id, JSON.stringify(o) + when(o.msg.at), function () { return starRow(o); }); });
      if (!want.length) note('bintang', function () { return empty('Belum ada pesan berbintang', 'Tahan sebuah pesan lalu pilih Beri bintang. Yang kamu bintangi di WhatsApp HP juga terkumpul di sini.'); });
    } else if (set) {
      want = [];
    } else if (filter === 'com' && plain) {
      // Komunitas yang paling baru ramai ada di atas.
      var lately = function (id) { return membersOf(id).concat(links[id] || []).reduce(function (top, c) { return Math.max(top, c.at); }, 0); };
      var ids = Object.keys(communities).filter(function (id) { return membersOf(id).length || links[id]; }).sort(function (a, b) { return lately(b) - lately(a) || communities[a].localeCompare(communities[b]); });
      ids.forEach(function (id) {
        want.push(rows.make('kepala ' + id, communities[id], function () { return communityHead(id); }));
        if (links[id]) want.push(rows.make('kabar ' + id, JSON.stringify(links[id]), function () { return linkRow(id, links[id]); }));
        want = want.concat(membersOf(id).slice(0, 3).map(inside));
      });
      if (!ids.length) note('komunitas', function () { return empty('Belum ada komunitas', 'Komunitas yang kamu ikuti akan tampil di sini. Grup biasa ada di tab Chat, di saringan Grup.'); });
    } else if (filter === 'call' && !picking && !finding) {
      want = phoneCalls.map(function (c) { return rows.make('telepon ' + c.id, JSON.stringify(c) + when(c.at), function () { return callRow(c); }); });
      if (!want.length) note('telepon', function () { return empty('Belum ada panggilan', 'Panggilan ke nomormu akan tercatat di sini. Menjawab dan meneleponnya tetap dari HP utama.'); });
    } else if (status) {
      if (!statuses.some(function (p) { return !p.mine; })) note('status', function () { return empty('Belum ada pembaruan', 'Status kontakmu dari 24 jam terakhir akan tampil di sini.'); });
    } else if (picking) {
      var found = people.filter(function (c) { return matches(c, q); }).slice(0, 300);
      want = found.map(row);
      if (!found.length) note('kontak', function () { return empty('Tidak ditemukan', 'Kontak diambil dari WhatsApp yang tertaut.'); });
    } else {
      var all = chats.filter(function (c) { return matches(c, q); }), list = all, seen = {}, quiet = false;
      if (!finding) {
        list = all.filter(function (c) { return !c.archived && (chip === 'semua' || chip === 'baru' && c.unread || chip === 'fav' && c.fav || chip === 'grup' && c.group); });
        var kept = chats.filter(function (c) { return c.archived; }).length;
        if (chip === 'semua' && kept) want.push(rows.make('diarsipkan', String(kept), function () { return archiveRow(kept); }));
      }
      list.forEach(function (c) {
        if (!c.at && !c.pinned && !quiet) { quiet = true; note('sepi', function () { return el('h4', '', 'Belum ada pesan baru'); }); }
        if (chip === 'semua' && !finding && !c.pinned && c.parent && communities[c.parent] && membersOf(c.parent).length > 1) {
          if (seen[c.parent]) return;
          seen[c.parent] = 1;
          var inside = membersOf(c.parent).filter(function (x) { return !x.pinned; });
          want.push(rows.make('induk ' + c.parent, communities[c.parent] + JSON.stringify(inside), function () { return communityRow(c.parent, inside); }));
          return;
        }
        want.push(row(c));
      });
      if (!list.length) {
        if (finding && q) note('kosong', function () { return empty('Tidak ada yang cocok', 'Coba kata lain.'); });
        else if (chip === 'baru') note('dibaca', function () { return empty('Semua sudah dibaca', 'Pesan baru akan muncul di sini.'); });
        else if (chip === 'fav') note('fav', function () { return empty('Belum ada favorit', 'Buka sebuah chat, ketuk titik tiga, lalu pilih Tambah ke favorit. Favorit dari WhatsApp HP juga ikut tampil.'); });
        else if (chip === 'grup') note('grup', function () { return empty('Belum ada grup', 'Grup yang kamu ikuti akan terkumpul di sini.'); });
        else if (!want.length) note('baru', function () { return empty('Belum ada chat', 'Sesudah ditautkan, WhatsApp mengirim chatnya pelan pelan. Biarkan WhatsApp di HP utama tetap terbuka sebentar.'); });
      }
    }
    rows.fill($('chatList'), want);
    $('stories').hidden = !status;
  }

  function archiveRow(n) {
    var b = el('button', 'wa-archive'), i = el('i');
    i.appendChild(icon('archive'));
    b.appendChild(i); b.appendChild(el('strong', '', 'Diarsipkan')); b.appendChild(el('span', '', n));
    b.onclick = function () { openSub({ kind: 'arsip', title: 'Diarsipkan' }); };
    return b;
  }
  function starRow(o) {
    var b = el('button', 'wa-row starred'), t = el('div', 'wa-txt'), top = el('div'), low = el('div'), p = el('p');
    b.appendChild(face(o.group ? o.chat : o.msg.mine ? 'aku' : o.chat, o.name, o.group));
    top.appendChild(el('strong', '', o.group ? authorOf(o.msg) + ' di ' + o.name : o.msg.mine ? 'Anda ke ' + o.name : o.name));
    top.appendChild(el('time', '', when(o.msg.at)));
    p.appendChild(document.createTextNode(o.msg.text));
    low.appendChild(p); t.appendChild(top); t.appendChild(low); b.appendChild(t);
    b.onclick = function () { target = o.msg.id; enter(chats.filter(function (x) { return x.id === o.chat; })[0] || { id: o.chat, name: o.name, group: o.group }); };
    return b;
  }

  // Status berupa daftar seperti di WhatsApp. Lingkarannya berisi cuplikan status terakhir.
  function ago(at) {
    var s = Math.max(0, Date.now() / 1000 - at);
    return s < 60 ? 'Baru saja' : s < 3600 ? Math.floor(s / 60) + 'm lalu' : s < 86400 ? Math.floor(s / 3600) + 'j lalu' : dayName(at);
  }
  function glimpse(m, p) {
    if (!m || m.kind !== 'teks' && !m.thumb && !(m.kind === 'foto' && m.file)) return face(p.chat, p.who, false);
    var f = el('span', 'wa-face');
    if (m.kind === 'teks') {
      f.style.background = paper(m);
      f.appendChild(el('b', 'say', m.text.slice(0, 60)));
    } else {
      var i = el('img');
      i.alt = '';
      i.src = m.kind === 'foto' && m.file ? url(m) : 'data:image/jpeg;base64,' + m.thumb;
      f.appendChild(i);
      if (m.kind === 'video') { var v = el('i', 'vid'); v.appendChild(icon('play')); f.appendChild(v); }
    }
    return f;
  }
  function storyRow(p) {
    var m = p.items[p.items.length - 1], b = el('button', 'wa-story' + (p.fresh ? ' fresh' : '')), f = glimpse(m, p), gone = goneIn(p), t = el('span', 'wa-name');
    b.setAttribute('aria-label', 'Status ' + (p.mine ? 'Anda' : p.who) + (gone ? ', ' + gone + ' dihapus' : ''));
    f.classList.add('ring');
    ringOn(f, p.items);
    b.appendChild(f);
    t.appendChild(el('strong', '', p.mine ? 'Status saya' : p.who));
    t.appendChild(el('small', '', ago(m.at)));
    b.appendChild(t);
    if (gone) b.appendChild(el('span', 'wa-del', gone === p.items.length ? 'Dihapus' : gone + ' dihapus'));
    b.onclick = function () { showStatus(p.chat); };
    return b;
  }
  function myStory(p) {
    var box = el('div', 'wa-mine'), b = p && storyRow(p);
    if (!p) {
      b = el('button', 'wa-story');
      var f = face('aku', 'Anda', false), plus = el('i', 'add'), t = el('span', 'wa-name');
      plus.appendChild(icon('plus')); f.classList.add('bare-ring'); f.appendChild(plus);
      b.appendChild(f);
      t.appendChild(el('strong', '', 'Status saya')); t.appendChild(el('small', '', 'Tambah status'));
      b.appendChild(t);
      b.onclick = function () { window.Kamera.open('status'); };
    }
    box.appendChild(b);
    [['camplus', 'Status foto atau video', function () { window.Kamera.open('status'); }], ['pen', 'Status tulisan', function () { window.Baru.post(); }]].forEach(function (o) {
      var c = el('button', 'wa-ic');
      c.setAttribute('aria-label', o[1]);
      c.appendChild(icon(o[0]));
      c.firstChild.classList.add('full');
      c.onclick = o[2];
      box.appendChild(c);
    });
    return box;
  }
  var ring = shelf();
  function drawStories() {
    var q = $('chatFind').value.trim().toLowerCase(), find = filter === 'status' && !picking && q, want = [];
    var own = statuses.filter(function (p) { return p.mine; })[0], list = statuses.filter(function (p) { return !p.mine && (!find || p.who.toLowerCase().indexOf(find) >= 0); });
    function sig(p) { var m = p.items[p.items.length - 1]; return [p.who, storySig(p), m.id, m.file, ago(m.at)].join(); }
    function add(id, title, part) {
      if (!part.length) return;
      want.push(ring.make('judul ' + id, title, function () { return el('h4', '', title); }));
      part.forEach(function (p) { want.push(ring.make(p.chat, sig(p), function () { return storyRow(p); })); });
    }
    if (!find) {
      want.push(ring.make('status', '', function () { return el('h3', '', 'Status'); }));
      want.push(ring.make('punyaku', own ? sig(own) : faces.aku + mine, function () { return myStory(own); }));
    }
    add('baru', 'Pembaruan terkini', list.filter(function (p) { return p.fresh; }));
    add('lama', 'Sudah dilihat', list.filter(function (p) { return !p.fresh; }));
    if (find && !list.length) want.push(ring.make('kosong', '', function () { return empty('Tidak ada yang cocok', 'Coba nama lain.'); }));
    ring.fill($('stories'), want);
    drawTabs();
  }
  function paper(m) { return m.bg ? '#' + ('000000' + (m.bg % 16777216).toString(16)).slice(-6) : '#23303F'; }
  function showStatus(chat) {
    var p = statuses.filter(function (s) { return s.chat === chat; })[0], first = 0;
    if (!p) return;
    p.items.some(function (m, i) { if (!m.seen && !m.mine) { first = i; return true; } });
    stopSound();
    view = { person: p.chat, items: p.items, at: first, who: p.who, mine: p.mine };
    drawView();
  }

  function drawNote() {
    var t = '';
    if (!isEnabled) t = 'Sambungannya sedang dimatikan. Chat lama masih bisa dibaca, tapi pesan baru tidak masuk dan belum bisa membalas.';
    else if (trouble) t = trouble;
    else if (!isOnline) t = 'Menyambung ke WhatsApp. Pesan baru menunggu sampai tersambung.';
    $('chatNote').hidden = !t || filter === 'set'; // di halaman Anda sudah ada keterangannya sendiri
    $('chatNote').textContent = t;
  }

  function loadList() {
    if (listBusy) return;
    listBusy = true;
    call('list').then(function (r) {
      listBusy = false;
      chats = r.chats;
      known = r.faces || {};
      communities = r.communities || {};
      links = r.links || {};
      // Foto yang sudah tersimpan langsung dipasang, termasuk di tab Anda yang digambar sebelum daftarnya datang.
      var fresh = {}, any = false;
      Object.keys(known).forEach(function (id) { if (faces[id] !== known[id]) { faces[id] = known[id]; fresh[id] = any = true; } });
      if (any) document.querySelectorAll('[data-face]').forEach(function (f) { if (fresh[f.dataset.face]) dress(f); });
      if (room) {
        var now = chats.filter(function (c) { return c.id === room.id; })[0];
        if (now) { room = now; drawHead(); if (now.unread && shown && !document.hidden) call('open', { chat: room.id }); }
      }
      if (shown && !picking) drawList();
      drawTabs();
      if (shown && filter === 'call') loadCalls();
    }, function () { listBusy = false; });
  }

  function loadCalls() { call('calls').then(function (r) { phoneCalls = r.calls; if (filter === 'call') drawList(); }, function () {}); }

  /* ---------- Isi obrolan ---------- */

  var headOf = '';
  function drawHead() {
    $('roomName').textContent = room.name;
    var number = /^(\d+)@s\.whatsapp\.net$/.exec(room.id);
    $('roomSub').textContent = room.group ? members[room.id] || 'Grup' : number && room.name.charAt(0) !== '+' ? phone(number[1]) : 'Chat pribadi';
    if (headOf === room.id + room.name + faces[room.id]) return;
    headOf = room.id + room.name + faces[room.id];
    $('roomFace').textContent = '';
    $('roomFace').appendChild(face(room.id, room.name, room.group));
  }

  // Memilih chat bisa untuk membukanya, atau untuk menerima pesan yang diteruskan dan foto dari kamera.
  function enter(c) {
    if (sliding) sliding.stop();
    window.Stiker.close(true); window.Lampir.close(true);
    var sending = carry;
    carry = null;
    if (sending && sending.id) {
      call('forward', { chat: sending.from, id: sending.id, to: c.id }).then(function () { if (room && room.id === c.id) loadRoom(true); }, fail);
      sending = null;
    }
    var then = sending && sending.run;
    if (then) sending = null;
    if (recording) endRecord(false);
    if (room) drafts[room.id] = $('chatText').value;
    stopSound();
    room = c; roomVersion = 0; limit = target ? 1000 : 50; msgs = []; pins = []; pinAt = 0; drawPins(); thread = shelf(); open = {}; pending = []; asking = 0;
    $('msgList').textContent = '';
    $('moreMsgs').hidden = true;
    $('toEnd').hidden = true;
    $('roomBlank').hidden = true;
    $('roomBox').hidden = false;
    push();
    $('chatText').value = drafts[c.id] || '';
    replying = null; $('replyBar').hidden = true;
    if (sending || attached) attach(sending); else canSend();
    if (sending && sending.say) { $('chatText').value = sending.say; canSend(); }
    if ($('chatText').value) fit($('chatText')); else $('chatText').style.height = '46px';
    drawHead();
    if (picking) pick(''); else drawList();
    call('open', { chat: c.id });
    if (then) then(c);
    if (c.group) call('about', { chat: c.id }).then(function (r) { if (r.members) members[c.id] = r.members; if (room && room.id === c.id) drawHead(); }, function () {});
    loadRoom(true);
  }

  function leave() {
    window.Stiker.close(true); window.Lampir.close(true);
    if (recording) endRecord(false);
    if (room) drafts[room.id] = $('chatText').value;
    stopSound();
    room = null;
    drawList();
    pop();
  }

  // Di HP, chat didorong masuk dari kanan di atas daftarnya. Isinya disusun dulu di luar layar, baru bergerak.
  var sliding = null;
  function phoneSize() { return !window.matchMedia('(min-width: 760px)').matches; }
  function push() {
    var wa = $('tabChat'), main = $('chatRoom'), back = null, timer = 0, run = null;
    var was = wa.classList.contains('in-room');
    wa.classList.add('in-room');
    if (!phoneSize()) {
      var me = sliding = { ready: function () { if (sliding !== me) return; sliding = null; Gerak.play($('msgs'), [{ opacity: 0 }, { opacity: 1 }], 220); }, stop: function () { sliding = null; } };
      setTimeout(me.ready, 180);
      return;
    }
    if (was) return;
    wa.classList.add('sliding');
    main.style.transform = 'translateX(100%)';
    function end() {
      clearTimeout(timer);
      if (back) back.stop();
      main.style.transform = '';
      wa.classList.remove('sliding');
      sliding = null;
    }
    function begin() {
      clearTimeout(timer);
      if (run || !sliding) return;
      run = { stop: end };
      Gerak.soon(function () {
        if (!sliding) return;
        back = Gerak.play($('chatSide'), [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-26%)', opacity: .4 }], 400);
        run = Gerak.play(main, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 400, { heavy: true, done: end });
      });
    }
    sliding = { ready: begin, stop: function () { if (run) run.stop(); else end(); } };
    timer = setTimeout(begin, 180);
  }
  function pop() {
    var wa = $('tabChat'), back = null, run = null;
    if (sliding) sliding.stop();
    wa.classList.remove('in-room');
    function end() {
      if (back) back.stop();
      wa.classList.remove('sliding');
      $('roomBox').hidden = true;
      $('roomBlank').hidden = false;
      sliding = null;
    }
    if (!phoneSize()) return end();
    wa.classList.add('sliding');
    sliding = { ready: function () {}, stop: function () { if (run) run.stop(); } };
    back = Gerak.play($('chatSide'), [{ transform: 'translateX(-26%)', opacity: .4 }, { transform: 'none', opacity: 1 }], 360);
    run = Gerak.play($('chatRoom'), [{ transform: 'none' }, { transform: 'translateX(100%)' }], 360, { heavy: true, done: end });
  }

  function atEnd() { var m = $('msgs'); return m.scrollHeight - m.scrollTop - m.clientHeight < 90; }
  function toEnd() { var m = $('msgs'); m.scrollTop = m.scrollHeight; $('toEnd').hidden = true; }

  var early = null;
  function loadRoom(jump, keep) {
    var id = room.id, got = early && jump && early.id === id && limit === 50 && Date.now() - early.at < 1200 ? early.got : null;
    early = null;
    (got || call('messages', { chat: id, limit: limit, version: jump || keep ? 0 : roomVersion })).then(function (r) {
      if (!room || room.id !== id || r.same) return;
      var box = $('msgs'), end = jump || atEnd(), tall = box.scrollHeight, top = box.scrollTop, last = msgs.length ? msgs[msgs.length - 1].id : '';
      if (asking && r.msgs.length && (!msgs.length || r.msgs[0].at < msgs[0].at)) asking = 0;
      roomVersion = r.version; msgs = r.msgs; hasMore = r.more; pins = r.pins || []; drawPins();
      drawRoom(!keep && last !== '');
      settle();
      var aim = target && thread.nodes[target];
      if (msgs.length) target = '';
      if (aim) point(aim.el);
      else if (end) toEnd();
      else if (keep) box.scrollTop = top + box.scrollHeight - tall;
      else if (msgs.length && msgs[msgs.length - 1].id !== last) $('toEnd').hidden = false;
      // Chat yang isinya masih sedikit langsung dimintakan pesan lamanya, sekali saja.
      if (msgs.length < 20 && !hasMore && isOnline && !asked[id]) older(true);
      if (sliding) sliding.ready();
    }, function (e) { if (sliding) sliding.ready(); fail(e); });
  }

  // Pesan lama datang belakangan dari HP utama. auto berarti diminta sendiri saat chatnya dibuka.
  function older(auto) {
    var id = room.id, mark = asking = Date.now();
    asked[id] = 1;
    limit += 50;
    drawRoom();
    function stop(text) {
      if (asking !== mark || !room || room.id !== id) return;
      asking = 0;
      drawRoom();
      if (text) toast(text);
    }
    call('older', { chat: id }).then(function () {
      setTimeout(function () { stop('HP utama belum mengirim pesan lama. Buka WhatsApp di HP itu, lalu coba lagi.'); }, 25000);
    }, function (e) { stop(auto ? '' : e.message); });
  }

  // pop berarti pesan yang belum pernah tampil muncul dengan gerakan kecil.
  function drawRoom(pop) {
    var want = [], day = '', all = msgs.concat(pending), latest = all.length ? all[all.length - 1] : null;
    function side(m) { return !m || m.kind === 'info' ? '' : dayName(m.at) + (m.mine ? 'aku' : m.sender); }
    all.forEach(function (m, i) {
      var d = dayName(m.at);
      if (d !== day) { want.push(thread.make('hari ' + d, d, function () { return el('div', 'wa-day', d); })); day = d; }
      if (m.kind === 'info') { want.push(thread.make(m.id, m.text, function () { return el('div', 'wa-info', m.text); })); return; }
      var first = side(m) !== side(all[i - 1]), last = side(m) !== side(all[i + 1]);
      want.push(thread.make(m.id, JSON.stringify(m) + first + last + !!loading[m.id] + !!open[m.id] + isPinned(m), function () {
        var b = bubble(m, first, last);
        if (pop && m === latest && !thread.nodes[m.id] && (m.wait || !m.mine)) b.classList.add('baru');
        return b;
      }));
    });
    thread.fill($('msgList'), want);
    var more = $('moreMsgs');
    more.hidden = false;
    more.disabled = asking > 0;
    more.textContent = hasMore ? 'Tampilkan pesan sebelumnya' : asking ? 'Mengambil pesan lama dari HP utama' : 'Ambil pesan lama dari HP utama';
  }

  function isPinned(m) { return pins.some(function (p) { return p.id === m.id; }); }
  // Pesan yang disematkan ada di bawah nama chatnya. Tiap ketukan membuka satu pesan, lalu bergeser ke sematan berikutnya.
  function drawPins() {
    var bar = $('pinBar'), p = pins[pinAt = pinAt % (pins.length || 1)];
    bar.hidden = !p;
    $('roomBox').classList.toggle('pinned', !!p);
    if (!p) return;
    $('pinWho').textContent = p.who ? p.mine ? 'Anda' : p.who : 'Pesan disematkan';
    $('pinText').textContent = p.text || 'Pesan lama';
    $('pinBits').textContent = '';
    if (pins.length > 1) pins.forEach(function (x, i) { $('pinBits').appendChild(el('i', i === pinAt ? 'on' : '')); });
  }
  function openPin() {
    var p = pins[pinAt], n = p && thread.nodes[p.id];
    if (!p) return;
    pinAt++; drawPins();
    if (n) return point(n.el);
    if (!hasMore) return toast('Pesannya belum ada di sini. Ambil pesan lama dulu, lalu coba lagi.');
    target = p.id; limit = 1000;
    loadRoom(false, true);
  }
  function pinMessage(m, secs) {
    closeSheet();
    call('pinMessage', { chat: room.id, id: m.id, on: secs > 0, secs: secs }).then(function () { toast(secs ? 'Disematkan' : 'Sematan dilepas'); }, fail);
  }
  function askPin(m) {
    sheet(function (box) {
      box.appendChild(el('h4', '', 'Sematkan berapa lama'));
      box.appendChild(el('p', '', 'Terlihat oleh semua orang di chat ini.'));
      [['24 jam', 86400], ['7 hari', 604800], ['30 hari', 2592000]].forEach(function (t) { item(box, 'wait', t[0], function () { pinMessage(m, t[1]); }); });
    });
  }

  function bubble(m, first, last) {
    var row = el('div', 'm ' + (m.mine ? 'out' : 'in') + (m.del ? ' del' : '') + (first ? ' first' : '') + (last ? ' last' : ''));
    row.dataset.id = m.id;
    var b = el('div', 'wa-bub'), col = el('div', 'wa-col'), big = m.kind === 'teks' && reEmoji.test(m.text || ''), bare = (m.kind === 'stiker' || big || /^(foto|video|gif)$/.test(m.kind) && !m.text) && !m.quote && !m.del && !m.fwd;
    // Wajahnya cuma di pesan terakhir dari serangkaian pesan orang yang sama.
    if (room.group && !m.mine) {
      var spot = el('div', 'wa-spot');
      if (last) spot.appendChild(face(m.sender, m.who, false));
      row.appendChild(spot);
    }
    if (first && room.group && !m.mine || m.del) {
      var by = el('div', 'wa-by'), name = el('span', '', authorOf(m));
      name.style.color = m.mine ? '#8BE0B1' : hue(m.sender)[1];
      by.appendChild(name);
      if (m.del) by.appendChild(el('span', 'wa-tag gone', m.del === 2 ? 'Dihapus admin' : m.mine ? 'Sudah ditarik' : 'Dihapus pengirim'));
      b.appendChild(by);
    }
    var plain = false;
    if (m.del && !m.text && !m.thumb && !m.size && !m.name) {
      b.appendChild(el('div', 'wa-dim', 'Isinya tidak sempat tersimpan.'));
    } else {
      if (m.fwd) { var sent = el('div', 'wa-sent'); sent.appendChild(icon('fwd')); sent.appendChild(document.createTextNode('Diteruskan')); b.appendChild(sent); }
      if (m.quote) b.appendChild(quoted(m));
      media(b, m);
      if (m.text && OWN_TEXT.indexOf(m.kind) < 0) {
        var t = el('div', 'wa-body' + (big ? ' big' : ''));
        write(t, m.text, m.tags);
        b.appendChild(t);
        if ((m.text.length > 900 || m.text.split('\n').length > 18) && !open[m.id]) {
          t.classList.add('cut');
          var all = el('button', 'wa-all', 'Baca selengkapnya');
          all.onclick = function () { open[m.id] = 1; drawRoom(); };
          b.appendChild(all);
        } else if (!big) {
          // Ruang kosong selebar jamnya, supaya jam duduk di baris terakhir tanpa menindih tulisan.
          plain = true;
          var gap = el('i', 'wa-gap');
          gap.style.width = (42 + (m.mine && !m.del ? 22 : 0) + (m.edited ? 44 : 0) + (m.star ? 18 : 0) + (isPinned(m) ? 18 : 0)) + 'px';
          t.appendChild(gap);
        }
      }
    }
    var meta = el('div', 'wa-meta' + (plain ? ' in' : /^(foto|video|gif)$/.test(m.kind) && !m.text ? ' over' : ''));
    if (isPinned(m)) { var stuck = icon('pin'); stuck.classList.add('stuck'); meta.appendChild(stuck); }
    if (m.star) { var lit = icon('star'); lit.classList.add('full'); lit.classList.add('starred'); meta.appendChild(lit); }
    if (m.edited) meta.appendChild(el('span', '', 'diubah'));
    meta.appendChild(el('span', '', clock(m.at)));
    if (m.wait) { var w = el('span', 'tick'); w.appendChild(icon('wait')); meta.appendChild(w); }
    else if (m.mine && !m.del) meta.appendChild(tick(m.state));
    b.appendChild(meta);
    if (bare) b.classList.add('bare');
    col.appendChild(b);
    if (m.reacts) {
      var seen = {};
      m.reacts.forEach(function (r) { seen[r.e] = 1; });
      col.appendChild(el('div', 'wa-re', Object.keys(seen).join('') + (m.reacts.length > 1 ? ' ' + m.reacts.length : '')));
    }
    row.appendChild(col);
    if (canForward(m) && /^(foto|video|gif|stiker|berkas)$/.test(m.kind)) {
      var pass = el('button', 'wa-fwd');
      pass.setAttribute('aria-label', 'Teruskan');
      pass.appendChild(icon('fwd'));
      pass.onclick = function () { forward(m); };
      row.appendChild(pass);
    }
    if (!m.wait) gestures(row, m);
    return row;
  }

  function canForward(m) { return !m.wait && !m.del && /^(teks|foto|video|gif|stiker|berkas|suara|audio)$/.test(m.kind); }
  function forward(m) {
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    carry = { from: room.id, id: m.id };
    if (matchMedia('(max-width: 759px)').matches) leave();
    pick('Teruskan ke');
  }

  function quoted(m) {
    var q = el('button', 'wa-q');
    var from = msgs.filter(function (x) { return x.id === m.quote; })[0];
    if (from) q.style.setProperty('--who', from.mine ? '#FC9775' : hue(from.sender)[1]);
    else if (m.quoteWho === 'Anda') q.style.setProperty('--who', '#FC9775');
    q.appendChild(el('strong', '', m.quoteWho || 'Pesan'));
    q.appendChild(el('span', '', m.quoteText || 'Pesan'));
    q.onclick = function () {
      var from = thread.nodes[m.quote];
      if (!from) return toast('Pesan aslinya belum ditampilkan');
      point(from.el);
    };
    return q;
  }
  function point(e) {
    e.scrollIntoView({ block: 'center' });
    e.classList.add('here');
    setTimeout(function () { e.classList.remove('here'); }, 1200);
  }

  /* ---------- Media ---------- */

  function url(m) { return m.src || A.mediaBase() + m.file; }

  function fetchMedia(m, where, done) {
    if (loading[m.id]) return;
    loading[m.id] = 1;
    done();
    call('download', { chat: where, id: m.id }).then(function (r) {
      delete loading[m.id];
      m.file = r.file;
      msgs.forEach(function (x) { if (x.id === m.id && where !== 'status') x.file = r.file; }); // daftarnya mungkin sudah dimuat ulang
      done();
    }, function (e) { delete loading[m.id]; done(); fail(e); });
  }
  function get(m) { fetchMedia(m, room.id, function () { if (room) { drawRoom(); if (atEnd()) toEnd(); } }); }

  function getButton(m, label) {
    var g = el('span', 'wa-get');
    if (loading[m.id]) { g.appendChild(el('i', 'wa-spin')); g.appendChild(document.createTextNode('Mengunduh')); }
    else { g.appendChild(icon('down')); g.appendChild(document.createTextNode([label, size(m.size)].filter(Boolean).join(' '))); }
    return g;
  }
  function blur(m) { var i = el('img', 'blur'); i.alt = ''; i.src = 'data:image/jpeg;base64,' + m.thumb; return i; }

  function media(b, m) {
    var k = m.kind;
    if (k === 'foto' || k === 'video' || k === 'gif' || k === 'stiker') {
      var w = m.w || 4, h = m.h || 3, wide = k === 'stiker' ? 140 : 264, p = el('button', 'wa-pic' + (k === 'stiker' ? m.file ? ' st has' : ' st' : ''));
      if (k === 'stiker') { w = 1; h = 1; }
      var ratio = Math.min(1.35, Math.max(.45, h / w));
      p.style.width = wide + 'px';
      p.style.height = Math.round(wide * ratio) + 'px';
      if (!m.file) {
        if (m.thumb) p.appendChild(blur(m));
        p.appendChild(getButton(m, { foto: 'Foto', video: 'Video ' + (m.secs ? span(m.secs) : ''), gif: 'GIF', stiker: 'Stiker' }[k].trim()));
        p.setAttribute('aria-label', 'Unduh ' + k);
        p.onclick = function () { get(m); };
      } else if (k === 'video' || k === 'gif') {
        if (m.thumb) p.appendChild(blur(m));
        var s = el('span', 'wa-play'); s.appendChild(icon('play')); p.appendChild(s);
        p.setAttribute('aria-label', 'Putar video');
        p.onclick = function () { look(m); };
      } else {
        var i = el('img'); i.alt = k === 'stiker' ? 'Stiker' : 'Foto'; i.src = url(m); p.appendChild(i);
        p.onclick = function () { if (k === 'foto') look(m); else if (m.secs) window.Stiker.play({ chat: room.id, id: m.id }); };
        if (k === 'stiker' && m.secs) { var loud = el('span', 'loud'); loud.appendChild(icon('wave')); p.appendChild(loud); }
      }
      b.appendChild(p);
    } else if (k === 'suara' || k === 'audio') {
      b.appendChild(voice(m));
    } else if (k === 'berkas') {
      var d = el('button', 'wa-doc'), ext = /\.([a-z0-9]{1,5})$/i.exec(m.name || ''), t = el('span', '', m.name);
      d.appendChild(el('b', '', ext ? ext[1] : 'file'));
      t.appendChild(el('small', '', loading[m.id] ? 'Mengunduh' : [size(m.size), m.file ? 'ketuk untuk membuka' : 'ketuk untuk mengunduh'].filter(Boolean).join(', ')));
      d.appendChild(t);
      if (!m.file) d.appendChild(loading[m.id] ? el('i', 'wa-spin') : icon('down'));
      d.onclick = function () { if (m.file) A.openMedia(m.file, m.name, m.mime || ''); else get(m); };
      b.appendChild(d);
    } else if (k === 'lokasi') {
      var o = el('button', 'wa-loc'), map = el('span', 'peta'), pin = icon('tempat'), where = (m.name || '').split('\n');
      pin.classList.add('full');
      map.appendChild(el('i')); map.appendChild(el('i')); map.appendChild(pin);
      o.appendChild(map);
      o.appendChild(el('strong', '', where[0] || 'Lokasi'));
      o.appendChild(el('small', '', where.slice(1).join(' ') || 'Ketuk untuk membuka peta'));
      o.onclick = function () { if (/^https:\/\//.test(m.text)) window.Native.openUrl(m.text); };
      b.appendChild(o);
    } else if (k === 'kontak') {
      contacts(m).forEach(function (c) { b.appendChild(contact(c)); });
    } else if (k === 'polling') {
      ballot(b, m);
    } else if (k === 'acara') {
      b.appendChild(happening(m));
    } else if (k === 'sekali') {
      b.appendChild(card('1', (m.name || 'Media') + ' sekali lihat', m.mine ? 'Isinya tidak dikirim ke sini' : 'Buka lewat WhatsApp di HP'));
    } else if (k === 'tunggu') {
      b.appendChild(card('wait', 'Pesan belum bisa dibuka', 'Menunggu dikirim ulang WhatsApp'));
    } else if (k === 'panggilan') {
      b.appendChild(card(/video/.test(m.text) ? 'film' : 'call', m.text, m.name || (m.mine ? 'Keluar' : 'Masuk ke nomor ini')));
    } else if (k === 'lain') {
      b.appendChild(card('phone', 'Pesan jenis khusus', 'Buka lewat WhatsApp di HP'));
    }
  }
  /* ---------- Kontak, polling, dan acara ---------- */

  function contacts(m) {
    var list = [];
    m.text.split('\n').forEach(function (l) { if (/^\+?\d[\d ()-]+$/.test(l) && list.length && !list[list.length - 1].number) list[list.length - 1].number = l; else if (l) list.push({ name: l, number: /^\+?\d[\d ()-]+$/.test(l) ? l : '' }); });
    return list;
  }
  function contact(c) {
    var b = el('button', 'wa-kon'), t = el('span', 'wa-name');
    b.appendChild(face((c.number || c.name).replace(/\D/g, '') + '@s.whatsapp.net', c.name, false));
    t.appendChild(el('strong', '', c.name));
    t.appendChild(el('small', '', c.number && c.number !== c.name ? c.number : 'Kontak'));
    b.appendChild(t);
    if (!c.number) { b.disabled = true; return b; }
    b.appendChild(icon('chat'));
    b.setAttribute('aria-label', 'Chat dengan ' + c.name);
    b.onclick = function () {
      if (!isOnline) return toast('Belum tersambung ke WhatsApp');
      b.disabled = true;
      call('lookup', { text: c.number }).then(function (r) { b.disabled = false; enter(chats.filter(function (x) { return x.id === r.id; })[0] || r); }, function (e) { b.disabled = false; fail(e); });
    };
    return b;
  }

  function ballot(b, m) {
    var p = m.poll || { many: true, people: 0, options: m.text.split('\n').slice(1).map(function (o) { return { name: o.replace(/^• /, '') }; }) };
    b.appendChild(el('div', 'wa-ask', m.text.split('\n')[0]));
    b.appendChild(el('div', 'wa-sub', p.many ? 'Pilih satu atau lebih' : 'Pilih satu'));
    p.options.forEach(function (o) {
      var r = el('button', 'wa-opt' + (o.mine ? ' on' : '')), t = el('span', 'nama', o.name), bar = el('span', 'garis'), fill = el('i');
      r.appendChild(el('i', 'bulat')); r.appendChild(t); r.appendChild(el('span', 'suara', o.n || 0));
      fill.style.transform = 'scaleX(' + (p.people ? (o.n || 0) / p.people : 0) + ')';
      bar.appendChild(fill); r.appendChild(bar);
      r.setAttribute('aria-pressed', String(!!o.mine));
      r.setAttribute('aria-label', o.name + ', ' + (o.n || 0) + ' suara');
      r.disabled = !!(m.wait || m.del);
      r.onclick = function () { vote(m, p, o); };
      b.appendChild(r);
    });
    if (!p.people || m.wait) return;
    var all = el('button', 'wa-suara', 'Lihat suara');
    all.onclick = function () {
      sheet(function (box) {
        box.appendChild(el('h4', '', m.text.split('\n')[0]));
        box.appendChild(el('p', '', p.people + ' orang sudah memilih'));
        p.options.forEach(function (o) {
          var d = el('div', 'pemilih');
          d.appendChild(el('strong', '', o.name)); d.appendChild(el('span', '', (o.n || 0) + ' suara'));
          d.appendChild(el('small', '', (o.who || []).join(', ') || 'Belum ada yang memilih'));
          box.appendChild(d);
        });
      });
    };
    b.appendChild(all);
  }
  // Pilihannya langsung ditandai, lalu dicocokkan lagi dengan catatan mesin sesudah terkirim.
  var voting = false;
  function vote(m, p, o) {
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    if (voting) return;
    var id = room.id, had = p.options.some(function (x) { return x.mine; });
    p.options.forEach(function (x) {
      var now = x === o ? !x.mine : p.many && !!x.mine;
      if (now !== !!x.mine) x.n = Math.max(0, (x.n || 0) + (now ? 1 : -1));
      x.mine = now;
    });
    var picked = p.options.filter(function (x) { return x.mine; }).map(function (x) { return x.name; });
    p.people = Math.max(0, p.people + (picked.length ? 1 : 0) - (had ? 1 : 0));
    window.Native.vibrate(8);
    voting = true;
    drawRoom();
    call('vote', { chat: id, id: m.id, options: picked }).then(function () { voting = false; }, function (e) { voting = false; fail(e); }).then(function () { if (room && room.id === id) loadRoom(false, true); });
  }

  function moment(at) { var d = new Date(at * 1000), g = dayGap(at); return (g === 0 ? 'Hari ini' : g === -1 ? 'Besok' : DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '')) + ', ' + clock(at); }
  function happening(m) {
    var v = m.event || {}, c = el('div', 'wa-acara' + (v.off ? ' batal' : '')), d = new Date((v.start || m.at) * 1000), leaf = el('span', 'tanggal'), t = el('div');
    leaf.appendChild(el('small', '', MONTHS[d.getMonth()].slice(0, 3)));
    leaf.appendChild(el('b', '', d.getDate()));
    c.appendChild(leaf);
    t.appendChild(el('strong', '', m.text || 'Acara'));
    if (v.off) t.appendChild(el('small', 'merah', 'Acara dibatalkan'));
    if (v.start) t.appendChild(el('small', '', moment(v.start) + (v.end ? ' sampai ' + (new Date(v.end * 1000).toDateString() === d.toDateString() ? clock(v.end) : moment(v.end)) : '')));
    if (v.place) t.appendChild(el('small', '', v.place));
    if (v.about) t.appendChild(el('p', '', v.about));
    c.appendChild(t);
    return c;
  }

  var OWN_TEXT = ['lokasi', 'kontak', 'polling', 'acara', 'panggilan'];
  function card(sign, title, sub) {
    var c = el('div', 'wa-card'), i = el('i'), t = el('span', '', title);
    if (sign === '1') { i.className = 'once'; i.textContent = '1'; } else i.appendChild(icon(sign));
    t.appendChild(el('small', '', sub));
    c.appendChild(i); c.appendChild(t);
    return c;
  }

  // Satu pemutar untuk semua pesan suara, jadi yang lama berhenti saat yang lain diputar.
  var sound = null, soundOf = '';
  function stopSound() { if (sound) { sound.pause(); sound = null; soundOf = ''; } }
  // Tinggi rendah suaranya menurut WhatsApp, diringkas jadi 36 batang. Kalau tidak dikirim, batangnya rata.
  function waves(m) {
    var raw = m.wave ? atob(m.wave) : '', d = '';
    for (var i = 0; i < 36; i++) {
      var from = Math.floor(i * raw.length / 36), to = Math.max(from + 1, Math.floor((i + 1) * raw.length / 36)), top = 0;
      for (var j = from; j < to && j < raw.length; j++) top = Math.max(top, raw.charCodeAt(j));
      var h = Math.max(1, Math.min(100, top) * .29);
      d += 'M' + (3 + i * 4) + ' ' + (17 - h / 2).toFixed(1) + 'v' + h.toFixed(1);
    }
    var s = icon('play');
    s.setAttribute('viewBox', '0 0 146 34');
    s.firstChild.setAttribute('d', d);
    return s;
  }
  function voice(m) {
    var v = el('div', 'wa-voice'), play = el('button'), bar = el('div', 'wa-wave'), lit = el('i'), t = el('span', '', span(m.secs)), at = 0;
    bar.appendChild(waves(m)); lit.appendChild(waves(m)); bar.appendChild(lit);
    function sign(name) { play.textContent = ''; play.appendChild(icon(name)); }
    function show(part) {
      at = Math.min(1, Math.max(0, part));
      lit.style.width = at * 100 + '%';
      bar.setAttribute('aria-valuenow', Math.round(at * 100));
    }
    if (!m.file) {
      play.className = 'get';
      play.setAttribute('aria-label', 'Unduh suara');
      if (loading[m.id]) play.appendChild(el('i', 'wa-spin')); else sign('down');
      play.onclick = function () { get(m); };
    } else {
      play.setAttribute('aria-label', 'Putar suara');
      sign('play');
      play.onclick = function () {
        if (soundOf === m.id && sound) { if (sound.paused) sound.play(); else sound.pause(); return; }
        stopSound();
        var a = new Audio(url(m)), from = at;
        sound = a; soundOf = m.id;
        a.onplay = function () { sign('pause'); };
        a.onpause = function () { sign('play'); };
        a.ontimeupdate = function () { if (a.duration) show(a.currentTime / a.duration); t.textContent = span(a.currentTime); };
        a.onended = function () { show(0); t.textContent = span(m.secs || a.duration); soundOf = ''; };
        a.onerror = function () { toast('Suaranya tidak bisa diputar'); };
        if (from) a.onloadedmetadata = function () { a.currentTime = from * a.duration; };
        a.play().catch(function () {});
      };
      var seek = function (part) { show(part); if (soundOf === m.id && sound && sound.duration) sound.currentTime = at * sound.duration; };
      bar.tabIndex = 0;
      bar.setAttribute('role', 'slider');
      bar.setAttribute('aria-label', 'Posisi suara');
      show(0);
      // Menggeser gelombang memindah posisi putar, bukan menggeser pesannya.
      var drag = function (e) { var r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
      bar.onpointerdown = function (e) { e.stopPropagation(); if (bar.setPointerCapture) try { bar.setPointerCapture(e.pointerId); } catch (x) { /* sudah dilepas */ } drag(e); };
      bar.onpointermove = function (e) { if (e.buttons || e.pressure) drag(e); };
      bar.onkeydown = function (e) { if (e.key === 'ArrowRight') seek(at + .05); else if (e.key === 'ArrowLeft') seek(at - .05); };
    }
    v.appendChild(play); v.appendChild(bar); v.appendChild(t);
    return v;
  }

  /* ---------- Sentuhan pada pesan ---------- */

  // Menahan satu baris daftar. Ketukan sesudahnya tidak ikut membuka chatnya.
  // peek dipanggil sesaat sesudah disentuh, untuk menyiapkan isinya sebelum jarinya diangkat.
  function hold(b, run, peek) {
    var timer = 0, soon = 0, x = 0, y = 0, held = false;
    function stop() { clearTimeout(timer); clearTimeout(soon); }
    b.addEventListener('pointerdown', function (e) {
      x = e.clientX; y = e.clientY; held = false;
      stop();
      if (peek) soon = setTimeout(peek, 35);
      if (run) timer = setTimeout(function () { held = true; window.Native.vibrate(15); run(); }, 480);
    });
    b.addEventListener('pointermove', function (e) { if (Math.abs(e.clientX - x) + Math.abs(e.clientY - y) > 12) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { b.addEventListener(t, stop); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function (e) { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  function gestures(row, m) {
    var timer = 0, x = 0, y = 0, moved = 0, held = false;
    row.addEventListener('pointerdown', function (e) {
      x = e.clientX; y = e.clientY; moved = 0; held = false;
      timer = setTimeout(function () { held = true; window.Native.vibrate(15); menu(m); }, 480);
    });
    row.addEventListener('pointermove', function (e) {
      if (!timer) return;
      var dx = e.clientX - x, dy = e.clientY - y;
      if (Math.abs(dx) + Math.abs(dy) > 12) { clearTimeout(timer); }
      if (e.pointerType === 'mouse') return;
      if (dx > 14 && Math.abs(dy) < 40 && !m.del) { moved = Math.min(76, dx); row.style.transform = 'translateX(' + moved + 'px)'; }
    });
    function end(e) {
      clearTimeout(timer); timer = 0;
      row.style.transform = '';
      if (moved >= 60 && e.type === 'pointerup') { window.Native.vibrate(12); quote(m); }
    }
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
    row.addEventListener('contextmenu', function (e) { e.preventDefault(); if (!held) menu(m); });
    // Ketukan sesudah ditahan atau digeser tidak ikut membuka fotonya.
    row.addEventListener('click', function (e) { if (held || moved > 14) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  function sheet(build, cls) {
    var box = $('sheetBox');
    clearTimeout(sheetTimer);
    $('sheet').classList.remove('bye');
    box.className = 'wa-sheet ' + (cls || 'plain');
    box.textContent = '';
    build(box);
    $('sheet').hidden = false;
    sheetOn = true;
    cover();
  }
  var sheetOn = false, sheetTimer = 0;
  function closeSheet() {
    if (!sheetOn) return;
    sheetOn = false;
    $('sheet').classList.add('bye');
    sheetTimer = setTimeout(function () { $('sheet').hidden = true; $('sheet').classList.remove('bye'); cover(); }, 230);
  }
  // Kaca yang sedang tertutup lembar pilihan atau foto tidak perlu ikut dihitung.
  function cover() { $('tabChat').classList.toggle('covered', sheetOn || !!view || ['cam', 'fresh', 'post', 'galeri'].some(function (id) { return !$(id).hidden; })); }
  function item(box, name, text, run, cls) {
    var b = el('button', cls || '');
    b.appendChild(icon(name)); b.appendChild(el('span', '', text));
    b.onclick = function () { run(b); };
    box.appendChild(b);
    return b;
  }

  function menu(m) {
    sheet(function (top) {
      var own = (m.reacts || []).filter(function (r) { return r.who === 'Anda'; })[0], from = thread.nodes[m.id], box = el('div', 'wa-acts');
      if (!m.del) {
        var row = el('div', 'wa-emoji');
        ['👍', '❤️', '😂', '😮', '😢', '🙏'].forEach(function (e) {
          var on = own && own.e === e, b = el('button', on ? 'on' : '', e);
          b.onclick = function () { closeSheet(); call('react', { chat: room.id, id: m.id, emoji: on ? '' : e }).catch(fail); };
          row.appendChild(b);
        });
        top.appendChild(row);
      }
      if (from) {
        var copy = el('div', 'wa-copy'), twin = from.el.cloneNode(true);
        twin.removeAttribute('data-id'); twin.style.transform = '';
        copy.setAttribute('aria-hidden', 'true');
        copy.appendChild(twin); top.appendChild(copy);
      }
      top.appendChild(box);
      box.appendChild(el('p', '', [authorOf(m), dayName(m.at) + ' ' + clock(m.at)].concat(m.mine && !m.del ? stateName(m) : []).join(', ')));
      if (!m.del) item(box, 'reply', 'Balas', function () { closeSheet(); quote(m); });
      if (canForward(m)) item(box, 'fwd', 'Teruskan', function () { closeSheet(); forward(m); });
      if (!m.del && ['tunggu', 'info', 'panggilan'].indexOf(m.kind) < 0) item(box, 'star', m.star ? 'Cabut bintang' : 'Beri bintang', function () {
        closeSheet();
        call('star', { chat: room.id, id: m.id, on: !m.star }).then(function () { toast(m.star ? 'Bintang dicabut' : 'Diberi bintang'); }, fail);
      });
      if (!m.del && ['tunggu', 'info', 'panggilan'].indexOf(m.kind) < 0) item(box, 'pin', isPinned(m) ? 'Lepas sematan' : 'Sematkan', function () { if (isPinned(m)) pinMessage(m, 0); else askPin(m); });
      if (m.text) item(box, 'copy', 'Salin teks', function () { closeSheet(); window.Native.copy(m.text); toast('Disalin'); });
      if (m.file) {
        item(box, 'open', 'Buka di aplikasi lain', function () { closeSheet(); A.openMedia(m.file, fileName(m), m.mime || ''); });
        item(box, 'save', 'Simpan ke HP', function () { closeSheet(); keep(m); });
        item(box, 'close', 'Hapus unduhan ini', function () { closeSheet(); call('removeFile', { chat: room.id, id: m.id }).catch(fail); });
      }
      if (m.mine && !m.del) {
        twice(item(box, 'trash', 'Tarik untuk semua', function () {}, 'danger'), 'Ketuk lagi untuk menarik', function () {
          closeSheet();
          call('revoke', { chat: room.id, id: m.id }).then(function () { toast('Pesan ditarik'); }, fail);
        });
      }
    }, 'lift ' + (m.mine ? 'out' : 'in'));
  }
  // Tindakan yang tidak bisa dibatalkan perlu dua ketukan.
  function twice(button, ask, run) {
    var armed = false, label = button.lastChild;
    button.onclick = function () {
      if (armed) return run();
      armed = true;
      label.textContent = ask;
    };
  }

  function fileName(m, status) {
    if (m.name && m.kind === 'berkas') return m.name;
    var d = new Date(m.at * 1000);
    return (status ? 'Status ' + status.replace(/[\\/:*?"<>|~]/g, ' ').trim() : 'MhyWa') + ' ' + d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + clock(m.at) + '.' + String(m.file).split('.').pop();
  }

  /* ---------- Menulis ---------- */

  // Baris tambahan di atas kolom ketik tidak boleh menutupi pesan terakhir.
  function stay(change) { var end = atEnd(); change(); settle(); if (end) toEnd(); }
  var low = 0;
  function settle() {
    var tall = $('roomWrite').offsetHeight + (window.Stiker && window.Stiker.on() ? $('stickers').offsetHeight : window.Lampir && window.Lampir.on() ? window.Lampir.tall() : 0);
    if (tall && tall !== low) $('roomBox').style.setProperty('--low', (low = tall) + 'px');
  }

  function quote(m) {
    replying = m;
    stay(function () { $('replyBar').hidden = !m; });
    if (!m) return;
    $('replyWho').textContent = 'Balas ' + authorOf(m);
    $('replyText').textContent = m.text || { foto: 'Foto', video: 'Video', gif: 'GIF', suara: 'Pesan suara', audio: 'Audio', stiker: 'Stiker', sekali: 'Media sekali lihat' }[m.kind] || m.name || 'Pesan';
    $('chatText').focus();
  }

  function attach(f) {
    attached = f;
    stay(function () { $('attachBar').hidden = !f; });
    if (!f) { canSend(); return; }
    var pic = /^image\/(jpeg|png|webp|gif)$/.test(f.mime);
    $('attachImg').hidden = !pic;
    if (pic) $('attachImg').src = A.attachBase() + f.file; else $('attachImg').removeAttribute('src');
    $('attachName').textContent = f.name;
    $('attachSize').textContent = f.voice ? 'Siap dikirim' : size(f.size) + ', bisa ditambah keterangan';
    canSend();
  }
  var attachTo = null; // kamera dan pembuat stiker meminta hasilnya diantar ke mereka
  window.onAttach = function (err, f) {
    if (!err && !f) return attachTo ? null : toast('Menyiapkan berkas');
    if (attachTo) { var to = attachTo; attachTo = null; return to(err, f); }
    if (err) return toast(err);
    if (room) return attach(f);
    take(f, '');
  };
  function take(f, text) {
    f.say = text;
    carry = f;
    pick('Kirim ke');
  }
  // Memilih chat dulu, lalu menjalankan sesuatu dengannya.
  function pickThen(title, run) {
    carry = { run: run };
    pick(title);
  }
  // Tanda sedang dikirim di chat yang terbuka. Kembaliannya dipanggil untuk menghapusnya lagi.
  function pend(to, set) {
    if (!room || room.id !== to) return function () {};
    var p = Object.assign({ id: 'kirim ' + (++lastCall), mine: true, who: 'Anda', wait: true, at: Date.now() / 1000 }, set);
    pending.push(p); drawRoom(true); toEnd();
    return function () { pending = pending.filter(function (o) { return o !== p; }); if (room && room.id === to) loadRoom(true); };
  }
  // Media dari kamera dan galeri langsung dikirim, tidak lewat kolom ketik.
  function sendMedia(to, f, text, done) {
    if (!isOnline) { toast('Belum tersambung ke WhatsApp'); if (done) done(); return Promise.resolve(); }
    var mineToo = to === 'status';
    if (!done) {
      if (!room || room.id !== to) toast(mineToo ? 'Mengirim status' : 'Mengirim');
      done = pend(to, /^image\//.test(f.mime) ? { kind: 'foto', src: A.attachBase() + f.file, file: 'x', w: f.w, h: f.h, text: text } : { kind: 'teks', text: 'Mengirim ' + f.name });
    }
    return call('sendFile', { chat: to, text: text, file: f.file, name: f.name, mime: f.mime, secs: f.secs || 0, w: f.w || 0, h: f.h || 0, thumb: f.thumb || '' }).then(function () { done(); if (mineToo) { toast('Status terkirim'); loadStatus(); } }, function (e) { done(); fail(e); });
  }
  // Foto atau video dari galeri disiapkan satu per satu, jawabannya datang sesuai urutan.
  var items = [];
  window.onItem = function (err, f) { var q = items.shift(); if (!q) return; if (err) q.no(new Error(err)); else q.ok(f); };
  function takeItem(it, hd) { return new Promise(function (ok, no) { items.push({ ok: ok, no: no }); A.takeItem(String(it.id), !!it.video, !!hd); }); }
  // Mengirim hasil halaman ke penyimpanan HP sedikit demi sedikit.
  var uploads = [];
  window.onShot = function (err, f) { var u = uploads.shift(); if (!u) return; if (err) u.no(new Error(err)); else u.ok(f); };
  function upload(blob, mime) {
    return new Promise(function (ok, no) {
      var at = 0, id = '', step = 768 * 1024;
      uploads.push({ ok: ok, no: no });
      (function next() {
        var r = new FileReader(), last = at + step >= blob.size;
        r.onload = function () {
          id = A.shot(id, String(r.result).split(',')[1] || '', last, mime);
          if (!id) { uploads = uploads.filter(function (u) { return u.ok !== ok; }); return no(new Error('Hasilnya tidak bisa disimpan. Cek sisa penyimpanan HP.')); }
          at += step;
          if (!last) next();
        };
        r.onerror = function () { no(new Error('Hasilnya tidak bisa dibaca')); };
        r.readAsDataURL(blob.slice(at, at + step));
      })();
    });
  }

  /* ---------- Pesan suara ---------- */

  function record() {
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    stopSound();
    A.startRecord();
  }
  function endRecord(keep, send) {
    if (!recording) return;
    recording.send = send;
    A.stopRecord(keep);
  }
  window.onRecord = function (state, file, secs) {
    if (state === 'gagal') return toast(file);
    if (state === 'mulai') {
      if (!room) return A.stopRecord(false);
      var since = Date.now(), tick = function () { $('recTime').textContent = span((Date.now() - since) / 1000); };
      recording = { room: room.id, timer: setInterval(tick, 250) };
      tick();
      window.Native.vibrate(20);
      stay(function () { $('roomWrite').classList.add('rec'); });
      canSend();
      return;
    }
    var was = recording;
    recording = null;
    if (was) clearInterval(was.timer);
    stay(function () { $('roomWrite').classList.remove('rec'); });
    canSend();
    if (state !== 'selesai' || !was || !room || room.id !== was.room) return;
    if (secs < .7) return toast('Tahan sebentar, rekamannya terlalu pendek');
    attach({ file: file, name: 'Pesan suara ' + span(secs), voice: true, size: 0 });
    if (was.send) send(); // kalau berhenti karena aplikasinya ditinggal, rekamannya menunggu tombol kirim
  };

  function fit(t) { t.style.height = 'auto'; t.style.height = Math.min(132, Math.max(46, t.scrollHeight)) + 'px'; }
  // Tombol hijau menjadi mikrofon selama belum ada yang ditulis.
  var sendSign = '';
  function canSend() {
    var ready = !!attached || !!recording || !!$('chatText').value.trim(), now = ready ? 'send' : 'mic';
    if (sendSign === now) return;
    sendSign = now;
    $('roomWrite').classList.toggle('typing', ready);
    $('chatSend').setAttribute('aria-label', ready ? 'Kirim' : 'Rekam pesan suara');
    put('chatSend', now);
  }

  function send() {
    var text = $('chatText').value.trim(), to = room.id, file = attached, reply = replying;
    if (recording) return endRecord(true, true);
    if (!text && !file) return record();
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    var p = { id: 'kirim ' + (++lastCall), mine: true, who: 'Anda', kind: 'teks', wait: true, text: file ? 'Mengirim ' + file.name : text, at: Date.now() / 1000 };
    pending.push(p);
    $('chatText').value = ''; fit($('chatText')); settle();
    quote(null); attach(null);
    canSend(); drawRoom(true); toEnd();
    var args = { chat: to, text: text, quote: reply ? reply.id : '' };
    if (file) { args.file = file.file; args.name = file.name; args.mime = file.mime; }
    function done() { pending = pending.filter(function (o) { return o !== p; }); if (room && room.id === to) loadRoom(true); }
    call(file ? file.voice ? 'sendVoice' : 'sendFile' : 'send', args).then(done, function (e) {
      done(); fail(e);
      if (room && room.id === to && !$('chatText').value) { $('chatText').value = text; fit($('chatText')); canSend(); }
    });
  }

  /* ---------- Status dan penampil ---------- */

  function loadStatus() {
    call('statuses').then(function (r) { statuses = r.people; drawStories(); drawList(); if (view && view.person) refreshView(); }, function () {});
  }
  function refreshView() {
    var p = statuses.filter(function (s) { return s.chat === view.person; })[0];
    if (!p) return closeView();
    var now = view.items[view.at] && view.items[view.at].id;
    view.items = p.items;
    p.items.forEach(function (m, i) { if (m.id === now) view.at = i; });
    view.at = Math.min(view.at, p.items.length - 1);
    drawMarks();
  }

  function look(m) { stopSound(); view = { items: [m], at: 0, who: authorOf(m) }; drawView(); }
  // Foto profil ukuran penuh, baru diunduh saat diketuk.
  function lookFace() {
    var c = room;
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    toast('Mengambil foto profil');
    call('photo', { chat: c.id }).then(function (r) {
      if (room !== c && (!room || room.id !== c.id)) return;
      view = { items: [{ kind: 'foto', id: 'profil', file: r.file, at: Date.now() / 1000, mime: 'image/jpeg' }], at: 0, who: c.name, note: 'Foto profil' };
      drawView();
    }, fail);
  }

  function pinAndFav(box, c) {
    var known = chats.filter(function (x) { return x.id === c.id; })[0] || c;
    item(box, 'pin', known.pinned ? 'Lepas sematan chat' : 'Sematkan chat', function () {
      closeSheet();
      if (!known.pinned && chats.filter(function (x) { return x.pinned; }).length === 3) return toast('WhatsApp membolehkan 3 chat disematkan. Lepas satu dulu.');
      call('pin', { chat: c.id, on: !known.pinned }).then(function () { toast(known.pinned ? 'Sematan dilepas' : 'Chat disematkan'); }, fail);
    });
    item(box, 'heart', known.fav ? 'Hapus dari favorit' : 'Tambah ke favorit', function () { closeSheet(); call('fav', { chat: c.id, on: !known.fav }).then(function () { toast(known.fav ? 'Dihapus dari favorit' : 'Masuk favorit'); }, fail); });
  }
  // Muncul saat satu chat di daftar ditahan.
  function chatOptions(c) {
    sheet(function (box) { box.appendChild(el('h4', '', c.name)); pinAndFav(box, c); });
  }

  function roomOptions() {
    var c = room, number = /^(\d+)@s\.whatsapp\.net$/.exec(c.id);
    sheet(function (box) {
      box.appendChild(el('h4', '', c.name));
      box.appendChild(el('p', '', c.group ? 'Grup' : number ? phone(number[1]) : 'Chat pribadi'));
      item(box, 'person', 'Lihat foto profil', function () { closeSheet(); lookFace(); });
      item(box, 'wait', 'Ambil pesan lama', function () { closeSheet(); $('msgs').scrollTop = 0; older(false); });
      pinAndFav(box, c);
      if (number) item(box, 'copy', 'Salin nomor', function () { closeSheet(); window.Native.copy('+' + number[1]); toast('Disalin'); });
    });
  }

  function listOptions() {
    sheet(function (box) {
      item(box, 'two', 'Tandai semua sudah dibaca', function () { closeSheet(); call('readAll').then(function () { toast('Semua ditandai sudah dibaca'); }, fail); });
      item(box, 'plus', 'Chat baru', function () { closeSheet(); window.Baru.open('chat'); });
      item(box, 'star', 'Pesan berbintang', function () { closeSheet(); openSub({ kind: 'star', title: 'Berbintang' }); });
      item(box, 'gear', 'Pengaturan', function () { closeSheet(); go('set'); });
    });
  }

  function closeView() {
    var v = $('viewStage').querySelector('video,audio');
    if (v) v.pause();
    var status = view && view.person, was = view;
    view = null;
    if (!was) return;
    leaving = Gerak.play($('viewer'), [{ opacity: 1, transform: 'none' }, { opacity: 1, offset: .3 }, { opacity: 0, transform: 'scale(.72)' }], 260, { heavy: true, done: function () {
      leaving = null;
      $('viewStage').textContent = '';
      $('viewer').hidden = true;
      cover();
    } });
    if (status) loadStatus();
  }
  var leaving = null;

  // Keterangan di atas status. Digambar ulang juga saat statusnya dihapus selagi dibuka.
  function drawMarks() {
    var m = view.items[view.at], status = !!view.person, save = status && m.kind === 'teks' ? 'copy' : 'save';
    $('viewTime').textContent = view.note || dayName(m.at) + ' ' + clock(m.at);
    if (status && m.del) $('viewTime').appendChild(el('span', 'wa-del', 'Dihapus'));
    $('viewBits').textContent = '';
    if (status) view.items.forEach(function (x, i) { $('viewBits').appendChild(el('i', (i <= view.at ? 'on' : '') + (x.del ? ' gone' : ''))); });
    $('viewTrash').hidden = !status || !m.mine || !!m.del;
    $('viewSave').hidden = !m.file && !(status && /^(teks|foto|video|gif|suara|audio)$/.test(m.kind));
    $('viewSave').setAttribute('aria-label', save === 'copy' ? 'Salin tulisan' : status ? 'Unduh status' : 'Simpan ke HP');
    put('viewSave', save);
    if (loading[m.id]) { $('viewSave').textContent = ''; $('viewSave').appendChild(el('i', 'wa-spin')); }
  }
  // Status yang belum terbuka diunduh dulu, lalu langsung disimpan ke HP.
  function saveView() {
    var now = view, m = view.items[view.at], who = view.person && !view.mine ? view.who : '';
    if (view.person && m.kind === 'teks') { window.Native.copy(m.text); return toast('Tulisannya disalin'); }
    if (m.file) return keep(m, who);
    if (!isOnline) return toast('Belum tersambung ke WhatsApp');
    fetchMedia(m, 'status', function () {
      if (view === now && view.items[view.at].id === m.id) { view.items[view.at] = m; drawView(); }
      if (m.file) keep(m, who);
    });
  }
  // Foto dan video masuk ke Galeri tanpa ditanya foldernya.
  function keep(m, who) {
    var pic = /^(foto|video|gif)$/.test(m.kind);
    A[pic ? 'keepMedia' : 'saveMedia'](m.file, fileName(m, who), m.mime || '');
  }

  function drawView() {
    var m = view.items[view.at], stage = $('viewStage'), status = !!view.person;
    if (leaving) leaving.stop();
    if ($('viewer').hidden) {
      $('viewer').hidden = false;
      $('viewer').style.transformOrigin = Gerak.touch(); // membesar dari titik yang diketuk
      cover();
      Gerak.play($('viewer'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, offset: .45 }, { opacity: 1, transform: 'none' }], 380, { heavy: true });
    }
    $('viewName').textContent = view.who;
    drawMarks();
    $('viewFace').textContent = '';
    if (status) $('viewFace').appendChild(face(view.person, view.who, false));
    $('viewReply').hidden = !status || view.mine;
    $('viewCap').textContent = m.kind === 'teks' ? '' : m.text || '';
    stage.textContent = '';
    stage.style.background = '';
    if (m.kind === 'teks') {
      var say = el('div', 'say' + (m.text.length > 180 ? ' long' : ''));
      write(say, m.text);
      stage.style.background = paper(m);
      stage.appendChild(say);
    } else if (['foto', 'video', 'gif', 'suara', 'audio'].indexOf(m.kind) < 0) {
      stage.appendChild(el('p', 'wa-dim', 'Status ini cuma bisa dibuka di WhatsApp HP.'));
    } else if (!m.file) {
      if (m.thumb) stage.appendChild(blur(m));
    } else if (m.kind === 'video' || m.kind === 'gif') {
      var v = el('video'); v.controls = m.kind === 'video'; v.autoplay = true; v.loop = m.kind === 'gif'; v.playsInline = true; v.src = url(m);
      v.onerror = function () { toast('Videonya tidak bisa diputar di sini. Buka dengan aplikasi lain.'); };
      stage.appendChild(v);
    } else if (m.kind === 'suara' || m.kind === 'audio') {
      var a = el('audio'); a.controls = true; a.autoplay = true; a.src = url(m); stage.appendChild(a);
    } else {
      var i = el('img'); i.alt = 'Foto'; i.src = url(m); stage.appendChild(i);
    }
    if (status) {
      [['l', -1, 'Status sebelumnya'], ['r', 1, 'Status berikutnya']].forEach(function (s) {
        var b = el('button', 'wa-side-tap ' + s[0]);
        b.setAttribute('aria-label', s[2]);
        b.onclick = function () { step(s[1]); };
        stage.appendChild(b);
      });
      if (!m.seen && !m.mine) { m.seen = true; call('seen', { chat: 'status', id: m.id }).catch(function () {}); }
    }
    if (!m.file && ['foto', 'video', 'gif', 'suara', 'audio'].indexOf(m.kind) >= 0) {
      var b = el('button', 'wa-get');
      var g = getButton(m, { foto: 'Unduh foto', video: 'Unduh video', gif: 'Unduh GIF' }[m.kind] || 'Unduh suara');
      while (g.firstChild) b.appendChild(g.firstChild);
      b.onclick = function () { var now = view; fetchMedia(m, 'status', function () { if (view === now && view.items[view.at].id === m.id) { view.items[view.at] = m; drawView(); } }); };
      stage.appendChild(b);
    }
  }
  function step(n) {
    var to = view.at + n;
    if (to < 0) return;
    if (to >= view.items.length) {
      // Lanjut ke status orang berikutnya yang belum dilihat.
      var at = statuses.map(function (s) { return s.chat; }).indexOf(view.person);
      var next = statuses.slice(at + 1).filter(function (s) { return s.items.some(function (x) { return !x.seen && !x.mine; }); })[0];
      return next ? showStatus(next.chat) : closeView();
    }
    view.at = to;
    $('viewText').value = ''; $('viewSend').disabled = true;
    drawView();
  }

  function replyStatus() {
    var text = $('viewText').value.trim(), m = view.items[view.at];
    if (!text) return;
    $('viewText').value = ''; $('viewSend').disabled = true;
    call('send', { chat: view.person, text: text, quote: m.id, quoteIn: 'status' }).then(function () { toast('Balasan terkirim'); }, function (e) { fail(e); $('viewText').value = text; });
  }

  /* ---------- Menu dan perpindahan ---------- */

  // on adalah judul pemilihnya, kosong berarti ditutup.
  function pick(on) {
    picking = on;
    if (!on) carry = null;
    $('chatSide').classList.toggle('picks', !!on);
    find(false);
    if (on) $('chatTitle').textContent = $('chatSmall').textContent = on; else drawTabs();
    if (on) call('contacts').then(function (r) { people = r.people; drawList(); }, fail);
    drawList();
    $('chatScroll').scrollTop = 0;
    if (!sliding) swap(on ? 1 : -1, 54);
  }

  function find(on) {
    finding = on;
    if (!on) { $('chatFind').value = ''; $('chatFind').blur(); }
    $('chatSide').classList.toggle('finding', on);
    drawTabs();
    drawList();
  }

  var glassy = true;
  function glass(on) {
    glassy = on;
    $('tabChat').classList.toggle('solid', !on);
    window.Glass.light(!on);
  }

  window.ChatView = {
    // Dipakai baru.js, stiker.js, dan kamera.js.
    kit: {
      el: el, icon: icon, put: put, call: call, fail: fail, toast: toast, face: face, empty: empty, matches: matches, span: span, sheet: sheet, closeSheet: closeSheet, item: item,
      hold: hold, stay: stay, enter: enter, upload: upload, sendMedia: sendMedia, pend: pend, takeItem: takeItem, pickThen: pickThen, carry: take, refreshStatus: loadStatus,
      online: function () { return isOnline; }, room: function () { return room; },
      reload: function (id, down) { if (room && room.id === id) { if (down) toEnd(); loadRoom(true); } },
      chat: function (id) { return chats.filter(function (c) { return c.id === id; })[0]; },
      myName: function () { try { return localStorage.getItem('nama') || ''; } catch (e) { return ''; } },
      attachTo: function (run) { attachTo = run; }
    },
    covered: cover,
    show: function (on) {
      if (on === shown) return;
      shown = on;
      if (!on) { stopSound(); if (view) closeView(); return; }
      version = -1;
      drawNote(); drawList(); poll();
      if (ready) loadStatus();
    },
    online: function (connected, enabled, problem) {
      if (connected === isOnline && enabled === isEnabled && problem === trouble) return;
      isOnline = connected; isEnabled = enabled; trouble = problem;
      drawNote();
      if (shown && connected) document.querySelectorAll('#tabChat [data-face]').forEach(function (f) { watcher.unobserve(f); watcher.observe(f); });
    },
    // Tombol kembali menutup yang paling atas dulu.
    back: function () {
      if (sheetOn) { closeSheet(); return true; }
      if (window.Galeri.back() || window.Kamera.back() || window.Baru.back()) return true;
      if (view) { closeView(); return true; }
      if (room && (window.Stiker.close() || window.Lampir.close())) return true;
      if (room) { leave(); return true; }
      if (picking) { pick(''); return true; }
      if (finding) { find(false); return true; }
      if (sub) { var from = filter; go(from); return true; }
      if (filter !== 'all') { go('all'); return true; }
      return false;
    },
    // Dipakai halaman Pengaturan.
    call: call, face: face, myPhoto: myPhoto, size: size, twice: twice, phone: phone, open: openSub, icon: icon, sheet: sheet, go: go,
    search: function () { go('all'); $('chatFind').focus(); },
    glass: function (on) {
      if (on === undefined) return glassy;
      glass(on);
      try { localStorage.setItem('kaca', on ? '1' : '0'); } catch (e) { /* cuma berlaku sampai ditutup */ }
    },
    // Nomornya berganti atau chatnya dikosongkan.
    clear: function () {
      if (view) closeView();
      if (room) leave();
      if (picking) pick('');
      faces = {}; known = {}; tried = {}; mine = ''; each('aku', dress); $('glow').style.backgroundImage = ''; drafts = {}; asked = {}; chats = []; statuses = []; phoneCalls = []; members = {}; communities = {}; links = {}; others = {}; stars = []; chip = 'semua'; version = -1;
      drawStories();
      go('all');
    }
  };

  // Hanya memuat ulang kalau memang ada yang berubah.
  function poll() {
    if (!ready || document.hidden || Gerak.busy() || sliding) return; // menyusun ulang di tengah gerakan membuatnya tersendat
    var v = A.chatVersion();
    if (v === version || !v && !shown) return;
    version = v;
    loadList();
    if (!shown) return;
    if (room) loadRoom(false);
    loadStatus();
  }

  put('chatHome', 'back'); put('chatMore', 'more'); put('chatCam', 'camf'); $('chatCam').firstChild.classList.add('full'); put('chatLook', 'find'); put('myQr', 'qr'); put('roomCam', 'cam'); put('stickerPick', 'sticker'); put('recOff', 'trash'); $('chatSeek').insertBefore(icon('find'), $('chatFind')); put('chatNew', 'plus'); put('roomMenu', 'more'); put('roomBack', 'back'); put('replyOff', 'close'); put('attachOff', 'close');
  put('attach', 'plus'); put('toEnd', 'low'); put('viewBack', 'back'); put('viewSave', 'save'); put('viewTrash', 'trash'); put('pinIcon', 'pin'); put('viewSend', 'send');
  // Huruf dimuat sejak awal, supaya tulisan tidak kosong sekejap saat Chat pertama dibuka.
  if (document.fonts) document.fonts.load('16px Inter').catch(function () {});
  makeTabs(); drawTabs(); canSend();
  // Coretan di belakang chat dijadikan gambar jadi sekali saja, supaya tidak dilukis ulang tiap chat dibuka.
  (function () {
    var i = new Image();
    i.onload = function () {
      var c = document.createElement('canvas'), k = Math.min(3, window.devicePixelRatio || 1);
      c.width = Math.round(420 * k); c.height = Math.round(728 * k);
      c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0, c.width, c.height); // dilukis tanpa kartu grafis, karena hasilnya dibaca lagi
      c.toBlob(function (b) { if (b) $('chatRoom').style.backgroundImage = 'url(' + URL.createObjectURL(b) + ')'; });
    };
    i.src = 'coret.svg';
  })();
  ['chatHome', 'chatMore', 'chatLook', 'myQr', 'chatCam', 'chatFilter', 'roomBack', 'roomHead', 'roomMenu', 'attach', 'roomInput', 'roomCam', 'toEnd', 'pinBar', 'viewBack', 'viewSave', 'viewTrash', 'viewInput'].forEach(function (id) { window.Glass.add($(id)); });
  try { if (localStorage.getItem('kaca') === '0') glass(false); } catch (e) { /* memakai bawaan */ }

  $('chatHome').onclick = window.ChatView.back;
  $('chatNew').onclick = function () { window.Baru.open(filter === 'com' && !picking ? 'com' : 'chat'); };
  $('chatMore').onclick = listOptions;
  $('chatCam').onclick = function () { window.Kamera.open('pick'); };
  $('roomCam').onclick = function () { window.Kamera.open('room'); };
  $('stickerPick').onclick = function () { window.Stiker.toggle(); };
  $('recOff').onclick = function () { endRecord(false); };
  $('roomMenu').onclick = roomOptions;
  $('chatLook').onclick = window.ChatView.search;
  $('chatScroll').onscroll = function () { $('chatSide').classList.toggle('rolled', this.scrollTop > 30); };
  $('chatFind').oninput = function () { if (filter === 'status' && !picking) drawStories(); else drawList(); };
  $('chatFind').onfocus = function () { if (!finding && !picking && filter !== 'status') find(true); };
  // Ditunda sebentar, supaya daftar tidak bergeser saat jari sedang mengetuk sebuah chat.
  $('chatFind').onblur = function () { setTimeout(function () { if (finding && !$('chatFind').value && document.activeElement !== $('chatFind')) find(false); }, 300); };
  $('roomHead').onclick = lookFace;
  $('pinBar').onclick = openPin;
  $('roomBack').onclick = leave;
  $('toEnd').onclick = toEnd;
  // Saat papan ketik muncul atau hilang, pesan yang tadi terlihat di bawah tetap di bawah.
  var seat = { top: 0, tall: 0, wide: 0, end: true };
  function sit() { var m = $('msgs'); seat = { top: m.scrollTop, tall: m.clientHeight, wide: m.clientWidth, end: atEnd() }; }
  $('msgs').onscroll = function () { if (this.clientHeight === seat.tall || !seat.tall) sit(); if (atEnd()) $('toEnd').hidden = true; };
  new ResizeObserver(function () {
    var m = $('msgs'), was = seat;
    if (!room || !m.clientHeight) return;
    if (was.tall && was.wide === m.clientWidth && was.tall !== m.clientHeight) m.scrollTop = was.top + was.tall - m.clientHeight;
    else if (was.end) toEnd();
    sit();
  }).observe($('msgs'));
  $('moreMsgs').onclick = function () {
    if (hasMore) { limit += 50; loadRoom(false, true); } else older(false);
  };
  $('replyOff').onclick = function () { quote(null); };
  $('attachOff').onclick = function () { attach(null); };
  $('attach').onclick = function () { window.Lampir.toggle(); };
  $('chatText').oninput = function () { var t = this; stay(function () { fit(t); }); canSend(); };
  $('chatText').onfocus = function () { window.Stiker.close(true); window.Lampir.close(true); };
  $('chatSend').onclick = send;
  $('chatSend').onpointerdown = function (e) { e.preventDefault(); }; // papan ketik tetap terbuka
  $('viewBack').onclick = closeView;
  $('viewSave').onclick = saveView;
  $('viewTrash').onclick = function () {
    var m = view.items[view.at];
    sheet(function (box) {
      box.appendChild(el('h4', '', 'Hapus status ini?'));
      box.appendChild(el('p', '', 'Statusnya hilang untuk semua orang.'));
      item(box, 'trash', 'Hapus status', function () { closeSheet(); call('revoke', { chat: 'status', id: m.id }).then(function () { toast('Status dihapus'); loadStatus(); }, fail); }, 'danger');
    });
  };
  $('viewText').oninput = function () { fit(this); $('viewSend').disabled = !this.value.trim(); };
  $('viewSend').onclick = replyStatus;
  $('sheet').addEventListener('click', function (e) { if (!sheetOn) { e.stopPropagation(); e.preventDefault(); } }, true); // sedang menutup
  $('sheet').onclick = function (e) { if (!e.target.closest('button, .wa-acts, .wa-sheet.plain')) closeSheet(); };
  setInterval(poll, 900);
  document.addEventListener('visibilitychange', poll);
})();
