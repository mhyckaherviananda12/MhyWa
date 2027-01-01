// Lembar Obrolan baru, grup baru, komunitas baru, kirim kontak, dan status tulisan. Lembar lain dititipkan lewat form().
(function () {
  'use strict';
  var A = window.Android, Chat = window.ChatView, K = Chat.kit, Gerak = window.Gerak;
  var $ = function (id) { return document.getElementById(id); }, el = K.el, icon = K.icon, call = K.call;
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
  var mode = '', first = 'chat', people = [], often = [], me = '', picked = [], moving = null, spots = {}, asked = 0, FORMS = {};

  /* ---------- Membuka dan menutup ---------- */

  // Tombol plus di tab Komunitas langsung membuka Komunitas baru.
  function open(to) {
    if (mode) return;
    var turn = ++asked;
    mode = first = to || 'chat'; picked = [];
    if (FORMS[mode]) FORMS[mode].begin();
    $('freshFind').value = '';
    // Daftarnya disiapkan dulu sebentar, supaya lembarnya naik dengan isi yang sudah lengkap.
    var there = first !== 'chat' && first !== 'share', got = there ? Promise.resolve() : call('contacts').then(function (r) { people = r.people; often = r.often || []; me = r.me || ''; there = true; }, K.fail);
    Promise.race([got, new Promise(function (ok) { setTimeout(ok, 170); })]).then(function () {
      if (mode !== first || turn !== asked) return;
      if (moving) moving.stop(); // penutupan sebelumnya diselesaikan dulu, karena ikut mengosongkan daftarnya
      draw();
      $('fresh').hidden = false;
      Chat.covered();
      $('freshDim').style.opacity = '';
      Gerak.play($('freshDim'), [{ opacity: 0 }, { opacity: 1 }], 300);
      moving = Gerak.play($('freshLeaf'), [{ transform: 'translateY(100%)' }, { transform: 'none' }], 420, { heavy: true, done: function () { moving = null; if (!there) got.then(function () { if (mode === 'chat' || mode === 'share') draw(); }); } });
    });
  }
  function close(then) {
    if (!mode) return;
    if (FORMS[mode] && FORMS[mode].end) FORMS[mode].end();
    mode = ''; asked++;
    if ($('fresh').contains(document.activeElement)) document.activeElement.blur();
    $('freshFind').blur();
    if (moving) moving.stop();
    Gerak.play($('freshDim'), [{ opacity: 1 }, { opacity: 0 }], 260);
    moving = Gerak.play($('freshLeaf'), [{ transform: 'none' }, { transform: 'translateY(100%)' }], 300, { heavy: true, ease: 'cubic-bezier(.4, 0, .8, .6)', done: function () {
      moving = null;
      $('fresh').hidden = true;
      $('freshList').textContent = '';
      Chat.covered();
      if (then) then();
    } });
  }
  function go(to) {
    var back = to === 'chat' || to === 'group' && mode === 'name';
    mode = to;
    $('freshFind').value = '';
    draw();
    $('freshList').scrollTop = 0;
    Gerak.play($('freshList'), [{ opacity: 0, transform: 'translateX(' + (back ? -40 : 40) + 'px)' }, { opacity: 1, transform: 'none' }], 300);
  }

  /* ---------- Isi lembar ---------- */

  var TITLES = { chat: 'Obrolan baru', group: 'Tambah anggota', name: 'Grup baru', com: 'Komunitas baru', share: 'Kirim kontak' };

  function row(c, sub, pick) {
    var b = el('button', 'wa-pal' + (pick && isPicked(c) ? ' on' : '')), t = el('span', 'wa-name');
    b.appendChild(K.face(c.id === me ? 'aku' : c.id, c.name, c.group));
    t.appendChild(el('strong', '', c.name));
    if (sub) t.appendChild(el('small', '', sub));
    b.appendChild(t);
    if (pick) b.appendChild(el('i', 'wa-tick'));
    b.onclick = function () {
      if (!pick) return choose(c);
      if (isPicked(c)) picked = picked.filter(function (p) { return p.id !== c.id; }); else picked.push(c);
      document.querySelectorAll('#freshList .wa-pal').forEach(function (o) { if (o.dataset.id === c.id) o.classList.toggle('on', isPicked(c)); });
      drawTop();
    };
    b.dataset.id = c.id;
    return b;
  }
  function isPicked(c) { return picked.some(function (p) { return p.id === c.id; }); }
  // Kartunya disediakan dulu setinggi isinya, barisnya baru dibuat saat hampir terlihat. Ratusan kontak jadi tetap ringan.
  var ROW = 60, near = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) fill(e.target); });
  }, { root: $('freshList'), rootMargin: '700px' });
  function fill(s) {
    near.unobserve(s);
    if (!s.rows) return;
    s.rows.forEach(function (r) { s.lastChild.appendChild(r()); });
    s.rows = null;
    s.lastChild.style.height = '';
  }
  function card(title, rows, now) {
    var s = el('section'), box = el('div', 'card');
    if (title) s.appendChild(el('h4', '', title));
    box.style.height = rows.length * ROW + 'px';
    s.appendChild(box);
    s.rows = rows;
    if (now) fill(s); else near.observe(s);
    return s;
  }
  function rowsOf(list, sub, pick) { return list.map(function (c) { return function () { return row(c, typeof sub === 'function' ? sub(c) : sub, pick); }; }); }
  function act(name, title, sub, run) { return function () { return action(name, title, sub, run); }; }
  function action(name, title, sub, run) {
    var b = el('button', 'wa-pal act-row'), t = el('span', 'wa-name');
    b.appendChild(icon(name));
    t.appendChild(el('strong', '', title));
    if (sub) t.appendChild(el('small', '', sub));
    b.appendChild(t);
    b.onclick = run;
    return b;
  }
  function letter(name) { var c = name.trim().charAt(0).toUpperCase().normalize('NFD').charAt(0); return ABC.indexOf(c) >= 0 ? c : '#'; }

  function drawTop() {
    var f = FORMS[mode];
    $('freshTitle').textContent = f ? f.title : TITLES[mode];
    K.put('freshBack', f || mode === 'share' ? 'close' : 'back');
    $('freshBack').hidden = mode === 'chat';
    $('freshNext').hidden = mode === 'chat' || !!f && f.bare;
    $('freshOff').hidden = mode !== 'chat';
    $('freshNext').textContent = mode === 'group' ? 'Lanjut' : f || mode === 'share' ? 'Kirim' : 'Buat';
    $('freshNext').disabled = f ? busy || !f.bare && !f.ready() : mode === 'group' || mode === 'share' ? busy || !picked.length : !$('freshName') || !$('freshName').value.trim();
    $('freshSeek').hidden = mode === 'name' || mode === 'com' || !!f;
    var bar = $('freshPicked');
    bar.hidden = mode !== 'group' && mode !== 'share' || !picked.length;
    bar.textContent = '';
    picked.forEach(function (c) {
      var b = el('button'), cross = el('i');
      b.setAttribute('aria-label', 'Keluarkan ' + c.name);
      b.appendChild(K.face(c.id, c.name, false));
      cross.appendChild(icon('close'));
      b.appendChild(cross);
      b.appendChild(el('small', '', c.name.split(' ')[0]));
      b.onclick = function () { picked = picked.filter(function (p) { return p.id !== c.id; }); draw(); };
      bar.appendChild(b);
    });
  }

  function draw() {
    var box = $('freshList'), q = $('freshFind').value.trim().toLowerCase(), pick = mode === 'group' || mode === 'share', frag = document.createDocumentFragment();
    drawTop();
    spots = {};
    box.textContent = '';
    $('freshIndex').hidden = !!q || mode !== 'chat' && !pick;
    if (FORMS[mode]) { FORMS[mode].draw(box); drawTop(); return; }
    if (mode === 'name' || mode === 'com') { drawName(box); drawTop(); return; }
    var alone = people.filter(function (c) { return !c.group && c.id !== me; });
    if (q) {
      var found = alone.concat(pick ? [] : people.filter(function (c) { return c.group; })).filter(function (c) { return K.matches(c, q); }).slice(0, 120);
      if (found.length) frag.appendChild(card('', rowsOf(found, function (c) { return c.group ? 'Grup' : ''; }, pick), true));
      else if (q.replace(/\D/g, '').length > 7 && !/[a-z]/.test(q)) {
        var n = q.replace(/[^\d+]/g, '').replace(/^0/, '+62').replace(/^(?!\+)/, '+');
        frag.appendChild(card('Nomor yang belum disimpan', [act('chat', n, 'Ketuk untuk mengecek lalu membuka chatnya', function () { dial(q, this); })], true));
      } else frag.appendChild(K.empty('Tidak ditemukan', 'Coba nama lain, atau tulis nomornya lengkap.'));
      box.appendChild(frag);
      return;
    }
    if (!pick) frag.appendChild(card('', [act('pair', 'Grup baru', '', function () { go('group'); }), act('team', 'Komunitas baru', 'Kumpulkan grup berdasarkan topik', function () { go('com'); })], true));
    var top = often.map(function (id) { return people.filter(function (c) { return c.id === id; })[0]; }).filter(function (c) { return c && c.id !== me && !(pick && c.group); });
    if (top.length) frag.appendChild(card('Sering dihubungi', rowsOf(top, '', pick), true));
    if ((!pick || mode === 'share') && me) frag.appendChild(card('Kontak di WhatsApp', rowsOf([{ id: me, name: (K.myName() || 'Nomor saya') + ' (Anda)' }], pick ? 'Nomormu sendiri' : 'Catatan saya', pick), true));
    var by = {};
    alone.forEach(function (c) { var l = letter(c.name); (by[l] = by[l] || []).push(c); });
    ABC.forEach(function (l) {
      if (!by[l]) return;
      spots[l] = card(l, rowsOf(by[l], '', pick));
      frag.appendChild(spots[l]);
    });
    if (!alone.length) frag.appendChild(K.empty('Belum ada kontak', 'Kontak datang dari WhatsApp di HP utama sesudah ditautkan.'));
    box.appendChild(frag);
  }

  function drawName(box) {
    var i = el('input'), c = el('div', 'card name-row'), group = mode === 'name';
    i.id = 'freshName'; i.maxLength = 100; i.type = 'text'; i.autocomplete = 'off';
    i.placeholder = group ? 'Nama grup' : 'Nama komunitas';
    i.oninput = drawTop;
    c.appendChild(i);
    box.appendChild(c);
    box.appendChild(el('p', 'fact', group ? picked.length + ' anggota akan langsung ditambahkan.' : 'Grup pengumumannya dibuat otomatis. Grup lain bisa dimasukkan lewat WhatsApp di HP utama.'));
    if (group) box.appendChild(card('Anggota', picked.map(function (p) { return function () { var b = row(p, ''); b.disabled = true; return b; }; }), true));
    setTimeout(function () { if (i.isConnected) i.focus(); }, moving || $('fresh').hidden ? 480 : 320);
  }

  var busy = false;
  // Yang dikirim dari lembar ini menutup lembarnya sesudah berhasil, kalau gagal isinya tetap ada.
  function deliver(run) {
    busy = true; drawTop();
    run.then(function () { busy = false; }, function (e) { busy = false; if (mode) drawTop(); K.fail(e); });
  }
  function share() {
    var to = K.room();
    if (!to) return close();
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    deliver(call('sendContacts', { chat: to.id, members: picked.map(function (p) { return p.id; }), name: K.myName() }).then(function () { close(); K.reload(to.id, true); }));
  }
  function choose(c) {
    close();
    K.enter(K.chat(c.id) || { id: c.id, name: c.id === me ? 'Anda (pesan ke diri sendiri)' : c.name, group: c.group });
  }
  function dial(q, b) {
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    b.disabled = true;
    call('lookup', { text: q }).then(function (c) { b.disabled = false; if (mode) choose(c); }, function (e) { b.disabled = false; K.fail(e); });
  }
  function create() {
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    var name = $('freshName').value.trim(), parent = mode === 'com', b = $('freshNext');
    b.disabled = true;
    b.textContent = 'Membuat';
    call('createGroup', { name: name, parent: parent, members: parent ? [] : picked.map(function (p) { return p.id; }) }).then(function (g) {
      K.toast(parent ? 'Komunitas dibuat' : 'Grup dibuat');
      if (parent) { close(); Chat.go('com'); } else { close(); K.enter(g); }
    }, function (e) { drawTop(); K.fail(e); });
  }

  /* ---------- Huruf di samping ---------- */

  ABC.forEach(function (l) { $('freshIndex').appendChild(el('span', '', l)); });
  var lastLetter = '';
  function slide(e) {
    var r = this.getBoundingClientRect(), i = Math.max(0, Math.min(ABC.length - 1, Math.floor((e.clientY - r.top) / r.height * ABC.length)));
    if (ABC[i] === lastLetter) return;
    lastLetter = ABC[i];
    while (i < ABC.length && !spots[ABC[i]]) i++;
    if (i === ABC.length) for (i = ABC.length - 1; i >= 0 && !spots[ABC[i]]; i--) { /* mundur ke huruf terakhir yang ada */ }
    if (i < 0) return;
    $('freshList').scrollTop = spots[ABC[i]].offsetTop - 4;
    window.Native.vibrate(5);
  }
  $('freshIndex').addEventListener('pointerdown', function (e) { lastLetter = ''; try { this.setPointerCapture(e.pointerId); } catch (x) { /* tidak apa */ } slide.call(this, e); });
  $('freshIndex').addEventListener('pointermove', function (e) { if (e.buttons || e.pressure) slide.call(this, e); });

  $('freshFind').oninput = function () { draw(); $('freshList').scrollTop = 0; };
  $('freshOff').onclick = function () { close(); };
  $('freshDim').onclick = function () { close(); };
  $('freshBack').onclick = back;
  $('freshNext').onclick = function () { if (FORMS[mode]) deliver(FORMS[mode].send()); else if (mode === 'share') share(); else if (mode === 'group') go('name'); else create(); };
  K.put('freshOff', 'close'); K.put('freshBack', 'back');
  $('freshSeek').insertBefore(icon('find'), $('freshFind'));

  function back() {
    if (posting) { stopPost(); return true; }
    if (!mode) return false;
    if (mode === 'name') go('group'); else if (mode !== first) { picked = []; go('chat'); } else close();
    return true;
  }

  /* ---------- Status tulisan ---------- */

  var PAPER = [0x7A3E9D, 0x1F7A5C, 0xC2543D, 0x2B5C9E, 0xB8860B, 0x8E2F52, 0x23303F, 0x4E6B2F, 0xA23B72, 0x0F6E7A, 0x5B4B8A, 0x9C4A1A];
  var posting = false, color = 0, sinking = null;

  function paint() { $('post').style.backgroundColor = '#' + ('00000' + PAPER[color].toString(16)).slice(-6); }
  function fitPost() {
    var t = $('postText'), n = t.value.length;
    t.style.fontSize = (n < 60 ? 34 : n < 160 ? 27 : n < 360 ? 21 : 17) + 'px';
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
    $('postSend').disabled = !t.value.trim();
  }
  function post() {
    if (sinking) sinking.stop();
    posting = true;
    color = Math.floor(Math.random() * PAPER.length);
    $('postText').value = '';
    $('post').hidden = false;
    $('post').style.transformOrigin = Gerak.touch();
    paint(); fitPost(); Chat.covered();
    Gerak.play($('post'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, offset: .45 }, { opacity: 1, transform: 'none' }], 360, { heavy: true, done: function () { if (posting) $('postText').focus(); } });
  }
  function stopPost() {
    posting = false;
    $('postText').blur();
    sinking = Gerak.play($('post'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.72)' }], 240, { heavy: true, done: function () { sinking = null; $('post').hidden = true; Chat.covered(); } });
  }
  K.put('postOff', 'close'); K.put('postColor', 'palette'); K.put('postSend', 'send');
  $('postOff').onclick = stopPost;
  $('postColor').onclick = function () { color = (color + 1) % PAPER.length; paint(); };
  $('postText').oninput = fitPost;
  $('postSend').onclick = function () {
    if (!K.online()) return K.toast('Belum tersambung ke WhatsApp');
    var b = this;
    b.disabled = true;
    K.toast('Mengirim status');
    call('postStatus', { text: $('postText').value, bg: PAPER[color] }).then(function () { K.toast('Status terkirim'); stopPost(); K.refreshStatus(); }, function (e) { b.disabled = false; K.fail(e); });
  };

  window.Baru = {
    form: function (name, f) { FORMS[name] = f; }, fresh: function () { if (mode) drawTop(); }, close: function () { close(); },
    open: open, back: back, post: post, on: function () { return !!mode || posting; }
  };
})();
