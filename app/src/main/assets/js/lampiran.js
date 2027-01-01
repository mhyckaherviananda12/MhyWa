// Panel di bawah tombol plus, galeri HP di bagian bawahnya, serta lembar lokasi, polling, dan acara.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak, Baru = window.Baru;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon, call = K.call;
  var panel = $('lampir'), isi = $('lamIsi');
  var on = false, full = false, moving = null, top = 0; // top adalah geseran panelnya dari posisi penuh

  /* ---------- Membuka, menarik, dan menutup ---------- */

  function low() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bawah')) || 0; }
  function tall() { return Math.round(Math.min(437, $('roomBox').offsetHeight * .54) + low()); }
  function half() { return panel.offsetHeight - tall(); }
  function set(y) { top = y; panel.style.transform = 'translateY(' + y + 'px)'; }
  function slide(to, ms, done) {
    if (moving) moving.stop();
    var from = top;
    set(to);
    moving = Gerak.play(panel, [{ transform: 'translateY(' + from + 'px)' }, { transform: 'translateY(' + to + 'px)' }], ms, { done: function () { moving = null; if (done) done(); } });
  }
  function stretch(yes) {
    full = yes;
    panel.classList.toggle('penuh', yes);
    if (!yes) isi.scrollTop = 0;
    slide(yes ? 0 : half(), 320);
  }

  function open() {
    if (on) return;
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    window.Stiker.close(true);
    on = true; full = false;
    panel.classList.remove('penuh');
    $('chatText').blur();
    K.put('attach', 'keys');
    $('attach').setAttribute('aria-label', 'Papan ketik');
    panel.hidden = false;
    isi.scrollTop = 0;
    $('roomBox').style.setProperty('--lampir', tall() + 'px');
    K.stay(function () { $('roomBox').classList.add('lampir'); });
    set(panel.offsetHeight);
    slide(half(), 360);
    Gerak.play($('roomWrite'), [{ transform: 'translateY(' + tall() + 'px)' }, { transform: 'none' }], 360);
    photos.show('');
  }
  function close(quick) {
    if (!on) return false;
    on = false;
    K.put('attach', 'plus');
    $('attach').setAttribute('aria-label', 'Lampirkan');
    photos.hide();
    function end() { moving = null; panel.hidden = true; photos.wipe(); K.stay(function () { $('roomBox').classList.remove('lampir'); }); }
    if (moving) moving.stop();
    if (quick) { end(); return true; }
    var t = tall();
    slide(panel.offsetHeight, 280, end);
    if (!full) Gerak.play($('roomWrite'), [{ transform: 'none' }, { transform: 'translateY(' + t + 'px)' }], 280);
    return true;
  }
  // Lembar yang dibuka dari sini menutupi layar, jadi panelnya dirapikan sesudah tertutup.
  function leaveFor(run) { run(); setTimeout(function () { close(true); }, Gerak.on() ? 440 : 30); }

  // Ditarik ke atas menjadi penuh, ditarik ke bawah mengecil lalu menutup. Isinya baru digulir saat sudah penuh.
  var y0 = 0, x0 = 0, from = 0, mode = '', lastY = 0, lastT = 0, speed = 0;
  panel.addEventListener('touchstart', function (e) {
    if (e.touches.length > 1) return;
    y0 = lastY = e.touches[0].clientY; x0 = e.touches[0].clientX; lastT = e.timeStamp; speed = 0; mode = '';
    from = top;
  }, { passive: true });
  panel.addEventListener('touchmove', function (e) {
    var y = e.touches[0].clientY, dy = y - y0;
    if (!mode) {
      if (Math.abs(dy) < 7 && Math.abs(e.touches[0].clientX - x0) < 7) return;
      mode = full && !(dy > 0 && isi.scrollTop <= 0) && !e.target.closest('.lam-grip') ? 'gulir' : 'tarik';
      if (mode === 'tarik') { if (moving) moving.stop(); y0 = y; dy = 0; }
    }
    if (mode !== 'tarik') return;
    if (e.cancelable) e.preventDefault();
    if (e.timeStamp > lastT) speed = speed * .4 + (y - lastY) / (e.timeStamp - lastT) * .6;
    lastY = y; lastT = e.timeStamp;
    set(Math.max(0, from + dy));
  }, { passive: false });
  function drop() {
    if (mode !== 'tarik') return;
    mode = '';
    var at = top + speed * 160, h = half();
    if (full && top < h + 40) at = Math.min(at, h); // jentikan dari penuh berhenti di setengah dulu
    if (at > h + tall() * .42) close(); else stretch(at < h * .55);
  }
  panel.addEventListener('touchend', drop);
  panel.addEventListener('touchcancel', drop);
  $('lamGrip').onclick = function () { stretch(!full); };
  window.addEventListener('resize', function () {
    if (!on) return;
    $('roomBox').style.setProperty('--lampir', tall() + 'px');
    if (moving) moving.stop();
    set(full ? 0 : half());
  });
  $('msgs').addEventListener('click', function () { if (on) close(); });

  /* ---------- Isi panel ---------- */

  var photos = window.Galeri.grid($('lamGrid'), isi, {
    eager: true,
    tap: function (it) { leaveFor(function () { window.Galeri.see('room', it); }); },
    hold: function (it) { window.Native.vibrate(12); leaveFor(function () { window.Galeri.open('room', { chosen: [it] }); }); },
    system: function () { close(); K.attachTo(null); A.pickGallery(); }
  });
  [
    ['Foto', 'foto', '#57A3FF', function () { leaveFor(function () { window.Galeri.open('room'); }); }],
    ['Kamera', 'camf', '#F3F4F4', function () { leaveFor(function () { window.Kamera.open('room'); }); }],
    ['Lokasi', 'tempat', '#0CCB9B', function () { leaveFor(function () { Baru.open('place'); }); }],
    ['Kontak', 'orang', '#CFD1D1', function () { leaveFor(function () { Baru.open('share'); }); }],
    ['Dokumen', 'dok', '#10A5E8', function () { close(); K.attachTo(null); A.pickAttach(); }],
    ['Polling', 'suara', '#FFB32E', function () { leaveFor(function () { Baru.open('poll'); }); }],
    ['Acara', 'acara', '#F2274C', function () { leaveFor(function () { Baru.open('event'); }); }]
  ].forEach(function (m) {
    var b = el('button'), s = el('span'), i = icon(m[1]);
    i.style.color = m[2];
    if (m[1] !== 'suara') i.classList.add('full');
    i.classList.add('lam-' + m[1]);
    s.appendChild(i);
    b.appendChild(s);
    b.appendChild(document.createTextNode(m[0]));
    b.onclick = m[3];
    $('lamMenu').appendChild(b);
  });

  /* ---------- Bagian lembar ---------- */

  function block(title) {
    var s = el('section'), c = el('div', 'card isian');
    if (title) s.appendChild(el('h4', '', title));
    s.appendChild(c);
    s.card = c;
    return s;
  }
  function field(box, hint, value, most, change, lines) {
    var i = el(lines ? 'textarea' : 'input');
    if (lines) i.rows = lines; else i.type = 'text';
    i.placeholder = hint; i.maxLength = most; i.autocomplete = 'off'; i.value = value;
    i.setAttribute('aria-label', hint);
    i.oninput = function () { change(i.value); Baru.fresh(); };
    box.appendChild(i);
    return i;
  }
  function flip(box, title, value, change) {
    var b = el('button', 'geser'), dot = el('i');
    b.setAttribute('role', 'switch');
    function paint() { b.classList.toggle('on', value); b.setAttribute('aria-checked', String(value)); }
    b.appendChild(el('span', '', title));
    b.appendChild(dot);
    b.onclick = function () { value = !value; paint(); change(value); Baru.fresh(); };
    paint();
    box.appendChild(b);
  }
  function post(name, args, sent) {
    var to = K.room();
    if (!to) return Promise.reject(new Error('Buka dulu chatnya'));
    if (!K.online()) return Promise.reject(new Error('Belum tersambung ke WhatsApp'));
    args.chat = to.id;
    return call(name, args).then(function () { Baru.close(); K.reload(to.id, true); if (sent) K.toast(sent); });
  }

  /* ---------- Polling ---------- */

  var poll = null;
  Baru.form('poll', {
    title: 'Buat polling',
    begin: function () { poll = { ask: '', list: ['', ''], many: true }; },
    draw: function (box) {
      var q = block('Pertanyaan'), o = block('Pilihan'), m = block('');
      field(q.card, 'Ajukan pertanyaan', poll.ask, 255, function (v) { poll.ask = v; });
      poll.list.forEach(function (v, i) { add(i); });
      function add(i) {
        var f = field(o.card, i < 2 ? 'Pilihan ' + (i + 1) : 'Tambah pilihan', poll.list[i], 100, function (v) {
          poll.list[i] = v;
          if (v && i === poll.list.length - 1 && i < 11) { poll.list.push(''); add(i + 1); }
        });
        f.enterKeyHint = 'next';
        f.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var next = f.nextElementSibling; if (next) next.focus(); } };
      }
      flip(m.card, 'Izinkan beberapa jawaban', poll.many, function (v) { poll.many = v; });
      [q, o, m].forEach(function (s) { box.appendChild(s); });
      box.appendChild(el('p', 'fact', 'Hasilnya langsung terlihat di chat, termasuk siapa memilih apa.'));
    },
    ready: function () { return !!poll.ask.trim() && poll.list.filter(function (v) { return v.trim(); }).length > 1; },
    send: function () { return post('sendPoll', { text: poll.ask, options: poll.list, on: poll.many }); }
  });

  /* ---------- Acara ---------- */

  var plan = null;
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dayOf(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function hourOf(d) { return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function stamp(day, hour) { var t = new Date(day + 'T' + hour + ':00').getTime(); return isNaN(t) ? 0 : Math.round(t / 1000); }
  function times(card, title, k) {
    var r = el('div', 'waktu'), d = el('input'), h = el('input');
    d.type = 'date'; h.type = 'time'; d.value = plan[k + 'Day']; h.value = plan[k + 'Hour'];
    if (k === 'from') d.min = dayOf(new Date());
    d.setAttribute('aria-label', 'Tanggal ' + title.toLowerCase()); h.setAttribute('aria-label', 'Jam ' + title.toLowerCase());
    d.onchange = h.onchange = function () { plan[k + 'Day'] = d.value; plan[k + 'Hour'] = h.value; Baru.fresh(); };
    r.appendChild(el('span', '', title)); r.appendChild(d); r.appendChild(h);
    card.appendChild(r);
  }
  function start() { return stamp(plan.fromDay, plan.fromHour); }
  function finish() { return plan.ends ? stamp(plan.toDay, plan.toHour) : 0; }
  Baru.form('event', {
    title: 'Buat acara',
    begin: function () {
      var a = new Date(Date.now() + 3600000), b;
      a.setMinutes(0, 0, 0);
      b = new Date(a.getTime() + 3600000);
      plan = { name: '', about: '', place: '', fromDay: dayOf(a), fromHour: hourOf(a), toDay: dayOf(b), toHour: hourOf(b), ends: false };
    },
    draw: function (box) {
      var a = block('Acara'), t = block('Waktu'), p = block('Tempat');
      field(a.card, 'Nama acara', plan.name, 100, function (v) { plan.name = v; });
      field(a.card, 'Keterangan, boleh dikosongkan', plan.about, 2000, function (v) { plan.about = v; }, 3);
      function clock() {
        t.card.textContent = '';
        times(t.card, 'Mulai', 'from');
        if (plan.ends) times(t.card, 'Selesai', 'to');
        flip(t.card, 'Waktu selesai', plan.ends, function (v) { plan.ends = v; clock(); });
      }
      clock();
      field(p.card, 'Nama tempat, boleh dikosongkan', plan.place, 200, function (v) { plan.place = v; });
      [a, t, p].forEach(function (s) { box.appendChild(s); });
    },
    ready: function () { return !!plan.name.trim() && start() > 0 && (!plan.ends || finish() > 0); },
    send: function () {
      if (start() < Date.now() / 1000) return Promise.reject(new Error('Waktu mulainya sudah lewat'));
      if (plan.ends && finish() <= start()) return Promise.reject(new Error('Waktu selesainya harus sesudah waktu mulai'));
      return post('sendEvent', { name: plan.name, text: plan.about, place: plan.place, start: start(), end: finish() });
    }
  });

  /* ---------- Lokasi ---------- */

  var spot = null, trouble = '', found = null, seek = '', seekTimer = 0, places = null;
  var WHY = {
    izin: ['MhyWa belum boleh memakai lokasi', 'Beri izin', function () { A.fixPlace(true); }],
    mati: ['Lokasi HP sedang dimatikan', 'Nyalakan lokasi', function () { A.fixPlace(false); }],
    'tidak ketemu': ['Lokasinya belum ketemu. Coba di dekat jendela atau di luar.', 'Coba lagi', look]
  };
  function look() { spot = null; trouble = ''; drawSpot(); A.where(); }
  window.onPlace = function (err, p) { if (!places) return; trouble = err; spot = p; drawSpot(); };
  window.onPlaces = function (err, list) { if (!places) return; found = err ? [] : list; if (err) K.toast(err); drawFound(); };
  function give(p) { post('sendPlace', { lat: p.lat, lon: p.lon, name: p.name || '', text: p.name ? p.address : '' }).catch(K.fail); }
  function map(p) { window.Native.openUrl('https://maps.google.com/?q=' + p.lat.toFixed(6) + ',' + p.lon.toFixed(6)); }

  function drawSpot() {
    if (!places || !places.isConnected) return;
    var box = places, why = WHY[trouble];
    box.textContent = '';
    var hero = el('div', 'peta' + (spot ? ' ada' : why ? ' gagal' : ''));
    var pin = icon('tempat'); pin.classList.add('full');
    hero.appendChild(el('i')); hero.appendChild(el('i')); hero.appendChild(pin);
    box.appendChild(hero);
    if (why) {
      box.appendChild(el('p', '', why[0]));
      var fix = el('button', 'primary', why[1]); fix.onclick = why[2]; box.appendChild(fix);
    } else if (!spot) box.appendChild(el('p', '', 'Mencari lokasimu'));
    else {
      box.appendChild(el('strong', '', spot.acc ? 'Akurat sampai ' + spot.acc + ' meter' : 'Lokasimu ketemu'));
      if (spot.address) box.appendChild(el('p', '', spot.address));
      var go = el('button', 'primary', 'Kirim lokasi saat ini'), see = el('button', '', 'Lihat di peta');
      go.onclick = function () { go.disabled = true; give(spot); setTimeout(function () { go.disabled = false; }, 2500); };
      see.onclick = function () { map(spot); };
      box.appendChild(go); box.appendChild(see);
    }
  }
  var hits = null;
  function drawFound() {
    hits.textContent = '';
    if (!found) return;
    if (!found.length) { hits.appendChild(el('p', 'fact', 'Tempatnya tidak ketemu. Coba tulis nama jalan atau kotanya juga.')); return; }
    var c = el('div', 'card');
    found.forEach(function (p) {
      var b = el('button', 'wa-pal tempat'), t = el('span', 'wa-name'), i = icon('tempat');
      i.classList.add('full');
      b.appendChild(i);
      t.appendChild(el('strong', '', p.name)); t.appendChild(el('small', '', p.address));
      b.appendChild(t);
      b.onclick = function () { give(p); };
      c.appendChild(b);
    });
    hits.appendChild(c);
  }
  Baru.form('place', {
    title: 'Kirim lokasi', bare: true,
    begin: function () { spot = null; trouble = ''; found = null; seek = ''; },
    draw: function (box) {
      var s = block('Cari tempat lain');
      places = el('div', 'card lokasiku');
      hits = el('div');
      var i = field(s.card, 'Nama tempat atau alamat', seek, 120, function (v) {
        seek = v;
        clearTimeout(seekTimer);
        if (v.trim().length < 3) { found = null; drawFound(); return; }
        seekTimer = setTimeout(function () { A.findPlace(seek.trim()); }, 650);
      });
      i.enterKeyHint = 'search';
      box.appendChild(places); box.appendChild(s); box.appendChild(hits);
      drawSpot(); drawFound();
      if (!spot && !trouble) A.where();
    },
    end: function () { clearTimeout(seekTimer); places = hits = null; }
  });
  // Kembali dari pengaturan, lokasinya langsung dicari lagi.
  document.addEventListener('visibilitychange', function () { if (!document.hidden && places && /izin|mati/.test(trouble)) look(); });

  window.Lampir = { toggle: function () { if (on) { close(); $('chatText').focus(); } else open(); }, close: close, tall: tall, on: function () { return on; } };
})();
