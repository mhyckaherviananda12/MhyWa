// Alur pengguna di Chrome dengan jembatan Android tiruan.
// Isi chat contoh. Semua nama dan nomornya karangan.
const chatMock = window => {
  const now = Math.floor(Date.now() / 1000), E1 = '12036@g.us', SARI = '628222@s.whatsapp.net', RAKA = '628333@s.whatsapp.net';
  let version = 1, n = 0, penuh = true;
  const thumb = document.createElement('canvas'); thumb.width = 32; thumb.height = 24;
  const g = thumb.getContext('2d'); g.fillStyle = '#C96'; g.fillRect(0, 0, 32, 24); g.fillStyle = '#357'; g.fillRect(4, 10, 14, 12);
  const kecil = thumb.toDataURL('image/jpeg').split(',')[1];
  const m = (ago, o) => Object.assign({ n: ++n, id: 'M' + n, sender: SARI, who: 'Sari Dewi', at: now - ago * 60, kind: 'teks' }, o);
  const kamu = { mine: true, who: 'Anda', sender: '628111@s.whatsapp.net', state: 3 };
  const rooms = {
    [E1]: [
      m(1500, { text: 'Besok kumpul jam berapa ya?' }), m(1495, { sender: RAKA, who: 'Raka Pratama', text: 'Jam 9 aja di *lab mekatronika*, bawa laporan _yang kemarin_' }),
      m(40, { sender: RAKA, who: 'Raka Pratama', text: '@Sari Dewi @Anda ada yang paham relay?', tags: ['@Sari Dewi', '@Anda'] }),
      m(39, Object.assign({}, kamu, { state: 2, quote: 'M3', quoteWho: 'Raka Pratama', quoteText: '@Sari Dewi @Anda ada yang paham relay?', text: 'Relay itu sakelar yang digerakkan listrik. Arus kecil di kumparan menarik kontak, jadi bisa menyalakan beban besar seperti motor.\n\nContohnya `relay 5V` di Arduino. Baca https://id.wikipedia.org/wiki/Relai.', reacts: [{ e: '👍', who: 'Raka Pratama' }, { e: '🙏', who: 'Sari Dewi' }] })),
      m(30, { kind: 'foto', w: 1200, h: 900, size: 1450000, mime: 'image/jpeg', thumb: kecil, text: 'Rangkaiannya begini' }),
      m(29, Object.assign({}, kamu, { text: 'Rapi banget', quote: 'M5', quoteWho: 'Sari Dewi', quoteText: 'Foto, Rangkaiannya begini' })),
      m(28, Object.assign({}, kamu, { state: 2, kind: 'stiker', size: 48000, mime: 'image/webp' })),
      m(20, { kind: 'suara', secs: 14, size: 32000, mime: 'audio/ogg', wave: btoa(Array.from({ length: 64 }, (x, i) => String.fromCharCode(Math.round(Math.abs(Math.sin(i * .9) * Math.sin(i * .17 + .4)) * 92) + 4)).join('')) }), m(18, { fwd: true, kind: 'berkas', name: 'Laporan Praktikum RSM 4.pdf', size: 820000, mime: 'application/pdf' }),
      m(12, { text: '<img src=x onerror="window.__jebol=1"><b>halo</b>' }), m(11, { sender: RAKA, who: 'Raka Pratama', del: 1, text: 'Eh salah kirim, abaikan ya' }), m(10, { kind: 'sekali', name: 'Foto' }), m(9, { kind: 'lokasi', name: 'Fakultas Teknik UNY', text: 'https://maps.google.com/?q=-7.77,110.38' }),
      m(8, { kind: 'polling', text: 'Kumpul kapan\n• Senin\n• Selasa', poll: { people: 2, options: [{ name: 'Senin', n: 1, who: ['Sari Dewi'] }, { name: 'Selasa', n: 1, who: ['Raka Pratama'] }] } }), m(5, { text: 'Langkah pengerjaan. '.repeat(70) }), m(4, Object.assign({}, kamu, { kind: 'sekali', name: 'Foto' })), m(3, { kind: 'info', text: 'Raka Pratama jadi admin' }), m(2, Object.assign({}, kamu, { text: 'Oke, aku yang bawa alatnya', edited: true }))],
    [SARI]: [m(72, { kind: 'panggilan', text: 'Telepon suara' }), m(70, { text: 'Kak, tugasnya sudah?' }), m(66, Object.assign({}, kamu, { text: 'Sudah, tinggal dicetak' })), m(65, { text: '🔥🔥' }), m(64, { text: 'Jangan lupa ya' })],
    [RAKA]: [m(9000, Object.assign({}, kamu, { text: 'Makasih bro' }))],
    '555001@g.us': [m(200, { sender: RAKA, who: '~Raka', text: 'Jadwal UTS sudah keluar' })], '555002@g.us': [m(260, { text: 'Bahan praktikum' })], '555003@g.us': [m(9400, { text: 'Selamat datang' })],
    '628444@s.whatsapp.net': [m(20000, { sender: '628444@s.whatsapp.net', who: 'Toko Lama', text: 'Promo' })]
  };
  const LINGKUP = { '555001@g.us': 1, '555002@g.us': 1, '555003@g.us': 1 };
  const kabar = { '666000@g.us': [{ id: '666002@g.us', name: 'Desain poster', at: now - 7000 }] };
  const favorit = { [RAKA]: true };
  const LAMA = '12099@g.us';
  const names = { [E1]: 'Kelas Mekatronika E1', [SARI]: 'Sari Dewi', [RAKA]: 'Raka Pratama', [LAMA]: 'Alumni SMA', '555001@g.us': 'Mekatronika 24', '555002@g.us': 'Hanya materi', '555003@g.us': 'KOMUNITAS A', '628444@s.whatsapp.net': 'Toko Lama' }, unread = { [SARI]: 2, '555001@g.us': 3 };
  const tulisan = now2 => people.filter(p => p.mine)[0] || (people.push({ who: 'Anda', chat: 'aku', mine: true, at: now, fresh: 0, items: [] }), people[people.length - 1]);
  const koleksi = { recent: [], fav: [], chat: [], gif: [{ chat: E1, id: 'M5', file: 'logo.svg', sum: 'g1' }] };
  for (let i = 0; i < 17; i++) koleksi.fav.push({ sum: 'f' + i, own: true, fav: true, sound: i % 4 === 1, file: i === 9 ? '' : 'stiker' + i, find: i === 3 ? 'kucing 😺' : 'paket' });
  koleksi.chat.push({ sum: 'c1', chat: E1, id: 'M7', file: 'stiker3', own: true, find: '' });
  const people = [{ who: 'Sari Dewi', chat: SARI, at: now - 3000, fresh: 2, items: [
    m(55, { kind: 'teks', text: 'Akhirnya libur juga', bg: 0xFF7A3E9D }), m(50, { kind: 'foto', w: 900, h: 1600, size: 900000, thumb: kecil, text: 'Pantai pagi ini' })] },
    { who: 'Raka Pratama', chat: RAKA, at: now - 9000, fresh: 0, items: [m(150, { sender: RAKA, who: 'Raka Pratama', kind: 'foto', w: 1200, h: 900, size: 700000, thumb: kecil, seen: true }), m(140, { sender: RAKA, who: 'Raka Pratama', text: 'Salah unggah, maaf', bg: 0xFF2E5E4E, seen: true, del: 1 })] }];
  let semat = { [E1]: true }, tempel = [{ id: 'M2', who: 'Raka Pratama', text: 'Jam 9 aja di lab mekatronika, bawa laporan yang kemarin', until: now + 9e4 }, { id: 'M9', who: 'Sari Dewi', text: 'Laporan Praktikum RSM 4.pdf', until: now + 9e4 }];
  const label = { foto: 'Foto', stiker: 'Stiker', suara: 'Pesan suara', berkas: 'Berkas' };
  const done = (id, err, out) => setTimeout(() => window.onChatCall(id, err, JSON.stringify(out === undefined ? null : out)), 60);
  const find = a => (a.chat === 'status' ? people.flatMap(p => p.items) : rooms[a.chat]).find(x => x.id === a.id);
  const muka = {}, SENYUM = { [SARI]: '#D98E73', [E1]: '#5E8FB0', aku: '#7C6BB0' };
  const lukis = warna => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = warna; x.fillRect(0, 0, 96, 96); x.fillStyle = '#F3E2D0'; x.beginPath(); x.arc(48, 40, 18, 0, 7); x.arc(48, 96, 34, 0, 7); x.fill(); return c.toDataURL(); };
  if (JSON.parse(localStorage.getItem('__info') || '{}').paired) muka.aku = lukis(SENYUM.aku); // sudah tersimpan dari pemakaian sebelumnya
  const jawab = {
    face: a => { muka[a.chat] = SENYUM[a.chat] ? lukis(SENYUM[a.chat]) : ''; return { file: muka[a.chat] }; },
    photo: a => { if (!SENYUM[a.chat]) throw new Error('Tidak ada foto profil, atau disembunyikan pemiliknya.'); return { file: 'logo.svg' }; },
    list: () => ({ version, status: people[0].fresh, faces: Object.assign({}, muka), communities: { '555000@g.us': 'KOMUNITAS A', '666000@g.us': 'PANITIA ACARA' }, links: JSON.parse(JSON.stringify(kabar)), chats: Object.keys(rooms).map(id => {
      const l = rooms[id][rooms[id].length - 1];
      return { id, name: names[id], group: id.endsWith('g.us'), at: l.at, unread: unread[id] || 0, pinned: !!semat[id], fav: !!favorit[id], archived: id === '628444@s.whatsapp.net', parent: LINGKUP[id] ? '555000@g.us' : '', news: id === '555003@g.us', last: l.text || label[l.kind] || '', kind: l.kind, who: l.who, mine: l.mine, state: l.state };
    }).sort((a, b) => b.pinned - a.pinned || b.at - a.at).concat(rooms[LAMA] ? [] : [{ id: LAMA, name: names[LAMA], group: true, at: 0, last: '' }]) }),
    seeCommunity: a => { delete kabar[a.chat]; version++; return true; }, otherGroups: a => ({ groups: a.chat === '555000@g.us' ? [{ id: '555009@g.us', name: 'Futsal Mekatronika', group: true }] : [{ id: '666002@g.us', name: 'Desain poster', group: true }] }),
    messages: a => a.version === version ? { same: true, version } : { version, msgs: rooms[a.chat] || [], more: false, pins: a.chat === E1 ? tempel : [] },
    statuses: () => ({ people }), contacts: () => ({ often: [RAKA, SARI], me: '628111@s.whatsapp.net', people: Object.keys(names).map(id => ({ id, name: names[id], group: id.endsWith('g.us'), last: '' })).concat(window.__banyak || []).concat([{ id: '628111@s.whatsapp.net', name: 'Akun Contoh' }]) }),
    lookup: a => { if (a.text.includes('0000')) throw new Error('Nomor ini tidak terdaftar di WhatsApp.'); names['628999@s.whatsapp.net'] = '+62 899-9'; return { id: '628999@s.whatsapp.net', name: '+62 899-9' }; },
    createGroup: a => { const id = (++n) + '77@g.us'; if (a.parent) return { id, name: a.name, group: true }; names[id] = a.name; rooms[id] = [m(0, { kind: 'info', text: 'Grup dibuat' })]; version++; return { id, name: a.name, group: true }; },
    postStatus: a => { tulisan().items.push(m(0, Object.assign({}, kamu, { text: a.text, bg: 0xFF000000 + a.bg }))); version++; return {}; },
    open: a => { if (unread[a.chat]) { unread[a.chat] = 0; version++; } return true; },
    seen: a => { const x = find(a); if (x && !x.seen) { x.seen = true; people[0].fresh--; version++; } return true; },
    send: a => { if (a.text === 'gagal') throw new Error('Pesannya gagal terkirim.'); (rooms[a.chat] = rooms[a.chat] || []).push(m(0, Object.assign({}, kamu, { state: 1, text: a.text, quote: a.quote, quoteWho: a.quote ? 'Sari Dewi' : '', quoteText: a.quote ? 'kutipan' : '' }))); version++; return { id: 'M' + n }; },
    sendFile: a => { if (a.chat === 'status') { tulisan().items.push(m(0, Object.assign({}, kamu, { kind: /^video/.test(a.mime) ? 'video' : 'foto', w: 90, h: 160, thumb: kecil, text: a.text }))); version++; return {}; } rooms[a.chat] = rooms[a.chat] || []; rooms[a.chat].push(m(0, Object.assign({}, kamu, /^IMG/.test(a.name) ? { kind: 'foto', file: 'f' + a.name.replace(/\D/g, ''), w: 90, h: 90, text: a.text } : { kind: 'berkas', name: a.name, size: 5000, text: a.text }))); version++; return {}; },
    download: a => { const x = find(a); x.file = x.kind === 'berkas' ? 'a.pdf' : 'logo.svg'; version++; return { file: x.file }; },
    removeFile: a => { delete find(a).file; version++; return true; },
    react: a => { find(a).reacts = a.emoji ? [{ e: a.emoji, who: 'Anda' }] : []; version++; return true; },
    revoke: a => { if (a.chat === 'status') { const t = tulisan(); t.items = t.items.filter(x => x.id !== a.id); if (!t.items.length) people.splice(people.indexOf(t), 1); version++; return true; } find(a).del = 1; version++; return true; }, older: a => { if (!rooms[a.chat]) setTimeout(() => { rooms[a.chat] = [m(9100, { text: 'Reuni bulan depan ya' }), m(9090, { sender: RAKA, who: 'Raka Pratama', text: 'Gas' })]; version++; }, 500); return true; },
    starred: () => ({ starred: Object.keys(rooms).flatMap(id => rooms[id].filter(x => x.star).map(x => ({ chat: id, name: names[id], group: id.endsWith('g.us'), msg: Object.assign({}, x) }))) }),
    pin: a => { semat[a.chat] = a.on; version++; return true; },
    pinMessage: a => { tempel = tempel.filter(p => p.id !== a.id); if (a.on) tempel.unshift({ id: a.id, who: find(a).who, mine: find(a).mine, text: find(a).text, until: now + a.secs }); version++; return true; },
    star: a => { find(a).star = a.on; version++; return true; }, fav: a => { favorit[a.chat] = a.on; version++; return true; }, refill: () => ({ busy: false }),
    myQr: () => ({ image: 'logo.svg' }),
    calls: () => ({ calls: [{ id: 'T1', chat: SARI, name: 'Sari Dewi', at: now - 4300, text: 'Telepon suara', note: 'Tak terjawab' }, { id: 'T2', chat: RAKA, name: 'Raka Pratama', at: now - 90000, text: 'Telepon video', mine: true }] }),
    stickers: () => JSON.parse(JSON.stringify(koleksi)),
    stickerFile: a => ({ file: 'stiker' + a.id.slice(1) }), stickerSound: () => ({ file: 'logo.svg' }),
    sendSticker: a => { const s = koleksi.fav.concat(koleksi.chat).find(x => x.sum === a.id); koleksi.recent = [s].concat(koleksi.recent.filter(x => x !== s)); rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'stiker', file: 'logo.svg', mime: 'image/webp', secs: s.sound ? 2 : 0 }))); version++; return { id: 'M' + n }; },
    favSticker: a => { const s = koleksi.fav.concat(koleksi.recent, koleksi.chat).find(x => x.sum === a.id); koleksi.fav = koleksi.fav.filter(x => x !== s); s.fav = a.on; if (a.on) koleksi.fav.unshift(s); return true; },
    dropSticker: a => { koleksi.recent = koleksi.recent.filter(x => x.sum !== a.id); return true; }, makeSticker: () => { koleksi.fav.unshift({ sum: 'b1', own: true, fav: true, file: 'stiker5', find: '' }); return { sum: 'b1' }; },
    readAll: () => { Object.keys(unread).forEach(k => { unread[k] = 0; }); version++; return true; },
    about: a => ({ members: a.chat === E1 ? 'Raka Pratama, Sari Dewi, +62 811-0000-0000, Anda' : 'Sari Dewi, Anda', size: 4 }),
    forward: a => { rooms[a.to] = rooms[a.to] || []; rooms[a.to].push(m(0, Object.assign({}, kamu, { state: 1, fwd: !a.plain, kind: 'stiker', file: 'logo.svg', mime: 'image/webp' }))); version++; return { id: 'M' + n }; },
    sendPlace: a => { rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'lokasi', name: [a.name, a.text].filter(Boolean).join('\n'), text: 'https://maps.google.com/?q=' + a.lat + ',' + a.lon }))); version++; return { id: 'M' + n }; },
    sendContacts: a => { rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'kontak', text: a.members.map(id => (names[id] || a.name) + '\n+' + id.split('@')[0]).join('\n') }))); version++; return { id: 'M' + n }; },
    sendPoll: a => { if (a.text === 'gagal') throw new Error('Pesannya gagal terkirim.'); const o = a.options.filter(Boolean); rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'polling', text: a.text + '\n' + o.map(x => '• ' + x).join('\n'), poll: { many: a.on, people: 0, options: o.map(name => ({ name })) } }))); version++; return { id: 'M' + n }; },
    vote: a => { const p = find(a).poll, had = p.options.some(o => o.mine); p.options.forEach(o => { const now = a.options.includes(o.name); o.who = (o.who || []).filter(w => w !== 'Anda').concat(now ? ['Anda'] : []); o.n = o.who.length; o.mine = now; }); p.people += (a.options.length ? 1 : 0) - (had ? 1 : 0); version++; return true; },
    sendEvent: a => { rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'acara', text: a.name, event: { about: a.text, place: a.place, start: a.start, end: a.end } }))); version++; return { id: 'M' + n }; },
    sendVoice: a => { rooms[a.chat].push(m(0, Object.assign({}, kamu, { state: 1, kind: 'suara', secs: 3, file: 'logo.svg' }))); version++; return { id: 'M' + n }; },
    usage: () => ({ media: penuh ? 3400000 : 0, files: penuh ? 4 : 0, text: 220000, messages: n }), clearMedia: () => { penuh = false; version++; return jawab.usage(); }, wipe: () => { Object.keys(rooms).forEach(k => delete rooms[k]); version++; return {}; }
  };
  Object.assign(window.Android, {
    chatVersion: () => version, mediaBase: () => '', attachBase: () => '', faceBase: () => '',
    chatCall: (id, method, args) => { window.__calls.push('chat ' + method + ' ' + args); try { done(id, '', jawab[method](JSON.parse(args))); } catch (e) { done(id, e.message); } },
    pickAttach: () => setTimeout(() => window.onAttach('', { file: 'logo.svg', name: 'foto.jpg', mime: 'image/jpeg', size: 240000 }), 80),
    stickerBase: () => '', galleryBase: () => '', lenses: () => JSON.stringify({ back: { n: 0, id: '0', w: 1440, h: 1080 }, front: { n: 1, id: '1', w: 1440, h: 1080 } }), edges: () => window.__tepi || '0,0,0,0',
    pickGallery: () => { window.__calls.push('galeri HP'); setTimeout(() => window.onAttach('', { file: 'logo.svg', name: 'IMG 1.jpg', mime: 'image/jpeg', size: 240000 }), 80); },
    recent: () => setTimeout(() => window.onRecent([1, 2, 3, 4, 5, 6].map(id => ({ id, video: id === 3 }))), 60),
    takeItem: (id, video, hd) => { window.__calls.push('pakai ' + id + video + hd); setTimeout(() => window.onItem('', { file: 'logo.svg', name: (video ? 'VID ' : 'IMG ') + id + (video ? '.mp4' : '.jpg'), mime: video ? 'video/mp4' : 'image/jpeg', size: 240000 }), 60); },
    gallery: (album, from) => { window.__calls.push('galeri ' + album + ' ' + from); const izin = window.__izin || 'semua', jumlah = album ? 12 : 130, items = []; if (izin !== 'belum') for (let i = from; i < Math.min(jumlah, from + 80); i++) items.push(i % 9 === 4 ? { id: String(900 - i), video: true, secs: 7 + i } : { id: String(900 - i) }); setTimeout(() => window.onGallery('', { access: izin, asked: !!window.__tanya, album, from, items, more: izin !== 'belum' && from + 80 < jumlah }), 40); },
    albums: () => setTimeout(() => window.onAlbums('', [{ id: '-77', name: 'Camera', n: 1284, cover: 'f900' }, { id: '55', name: 'Screenshots', n: 12, cover: 'v896' }]), 30),
    askGallery: () => { window.__calls.push('izin galeri'); window.__tanya = true; if (window.__beri) { window.__izin = window.__beri; setTimeout(() => window.onGalleryAccess(), 50); } },
    where: () => { window.__calls.push('cari lokasi'); setTimeout(() => window.__lokasi ? window.onPlace(window.__lokasi, null) : window.onPlace('', { lat: -7.7713, lon: 110.3775, acc: 12, address: 'Karangmalang, Caturtunggal, Sleman' }), 250); },
    findPlace: q => { window.__calls.push('cari tempat ' + q); setTimeout(() => window.onPlaces('', q === 'kosong' ? [] : [{ lat: -7.78, lon: 110.36, name: 'Tugu Jogja', address: 'Gowongan, Jetis, Yogyakarta' }]), 60); },
    fixPlace: v => window.__calls.push('atur lokasi ' + v),
    shot: (id, part, last, mime) => { window.__kiriman = (id ? window.__kiriman : 0) + atob(part).length; if (last) { window.__calls.push('hasil ' + mime + ' ' + (window.__kiriman > 2000)); setTimeout(() => window.onShot('', { file: 'logo.svg', name: /^video/.test(mime) ? 'Video kamera.mp4' : 'Foto kamera.jpg', mime, size: window.__kiriman }), 30); } return id || 'k1'; },
    takeVideo: () => { window.__calls.push('video HP'); setTimeout(() => window.onAttach('', { file: 'logo.svg', name: 'Video kamera.mp4', mime: 'video/mp4', size: 900000 }), 80); },
    takePhoto: () => { window.__calls.push('kamera'); setTimeout(() => window.onAttach('', { file: 'logo.svg', name: 'Foto kamera.jpg', mime: 'image/jpeg', size: 310000 }), 80); },
    startRecord: () => setTimeout(() => window.onRecord('mulai'), 40),
    stopRecord: keep => { window.__calls.push('rekam ' + keep); setTimeout(() => window.onRecord(keep ? 'selesai' : 'batal', 'rekaman', 3.2), 40); },
    openMedia: (f, name) => window.__calls.push('buka ' + name), saveMedia: (f, name) => window.__calls.push('simpan ' + name), keepMedia: (f, name) => window.__calls.push('galeri ' + name), openUrl: u => window.__calls.push('tautan ' + u)
  });
  window.__hapusStatus = () => { people[0].items[1].del = 1; version++; };
  window.__versi = () => { version++; };
  window.__masuk = (chat, text) => { rooms[chat].push(m(0, { text })); if (chat !== E1) unread[chat] = (unread[chat] || 0) + 1; version++; };
};
// Kamera tiruan dari kanvas, karena Chrome uji tidak punya kamera.
const kamera = () => {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1280; c.height = 720;
  let t = 0;
  const gambar = () => {
    const g = x.createLinearGradient(0, 0, 1280, 720); g.addColorStop(0, '#8A5A38'); g.addColorStop(1, '#3E6B74'); x.fillStyle = g; x.fillRect(0, 0, 1280, 960);
    x.fillStyle = '#E9C9A0'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(160 * i + (t % 40), 200 + 120 * (i % 3), 70, 34, i, 0, 7); x.fill(); }
    if (!window.__diam) t++;
  };
  window.__kamera = [];
  // Lensa 0 utama, 1 depan, 2 lensa lebar. __ngawur meniru Android yang memberi lensa lebar, kecuali diminta 1920 kali 1080.
  // __angkatan mengganti kode lensanya, __tanpanama mengosongkan nama di daftarnya.
  const kode = n => 'lensa' + n + '-' + (window.__angkatan || 0), nama = n => 'camera2 ' + n + ', facing ' + (n === 1 ? 'front' : 'back');
  const ambil = o => { const v = o.video, L = v.width.ideal, T = v.height.ideal; let n = v.deviceId ? [0, 1, 2].find(n => kode(n) === v.deviceId.exact) : v.facingMode.ideal === 'user' ? 1 : window.__ngawur && !(L === 1920 && T === 1080) ? 2 : 0; window.__calls.push('kamera ' + (v.deviceId ? v.deviceId.exact : JSON.stringify(v.facingMode)) + ' suara ' + !!o.audio + ' ' + L + 'x' + T); if (window.__tolak) return Promise.reject(new DOMException('ditolak', 'NotAllowedError')); if (n === undefined) return Promise.reject(new DOMException('tidak ada', 'OverconstrainedError')); if (o.audio && window.__bisu) return Promise.reject(new DOMException('Requested device not found', 'NotFoundError')); c.height = L * 3 === T * 4 && !window.__lebar ? 960 : 720; gambar(); const s = c.captureStream(20), lensa = s.getVideoTracks()[0]; Object.defineProperty(lensa, 'label', { value: nama(n) }); lensa.getSettings = () => ({ deviceId: kode(n) }); const i = setInterval(() => { gambar(); if (s.getTracks()[0].readyState === 'ended') clearInterval(i); }, 50); window.__kamera.push(s); return Promise.resolve(s); };
  // __lambat menahan kameranya, supaya layar sebelum gambarnya siap bisa dilihat.
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: o => window.__lambat ? new Promise(r => setTimeout(r, window.__lambat)).then(() => ambil(o)) : ambil(o), enumerateDevices: () => Promise.resolve([0, 1, 2].map(n => ({ kind: 'videoinput', deviceId: window.__tanpanama ? '' : kode(n), label: window.__tanpanama ? '' : nama(n) }))) } });
  // __perekam berisi berapa jenis perekam yang gagal dulu sebelum ada yang jalan.
  const Perekam = window.MediaRecorder;
  window.MediaRecorder = class extends Perekam { static isTypeSupported(t) { return Perekam.isTypeSupported(/mp4/.test(t) ? 'video/mp4' : t); } constructor(s, o) { window.__calls.push('perekam ' + o.mimeType); if (window.__perekam > 0) { window.__perekam--; throw new DOMException('tidak sanggup', 'NotSupportedError'); } super(s, Object.assign({}, o, { mimeType: 'video/mp4' })); } };
  // Foto penuh dari sensor 4 banding 3. Kalau siarannya cuma 16 banding 9 (__lebar), atas dan bawah fotonya merah supaya ketahuan kalau salah potong.
  window.ImageCapture = class {
    getPhotoCapabilities() { return Promise.resolve({ imageWidth: { min: 320, max: 4000, step: 1 }, imageHeight: { min: 240, max: 3000, step: 1 } }); }
    takePhoto(s) {
      window.__calls.push('jepret ' + s.imageWidth + 'x' + s.imageHeight);
      if (window.__jepret === 'gagal') return Promise.reject(new DOMException('gagal', 'UnknownError'));
      const p = document.createElement('canvas'), y = p.getContext('2d'); p.width = window.__jepret === 'miring' ? 3000 : 4000; p.height = window.__jepret === 'miring' ? 4000 : 3000;
      y.fillStyle = '#F00'; y.fillRect(0, 0, 4000, 4000); y.drawImage(c, 0, c.height === 960 ? 0 : 375, 4000, c.height === 960 ? 3000 : 2250);
      if (window.__jepret === 'hitam') { y.fillStyle = '#000'; y.fillRect(0, 0, 4000, 4000); }
      return Promise.resolve(new Blob([Uint8Array.from(atob(p.toDataURL('image/jpeg', .9).split(',')[1]), k => k.charCodeAt(0))], { type: 'image/jpeg' }));
    }
  };
};
const mock = () => {
  const s = { running: false, paired: false, connected: false, number: '', problem: '', logs: [], qr: '', qrState: '' };
  // Gambar kotak-kotak sebagai pengganti QR
  const kotak = () => {
    let r = '';
    for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) if ((x * 7 + y * 13 + x * y) % 3 === 0) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 27 27">${r}</svg>`);
  };
  const info = Object.assign({ enabled: false, paired: false, battery: false, samsung: true }, JSON.parse(localStorage.getItem('__info') || '{}'));
  window.__simpan = o => { Object.assign(info, o); localStorage.setItem('__info', JSON.stringify(info)); };
  let cfg = localStorage.getItem('cfg') || '{}';
  window.__calls = [];
  const nyala = () => { info.enabled = s.running = true; s.logs = ['01/01 05.00  Belum tertaut ke WhatsApp']; };
  window.Android = {
    version: () => '1.0', toast: m => window.__calls.push('toast ' + m), copyText: t => window.__calls.push('copy ' + t), vibrate: () => {},
    status: () => JSON.stringify(s), info: () => JSON.stringify(info),
    getConfig: () => cfg, saveConfig: j => { cfg = j; localStorage.setItem('cfg', j); return true; },
    start: () => { nyala(); s.paired = info.paired; s.connected = info.paired; }, stop: () => { info.enabled = s.running = s.paired = s.connected = false; },
    pair: p => { nyala(); window.__calls.push('pair ' + p); setTimeout(() => window.onPair(true, 'ABCD-1234'), 100); },
    logout: () => { window.__calls.push('logout'); s.paired = s.connected = info.paired = false; s.number = ''; window.onLogout(''); },
    showQr: () => { nyala(); window.__calls.push('qr'); setTimeout(() => { s.qrState = 'loading'; window.onQr(''); }, 50); setTimeout(() => { s.qrState = 'show'; s.qr = kotak(); }, 900); },
    hideQr: () => { s.qrState = ''; s.qr = ''; window.__calls.push('tutup qr'); },
    askBattery: () => window.__calls.push('battery'), openSamsungBattery: () => window.__calls.push('samsung')
  };
  window.__set = o => { Object.assign(s, o); if ('paired' in o) info.paired = o.paired; };
  chatMock(window);
};

module.exports = async (page, catat, out) => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const cek = (nama, ok) => catat(!!ok, nama);
  const text = sel => page.$eval(sel, e => e.textContent);
  const tekan = async sel => { await page.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await page.click(sel); };
  const sembunyi = sel => page.$eval(sel, e => e.hidden || e.offsetParent === null && getComputedStyle(e).position !== 'fixed');
  const foto = nama => page.screenshot({ path: `${out}/${nama}.png` });
  const layar = (w, h) => page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluateOnNewDocument('window.chatMock = ' + chatMock.toString());
  await page.evaluateOnNewDocument(kamera);
  await page.evaluateOnNewDocument(mock);
  // Gambar stiker dan galeri contoh.
  await page.setRequestInterception(true);
  page.on('request', r => {
    const p = new URL(r.url()).pathname, i = /\/(?:stiker|f|v|b)(\d+)$/.exec(p);
    if (/^\/?.*\/p\d+$/.test(p) || /\/v\/logo\.svg$/.test(p)) return r.respond({ contentType: 'video/mp4', body: require('fs').readFileSync(__dirname + '/contoh/rekaman.mp4') });
    if (!i) return r.continue();
    const k = +i[1], h = k * 47 % 360;
    r.respond({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${k % 3 ? 0 : 50}" fill="hsl(${h} 55% 52%)"/><circle cx="35" cy="42" r="8" fill="#111"/><circle cx="65" cy="42" r="8" fill="#111"/><path d="M30 66q20 ${k % 2 ? 18 : -14} 40 0" stroke="#111" stroke-width="6" fill="none" stroke-linecap="round"/></svg>` });
  });
  await layar(412, 915);
  await page.reload({ waitUntil: 'networkidle0' });

  cek('belum tertaut langsung ke halaman QR', !(await sembunyi('#tabLink')) && await sembunyi('#tabChat') && await page.evaluate(() => window.__calls.includes('qr')));
  await wait(2300);
  cek('QR tampil sendiri', !(await sembunyi('#qrImg')) && await page.$eval('#qrImg', e => e.naturalWidth > 0) && await sembunyi('#showQr') && await sembunyi('#qrWait'));
  await foto('hp-qr');
  await layar(1280, 800); await wait(200); await foto('tablet-qr');
  await layar(800, 1280); await wait(200); await foto('tablet-tegak-qr');
  await layar(360, 640); await wait(200);
  cek('halaman QR muat di layar kecil', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await foto('kecil-qr');
  await layar(412, 915);
  await page.evaluate(() => window.__set({ qr: '', qrState: 'expired' })); await wait(1400);
  cek('QR kedaluwarsa bisa dimuat ulang', await text('#showQr') === 'Muat ulang QR' && !(await sembunyi('#showQr')) && await sembunyi('#qrImg'));
  await foto('hp-qr-habis');
  await tekan('#showQr'); await wait(150);
  cek('QR memuat', !(await sembunyi('#qrWait')));
  await foto('hp-qr-memuat');
  await tekan('#modeCode'); await wait(200);
  cek('pindah ke kode menutup QR', !(await sembunyi('#paneCode')) && await sembunyi('#paneQr') && await page.evaluate(() => window.__calls.includes('tutup qr')));
  await tekan('#pair'); await wait(200);
  cek('nomor kosong ditolak', !(await page.evaluate(() => window.__calls.some(c => c.startsWith('pair')))));
  await page.type('#phone', '081234567890');
  await tekan('#pair'); await wait(500);
  cek('kode tampil', await text('#code') === 'ABCD-1234' && !(await sembunyi('#codeBox')));
  await page.screenshot({ path: `${out}/hp-kode.png`, fullPage: true });
  await tekan('#code');
  cek('salin kode tanpa strip', await page.evaluate(() => window.__calls.includes('copy ABCD1234')));
  cek('kembali dari kode ke QR', await page.evaluate(() => window.onAndroidBack()) && !(await sembunyi('#paneQr')));
  cek('kembali dari QR keluar aplikasi', !(await page.evaluate(() => window.onAndroidBack())));
  const titik = () => page.evaluate(() => document.querySelector('#app').innerText.includes(':'));
  cek('tidak ada titik dua di halaman penautan', !(await titik()));

  await page.evaluate(() => window.__set({ paired: true, connected: true, number: '6281234567890', name: 'Akun Contoh', qr: '', qrState: '' })); await wait(1500);
  cek('sesudah tertaut langsung ke chat', await sembunyi('#tabLink') && !(await sembunyi('#tabChat')));
  await require('./uji-chat.js')(page, cek, out);

  // Sambungan dimatikan lalu aplikasi dibuka lagi, chat lama tetap bisa dibaca.
  await layar(412, 915);
  await page.evaluate(() => { window.__set({ connected: true, problem: '' }); });
  await page.$eval('#chatFilter [data-tab="set"]', e => e.click()); await wait(1400);
  cek('halaman Anda menampilkan nama dan keadaannya', await text('#meName') === 'Akun Contoh' && await text('#meState') === 'Tersambung' && await sembunyi('#chatTitle'));
  await foto('hp-anda');
  cek('tidak ada titik dua di halaman Anda', !(await page.$eval('#setPane', e => e.innerText.includes(':'))));
  const buka = async nama => { await page.$eval(`#setPane [data-pane="${nama}"]`, e => e.click()); await wait(500); };
  const balik = async () => { const r = await page.evaluate(() => window.onAndroidBack()); await wait(430); return r; };
  await page.$eval('#toHistory', e => e.click()); await wait(200);
  cek('riwayat bisa diminta lagi', await page.evaluate(() => window.__calls.some(c => c.startsWith('chat refill'))) && (await text('#historyNote')).startsWith('Menyinkronkan'));
  await page.$eval('#myQr', e => e.click()); await wait(400); await foto('hp-anda-qr');
  cek('QR kontak tampil', (await text('#sheetBox')).startsWith('Akun Contoh') && !!(await page.$('#sheetBox .my-qr')));
  await balik();
  for (const [nama, gambar] of [['paneAccount', 'akun'], ['panePrivacy', 'privasi'], ['paneChat', 'obrolan'], ['paneStore', 'simpan'], ['paneLink', 'sambungan']]) {
    await buka(nama);
    cek('bagian ' + gambar + ' terbuka', !(await sembunyi('#' + nama)) && await sembunyi('#setPane') && !(await page.$eval('#' + nama, e => e.innerText.replace(/\d\d.\d\d/g, '').includes(':'))));
    await foto('hp-anda-' + gambar);
    if (nama === 'paneAccount') cek('nomor tampil di Akun', await text('#meNumber') === '+62 812-3456-7890');
    if (nama !== 'paneLink') cek('kembali dari ' + gambar, await balik() && !(await sembunyi('#setPane')));
  }
  await tekan('#battery'); await tekan('#samsung');
  cek('tombol baterai jalan', await page.evaluate(() => window.__calls.includes('battery') && window.__calls.includes('samsung')));
  await tekan('#power'); await wait(600);
  cek('sambungan bisa dimatikan', await text('#meState') === 'Sambungan dimatikan' && !(await sembunyi('#tabChat')));
  await page.evaluate(() => window.__simpan({ paired: true, enabled: false }));
  await page.reload({ waitUntil: 'networkidle0' }); await wait(500);
  cek('dibuka lagi saat mati tetap ke chat', !(await sembunyi('#tabChat')) && (await text('#chatNote')).includes('sedang dimatikan') && await page.$$eval('#chatList .wa-row', l => l.length) > 2);
  cek('foto tab Anda tampil dari simpanan walau belum tersambung', await page.$eval('#chatFilter [data-tab="set"] .wa-face img', e => e.naturalWidth === 96));
  await foto('hp-mati');
  await page.$eval('#chatFilter [data-tab="set"]', e => e.click()); await wait(300);
  cek('nama tetap tampil saat mati', await text('#meName') === 'Akun Contoh');
  await buka('paneAccount');
  await tekan('#logout'); await wait(100); await tekan('#logout'); await wait(200);
  cek('memutus perlu sambungan', !(await page.evaluate(() => window.__calls.includes('logout'))));
  await balik(); await buka('paneChat');
  const lebar = () => page.evaluate(() => innerWidth), awal = await lebar();
  await tekan('#sizes [data-size="kecil"]'); await wait(300);
  const kecil = await lebar();
  await foto('hp-ukuran-kecil');
  await tekan('#sizes [data-size="besar"]'); await wait(300);
  const besar = await lebar();
  cek('ukuran tampilan bisa diatur ' + [kecil, awal, besar], kecil > awal && awal > besar && besar >= 412 && await page.evaluate(() => localStorage.getItem('ukuran')) === 'besar');
  await tekan('#sizes [data-size="normal"]'); await wait(300);
  cek('animasi menyala dari awal', await page.$eval('#chatMotion', e => e.checked));
  await tekan('#chatMotion'); await wait(100);
  cek('animasi bisa dimatikan', await page.evaluate(() => document.documentElement.classList.contains('calm') && !window.Gerak.on() && localStorage.getItem('animasi') === '0'));
  await tekan('#chatMotion'); await wait(100);
  cek('ukuran kembali normal', await lebar() === awal);
  await balik(); await buka('paneLink');
  await tekan('#power'); await wait(600);
  cek('sambungan bisa dinyalakan lagi', await text('#meState') === 'Tersambung');
  await balik(); await buka('paneAccount');
  await tekan('#logout'); await wait(150);
  cek('putus tautan perlu dua ketukan', (await text('#logout')).includes('sekali lagi') && !(await page.evaluate(() => window.__calls.includes('logout'))));
  await wait(4200);
  cek('tidak jadi memutus kembali seperti semula', await text('#logout') === 'Putuskan tautan');
  await tekan('#logout'); await wait(100); await tekan('#logout'); await wait(500);
  cek('putus tautan kembali ke QR', !(await sembunyi('#tabLink')) && await page.evaluate(() => window.__calls.includes('qr')));
};
