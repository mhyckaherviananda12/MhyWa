// Halaman penautan, pengaturan, dan perpindahan di antara keduanya.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView;
  var $ = function (id) { return document.getElementById(id); };
  var page = '', enabled = false, last = {}, codeMode = false;

  function parse(text) {
    try { return JSON.parse(text) || {}; } catch (e) { return {}; }
  }

  function showPage(name) {
    if (page === name) return;
    page = name;
    $('tabLink').hidden = name !== 'link';
    $('tabChat').hidden = name !== 'chat';
    Chat.show(name === 'chat');
    if (name === 'link' && !codeMode) askQr(); // QR langsung disiapkan saat halamannya dibuka
  }

  /* ---------- Menautkan ---------- */

  function showQr(state, image) {
    $('qrImg').hidden = state !== 'show';
    $('qrWait').hidden = state !== 'loading';
    $('showQr').hidden = state === 'show' || state === 'loading';
    $('showQr').textContent = state === 'expired' ? 'Muat ulang QR' : 'Tampilkan QR';
    if (image && $('qrImg').getAttribute('src') !== image) $('qrImg').src = image;
  }
  var askedAt = 0;
  function askQr() {
    if (!A) return;
    askedAt = Date.now();
    showQr('loading');
    A.showQr();
  }
  function showMode(code) {
    codeMode = code;
    [['modeQr', 'paneQr', !code], ['modeCode', 'paneCode', code]].forEach(function (m) {
      $(m[0]).classList.toggle('on', m[2]);
      $(m[0]).setAttribute('aria-selected', String(m[2]));
      $(m[1]).hidden = !m[2];
    });
  }
  window.onQr = function (err) {
    askedAt = 0;
    if (err && page === 'link') window.Native.toast(err);
    refresh();
  };
  window.onPair = function (ok, text) {
    $('pair').disabled = false;
    $('pair').textContent = 'Minta kode';
    $('codeBox').hidden = !ok;
    if (ok) $('code').textContent = text; else window.Native.toast(text);
  };

  /* ---------- Keadaan ---------- */

  function refresh() {
    if (!A) return;
    var s = parse(A.status()), info = parse(A.info());
    last = s;
    enabled = !!info.enabled;
    // Saat mesinnya mati atau baru dinyalakan, dipakai keadaan tautan yang terakhir diketahui.
    var linked = s.running ? !!s.paired : !!info.paired;
    if (!linked && page === 'chat') { Chat.clear(); $('meFace').textContent = ''; faceAsked = false; }
    if (linked && page === 'link') { $('codeBox').hidden = true; $('phone').value = ''; window.Native.toast('WhatsApp tertaut'); }
    showPage(linked ? 'chat' : 'link');
    Chat.online(!!s.connected, enabled, s.problem || '');
    // Permintaan QR yang baru dikirim belum tercatat di mesin.
    if (!linked && (s.qrState || Date.now() - askedAt > 12000)) showQr(s.qrState || '', s.qr || '');
    if (linked) drawSettings(s, info);
  }

  /* ---------- Pengaturan ---------- */

  function saved(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      return value || localStorage.getItem(key) || '';
    } catch (e) { return value || ''; }
  }
  function drawSettings(s, info) {
    var number = saved('nomor', s.number), name = saved('nama', s.name);
    $('meNumber').textContent = number ? Chat.phone(number) : 'Tertaut';
    $('meName').textContent = name || (number ? Chat.phone(number) : 'WhatsApp tertaut');
    $('meCard').className = 'me ' + (!enabled ? '' : s.problem ? 'bad' : s.connected ? 'on' : 'wait');
    $('meState').textContent = !enabled ? 'Sambungan dimatikan' : s.problem || (s.connected ? 'Tersambung' : 'Menyambung');
    if (!$('meFace').firstChild) $('meFace').appendChild(Chat.face('aku', 'Anda', false));
    if (s.connected) bigFace();
    $('power').checked = enabled;
    $('rowBattery').classList.toggle('ok', !!info.battery);
    $('battery').hidden = !!info.battery;
    $('rowSamsung').hidden = !info.samsung;
    var log = (s.logs || []).slice(-60).join('\n') || 'Belum ada catatan.';
    if ($('log').textContent !== log) $('log').textContent = log;
  }

  // Foto profil sendiri ukuran penuh, diambil sekali saja tiap aplikasi dibuka.
  var faceAsked = false;
  function bigFace() {
    if (faceAsked) return;
    faceAsked = true;
    Chat.call('photo', { chat: 'aku' }).then(function (r) {
      var i = document.createElement('img');
      i.alt = '';
      i.src = A.mediaBase() + r.file;
      i.onload = function () { Chat.myPhoto(i.src, i); };
    }, function () { setTimeout(function () { faceAsked = false; }, 150000); /* dicoba lagi nanti */ });
  }

  function drawUsage(u) {
    $('useMedia').textContent = u.files ? (Chat.size(u.media) || '0 KB') + ', ' + u.files + ' berkas' : 'Kosong';
    $('useText').textContent = Chat.size(u.text) || '0 KB';
    $('clearCard').hidden = !u.files;
  }
  function fail(e) { window.Native.toast(e.message || 'Gagal, coba lagi'); }

  // Tindakan yang tidak bisa dibatalkan perlu dua ketukan. Kalau tidak jadi, tulisannya kembali seperti semula.
  function risky(id, ask, run) {
    var b = $(id), label = b.lastElementChild, text = label.textContent, timer = 0;
    function reset() { clearTimeout(timer); label.textContent = text; Chat.twice(b, ask, function () { reset(); run(); }); arm(); }
    function arm() {
      var tap = b.onclick;
      b.onclick = function () { clearTimeout(timer); timer = setTimeout(reset, 4000); tap(); };
    }
    reset();
  }

  window.onSettings = function () {
    $('chatRead').checked = !!parse(A.getConfig()).chatRead;
    $('chatGlass').checked = Chat.glass();
    $('chatMotion').checked = window.Gerak.on();
    refresh();
    Chat.call('usage').then(drawUsage, function () {});
  };

  window.onLogout = function (err) {
    if (err) window.Native.toast(err);
    try { if (!err) { localStorage.removeItem('nomor'); localStorage.removeItem('nama'); } } catch (e) { /* tidak apa */ }
    refresh();
  };

  $('modeQr').onclick = function () { if (!codeMode) return; showMode(false); askQr(); };
  $('modeCode').onclick = function () { if (codeMode) return; showMode(true); A.hideQr(); };
  $('showQr').onclick = askQr;
  $('pair').onclick = function () {
    var phone = $('phone').value.trim();
    if (phone.replace(/\D/g, '').length < 9) { window.Native.toast('Isi dulu nomor WhatsApp-nya'); return; }
    this.disabled = true;
    this.textContent = 'Meminta kode';
    $('codeBox').hidden = true;
    A.pair(phone);
  };
  $('code').onclick = function () { window.Native.copy(this.textContent.replace('-', '')); window.Native.toast('Kode disalin'); };

  $('power').onchange = function () {
    if (this.checked) A.start(); else A.stop();
    window.Native.vibrate(20);
    setTimeout(refresh, 300);
  };
  $('chatRead').onchange = function () {
    var c = parse(A.getConfig());
    c.chatRead = this.checked;
    window.Native.toast(A.saveConfig(JSON.stringify(c)) ? (this.checked ? 'Tanda dibaca dikirim' : 'Tanda dibaca tidak dikirim') : 'Pilihan gagal disimpan');
  };
  function drawSizes() {
    document.querySelectorAll('#sizes button').forEach(function (b) {
      var on = b.dataset.size === window.Ukuran.get();
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.onclick = function () { window.Ukuran.set(b.dataset.size); drawSizes(); };
    });
  }
  drawSizes();
  $('chatGlass').onchange = function () { Chat.glass(this.checked); };
  $('chatMotion').onchange = function () { window.Gerak.on(this.checked); };
  $('battery').onclick = function () { A.askBattery(); };
  $('samsung').onclick = function () { A.openSamsungBattery(); };
  $('clearMedia').onclick = function () { Chat.call('clearMedia').then(function (u) { drawUsage(u); window.Native.toast('Unduhan dihapus'); }, fail); };
  risky('wipe', 'Ketuk sekali lagi untuk mengosongkan', function () {
    Chat.call('wipe').then(function () { Chat.clear(); window.Native.toast('Sudah dikosongkan'); }, fail);
  });
  risky('logout', 'Ketuk sekali lagi untuk memutus', function () {
    if (!last.running) return window.Native.toast('Nyalakan dulu sambungannya');
    window.Native.toast('Memutus tautan');
    A.logout();
  });
  $('version').textContent = 'MhyWa ' + window.Native.version();

  // Baris menu berikon dengan panah di ujungnya.
  document.querySelectorAll('.wa-set .list button').forEach(function (b) {
    var text = document.createElement('span');
    text.textContent = b.textContent;
    b.textContent = '';
    b.appendChild(Chat.icon(b.dataset.icon));
    b.appendChild(text);
    b.appendChild(Chat.icon('next'));
    if (b.dataset.pane) b.onclick = function () { Chat.open({ kind: 'pane', pane: b.dataset.pane, title: text.textContent }); };
  });
  $('toStar').onclick = function () { Chat.open({ kind: 'star', title: 'Berbintang' }); };
  $('toHistory').onclick = function () {
    Chat.call('refill').then(function () {
      $('historyNote').textContent = 'Menyinkronkan. Biarkan WhatsApp di HP utama tetap terbuka.';
      setTimeout(function () { $('historyNote').textContent = 'Buka WhatsApp di HP utama supaya pesan lama terkirim ke sini.'; }, 120000);
    }, fail);
  };
  $('myQr').onclick = function () {
    Chat.call('myQr').then(function (r) {
      Chat.sheet(function (box) {
        var h = document.createElement('h4'), i = document.createElement('img'), p = document.createElement('p');
        h.textContent = $('meName').textContent;
        i.className = 'my-qr'; i.alt = 'QR kontakmu'; i.src = r.image;
        p.textContent = 'Orang lain bisa memindai QR ini dari WhatsApp untuk mulai chat denganmu.';
        [h, i, p].forEach(function (n) { box.appendChild(n); });
      });
    }, fail);
  };

  // Tombol kembali Android. Kalau tidak ada lagi yang bisa ditutup, aplikasinya keluar.
  window.onAndroidBack = function () {
    if (page === 'chat') return Chat.back();
    if (codeMode) { showMode(false); askQr(); return true; }
    return false;
  };

  if (A) refresh(); else showPage('link');
  setInterval(function () { if (!document.hidden && !window.Gerak.busy()) refresh(); }, 1200);
  document.addEventListener('visibilitychange', refresh);
})();
