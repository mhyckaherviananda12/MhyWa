// Panel stiker di bawah kolom ketik, menggantikan papan ketik.
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon, call = K.call;
  var on = false, data = { recent: [], fav: [], chat: [], gif: [] }, tab = '', gif = false, manage = false, moving = null, sound = null;
  var TABS = [['recent', 'wait', 'Terakhir dipakai'], ['fav', 'starf', 'Favorit'], ['chat', 'chat', 'Dari chat']];
  var NONE = {
    recent: ['Belum ada yang dipakai', 'Stiker yang kamu kirim akan terkumpul di sini.'],
    fav: ['Belum ada favorit', 'Tahan sebuah stiker lalu pilih Tambah ke favorit. Favorit dari WhatsApp di HP utama juga muncul di sini.'],
    chat: ['Belum ada stiker', 'Stiker yang kamu unduh dari chat mana saja terkumpul di sini.'],
    gif: ['Belum ada GIF', 'GIF yang kamu unduh dari chat terkumpul di sini.']
  };

  function open() {
    if (on) return;
    window.Lampir.close(true);
    on = true; manage = false;
    $('chatText').blur();
    $('stickFind').value = '';
    $('stickSeek').hidden = true;
    call('stickers').then(function (r) {
      data = r;
      if (!tab || !gif && !data[tab].length) tab = data.fav.length ? 'fav' : data.recent.length ? 'recent' : 'chat';
      draw();
    }, K.fail);
    if (moving) moving.stop();
    K.stay(function () { $('roomBox').classList.add('papan'); });
    K.put('stickerPick', 'keys');
    $('stickerPick').setAttribute('aria-label', 'Papan ketik');
    draw();
    var tall = $('stickers').offsetHeight;
    moving = Gerak.play($('stickers'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], 340, { done: function () { moving = null; } });
    Gerak.play($('roomWrite'), [{ transform: 'translateY(' + tall + 'px)' }, { transform: 'none' }], 340);
  }
  function close(quick) {
    if (!on) return false;
    on = false;
    if (moving) moving.stop();
    K.put('stickerPick', 'sticker');
    $('stickerPick').setAttribute('aria-label', 'Stiker');
    function end() { moving = null; K.stay(function () { $('roomBox').classList.remove('papan'); }); $('stickGrid').textContent = ''; }
    if (quick) { end(); return true; }
    var tall = $('stickers').offsetHeight;
    Gerak.play($('roomWrite'), [{ transform: 'none' }, { transform: 'translateY(' + tall + 'px)' }], 260);
    moving = Gerak.play($('stickers'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 260, { done: end });
    return true;
  }

  // Yang belum diunduh diambil saat terlihat, paling banyak tiga sekaligus.
  var queue = [], busy = 0;
  var seen = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); queue.push(e.target); } });
    next();
  }, { rootMargin: '120px' });
  function next() {
    while (busy < 3 && queue.length) (function (b) {
      if (!b.isConnected || !K.online()) return;
      busy++;
      call('stickerFile', args(b.item)).then(function (r) { b.item.file = r.file; b.item.own = true; show(b); }, function () { b.classList.add('gone'); }).then(function () { busy--; next(); });
    })(queue.shift());
  }
  function args(s, more) { return Object.assign({ id: s.sum, from: s.chat || '', of: s.id || '' }, more); }
  function show(b) {
    var s = b.item, i = el(gif ? 'video' : 'img');
    if (gif) { i.muted = i.loop = i.autoplay = i.playsInline = true; } else { i.alt = 'Stiker'; i.loading = 'lazy'; }
    i.src = (s.own ? A.stickerBase() : A.mediaBase()) + s.file;
    b.insertBefore(i, b.firstChild);
  }

  function draw() {
    var grid = $('stickGrid'), q = $('stickFind').value.trim().toLowerCase(), list = data[gif ? 'gif' : tab || 'recent'] || [];
    if (q && !gif) { // mencari di semua koleksi sekaligus
      var had = {};
      list = data.fav.concat(data.recent, data.chat).filter(function (s) { return !had[s.sum] && (had[s.sum] = 1); });
    }
    if (q) list = list.filter(function (s) { return (s.find || '').toLowerCase().indexOf(q) >= 0; });
    grid.textContent = '';
    grid.className = 'stick-grid' + (gif ? ' gifs' : '') + (manage ? ' manage' : '');
    queue = [];
    list.forEach(function (s) {
      var b = el('button');
      b.item = s;
      b.setAttribute('aria-label', gif ? 'Kirim GIF' : 'Kirim stiker');
      if (s.sound) { var w = el('span', 'loud'); w.appendChild(icon('wave')); b.appendChild(w); }
      if (manage) { var x = el('i', 'off'); x.appendChild(icon('close')); b.appendChild(x); }
      if (s.file) show(b); else seen.observe(b);
      K.hold(b, function () { options(s); });
      b.onclick = function () { if (manage) drop(s, b); else send(s); };
      grid.appendChild(b);
    });
    if (!list.length) { var n = q ? ['Tidak ada yang cocok', 'Dicari dari nama paket dan emojinya.'] : NONE[gif ? 'gif' : tab || 'recent']; grid.appendChild(K.empty(n[0], n[1])); }
    $('stickGif').classList.toggle('on', gif);
    $('stickOnly').classList.toggle('on', !gif);
    $('stickTabs').hidden = gif || !!q;
    $('stickManage').textContent = manage ? 'Selesai' : 'Kelola';
    $('stickManage').hidden = gif;
    TABS.forEach(function (t, i) { $('stickTabs').children[i].classList.toggle('on', tab === t[0]); });
  }
  function again() { call('stickers').then(function (r) { data = r; if (on) draw(); }, K.fail); }

  function send(s) {
    var to = K.room();
    if (!to) return;
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    window.Native.vibrate(8);
    (gif ? call('forward', { chat: s.chat, id: s.id, to: to.id, plain: true }) : call('sendSticker', args(s, { chat: to.id }))).then(function () { K.reload(to.id); }, K.fail);
  }
  // Di mode Kelola, ketukan mengeluarkan stiker dari bagian yang sedang dibuka.
  function drop(s, b) {
    b.classList.add('gone');
    var done = tab === 'fav' ? call('favSticker', args(s, { on: false })) : tab === 'recent' ? call('dropSticker', { id: s.sum }) : call('removeFile', { chat: s.chat, id: s.id });
    done.then(again, function (e) { b.classList.remove('gone'); K.fail(e); });
  }
  function options(s) {
    if (gif) return;
    K.sheet(function (box) {
      K.item(box, s.fav ? 'star' : 'starf', s.fav ? 'Hapus dari favorit' : 'Tambah ke favorit', function () { K.closeSheet(); call('favSticker', args(s, { on: !s.fav })).then(function () { K.toast(s.fav ? 'Dihapus dari favorit' : 'Masuk favorit'); again(); }, K.fail); });
      if (s.sound) K.item(box, 'wave', 'Dengarkan suaranya', function () { K.closeSheet(); play(args(s)); });
      if (tab === 'recent' && !$('stickFind').value) K.item(box, 'trash', 'Hapus dari terakhir dipakai', function () { K.closeSheet(); call('dropSticker', { id: s.sum }).then(again, K.fail); });
    });
  }
  function play(a) {
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    call('stickerSound', a).then(function (r) {
      if (sound) sound.pause();
      sound = new Audio(A.mediaBase() + r.file);
      sound.play().catch(function () { K.toast('Suaranya tidak bisa diputar'); });
    }, K.fail);
  }

  // Foto dijadikan stiker 512 kali 512, bentuk aslinya dipertahankan dan sisanya tembus pandang.
  function make() {
    function use(f) {
      if (!/^image\//.test(f.mime)) return K.toast('Pilih foto, bukan video');
      var i = new Image();
      i.onerror = function () { K.toast('Fotonya tidak bisa dibuka'); };
      i.onload = function () {
        var c = document.createElement('canvas'), k = Math.min(512 / i.naturalWidth, 512 / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
        c.width = c.height = 512;
        c.getContext('2d').drawImage(i, (512 - w) / 2, (512 - h) / 2, w, h);
        c.toBlob(function (b) {
          if (!b || b.type !== 'image/webp') return K.toast('HP ini belum bisa membuat stiker');
          K.upload(b, 'image/webp').then(function (o) { return call('makeSticker', { file: o.file }); }).then(function () { tab = 'fav'; gif = false; K.toast('Stiker masuk favorit'); again(); }, K.fail);
        }, 'image/webp', .88);
      };
      i.src = A.attachBase() + f.file;
    }
    window.Galeri.open('stiker', {
      one: function (it) { if (it.video) K.toast('Pilih foto, bukan video'); else K.takeItem(it, false).then(use, K.fail); },
      system: function () { K.attachTo(function (err, f) { if (err) K.toast(err); else use(f); }); A.pickGallery(); }
    });
  }

  TABS.forEach(function (t) {
    var b = el('button');
    b.setAttribute('aria-label', t[2]);
    b.appendChild(icon(t[1]));
    if (t[1] === 'starf') b.firstChild.classList.add('full');
    b.onclick = function () { tab = t[0]; draw(); $('stickGrid').scrollTop = 0; Gerak.play($('stickGrid'), [{ opacity: .2 }, { opacity: 1 }], 180); };
    $('stickTabs').appendChild(b);
  });
  var plus = el('button', 'plus');
  plus.setAttribute('aria-label', 'Buat stiker dari foto');
  plus.appendChild(icon('stack'));
  plus.onclick = make;
  $('stickTabs').appendChild(plus);
  K.put('stickLook', 'find'); K.put('stickOnly', 'sticker');
  $('stickLook').onclick = function () { var s = $('stickSeek'); s.hidden = !s.hidden; if (s.hidden) { $('stickFind').value = ''; draw(); } else $('stickFind').focus(); };
  $('stickFind').oninput = draw;
  $('stickGif').onclick = function () { gif = true; manage = false; draw(); };
  $('stickOnly').onclick = function () { gif = false; draw(); };
  $('stickManage').onclick = function () { manage = !manage; draw(); };
  // Pegangannya ditarik ke bawah untuk menutup.
  var from = 0;
  $('stickGrip').addEventListener('pointerdown', function (e) { from = e.clientY; try { this.setPointerCapture(e.pointerId); } catch (x) { /* tidak apa */ } });
  $('stickGrip').addEventListener('pointerup', function (e) { if (e.clientY - from > 24 || Math.abs(e.clientY - from) < 6) close(); });

  window.Stiker = { toggle: function () { if (on) { close(); $('chatText').focus(); } else open(); }, close: close, play: play, on: function () { return on; } };
})();
