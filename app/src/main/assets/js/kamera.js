// Kamera di dalam aplikasi. Hasilnya dilihat dulu, diberi keterangan, baru dikirim.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon;
  var live = $('camLive');
  var on = false, goal = '', movie = false, front = false, stream = null, track = null, caps = {}, turn = 0;
  var flash = 1, night = false, look = 0, zoom = 1, near = 1, busy = false, rec = null, shot = null, moving = null, recent = [];
  var FLASH = [['boltoff', 'Kilat mati'], ['bolta', 'Kilat otomatis'], ['bolt', 'Kilat nyala']];
  var LOOKS = [['Asli', ''], ['Hangat', 'sepia(.34) saturate(1.3)'], ['Dingin', 'hue-rotate(-14deg) saturate(1.1) brightness(1.04)'], ['Cerah', 'brightness(1.12) contrast(1.07) saturate(1.32)'], ['Pudar', 'contrast(.86) brightness(1.1) saturate(.76)'], ['Mono', 'grayscale(1) contrast(1.14)']];
  var MP4 = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'].filter(function (t) { return window.MediaRecorder && window.MediaRecorder.isTypeSupported(t); })[0];
  var LONGEST = 90; // detik

  /* ---------- Membuka dan menutup ---------- */

  // to berisi room untuk chat yang sedang dibuka, pick untuk memilih chatnya nanti, atau status.
  function open(to) {
    if (on) return;
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    if (moving) moving.stop();
    on = true; goal = to; movie = false; zoom = near = 1; night = false; look = 0; recent = [];
    $('camStrip').textContent = '';
    $('camPull').hidden = true;
    $('camLooks').hidden = true;
    $('camShot').hidden = true;
    $('cam').hidden = false;
    Chat.covered();
    draw();
    moving = Gerak.play($('cam'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], 380, { heavy: true, done: function () { moving = null; } });
    start().then(function (ok) { if (ok && on) A.recent(); });
  }
  function close(then) {
    if (!on) return;
    on = false;
    K.attachTo(null);
    endMovie(true);
    stop();
    dropShot();
    if (moving) moving.stop();
    moving = Gerak.play($('cam'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 300, { heavy: true, ease: 'cubic-bezier(.4, 0, .8, .6)', done: function () { moving = null; $('cam').hidden = true; Chat.covered(); if (then) then(); } });
  }
  function back() {
    if (!on) return false;
    if (shot) again(); else if (rec) endMovie(true); else close();
    return true;
  }

  function stop() {
    turn++;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = track = null;
    live.srcObject = null;
  }
  function start() {
    stop();
    var my = turn;
    $('camNote').hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { refuse(); return Promise.resolve(false); }
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: front ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: movie && !!MP4 }).then(function (s) {
      if (my !== turn || !on || shot) { s.getTracks().forEach(function (t) { t.stop(); }); return false; }
      stream = s;
      track = s.getVideoTracks()[0];
      caps = track.getCapabilities ? track.getCapabilities() : {};
      live.srcObject = s;
      live.play().catch(function () { /* diputar sendiri saat siap */ });
      setZoom(1);
      draw();
      return true;
    }, function () { if (my === turn && on) refuse(); return false; });
  }
  function refuse() { $('camNote').hidden = false; }

  function draw() {
    $('camMovie').classList.toggle('on', movie);
    $('camPhoto').classList.toggle('on', !movie);
    $('camModes').style.transform = 'translateX(' + (movie ? 50 : -50) * .84 + 'px)';
    $('camSnap').classList.toggle('movie', movie);
    $('camSnap').classList.toggle('rec', !!rec);
    $('camSnap').setAttribute('aria-label', rec ? 'Berhenti merekam' : movie ? 'Mulai merekam' : 'Ambil foto');
    K.put('camFlash', FLASH[flash][0]);
    $('camFlash').setAttribute('aria-label', FLASH[flash][1]);
    $('camNight').classList.toggle('on', night);
    $('camNight').hidden = movie;
    $('cam').classList.toggle('movie', movie);
    $('camWand').classList.toggle('on', look > 0);
    $('camZoom').textContent = (Math.round(zoom * 10) / 10 + '').replace('.', ',') + '×';
    $('cam').classList.toggle('busy', !!rec);
    live.style.filter = movie ? '' : shade();
    live.style.transform = 'scale(' + (front ? -near : near) + ', ' + near + ')';
    Array.prototype.forEach.call($('camLooks').children, function (b, i) { b.classList.toggle('on', i === look); });
  }
  function shade() { return (LOOKS[look][1] + (night ? ' brightness(1.45) contrast(1.04)' : '')).trim(); }

  // Perbesaran lensa dipakai kalau ada, sisanya dengan memotong gambarnya.
  function setZoom(z) {
    zoom = z;
    near = 1;
    if (caps.zoom && caps.zoom.max > 1 && track) {
      var real = Math.max(caps.zoom.min, Math.min(caps.zoom.max, z));
      near = Math.max(1, z / real);
      track.applyConstraints({ advanced: [{ zoom: real }] }).catch(function () { near = Math.max(1, z); draw(); });
    } else near = Math.max(1, z);
    draw();
  }
  function torch(yes) { return caps.torch && track ? track.applyConstraints({ advanced: [{ torch: yes }] }).catch(function () { /* tidak ada lampunya */ }) : Promise.resolve(); }
  function pause(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  /* ---------- Foto ---------- */

  function frame(most) {
    var w = live.videoWidth, h = live.videoHeight, box = live.clientWidth / live.clientHeight, cw = w, ch = h;
    if (w / h > box) cw = h * box; else ch = w / box;
    cw /= near; ch /= near;
    var k = Math.min(1, most / Math.max(cw, ch)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.round(cw * k); c.height = Math.round(ch * k);
    x.filter = shade() || 'none';
    x.drawImage(live, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    return c;
  }
  function isDark() {
    var d = frame(40).getContext('2d').getImageData(0, 0, 8, 8).data, sum = 0;
    for (var i = 0; i < d.length; i += 4) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
    return sum / (d.length / 4) < 58;
  }
  function snap() {
    if (busy || !track || !live.videoWidth) return;
    busy = true;
    window.Native.vibrate(12);
    var lit = flash === 2 || flash === 1 && isDark(), white = $('camWhite');
    var ready = !lit ? Promise.resolve() : front ? (white.hidden = false, pause(260)) : torch(true).then(function () { return pause(420); });
    ready.then(function () {
      var c = frame(2048);
      live.pause();
      if (lit && !front) torch(false);
      white.hidden = false;
      Gerak.play(white, [{ opacity: .9 }, { opacity: 0 }], 240, { done: function () { white.hidden = true; } });
      c.toBlob(function (b) { busy = false; if (on && b) show({ blob: b, mime: 'image/jpeg', w: c.width, h: c.height }); }, 'image/jpeg', .9);
    }).catch(function () { busy = false; K.toast('Fotonya gagal diambil'); });
  }

  /* ---------- Video ---------- */

  function film() {
    if (rec) return endMovie(false);
    if (!MP4) { // halamannya belum bisa membuat MP4, jadi meminjam kamera HP
      K.attachTo(took);
      return A.takeVideo();
    }
    if (!stream || !live.videoWidth) return;
    var parts = [], r = new window.MediaRecorder(stream, { mimeType: MP4, videoBitsPerSecond: 2600000, audioBitsPerSecond: 96000 }), since = Date.now();
    rec = { r: r, keep: true, timer: setInterval(function () {
      var s = (Date.now() - since) / 1000;
      $('camTime').textContent = K.span(s);
      if (s >= LONGEST) endMovie(false);
    }, 250) };
    $('camTime').textContent = K.span(0);
    r.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
    r.onstop = function () {
      var was = this.was, secs = (Date.now() - since) / 1000;
      if (!was || !was.keep || !on) return;
      if (secs < .8 || !parts.length) return K.toast('Videonya terlalu pendek');
      var c = frame(160);
      show({ blob: new Blob(parts, { type: 'video/mp4' }), mime: 'video/mp4', movie: true, secs: Math.round(secs), w: live.videoWidth, h: live.videoHeight, thumb: c.toDataURL('image/jpeg', .7).split(',')[1] });
    };
    if (flash === 2) torch(true);
    r.start(1000);
    window.Native.vibrate(12);
    draw();
  }
  function endMovie(throwAway) {
    if (!rec) return;
    var was = rec;
    rec = null;
    clearInterval(was.timer);
    was.keep = !throwAway;
    was.r.was = was;
    if (was.r.state !== 'inactive') was.r.stop();
    torch(false);
    draw();
  }

  /* ---------- Hasilnya ---------- */

  function took(err, f) { if (err) return K.toast(err); if (on) show({ ready: f, mime: f.mime, movie: /^video\//.test(f.mime), name: f.name }); }

  function show(s) {
    dropShot();
    shot = s;
    stop();
    var box = $('camView'), v = el(s.movie ? 'video' : 'img');
    s.url = s.blob ? URL.createObjectURL(s.blob) : A.attachBase() + (s.movie ? 'v/' : '') + s.ready.file;
    box.textContent = '';
    if (s.movie) { v.controls = true; v.playsInline = true; v.loop = true; v.autoplay = true; } else v.alt = 'Foto yang akan dikirim';
    v.src = s.url;
    box.appendChild(v);
    $('camText').value = '';
    $('camSend').disabled = false;
    $('camTo').textContent = goal === 'status' ? 'Status saya' : goal === 'room' && K.room() ? K.room().name : 'Pilih chat';
    $('camShot').hidden = false;
    Gerak.play($('camShot'), [{ opacity: 0 }, { opacity: 1 }], 200);
  }
  function dropShot() {
    var v = $('camView').querySelector('video');
    if (v) v.pause();
    $('camView').textContent = '';
    if (shot && shot.blob) URL.revokeObjectURL(shot.url);
    shot = null;
    $('camShot').hidden = true;
  }
  function again() { dropShot(); $('camText').blur(); start(); }

  function send() {
    var s = shot, text = $('camText').value.trim(), to = goal, here = K.room();
    if (!s) return;
    $('camSend').disabled = true;
    (s.ready ? Promise.resolve(s.ready) : K.upload(s.blob, s.mime)).then(function (f) {
      if (s.movie && s.secs) { f.secs = s.secs; f.w = s.w; f.h = s.h; f.thumb = s.thumb; }
      if (!on) return;
      close();
      if (to === 'pick' || to === 'room' && !here) K.carry(f, text); else K.sendMedia(to === 'status' ? 'status' : here.id, f, text);
    }, function (e) { $('camSend').disabled = false; K.fail(e); });
  }

  /* ---------- Foto terbaru ---------- */

  window.onRecent = function (list) {
    if (!on) return;
    recent = list;
    var box = $('camStrip');
    box.textContent = '';
    $('camPull').hidden = !list.length;
    list.forEach(function (r) {
      var b = el('button'), i = el('img');
      i.alt = r.video ? 'Video terbaru' : 'Foto terbaru'; i.loading = 'lazy'; i.src = A.galleryBase() + (r.video ? 'v' : 'f') + r.id;
      i.onerror = function () { b.remove(); };
      b.appendChild(i);
      if (r.video) { var p = el('span'); p.appendChild(icon('film')); b.appendChild(p); }
      b.onclick = function () { K.attachTo(took); A.useRecent(String(r.id), !!r.video); };
      box.appendChild(b);
    });
  };

  /* ---------- Tombol ---------- */

  LOOKS.forEach(function (l, i) {
    var b = el('button', '', l[0]);
    b.onclick = function () { look = i; draw(); };
    $('camLooks').appendChild(b);
  });
  K.put('camOff', 'close'); K.put('camNight', 'moon'); K.put('camPick', 'gallery'); K.put('camWand', 'wand'); K.put('camFlip', 'flip'); K.put('camBack', 'close'); K.put('camSend', 'send');
  $('camNight').firstChild.classList.add('full');
  $('camPick').firstChild.classList.add('full');
  $('camOff').onclick = function () { close(); };
  $('camFlash').onclick = function () { flash = (flash + 1) % 3; draw(); K.toast(FLASH[flash][1]); };
  $('camNight').onclick = function () { night = !night; draw(); K.toast(night ? 'Mode malam nyala' : 'Mode malam mati'); };
  $('camWand').onclick = function () { $('camLooks').hidden = !$('camLooks').hidden; };
  $('camPick').onclick = function () { K.attachTo(took); A.pickGallery(); };
  // Ditarik ke atas atau diketuk, sama-sama membuka galeri.
  var pull = 0;
  $('camPull').onclick = $('camPick').onclick;
  $('camPull').addEventListener('touchstart', function (e) { pull = e.touches[0].clientY; }, { passive: true });
  $('camPull').addEventListener('touchend', function (e) { if (pull - e.changedTouches[0].clientY > 30) $('camPick').click(); }, { passive: true });
  $('camFlip').onclick = function () { if (rec) return; front = !front; zoom = near = 1; Gerak.play(live, [{ opacity: 0 }, { opacity: 1 }], 320); start(); };
  $('camZoom').onclick = function () { setZoom(zoom < 1.9 ? 2 : zoom < 2.9 ? 3 : zoom < 4.9 ? 5 : 1); };
  $('camSnap').onclick = function () { if (movie) film(); else snap(); };
  function mode(v) { if (rec || movie === v) return; movie = v; $('camLooks').hidden = true; draw(); if (MP4) start(); }
  $('camMovie').onclick = function () { mode(true); };
  $('camPhoto').onclick = function () { mode(false); };
  $('camBack').onclick = again;
  $('camSend').onclick = send;
  $('camOther').onclick = function () { K.attachTo(took); if (movie) A.takeVideo(); else A.takePhoto(); };

  // Dua jari untuk memperbesar.
  var fingers = {}, apart = 0, base = 1;
  function gap() { var k = Object.keys(fingers); return k.length < 2 ? 0 : Math.hypot(fingers[k[0]].x - fingers[k[1]].x, fingers[k[0]].y - fingers[k[1]].y); }
  live.addEventListener('pointerdown', function (e) { fingers[e.pointerId] = { x: e.clientX, y: e.clientY }; apart = gap(); base = zoom; });
  live.addEventListener('pointermove', function (e) {
    if (!fingers[e.pointerId]) return;
    fingers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (apart > 20) setZoom(Math.max(1, Math.min(8, base * gap() / apart)));
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { live.addEventListener(t, function (e) { delete fingers[e.pointerId]; apart = 0; }); });

  // Kameranya dilepas saat aplikasinya ditinggal, lalu dinyalakan lagi saat kembali.
  document.addEventListener('visibilitychange', function () {
    if (!on || shot) return;
    if (document.hidden) { endMovie(true); stop(); } else start();
  });

  window.Kamera = { open: open, back: back, on: function () { return on; } };
})();
