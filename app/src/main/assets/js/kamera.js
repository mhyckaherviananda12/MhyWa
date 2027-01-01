// Kamera di dalam aplikasi. Hasilnya dilihat dulu, diberi keterangan, baru dikirim.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon;
  var live = $('camLive'), see = $('camSee');
  var on = false, goal = '', movie = false, front = false, stream = null, track = null, caps = {}, turn = 0;
  var flash = 1, night = false, look = 0, zoom = 1, near = 1, busy = false, rec = null, shot = null, moving = null, recent = [];
  var FLASH = [['boltoff', 'Kilat mati'], ['bolta', 'Kilat otomatis'], ['bolt', 'Kilat nyala']];
  var LOOKS = [['Asli', ''], ['Hangat', 'sepia(.34) saturate(1.3)'], ['Dingin', 'hue-rotate(-14deg) saturate(1.1) brightness(1.04)'], ['Cerah', 'brightness(1.12) contrast(1.07) saturate(1.32)'], ['Pudar', 'contrast(.86) brightness(1.1) saturate(.76)'], ['Mono', 'grayscale(1) contrast(1.14)']];
  var MP4 = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'].filter(function (t) { return window.MediaRecorder && window.MediaRecorder.isTypeSupported(t); })[0];
  var LONGEST = 90; // detik
  var api = { open: open, back: back, on: function () { return on; }, how: '' }; // how berisi asal foto terakhir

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
    paint();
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
  function start() {
    stop();
    var my = turn;
    $('camNote').hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { refuse(); return Promise.resolve(false); }
    // Gambar yang lebih jarang memberi kamera waktu mengumpulkan cahaya lebih lama.
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: front ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: night && !movie ? 12 : 30 } }, audio: movie && !!MP4 }).then(function (s) {
      if (my !== turn || !on || shot) { s.getTracks().forEach(function (t) { t.stop(); }); return false; }
      stream = s;
      track = s.getVideoTracks()[0];
      caps = track.getCapabilities ? track.getCapabilities() : {};
      live.srcObject = s;
      live.play().catch(function () { /* diputar sendiri saat siap */ });
      reveal(my);
      if (!movie) learn(track);
      setZoom(keepZoom ? zoom : 1);
      keepZoom = false;
      ev = 0; evTop = caps.exposureCompensation ? Math.min(2, Math.floor(caps.exposureCompensation.max)) : 0;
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
    see.style.filter = LOOKS[look][1];
    live.style.transform = see.style.transform = 'scale(' + (front ? -near : near) + ', ' + near + ')';
    paint();
    Array.prototype.forEach.call($('camLooks').children, function (b, i) { b.classList.toggle('on', i === look); });
  }

  /* ---------- Mode malam ---------- */

  // Pratinjaunya digambar sendiri di atas video, jadi terang dan filternya pasti terlihat di semua HP. Beberapa gambar
  // dicampur supaya bintiknya berkurang, lalu bagian gelapnya diangkat tanpa membuat lampu jadi putih semua.
  var mix = document.createElement('canvas'), lift = 2.4, goalLift = 2.4, painting = false, seen = -1, count = 0, tiny = document.createElement('canvas');
  tiny.width = 32; tiny.height = 24;
  function glow(from) { // terang rata-rata, nol sampai satu
    var x = tiny.getContext('2d', { willReadFrequently: true }), sum = 0;
    x.drawImage(from, 0, 0, 32, 24);
    var d = x.getImageData(0, 0, 32, 24).data;
    for (var i = 0; i < d.length; i += 4) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
    return sum / (d.length / 4) / 255;
  }
  // Pangkat yang membuat gambar segelap itu tampil dengan terang yang enak dilihat.
  // Tempat yang sudah terang dibiarkan seperti aslinya.
  function power(mean) { return Math.max(1, Math.min(8, -.62 / Math.log(1 - Math.min(.9, Math.max(.01, mean))))); }
  // Lensa diminta mengumpulkan cahaya lebih banyak setapak demi setapak, hanya selama gambarnya memang gelap. Tapak yang
  // ternyata kelewat terang tidak dicoba lagi, supaya gambarnya tidak berkedip.
  var ev = 0, evTop = 0;
  function expose(mean) {
    var to = mean < .2 && ev < evTop ? ev + 1 : mean > .5 && ev > 0 ? ev - 1 : ev;
    if (to === ev) return;
    if (to < ev) evTop = to;
    ev = to;
    tune({ exposureMode: 'continuous', exposureCompensation: ev }).catch(function () { evTop = ev = 0; });
  }
  function paint() {
    var want = on && !movie && !shot && (night || look > 0);
    if (!want) see.hidden = true;
    if (want && !painting) { painting = true; seen = -1; count = 0; requestAnimationFrame(step); }
  }
  function step() {
    if (!on || movie || shot || !night && !look) { painting = false; see.hidden = true; return; }
    requestAnimationFrame(step);
    if (!stream || live.readyState < 2 || !live.videoWidth || live.currentTime === seen || catching) return;
    seen = live.currentTime;
    var k = Math.min(1, (night ? 960 : 1600) / Math.max(live.videoWidth, live.videoHeight)), w = Math.round(live.videoWidth * k), h = Math.round(live.videoHeight * k), x = see.getContext('2d');
    see.hidden = false;
    if (see.width !== w || see.height !== h) { see.width = mix.width = w; see.height = mix.height = h; count = 0; }
    if (!night) { x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(live, 0, 0, w, h); return; }
    var m = mix.getContext('2d');
    m.globalAlpha = count ? .42 : 1;
    m.drawImage(live, 0, 0, w, h);
    if (count % 5 === 0) { var mean = glow(mix); goalLift = power(mean); if (count % 10 === 5 && !busy) expose(mean); if (count === 15 && !ev && goalLift === 1) K.toast('Di sini sudah terang, jadi tidak banyak berubah'); }
    lift = count ? lift + (goalLift - lift) * .25 : goalLift;
    count++;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.drawImage(mix, 0, 0);
    x.globalCompositeOperation = 'screen';
    for (var left = lift - 1; left > .02; left--) { x.globalAlpha = Math.min(1, left); x.drawImage(mix, 0, 0); }
  }

  function nextFrame() {
    return new Promise(function (ok) {
      var was = live.currentTime, since = Date.now();
      (function wait() { if (live.currentTime !== was || Date.now() - since > 220) ok(); else requestAnimationFrame(wait); })();
    });
  }
  // Gambar abu-abu kecil untuk mencari geseran tangan.
  function gray(d, w, h, q) {
    var gw = Math.floor(w / q), gh = Math.floor(h / q), g = new Float32Array(gw * gh);
    for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) { var i = ((y * q + (q >> 1)) * w + x * q + (q >> 1)) * 4; g[y * gw + x] = d[i] + d[i + 1] * 2 + d[i + 2]; }
    return { g: g, w: gw, h: gh };
  }
  function shift(a, b, cx, cy, r) { // geseran b terhadap a yang paling cocok
    var best = Infinity, at = [cx, cy], edge = r + Math.max(Math.abs(cx), Math.abs(cy)) + 1;
    for (var dy = cy - r; dy <= cy + r; dy++) for (var dx = cx - r; dx <= cx + r; dx++) {
      var sum = 0;
      for (var y = edge; y < a.h - edge && sum < best; y += 2) for (var x = edge; x < a.w - edge; x += 2) sum += Math.abs(a.g[y * a.w + x] - b.g[(y + dy) * a.w + x + dx]);
      if (sum < best) { best = sum; at = [dx, dy]; }
    }
    return at;
  }
  var catching = false;
  // Sepuluh gambar berurutan disejajarkan lalu dirata-ratakan. Bagian yang bergerak memakai gambar pertama saja.
  function nightShot() {
    var c = frame(1600, true), x = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height, N = 10, n = w * h;
    var ref = x.getImageData(0, 0, w, h).data, sum = new Float32Array(n * 3), hits = new Uint8Array(n).fill(1), far = gray(ref, w, h, 16), fine = gray(ref, w, h, 4), i, k;
    for (i = k = 0; i < n * 4; i += 4, k += 3) { sum[k] = ref[i]; sum[k + 1] = ref[i + 1]; sum[k + 2] = ref[i + 2]; }
    catching = true;
    $('camHold').hidden = false;
    var ring = $('camHold').firstChild;
    function more(f) {
      if (f >= N || !track) return Promise.resolve();
      ring.style.setProperty('--isi', Math.round(f / (N - 1) * 100) + '%');
      return nextFrame().then(function () {
        if (!track) return;
        frame(1600, true, c);
        var d = x.getImageData(0, 0, w, h).data, a = shift(far, gray(d, w, h, 16), 0, 0, 4), b = shift(fine, gray(d, w, h, 4), a[0] * 4, a[1] * 4, 3), dx = b[0] * 4, dy = b[1] * 4;
        for (var y = Math.max(0, -dy), y2 = Math.min(h, h - dy); y < y2; y++) for (var p = Math.max(0, -dx), p2 = Math.min(w, w - dx); p < p2; p++) {
          var t = y * w + p, r = t * 4, s = ((y + dy) * w + p + dx) * 4;
          if (Math.abs(d[s] - ref[r]) + Math.abs(d[s + 1] - ref[r + 1]) + Math.abs(d[s + 2] - ref[r + 2]) > 84) continue;
          var q = t * 3;
          sum[q] += d[s]; sum[q + 1] += d[s + 1]; sum[q + 2] += d[s + 2]; hits[t]++;
        }
        return pause(0).then(function () { return more(f + 1); });
      });
    }
    return more(1).then(function () {
      var out = x.createImageData(w, h), o = out.data, mean = 0, steps = 0, table = new Uint8ClampedArray(1024), t;
      for (t = 0; t < n; t += 37) { mean += (sum[t * 3] * .3 + sum[t * 3 + 1] * .59 + sum[t * 3 + 2] * .11) / hits[t]; steps++; }
      var g = power(mean / steps / 255), rich = 1 + .16 * Math.min(1, g - 1);
      for (t = 0; t < 1024; t++) table[t] = Math.round(255 * (1 - Math.pow(1 - t / 1023, g)));
      for (t = 0; t < n; t++) {
        var z = 1023 / 255 / hits[t], R = table[Math.min(1023, sum[t * 3] * z | 0)], G = table[Math.min(1023, sum[t * 3 + 1] * z | 0)], B = table[Math.min(1023, sum[t * 3 + 2] * z | 0)], L = R * .3 + G * .59 + B * .11;
        // Warnanya ikut pudar saat diangkat, jadi dikembalikan sedikit.
        o[t * 4] = L + (R - L) * rich; o[t * 4 + 1] = L + (G - L) * rich; o[t * 4 + 2] = L + (B - L) * rich; o[t * 4 + 3] = 255;
      }
      x.putImageData(out, 0, 0);
      if (!look) return c;
      var e = document.createElement('canvas'), ex = e.getContext('2d');
      e.width = w; e.height = h; ex.filter = LOOKS[look][1]; ex.drawImage(c, 0, 0);
      return e;
    }).then(function (r) { done(); return r; }, function (e) { done(); throw e; });
    function done() { catching = false; $('camHold').hidden = true; }
  }

  // Pengaturan lensa dikirim bersama-sama, karena yang dikirim sendirian bisa menghapus yang lain.
  var want = {}, keepZoom = false;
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

  // raw berarti tanpa filter. to diisi ulang kalau ukurannya sudah disiapkan.
  function frame(most, raw, to) {
    var w = live.videoWidth, h = live.videoHeight, box = live.clientWidth / live.clientHeight, cw = w, ch = h;
    if (w / h > box) cw = h * box; else ch = w / box;
    cw /= near; ch /= near;
    var k = Math.min(1, most / Math.max(cw, ch)), c = to || document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: !!raw });
    if (!to) { c.width = Math.round(cw * k); c.height = Math.round(ch * k); }
    x.filter = !raw && LOOKS[look][1] || 'none';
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
    var spare = frame(2048), vw = live.videoWidth, vh = live.videoHeight, before = glow(live), url = '';
    function plain(why) { api.how = 'pratinjau, ' + why; return spare; }
    if (!full) return Promise.resolve(plain('tidak ada'));
    var box = live.clientWidth / live.clientHeight;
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
  function isDark() {
    return glow(live) < .22;
  }
  function snap() {
    if (busy || !track || !live.videoWidth) return;
    busy = true;
    window.Native.vibrate(12);
    $('camSnap').classList.add('jepret');
    function free() { busy = false; $('camSnap').classList.remove('jepret'); }
    var lit = flash === 2 || flash === 1 && !night && isDark(), white = $('camWhite');
    var ready = !lit ? Promise.resolve() : front ? (white.hidden = false, pause(260)) : torch(true).then(function () { return pause(420); });
    ready.then(function () { return night ? nightShot() : still(lit); }).then(function (c) {
      if (!on) return free();
      live.pause();
      if (lit && !front) torch(false);
      white.hidden = false;
      Gerak.play(white, [{ opacity: .9 }, { opacity: 0 }], 240, { done: function () { white.hidden = true; } });
      c.toBlob(function (b) { free(); if (on && b) show({ blob: b, mime: 'image/jpeg', w: c.width, h: c.height, sharp: c.sharp }); }, 'image/jpeg', .9);
    }).catch(function () { free(); K.toast('Fotonya gagal diambil'); });
  }

  /* ---------- Video ---------- */

  function film() {
    if (rec) return endMovie(false);
    if (!MP4) { // halamannya belum bisa membuat MP4, jadi meminjam kamera HP
      K.attachTo(took);
      return A.takeVideo();
    }
    if (!stream || !live.videoWidth) return;
    var parts = [], r = new window.MediaRecorder(stream, { mimeType: MP4, videoBitsPerSecond: 4000000, audioBitsPerSecond: 96000 }), since = Date.now();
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
  K.put('camOff', 'close'); K.put('camNight', 'moon'); K.put('camPick', 'gallery'); K.put('camWand', 'wand'); K.put('camFlip', 'flip'); K.put('camBack', 'close'); K.put('camSend', 'send');
  $('camNight').firstChild.classList.add('full');
  $('camPick').firstChild.classList.add('full');
  $('camOff').onclick = function () { close(); };
  $('camFlash').onclick = function () { flash = (flash + 1) % 3; draw(); K.toast(FLASH[flash][1]); };
  $('camNight').onclick = function () { if (busy) return; night = !night; keepZoom = true; draw(); start(); K.toast(night ? 'Mode malam nyala' : 'Mode malam mati'); };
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

  window.Kamera = api;
})();
