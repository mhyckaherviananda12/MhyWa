// Kamera di dalam aplikasi. Hasilnya dilihat dulu, diberi keterangan, baru dikirim.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon;
  var live = $('camLive'), see = $('camSee');
  var on = false, goal = '', movie = false, front = false, stream = null, track = null, caps = {}, turn = 0;
  var flash = 1, size = 0, look = 0, zoom = 1, near = 1, busy = false, rec = null, shot = null, moving = null, recent = [];
  var FLASH = [['boltoff', 'Kilat mati'], ['bolta', 'Kilat otomatis'], ['bolt', 'Kilat nyala']];
  // Lebar dibagi tinggi saat HP tegak. Full mengikuti layarnya.
  var SIZES = [['3:4', 3 / 4], ['9:16', 9 / 16], ['1:1', 1], ['Full', 0]];
  var LOOKS = [['Asli', ''], ['Hangat', 'sepia(.34) saturate(1.3)'], ['Dingin', 'hue-rotate(-14deg) saturate(1.1) brightness(1.04)'], ['Cerah', 'brightness(1.12) contrast(1.07) saturate(1.32)'], ['Pudar', 'contrast(.86) brightness(1.1) saturate(.76)'], ['Mono', 'grayscale(1) contrast(1.14)']];
  // Dicoba berurutan, karena perekam di tiap HP beda kesanggupannya.
  var TYPES = ['avc1.640028,mp4a.40.2', 'avc1.42E028,mp4a.40.2', 'avc1.42E01E,mp4a.40.2', 'avc1,mp4a.40.2', ''].map(function (c) { return 'video/mp4' + (c && ';codecs=' + c); }).filter(function (t) { return window.MediaRecorder && window.MediaRecorder.isTypeSupported(t); });
  var MP4 = TYPES.length > 0, opened = false;
  var LONGEST = 90; // detik
  var api = { open: open, back: back, on: function () { return on; }, how: '', lens: '' }; // asal foto terakhir dan lensa yang dipakai

  /* ---------- Membuka dan menutup ---------- */

  // to berisi room untuk chat yang sedang dibuka, pick untuk memilih chatnya nanti, atau status.
  function open(to) {
    if (on) return;
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    if (moving) moving.stop();
    on = true; goal = to; movie = false; zoom = near = 1; size = look = 0; recent = [];
    $('camStrip').textContent = '';
    $('camPull').hidden = true;
    $('camLooks').hidden = true;
    $('camShot').hidden = true;
    sizes(false);
    $('cam').hidden = false;
    Chat.covered();
    fit();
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
    paint();
    if (moving) moving.stop();
    moving = Gerak.play($('cam'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 300, { heavy: true, ease: 'cubic-bezier(.4, 0, .8, .6)', done: function () { moving = null; $('cam').hidden = true; Chat.covered(); if (then) then(); } });
  }
  function back() {
    if (!on) return false;
    if (shot) again(); else if (!$('camSizes').hidden) sizes(false); else if (rec) endMovie(true); else close();
    return true;
  }

  function stop() {
    turn++;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = track = null;
    want = {}; full = null;
    live.srcObject = null;
    live.classList.remove('siap');
    see.hidden = true;
  }
  // Layarnya hitam dulu, lalu gambarnya muncul pelan begitu kameranya benar-benar mengirim gambar.
  function reveal(my) {
    var go = function () { if (my === turn && on) live.classList.add('siap'); };
    if (live.requestVideoFrameCallback) live.requestVideoFrameCallback(go); else live.addEventListener('playing', go, { once: true });
    setTimeout(function () { if (live.readyState > 1) go(); }, 1500);
  }

  // Android memilih sendiri lensa yang ukurannya paling cocok dengan permintaan, jadi bisa dapat lensa lebar 0,5. Karena itu
  // ukurannya ditanyakan dulu ke lensa utama, lalu nomor lensa yang didapat dicocokkan. Kalau salah, lensanya diminta langsung.
  var eyes = null, known = {};
  function drop(s) { s.getTracks().forEach(function (t) { t.stop(); }); }
  function number(label) { var n = /camera2? (\d+)/.exec(label || ''); return n ? n[1] : ''; }
  function isMain(label, m) { var n = number(label); return !m || !n || +n === m.n; }
  function borrow(my) {
    var side = front ? 'front' : 'back', free = { facingMode: { ideal: front ? 'user' : 'environment' } };
    if (!eyes) try { eyes = JSON.parse(A.lenses()); } catch (e) { eyes = {}; }
    // Sensornya 4 banding 3, jadi itu yang diminta untuk foto supaya tidak ada pinggir yang hilang.
    var m = eyes[side], w = !movie && m && m.w || 1920, h = movie ? 1080 : m && m.h || 1440;
    function get(where, w, h) {
      var loud = movie && MP4;
      function go(sound) { return navigator.mediaDevices.getUserMedia({ video: Object.assign({ width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 30 } }, where), audio: sound }); }
      // Mikrofon yang bermasalah tidak boleh ikut mematikan kameranya.
      return go(loud).catch(function (e) {
        if (!loud || e.name === 'NotAllowedError' && !opened) throw e;
        return go(false).then(function (s) { K.toast('Mikrofonnya belum bisa dipakai, jadi videonya tanpa suara'); return s; });
      });
    }
    function one(id) { return { deviceId: { exact: id } }; }
    return (known[side] ? get(one(known[side]), w, h).catch(function () { known[side] = ''; return get(free, w, h); }) : get(free, w, h)).then(function (s) {
      if (my !== turn || isMain(s.getVideoTracks()[0].label, m)) return s;
      drop(s);
      return navigator.mediaDevices.enumerateDevices().then(function (all) {
        var d = all.filter(function (d) { return d.kind === 'videoinput' && d.deviceId && number(d.label) && isMain(d.label, m); })[0];
        if (!d) throw new Error('namanya kosong');
        return get(one(d.deviceId), w, h);
      }).catch(function () { return get(free, 1920, 1080); }); // ukuran yang dimiliki semua lensa, jadi yang terpilih lensa pertama
    }).then(function (s) {
      var t = s.getVideoTracks()[0], set = t.getSettings ? t.getSettings() : {};
      if (number(t.label) && isMain(t.label, m) && set.deviceId) known[side] = set.deviceId;
      return s;
    });
  }
  function start() {
    stop();
    var my = turn;
    $('camNote').hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { refuse(); return Promise.resolve(false); }
    return borrow(my).then(function (s) {
      if (my !== turn || !on || shot) { drop(s); return false; }
      stream = s;
      track = s.getVideoTracks()[0];
      api.lens = track.label;
      opened = true;
      caps = track.getCapabilities ? track.getCapabilities() : {};
      live.srcObject = s;
      live.play().catch(function () { /* diputar sendiri saat siap */ });
      reveal(my);
      if (!movie) learn(track);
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
    $('camSize').textContent = SIZES[size][0];
    $('camSize').setAttribute('aria-label', 'Ukuran foto ' + SIZES[size][0]);
    $('camSize').hidden = movie || !$('camSizes').hidden;
    Array.prototype.forEach.call($('camSizes').children, function (b, i) { b.classList.toggle('on', i === size); });
    $('cam').classList.toggle('movie', movie);
    $('camWand').classList.toggle('on', look > 0);
    $('camZoom').textContent = (Math.round(zoom * 10) / 10 + '').replace('.', ',') + '×';
    $('cam').classList.toggle('busy', !!rec);
    see.style.filter = LOOKS[look][1];
    live.style.transform = see.style.transform = 'scale(' + (front ? -near : near) + ', ' + near + ')';
    paint();
    Array.prototype.forEach.call($('camLooks').children, function (b, i) { b.classList.toggle('on', i === look); });
  }

  /* ---------- Ukuran foto ---------- */

  // Kotak gambarnya dibuat persis seukuran pilihannya, jadi yang terlihat itulah yang jadi fotonya. Saat HP dimiringkan
  // ukurannya ikut rebah. Video selalu 9:16, sama dengan yang direkam.
  var stage = $('camBox').parentNode, shape = 1;
  function fit() {
    var W = stage.clientWidth, H = stage.clientHeight, r = movie ? 9 / 16 : SIZES[size][1], s = $('camBox').style;
    if (!W || !H) return;
    if (r && W > H) r = 1 / r;
    shape = r || W / H;
    var w = Math.min(W, H * shape), h = w / shape, bar = 74, keys = 129;
    s.width = w + 'px'; s.height = h + 'px';
    s.left = (W - w) / 2 + 'px';
    // Di bawah tombol atas kalau muat, selain itu di tengah.
    s.top = (h <= H - bar ? bar + Math.max(0, (H - bar - keys - h) / 2) : (H - h) / 2) + 'px';
  }
  new ResizeObserver(fit).observe(stage);
  function resize(i) {
    sizes(false);
    if (i === size || busy) return;
    size = i;
    fit(); draw();
    Gerak.play($('camBox'), [{ opacity: 0 }, { opacity: 1 }], 240);
  }
  function sizes(yes) {
    if ($('camSizes').hidden === !yes) return;
    $('camSizes').hidden = !yes;
    $('camSize').hidden = yes || movie;
    $('camFlash').hidden = yes;
    if (yes) Gerak.play($('camSizes'), [{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], 200);
  }

  /* ---------- Filter ---------- */

  // Pratinjau berfilter digambar sendiri di atas video, jadi pasti terlihat di semua HP.
  var painting = false, seen = -1, tiny = document.createElement('canvas');
  tiny.width = 32; tiny.height = 24;
  function glow(from) { // terang rata-rata, nol sampai satu
    var x = tiny.getContext('2d', { willReadFrequently: true }), sum = 0;
    x.drawImage(from, 0, 0, 32, 24);
    var d = x.getImageData(0, 0, 32, 24).data;
    for (var i = 0; i < d.length; i += 4) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
    return sum / (d.length / 4) / 255;
  }
  function paint() {
    var yes = on && !movie && !shot && look > 0;
    if (!yes) see.hidden = true;
    if (yes && !painting) { painting = true; seen = -1; requestAnimationFrame(step); }
  }
  function step() {
    if (!on || movie || shot || !look) { painting = false; see.hidden = true; return; }
    requestAnimationFrame(step);
    if (!stream || live.readyState < 2 || !live.videoWidth || live.currentTime === seen) return;
    seen = live.currentTime;
    var k = Math.min(1, 1600 / Math.max(live.videoWidth, live.videoHeight)), w = Math.round(live.videoWidth * k), h = Math.round(live.videoHeight * k);
    see.hidden = false;
    if (see.width !== w || see.height !== h) { see.width = w; see.height = h; }
    see.getContext('2d').drawImage(live, 0, 0, w, h);
  }

  // Pengaturan lensa dikirim bersama-sama, karena yang dikirim sendirian bisa menghapus yang lain.
  var want = {};
  function tune(set) {
    Object.assign(want, set);
    if (!track) return Promise.resolve();
    return track.applyConstraints({ advanced: [Object.assign({}, want)] });
  }

  // Perbesaran lensa dipakai kalau ada, sisanya dengan memotong gambarnya.
  function setZoom(z) {
    zoom = z;
    near = 1;
    if (caps.zoom && caps.zoom.max > 1 && track) {
      var real = Math.max(caps.zoom.min, Math.min(caps.zoom.max, z));
      near = Math.max(1, z / real);
      tune({ zoom: real }).catch(function () { near = Math.max(1, z); draw(); });
    } else near = Math.max(1, z);
    draw();
  }
  function torch(yes) { return caps.torch && track ? tune({ torch: yes }).catch(function () { /* tidak ada lampunya */ }) : Promise.resolve(); }
  function pause(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  /* ---------- Foto ---------- */

  function frame(most) {
    var w = live.videoWidth, h = live.videoHeight, cw = w, ch = h;
    if (w / h > shape) cw = h * shape; else ch = w / shape;
    cw /= near; ch /= near;
    var k = Math.min(1, most / Math.max(cw, ch)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.round(cw * k); c.height = Math.round(ch * k);
    x.filter = LOOKS[look][1] || 'none';
    x.drawImage(live, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    return c;
  }
  // Pratinjaunya siaran video yang cuma sekitar dua megapiksel. Foto biasa diambil penuh dari sensornya, lalu dipotong
  // persis seperti yang terlihat di pratinjau. Kalau HP-nya tidak sanggup, gambar pratinjau yang dipakai.
  var full = null;
  function learn(t) { // ukuran foto terbesar lensa ini
    if (!window.ImageCapture) return;
    var eye;
    try { eye = new window.ImageCapture(t); } catch (e) { return; }
    eye.getPhotoCapabilities().then(function (c) {
      var w = c.imageWidth && c.imageWidth.max, h = c.imageHeight && c.imageHeight.max;
      if (t !== track || !w || !h) return;
      var k = Math.min(1, Math.sqrt(12.6e6 / (w * h)));
      full = { eye: eye, size: { imageWidth: Math.round(w * k), imageHeight: Math.round(h * k) } };
    }).catch(function () { /* cukup dari pratinjaunya */ });
  }
  function still(lit) {
    var spare = frame(2048), vw = live.videoWidth, vh = live.videoHeight, before = glow(live), box = shape, url = '';
    function plain(why) { api.how = 'pratinjau, ' + why; return spare; }
    if (!full) return Promise.resolve(plain('tidak ada'));
    return Promise.race([full.eye.takePhoto(full.size), pause(6000)]).then(function (b) {
      if (!b) return plain('terlalu lama');
      var img = new Image();
      url = URL.createObjectURL(b);
      img.src = url;
      return img.decode().then(function () {
        var pw = img.naturalWidth, ph = img.naturalHeight;
        if ((pw > ph) !== (vw > vh)) return plain('arahnya beda');
        if (pw * ph < vw * vh * 1.2) return plain('tidak lebih besar');
        var gap = glow(img) - before; // kilat boleh membuatnya lebih terang, tapi tidak lebih gelap
        if (gap < -.22 || !lit && gap > .22) return plain('terangnya beda');
        var cw = pw, ch = ph;
        if (pw / ph > vw / vh) cw = ph * vw / vh; else ch = pw * vh / vw;
        if (cw / ch > box) cw = ch * box; else ch = cw / box;
        cw /= near; ch /= near;
        var k = Math.min(1, 3200 / Math.max(cw, ch)), c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = Math.round(cw * k); c.height = Math.round(ch * k);
        x.imageSmoothingQuality = 'high';
        x.filter = LOOKS[look][1] || 'none';
        x.drawImage(img, (pw - cw) / 2, (ph - ch) / 2, cw, ch, 0, 0, c.width, c.height);
        api.how = 'penuh ' + pw + 'x' + ph;
        c.sharp = true;
        return c;
      });
    }).catch(function () { return plain('gagal'); }).then(function (c) { if (url) URL.revokeObjectURL(url); return c; });
  }
  // toBlob menunggu halamannya menganggur, kadang sampai enam detik. Yang ini langsung jadi.
  function pack(c) {
    var s = atob(c.toDataURL('image/jpeg', .9).split(',')[1]), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Blob([u], { type: 'image/jpeg' });
  }
  function isDark() {
    return glow(live) < .22;
  }
  function snap() {
    if (busy || !track || !live.videoWidth) return;
    busy = true;
    window.Native.vibrate(12);
    $('camSnap').classList.add('jepret');
    function free() { busy = false; $('camSnap').classList.remove('jepret'); }
    var lit = flash === 2 || flash === 1 && isDark(), white = $('camWhite');
    var ready = !lit ? Promise.resolve() : front ? (white.hidden = false, pause(260)) : torch(true).then(function () { return pause(420); });
    ready.then(function () { return still(lit); }).then(function (c) {
      if (!on) return free();
      var b = pack(c);
      live.pause();
      if (lit && !front) torch(false);
      white.hidden = false;
      Gerak.play(white, [{ opacity: .9 }, { opacity: 0 }], 240, { done: function () { white.hidden = true; } });
      free();
      show({ blob: b, mime: 'image/jpeg', w: c.width, h: c.height, sharp: c.sharp });
    }).catch(function () { free(); K.toast('Fotonya gagal diambil'); });
  }

  /* ---------- Video ---------- */

  function film(n) {
    if (rec) return endMovie(false);
    n = n || 0;
    if (!MP4) { // halamannya belum bisa membuat MP4, jadi meminjam kamera HP
      return lend();
    }
    if (!stream || !live.videoWidth) return;
    var parts = [], r, since = Date.now();
    try { r = new window.MediaRecorder(stream, { mimeType: TYPES[n], videoBitsPerSecond: 4000000, audioBitsPerSecond: 96000 }); } catch (e) { return next(n); }
    rec = { r: r, keep: true, timer: setInterval(function () {
      var s = (Date.now() - since) / 1000;
      $('camTime').textContent = K.span(s);
      if (s >= LONGEST) endMovie(false);
    }, 250) };
    $('camTime').textContent = K.span(0);
    r.onerror = function () {
      if (!rec || rec.r !== r) return;
      endMovie(true);
      next(n);
    };
    r.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
    r.onstop = function () {
      var was = this.was, secs = (Date.now() - since) / 1000;
      if (!was || !was.keep || !on) return;
      if (secs < .8) return K.toast('Videonya terlalu pendek');
      if (!parts.length) return next(n);
      var c = frame(160);
      show({ blob: new Blob(parts, { type: 'video/mp4' }), mime: 'video/mp4', movie: true, secs: Math.round(secs), w: live.videoWidth, h: live.videoHeight, thumb: c.toDataURL('image/jpeg', .7).split(',')[1] });
    };
    if (flash === 2) torch(true);
    try { r.start(1000); } catch (e) { endMovie(true); return next(n); }
    window.Native.vibrate(12);
    draw();
  }
  // Perekam yang gagal diganti yang berikutnya. Kalau habis, videonya direkam kamera HP.
  function next(n) {
    if (!on || !movie) return;
    if (n + 1 < TYPES.length && stream) return film(n + 1);
    K.toast('Perekamnya belum bisa dipakai di HP ini, jadi memakai kamera HP');
    lend();
  }
  function lend() { K.attachTo(took); A.takeVideo(); }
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
    $('camHd').hidden = !s.sharp;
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
      b.onclick = function () { K.takeItem(r, false).then(function (f) { took('', f); }, K.fail); };
      box.appendChild(b);
    });
  };

  /* ---------- Tombol ---------- */

  LOOKS.forEach(function (l, i) {
    var b = el('button', '', l[0]);
    b.onclick = function () { look = i; draw(); };
    $('camLooks').appendChild(b);
  });
  K.put('camOff', 'close'); K.put('camPick', 'gallery'); K.put('camWand', 'wand'); K.put('camFlip', 'flip'); K.put('camBack', 'close'); K.put('camSend', 'send');
  $('camPick').firstChild.classList.add('full');
  $('camOff').onclick = function () { close(); };
  $('camFlash').onclick = function () { flash = (flash + 1) % 3; draw(); K.toast(FLASH[flash][1]); };
  SIZES.forEach(function (z, i) {
    var b = el('button', '', z[0]);
    b.onclick = function () { resize(i); };
    $('camSizes').appendChild(b);
  });
  $('camSize').onclick = function () { if (!busy) sizes(true); };
  $('camWand').onclick = function () { $('camLooks').hidden = !$('camLooks').hidden; };
  $('camPick').onclick = function () { if (!rec) window.Galeri.open(goal, { done: function () { close(); }, system: function () { K.attachTo(took); A.pickGallery(); } }); };
  // Ditarik ke atas atau diketuk, sama-sama membuka galeri.
  var pull = 0;
  $('camPull').onclick = $('camPick').onclick;
  $('camPull').addEventListener('touchstart', function (e) { pull = e.touches[0].clientY; }, { passive: true });
  $('camPull').addEventListener('touchend', function (e) { if (pull - e.changedTouches[0].clientY > 30) $('camPick').click(); }, { passive: true });
  $('camFlip').onclick = function () { if (rec) return; front = !front; zoom = near = 1; start(); };
  $('camZoom').onclick = function () { setZoom(zoom < 1.9 ? 2 : zoom < 2.9 ? 3 : zoom < 4.9 ? 5 : 1); };
  $('camSnap').onclick = function () { if (movie) film(); else snap(); };
  function mode(v) { if (rec || movie === v) return; movie = v; $('camLooks').hidden = true; sizes(false); fit(); draw(); if (MP4) start(); }
  $('camMovie').onclick = function () { mode(true); };
  $('camPhoto').onclick = function () { mode(false); };
  $('camBack').onclick = again;
  $('camSend').onclick = send;
  $('camOther').onclick = function () { K.attachTo(took); if (movie) A.takeVideo(); else A.takePhoto(); };

  // Dua jari untuk memperbesar.
  var fingers = {}, apart = 0, base = 1;
  function gap() { var k = Object.keys(fingers); return k.length < 2 ? 0 : Math.hypot(fingers[k[0]].x - fingers[k[1]].x, fingers[k[0]].y - fingers[k[1]].y); }
  live.addEventListener('pointerdown', function (e) { sizes(false); fingers[e.pointerId] = { x: e.clientX, y: e.clientY }; apart = gap(); base = zoom; });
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

  window.Kamera = api;
})();
