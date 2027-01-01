// Galeri di dalam aplikasi. Isinya langsung dari foto dan video di HP, dilihat dulu sebelum dikirim.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon;
  var MOST = 30;
  var asks = [], grids = [], access = '';

  function nameOf(it) { return (it.video ? 'v' : 'f') + it.id; }
  function small(it) { return A.galleryBase() + nameOf(it); }

  /* ---------- Mengambil isinya ---------- */

  window.onGallery = function (err, r) {
    if (err || !r) { var q = asks.shift(); if (q) q.no(new Error(err || 'Galerinya tidak bisa dibaca')); return; }
    access = r.access;
    asks = asks.filter(function (q) { if (q.album !== r.album || q.from !== r.from) return true; q.ok(r); return false; });
  };
  function ask(album, from) { return new Promise(function (ok, no) { asks.push({ album: album, from: from, ok: ok, no: no }); A.gallery(album, from); }); }

  // Izin yang baru diberikan, atau foto baru saat kembali dari aplikasi lain, langsung ikut tampil.
  function again() { grids.forEach(function (g) { if (g.live) g.load(); }); }
  window.onGalleryAccess = again;
  document.addEventListener('visibilitychange', function () { if (!document.hidden) again(); });

  // Kisi foto yang mengambil lanjutannya sendiri saat digulir. Dipakai galeri dan panel lampiran.
  function grid(box, root, o) {
    var g = { live: false, album: '', items: [], cells: {} }, busy = false, more = false, turn = 0, was = '', end = el('i', 'gal-end');
    var far = new IntersectionObserver(function (l) { if (l[l.length - 1].isIntersecting && more && !busy) get(g.items.length); }, { root: root, rootMargin: '600px' });
    function get(from) {
      var my = turn;
      busy = true;
      return ask(g.album, from).then(function (r) {
        if (my !== turn || !g.live) return;
        busy = false;
        if (!from) {
          var now = r.access + r.album + r.items.map(nameOf).join();
          if (now === was && g.items.length) return; // tidak ada yang berubah, jadi tidak perlu digambar ulang
          was = now; g.items = []; g.cells = {}; box.textContent = '';
          if (r.access === 'belum') { more = false; box.appendChild(gate(o)); if (!r.asked && o.eager) A.askGallery(); return; }
          if (r.access === 'sebagian') box.appendChild(partly());
          if (!r.items.length) box.appendChild(K.empty('Belum ada foto', 'Foto dan video di HP ini akan tampil di sini.'));
        }
        var frag = document.createDocumentFragment();
        r.items.forEach(function (it) { if (!g.cells[nameOf(it)]) frag.appendChild(cell(it)); });
        box.appendChild(frag);
        more = r.more;
        far.unobserve(end);
        if (more) { box.appendChild(end); far.observe(end); } else end.remove();
        if (o.drawn) o.drawn();
      }, function (e) { if (my !== turn) return; busy = false; K.fail(e); });
    }
    function cell(it) {
      var b = el('button', 'foto'), i = el('img');
      i.alt = ''; i.loading = 'lazy'; i.decoding = 'async';
      i.onload = function () { it.w = i.naturalWidth; it.h = i.naturalHeight; };
      i.onerror = function () { b.classList.add('rusak'); };
      i.src = small(it);
      b.appendChild(i);
      if (it.video) { var s = el('span'); s.appendChild(icon('film')); s.appendChild(document.createTextNode(it.secs ? K.span(it.secs) : '')); b.appendChild(s); }
      if (o.many && o.many()) b.appendChild(el('b'));
      b.setAttribute('aria-label', it.video ? 'Video' : 'Foto');
      K.hold(b, function () { if (o.hold) o.hold(it); });
      b.onclick = function (e) { o.tap(it, e.target.tagName === 'B'); };
      g.items.push(it);
      g.cells[nameOf(it)] = b;
      return b;
    }
    g.load = function () { turn++; busy = false; return get(0); };
    g.show = function (album) {
      g.live = true;
      if (album !== g.album) { g.album = album; was = ''; g.items = []; g.cells = {}; box.textContent = ''; }
      return g.load();
    };
    g.hide = function () { g.live = false; turn++; busy = false; };
    g.wipe = function () { g.hide(); was = ''; g.items = []; g.cells = {}; box.textContent = ''; };
    grids.push(g);
    return g;
  }
  function gate(o) {
    var d = el('div', 'gal-gate'), a = el('button', 'primary', 'Izinkan akses galeri'), b = el('button', '', 'Pakai galeri HP');
    d.appendChild(icon('gallery'));
    d.appendChild(el('p', '', 'Izinkan MhyWa membaca foto dan video supaya galerinya tampil di sini.'));
    a.onclick = function () { A.askGallery(); };
    b.onclick = o.system;
    d.appendChild(a); d.appendChild(b);
    return d;
  }
  function partly() {
    var d = el('div', 'gal-part'), b = el('button', '', 'Tambah');
    d.appendChild(el('span', '', 'MhyWa cuma boleh melihat sebagian foto.'));
    b.onclick = function () { A.askGallery(); };
    d.appendChild(b);
    return d;
  }

  /* ---------- Lembar galeri ---------- */

  // goal berisi room, pick, status, atau stiker. more boleh memuat one, done, system, dan chosen.
  var goal = '', more = {}, sheetOn = false, seeing = false, lone = false, hd = false, chosen = [], moving = null, fading = null, album = { id: '', name: 'Terbaru' }, at = 0;
  var main = grid($('galGrid'), $('galIsi'), {
    many: function () { return goal !== 'stiker'; },
    tap: function (it, ring) {
      if (goal === 'stiker') { var one = more.one; close(); return one(it); }
      if (ring || chosen.length) return toggle(it);
      lone = true; chosen = [it]; see(0);
    },
    hold: function (it) { if (goal !== 'stiker') toggle(it); },
    drawn: mark,
    system: function () { system(); }
  });

  function begin(to, o) {
    if (sheetOn || seeing) return false;
    if (to !== 'stiker' && !K.online()) { K.toast('Belum tersambung ke WhatsApp'); return false; }
    goal = to; more = o || {}; chosen = more.chosen || []; lone = false; hd = false;
    return true;
  }
  function open(to, o) { if (begin(to, o)) rise(); }
  function rise() {
    if (moving) moving.stop();
    sheetOn = true;
    album = { id: '', name: 'Terbaru' };
    shut();
    $('galTitle').firstChild.textContent = album.name;
    main.show('');
    $('galIsi').scrollTop = 0;
    drawBar();
    $('galeri').hidden = false;
    $('galLembar').hidden = false;
    Chat.covered();
    Gerak.play($('galDim'), [{ opacity: 0 }, { opacity: 1 }], 300);
    moving = Gerak.play($('galLeaf'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], 420, { heavy: true, done: function () { moving = null; } });
  }
  function close(then) {
    if (seeing) unsee(true);
    if (!sheetOn) { hideAll(); if (then) then(); return; }
    sheetOn = false;
    main.hide();
    if (moving) moving.stop();
    Gerak.play($('galDim'), [{ opacity: 1 }, { opacity: 0 }], 260);
    moving = Gerak.play($('galLeaf'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 300, { heavy: true, ease: 'cubic-bezier(.4, 0, .8, .6)', done: function () { moving = null; main.wipe(); $('galLembar').hidden = true; hideAll(); if (then) then(); } });
  }
  function hideAll() { if (sheetOn || seeing) return; $('galeri').hidden = true; Chat.covered(); }

  // Cadangan kalau izinnya tidak diberikan, galeri bawaan HP.
  function system() {
    var to = goal, o = more;
    close();
    if (o.system) return o.system();
    K.attachTo(to === 'status' ? function (err, f) { if (err) K.toast(err); else K.sendMedia('status', f, ''); } : null);
    A.pickGallery();
  }

  function indexOf(it) { for (var i = 0; i < chosen.length; i++) if (nameOf(chosen[i]) === nameOf(it)) return i; return -1; }
  function toggle(it) {
    var i = indexOf(it);
    if (i >= 0) chosen.splice(i, 1);
    else if (chosen.length >= MOST) return K.toast('Paling banyak ' + MOST + ' sekali kirim');
    else chosen.push(it);
    window.Native.vibrate(6);
    mark(); drawBar();
  }
  function mark() {
    Object.keys(main.cells).forEach(function (k) { var c = main.cells[k]; if (c.classList.contains('on')) { c.classList.remove('on'); c.lastChild.textContent = ''; } });
    chosen.forEach(function (it, i) { var c = main.cells[nameOf(it)]; if (c && goal !== 'stiker') { c.classList.add('on'); c.lastChild.textContent = i + 1; } });
  }
  function drawBar() {
    $('galBar').hidden = !chosen.length;
    $('galLeaf').classList.toggle('dipilih', !!chosen.length);
    $('galCount').textContent = chosen.length + ' dipilih';
  }

  /* ---------- Album ---------- */

  function shut() { $('galAlbums').hidden = true; $('galTitle').classList.remove('on'); }
  window.onAlbums = function (err, list) {
    if (err) return K.toast(err);
    if (!sheetOn || !$('galTitle').classList.contains('on')) return;
    var box = $('galAlbums'), all = list.reduce(function (n, a) { return n + a.n; }, 0);
    box.textContent = '';
    (list.length ? [{ id: '', name: 'Terbaru', n: all, cover: list[0].cover }] : []).concat(list).forEach(function (a) {
      var b = el('button', a.id === album.id ? 'on' : ''), i = el('img'), t = el('span', 'wa-name');
      i.alt = ''; i.loading = 'lazy'; i.src = A.galleryBase() + a.cover;
      t.appendChild(el('strong', '', a.name)); t.appendChild(el('small', '', String(a.n).replace(/\B(?=(\d{3})+$)/g, '.')));
      b.appendChild(i); b.appendChild(t);
      b.onclick = function () { album = a; $('galTitle').firstChild.textContent = a.name; shut(); $('galIsi').scrollTop = 0; main.show(a.id); };
      box.appendChild(b);
    });
    box.hidden = false;
    Gerak.play(box, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], 240);
  };
  $('galTitle').onclick = function () {
    if (this.classList.contains('on')) return shut();
    this.classList.add('on');
    A.albums();
  };

  /* ---------- Pratinjau ---------- */

  function see(from) {
    seeing = true;
    at = from;
    $('galeri').hidden = false;
    $('lihat').hidden = false;
    Chat.covered();
    slides();
    if (fading) fading.stop();
    fading = Gerak.play($('lihat'), [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 260, { heavy: true, done: function () { fading = null; } });
  }
  function unsee(quick) {
    if (!seeing) return;
    keep();
    seeing = false;
    $('lihatText').blur();
    quiet();
    if (lone) { chosen = []; lone = false; }
    mark(); drawBar();
    function end() { fading = null; $('lihat').hidden = true; $('lihatRol').textContent = ''; hideAll(); }
    if (fading) fading.stop();
    if (quick) return end();
    fading = Gerak.play($('lihat'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], 200, { heavy: true, done: end });
  }
  function quiet() { $('lihatRol').querySelectorAll('video').forEach(function (v) { v.pause(); }); }
  function keep() { if (chosen[at]) chosen[at].text = $('lihatText').value.trim(); }

  function slides() {
    var rol = $('lihatRol');
    rol.textContent = '';
    chosen.forEach(function (it) {
      var d = el('div'), v = el(it.video ? 'video' : 'img');
      if (it.video) { v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.poster = small(it); v.src = A.galleryBase() + 'p' + it.id; }
      else { v.alt = 'Foto yang akan dikirim'; v.style.backgroundImage = 'url("' + small(it) + '")'; v.onload = function () { v.style.backgroundImage = ''; }; v.src = A.galleryBase() + 'b' + it.id; }
      d.appendChild(v);
      rol.appendChild(d);
    });
    at = Math.max(0, Math.min(at, chosen.length - 1));
    rol.scrollLeft = at * rol.clientWidth;
    $('lihatText').value = chosen[at].text || '';
    $('lihatTo').textContent = goal === 'status' ? 'Status saya' : goal === 'room' && K.room() ? K.room().name : 'Pilih chat';
    $('lihatHd').hidden = chosen.every(function (it) { return it.video; });
    $('lihatHd').classList.toggle('on', hd);
    drawThumbs();
  }
  function drawThumbs() {
    var box = $('lihatKecil');
    box.textContent = '';
    chosen.forEach(function (it, i) {
      var b = el('button', i === at ? 'on' : ''), p = el('img');
      p.alt = ''; p.src = small(it);
      b.setAttribute('aria-label', i === at ? 'Buang dari pilihan' : 'Lihat pilihan ke ' + (i + 1));
      b.appendChild(p);
      if (i === at && chosen.length > 1) b.appendChild(icon('trash'));
      b.onclick = function () { if (i !== at) $('lihatRol').scrollTo({ left: i * $('lihatRol').clientWidth, behavior: Gerak.on() ? 'smooth' : 'auto' }); else if (chosen.length > 1) { chosen.splice(i, 1); slides(); } };
      box.appendChild(b);
    });
    var plus = el('button', 'plus');
    plus.setAttribute('aria-label', 'Tambah foto atau video');
    plus.appendChild(icon('plus'));
    plus.onclick = function () { lone = false; var up = !sheetOn; if (up) rise(); unsee(); };
    box.appendChild(plus);
  }
  $('lihatRol').onscroll = function () {
    if (!seeing || !this.clientWidth) return;
    var i = Math.round(this.scrollLeft / this.clientWidth);
    if (i === at || !chosen[i]) return;
    keep(); quiet();
    at = i;
    $('lihatText').value = chosen[i].text || '';
    drawThumbs();
  };
  window.addEventListener('resize', function () { if (seeing) $('lihatRol').scrollLeft = at * $('lihatRol').clientWidth; });

  /* ---------- Mengirim ---------- */

  function send() {
    if (!chosen.length) return;
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    if (seeing) keep();
    var list = chosen.slice(), to = goal, sharp = hd, here = K.room(), o = more;
    lone = false; chosen = [];
    close();
    if (o.done) o.done();
    if (to === 'status') ship('status', list, sharp);
    else if (to === 'room' && here) ship(here.id, list, sharp);
    else K.pickThen('Kirim ke', function (c) { ship(c.id, list, sharp); });
  }
  // Satu per satu supaya urutannya tidak tertukar. Semuanya langsung tampil di chat dengan tanda sedang dikirim.
  function ship(to, list, sharp) {
    var waits = list.map(function (it) { return K.pend(to, { kind: 'foto', src: small(it), file: 'x', w: it.w, h: it.h, text: it.text || '' }); });
    if (to === 'status') K.toast(list.length > 1 ? 'Mengirim ' + list.length + ' status' : 'Mengirim status');
    return list.reduce(function (line, it, i) {
      return line.then(function () { return Promise.all([K.takeItem(it, sharp), it.video ? about(it) : {}]); }).then(function (r) { return K.sendMedia(to, Object.assign(r[0], r[1]), it.text || '', waits[i]); }).catch(function (e) { waits[i](); K.fail(e); });
    }, Promise.resolve());
  }
  // Ukuran, lama, dan cuplikan video, supaya penerimanya melihat gambarnya sebelum mengunduh.
  function about(it) {
    return new Promise(function (ok) {
      var v = el('video'), out = {}, over = false;
      function end() { if (over) return; over = true; v.removeAttribute('src'); ok(out); }
      v.preload = 'metadata'; v.muted = true;
      v.onloadedmetadata = function () { if (v.videoWidth) out = { w: v.videoWidth, h: v.videoHeight, secs: Math.max(1, Math.round(v.duration) || it.secs || 1) }; end(); };
      v.onerror = end;
      setTimeout(end, 4000);
      v.src = A.galleryBase() + 'p' + it.id;
    }).then(function (out) {
      return new Promise(function (ok) {
        var i = new Image();
        i.onerror = function () { ok(out); };
        i.onload = function () {
          var c = document.createElement('canvas'), k = Math.min(1, 160 / Math.max(i.naturalWidth, i.naturalHeight));
          c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
          c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
          out.thumb = c.toDataURL('image/jpeg', .7).split(',')[1];
          ok(out);
        };
        i.src = small(it);
      });
    });
  }

  function back() {
    if (seeing) { unsee(); return true; }
    if (!sheetOn) return false;
    if (!$('galAlbums').hidden) shut(); else if (chosen.length) { chosen = []; mark(); drawBar(); } else close();
    return true;
  }

  K.put('galOff', 'close'); K.put('galSend', 'send'); K.put('lihatOff', 'close'); K.put('lihatSend', 'send');
  $('galTitle').appendChild(icon('chev'));
  $('galOff').onclick = function () { chosen = []; close(); };
  $('galDim').onclick = function () { chosen = []; close(); };
  $('galSee').onclick = function () { lone = false; see(chosen.length - 1); };
  $('galSend').onclick = send;
  $('lihatOff').onclick = function () { unsee(); };
  $('lihatSend').onclick = send;
  $('lihatHd').onclick = function () { hd = !hd; this.classList.toggle('on', hd); K.toast(hd ? 'Dikirim dengan kualitas HD' : 'Dikirim dengan kualitas standar'); };

  window.Galeri = {
    open: open, back: back, grid: grid,
    see: function (to, it) { if (begin(to, { chosen: [it] })) { lone = true; see(0); } },
    access: function () { return access; }, on: function () { return sheetOn || seeing; }
  };
})();
