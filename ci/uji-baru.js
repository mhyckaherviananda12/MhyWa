// Obrolan baru, status, kamera, panel stiker, dan layar penuh. Dipanggil dari uji-chat.js.
const alat = (page, cek, out) => {
  const a = {
    wait: ms => new Promise(r => setTimeout(r, ms)),
    text: sel => page.$eval(sel, e => e.textContent),
    nilai: (sel, run) => page.$eval(sel, run),
    klik: sel => page.$eval(sel, e => e.click()),
    ada: s => page.evaluate(n => window.__calls.some(c => c.includes(n)), s),
    hilang: sel => page.$eval(sel, e => e.hidden || e.offsetParent === null),
    foto: nama => page.screenshot({ path: `${out}/${nama}.png` }),
    jumlah: sel => page.$$eval(sel, l => l.length),
    ketuk: (sel, isi) => page.$$eval(sel, (l, isi) => l.find(e => e.textContent.includes(isi)).click(), isi)
  };
  a.kembali = async () => { const r = await page.evaluate(() => window.onAndroidBack()); await a.wait(430); return r; };
  a.tahan = async sel => { await page.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(), t = { bubbles: true, clientX: b.x + 9, clientY: b.y + 9, pointerId: 5 }; e.dispatchEvent(new PointerEvent('pointerdown', t)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', t)), 560); }); await a.wait(1000); };
  // Yang benar benar menerima ketukan di titik tengahnya.
  a.kena = sel => page.$eval(sel, e => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!t && (e === t || e.contains(t)); });
  a.mati = () => page.evaluate(() => window.__kamera.every(s => s.getTracks().every(t => t.readyState === 'ended')));
  return a;
};

// Di dalam chat yang sedang terbuka.
exports.ruang = async (page, cek, out) => {
  const { wait, text, nilai, klik, ada, hilang, foto, jumlah, ketuk, kembali, tahan, kena, mati } = alat(page, cek, out);
  const bawah = () => nilai('#msgs', e => Math.round(e.scrollHeight - e.scrollTop - e.clientHeight));
  const dibalik = () => page.evaluate(() => document.querySelector('#msgList .m:last-child').getBoundingClientRect().bottom <= document.querySelector('#roomWrite').getBoundingClientRect().top + 1);
  await nilai('#msgs', e => { e.scrollTop = e.scrollHeight; }); await wait(200);
  await klik('#stickerPick'); await wait(700); await foto('hp-stiker');
  cek('panel stiker terbuka di favorit', await jumlah('#stickGrid button') === 17 && await nilai('#stickTabs button:nth-child(2)', e => e.classList.contains('on')) && await nilai('#stickerPick', e => e.getAttribute('aria-label')) === 'Papan ketik');
  cek('kolom ketik naik di atas panel, pesan terakhir tetap terlihat', await page.evaluate(() => Math.abs(document.querySelector('#roomWrite').getBoundingClientRect().bottom - document.querySelector('#stickers').getBoundingClientRect().top) < 2) && await bawah() < 5 && await dibalik());
  cek('stiker lima sebaris dan yang bersuara ada tandanya', await nilai('#stickGrid', e => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 5 && await jumlah('#stickGrid .loud') === 4);
  cek('stiker yang belum ada diunduh saat terlihat', await ada('chat stickerFile {"id":"f9"') && await nilai('#stickGrid button:nth-child(10) img', e => e.naturalWidth > 0));
  cek('stiker bisa disentuh', await kena('#stickGrid button:nth-child(2)'));
  await klik('#stickGrid button:nth-child(2)'); await wait(900);
  cek('stiker terkirim dan panelnya tetap terbuka', await ada('chat sendSticker {"id":"f1"') && await nilai('#msgList .m:last-child', e => !!e.querySelector('.wa-pic.st .loud')) && !(await hilang('#stickers')) && await dibalik());
  await klik('#msgList .m:last-child .wa-pic'); await wait(200);
  cek('stiker bersuara di chat bisa didengarkan', await ada('chat stickerSound {"chat":"12036@g.us"'));
  await klik('#stickLook'); await wait(100); await page.type('#stickFind', 'kucing'); await wait(200);
  cek('stiker bisa dicari', await jumlah('#stickGrid button') === 1);
  await klik('#stickLook'); await wait(100);
  await tahan('#stickGrid button:nth-child(5)'); await foto('hp-stiker-tahan');
  cek('tahan stiker membuka pilihannya', await text('#sheetBox') === 'Hapus dari favorit');
  await klik('#sheetBox button'); await wait(900);
  cek('stiker keluar dari favorit', await ada('chat favSticker {"id":"f4"') && await jumlah('#stickGrid button') === 16);
  await klik('#stickTabs button:nth-child(1)'); await wait(250);
  await klik('#stickManage'); await wait(100); await foto('hp-stiker-kelola');
  await klik('#stickGrid button'); await wait(500);
  cek('kelola mengeluarkan dari terakhir dipakai', await ada('chat dropSticker {"id":"f1"') || console.log(await page.evaluate(() => window.__calls.slice(-6))));
  await klik('#stickManage'); await klik('#stickTabs .plus'); await wait(800); await foto('hp-stiker-galeri');
  cek('bahan stiker dipilih dari galeri di dalam aplikasi', !(await hilang('#galeri')) && await jumlah('#galGrid .foto b') === 0);
  await klik('#galGrid .foto'); await wait(1400);
  cek('foto dijadikan stiker favorit', await ada('hasil image/webp true') && await ada('chat makeSticker') && await jumlah('#stickGrid button') === 17);
  await klik('#stickGif'); await wait(200);
  cek('GIF punya bagian sendiri', await jumlah('#stickGrid video') === 1 && await hilang('#stickTabs'));
  await klik('#stickOnly');
  cek('kembali menutup panel stiker dulu', await kembali() && await hilang('#stickers') && !(await hilang('#roomBox')) && await nilai('#stickerPick', e => e.getAttribute('aria-label')) === 'Stiker');
  await klik('#stickerPick'); await wait(500); await nilai('#chatText', e => e.focus()); await wait(300);
  cek('mengetuk kolom ketik mengganti panel dengan papan ketik', await hilang('#stickers') && await dibalik());
  await nilai('#chatText', e => e.blur());

  // Papan ketik memendekkan halamannya. Yang tadi terlihat di bawah harus tetap di bawah.
  const tinggi = h => page.setViewport({ width: 412, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await nilai('#msgs', e => { e.scrollTop = e.scrollHeight; }); await wait(200);
  await tinggi(560); await wait(400); await foto('hp-papan-ketik');
  cek('pesan terakhir tetap terlihat saat papan ketik muncul', await bawah() < 5 && await dibalik());
  await tinggi(915); await wait(400);
  cek('dan saat papan ketik hilang', await bawah() < 5 && await dibalik());
  await nilai('#msgs', e => { e.scrollTop -= 700; }); await wait(200);
  const jarak = await bawah(); await tinggi(560); await wait(400); const jarak2 = await bawah(); await tinggi(915); await wait(400);
  cek('yang sedang membaca pesan lama tidak terlempar', jarak > 600 && Math.abs(jarak - jarak2) < 3 && Math.abs(await bawah() - jarak) < 3 || console.log(jarak, jarak2, await bawah()));
  await nilai('#msgs', e => { e.scrollTop = e.scrollHeight; }); await wait(200);

  await klik('#roomCam'); await wait(900); await foto('hp-kamera');
  cek('kamera terbuka di dalam aplikasi', !(await hilang('#cam')) && await ada('kamera {"ideal":"environment"} suara false') && await nilai('#camLive', e => e.videoWidth === 1280 && !e.paused) && await jumlah('#camStrip img') === 6);
  cek('tombol kamera bisa disentuh', await kena('#camSnap') && await kena('#camOff') && await kena('#camFlash') && await kena('#camStrip button') && await kena('#camMovie'));
  cek('tulisan FOTO di tengah', await page.evaluate(() => { const b = document.querySelector('#camPhoto').getBoundingClientRect(); return Math.abs(b.x + b.width / 2 - innerWidth / 2) < 2; }));
  await klik('#camFlash'); await klik('#camZoom'); await klik('#camWand'); await wait(100); await klik('#camLooks button:nth-child(2)'); await wait(200); await foto('hp-kamera-filter');
  cek('zoom dan filter terlihat langsung', await text('#camZoom') === '2×' && !(await hilang('#camSee')) && await nilai('#camSee', e => e.width > 500 && e.style.filter.includes('sepia') && e.style.transform === 'scale(2, 2)'));
  await klik('#camFlip'); await wait(500);
  cek('kamera bisa dibalik', await ada('kamera {"ideal":"user"}') && await nilai('#camLive', e => e.style.transform === 'scale(-1, 1)'));
  await klik('#camSnap'); for (let i = 0; i < 40 && await hilang('#camShot'); i++) await wait(100); await wait(400);
  cek('hasil foto dilihat dulu dan kameranya mati', !(await hilang('#camShot')) && await nilai('#camView img', e => e.naturalWidth > 300) && await text('#camTo') === 'Kelas Mekatronika E1' && await mati());
  await foto('hp-kamera-hasil');
  await page.type('#camText', 'dari kamera'); await klik('#camSend'); await wait(1300);
  cek('foto kamera terkirim dengan keterangannya', await hilang('#cam') && await ada('hasil image/jpeg true') && await ada('chat sendFile {"chat":"12036@g.us","text":"dari kamera"') && await nilai('#msgList .m:last-child', e => e.textContent.includes('dari kamera')));
  // Foto diambil penuh dari sensornya, dipotong persis seperti pratinjaunya. Kalau gagal, pratinjaunya yang dipakai.
  const jepret = async cara => {
    await page.evaluate(c => { window.__jepret = c; }, cara); await klik('#roomCam'); await wait(900); await klik('#camSnap');
    for (let i = 0; i < 40 && await hilang('#camShot'); i++) await wait(100);
    await wait(300);
    const r = await page.evaluate(() => { const i = document.querySelector('#camView img'), l = document.querySelector('.cam-stage'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 60; c.height = 120; x.drawImage(i, 0, 0, 60, 120); const d = x.getImageData(0, 0, 60, 120).data; let merah = 0; for (let n = 0; n < d.length; n += 4) if (d[n] > 200 && d[n + 1] < 60) merah++; return { w: i.naturalWidth, h: i.naturalHeight, bentuk: Math.abs(i.naturalWidth / i.naturalHeight - l.clientWidth / l.clientHeight) < .01, merah, cara: Kamera.how, hd: !document.querySelector('#camHd').hidden }; });
    await foto('hp-jepret-' + (cara || 'penuh')); await kembali(); await kembali(); await wait(500); return r;
  };
  const penuh = await jepret('');
  cek('foto diambil penuh dari sensor', penuh.cara === 'penuh 4000x3000' && penuh.h > 2200 && penuh.bentuk && penuh.merah === 0 && penuh.hd && await ada('jepret 4000x3000') || console.log(JSON.stringify(penuh)));
  for (const [c, kata] of [['gagal', 'gagal'], ['miring', 'arahnya'], ['hitam', 'terangnya']]) { const r = await jepret(c); cek('jepretan ' + c + ' memakai gambar pratinjau', r.cara.includes(kata) && r.h === 720 && r.bentuk && !r.hd || console.log(JSON.stringify(r))); }
  await page.evaluate(() => { window.__jepret = ''; window.__lambat = 1200; }); await klik('#roomCam'); await wait(700); await foto('hp-kamera-menunggu');
  cek('layarnya hitam sebelum kameranya siap', await nilai('#camLive', e => getComputedStyle(e).opacity === '0' && getComputedStyle(e.parentNode).backgroundColor === 'rgb(0, 0, 0)') && await hilang('#camSee'));
  await wait(1400);
  cek('lalu gambarnya muncul', await nilai('#camLive', e => getComputedStyle(e).opacity === '1'));
  await klik('#camFlip'); await wait(300); cek('membalik kamera juga lewat hitam', await nilai('#camLive', e => getComputedStyle(e).opacity === '0'));
  await page.evaluate(() => { window.__lambat = 0; }); await wait(1600); cek('gambar kamera baliknya muncul', await nilai('#camLive', e => getComputedStyle(e).opacity === '1')); await kembali(); await wait(500);

  // Mode malam. Terangnya diukur di pratinjau dan di hasil fotonya, dibandingkan dengan gambar aslinya yang gelap.
  await page.evaluate(() => { window.__gelap = true; }); await klik('#roomCam'); await wait(900); await foto('hp-malam-mati');
  const terang = sel => nilai(sel, e => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.drawImage(e, 0, 0, 40, 40); const d = x.getImageData(0, 0, 40, 40).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 4800); });
  const gelap = await terang('#camLive');
  await klik('#camFlip'); await wait(600); await klik('#camNight'); await wait(4500); await foto('hp-malam-nyala');
  const nyala = await terang('#camSee');
  cek('di tempat gelap lensanya diminta mengumpulkan cahaya', await ada('cahaya 1') && await ada('cahaya 2'));
  cek('mode malam membuat pratinjaunya jauh lebih terang', gelap < 40 && nyala > gelap * 3 && await nilai('#camNight', e => e.classList.contains('on')) || console.log(gelap, nyala));
  await page.evaluate(() => { window.__tahan = false; new MutationObserver(() => { const b = document.querySelector('#camHold'); if (!b.hidden && b.offsetWidth > 100) window.__tahan = true; }).observe(document.querySelector('#camHold'), { attributes: true }); });
  await klik('#camSnap'); for (let i = 0; i < 60 && await hilang('#camHold'); i++) await wait(25);
  await foto('hp-malam-tahan');
  for (let i = 0; i < 20 && !(await page.evaluate(() => window.__tahan)); i++) await wait(100);
  cek('saat menjepret diminta menahan HP', await page.evaluate(() => window.__tahan));
  for (let i = 0; i < 40 && await hilang('#camShot'); i++) await wait(250);
  await wait(300); await foto('hp-malam-hasil');
  const hasil = await terang('#camView img');
  cek('hasil foto mode malam ikut terang', hasil > gelap * 3 && await hilang('#camHold') || console.log(gelap, hasil));
  // Di tempat terang hasilnya tidak boleh jadi putih.
  await page.evaluate(() => { window.__gelap = false; window.__terang = true; window.__calls = window.__calls.filter(c => !c.startsWith('cahaya')); }); await kembali(); for (let i = 0; i < 60 && !(await ada('toast Di sini sudah terang')); i++) await wait(50);
  cek('diberi tahu kalau tempatnya sudah terang', await ada('toast Di sini sudah terang')); await wait(3000); await foto('hp-malam-terang');
  const siang = await page.evaluate(() => window.__ev ? -1 : 0) + await terang('#camLive'), dilihat = await terang('#camSee');
  cek('di tempat terang mode malam tidak memutihkan gambar', siang > 130 && siang < 225 && Math.abs(dilihat - siang) < 14 && !(await ada('cahaya')) || console.log(siang, dilihat));
  await klik('#camSnap'); for (let i = 0; i < 60 && await hilang('#camShot'); i++) await wait(250);
  await wait(300); await foto('hp-malam-terang-hasil');
  const jadi = await terang('#camView img'); cek('hasil fotonya juga tidak', Math.abs(jadi - siang) < 16 || console.log(siang, jadi));
  await page.evaluate(() => { window.__terang = false; });
  await kembali(); await klik('#camNight'); await wait(500);
  cek('mode malam bisa dimatikan', await hilang('#camSee') && await nilai('#camLive', e => e.videoWidth === 1280));
  await kembali(); await page.evaluate(() => { window.__gelap = false; });

  await klik('#roomCam'); await wait(600); await klik('#camMovie'); await wait(500);
  const mp4 = await page.evaluate(() => ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'].some(t => MediaRecorder.isTypeSupported(t)));
  await klik('#camSnap'); await wait(1500); await foto('hp-kamera-video');
  if (mp4) { cek('video direkam di dalam aplikasi', /^0.0[12]$/.test(await text('#camTime')) && await nilai('#cam', e => e.classList.contains('busy'))); await klik('#camSnap'); await wait(900); }
  else cek('tanpa MP4, kamera HP yang dipinjam', await ada('video HP'));
  cek('hasil video bisa dilihat', !(await hilang('#camShot')) && await jumlah('#camView video') === 1);
  cek('kembali dari hasil ke kamera, lalu ke chat', await kembali() && await hilang('#camShot') && !(await hilang('#cam')) && await kembali() && await hilang('#cam') && !(await hilang('#roomBox')) && await mati());
  await page.evaluate(() => { window.__tolak = true; }); await klik('#roomCam'); await wait(600); await foto('hp-kamera-ditolak');
  cek('kamera yang ditolak menawarkan kamera HP', !(await hilang('#camNote')));
  await klik('#camOther'); await wait(300);
  cek('foto dari kamera HP masuk ke halaman yang sama', !(await hilang('#camShot')));
  await kembali(); await kembali(); await page.evaluate(() => { window.__tolak = false; });
  cek('sesudah kamera, chatnya bisa dipakai lagi', await hilang('#cam') && await kena('#roomCam') && !(await nilai('#tabChat', e => e.classList.contains('covered'))));
};

// Di tab Komunitas.
exports.komunitas = async (page, cek, out) => {
  const { wait, text, klik, nilai, ada, hilang, foto, jumlah, kembali, kena } = alat(page, cek, out);
  const urut = () => page.$$eval('#chatList > *', l => l.map(e => e.matches('.com-head') ? '[' + e.firstChild.textContent + ']' : e.matches('.note') ? e.querySelector('p').textContent : e.matches('.wa-row') ? e.querySelector('strong').textContent : e.textContent).join('|'));
  cek('tab Komunitas dikelompokkan per komunitas', await urut() === '[PANITIA ACARA]|Grup baru "Desain poster" ditambahkan|[KOMUNITAS A]|Pengumuman|Mekatronika 24|Hanya materi' || console.log(await urut()));
  cek('di atasnya cuma ada tombol plus', await hilang('#chatMore') && await hilang('#chatCam') && await hilang('#chatSeek') && !(await hilang('#chatNew')) && await nilai('#chatNew', e => e.getAttribute('aria-label')) === 'Komunitas baru' && await nilai('#chatNew', e => e.parentNode.getBoundingClientRect().right - e.getBoundingClientRect().right < 2));
  cek('pengumuman memakai pengeras suara dan sematan', await nilai('#chatList .wa-row[data-id="555003@g.us"]', e => !!e.querySelector('.wa-face.horn svg') && !!e.querySelector('svg.pin') && !e.querySelector('.wa-dot')) && await jumlah('#chatList svg.pin') === 1);
  cek('yang belum dibaca ditandai titik', await nilai('#chatList .wa-row[data-id="555001@g.us"]', e => !!e.querySelector('.wa-dot') && !e.querySelector('.wa-badge') && e.classList.contains('new')));
  cek('tombolnya bisa disentuh', await kena('.com-head button') && await kena('#chatNew') && await kena('#chatList .note'));
  await klik('#chatList .note'); await wait(700); await foto('hp-komunitas-isi');
  cek('kabar grup baru membuka komunitasnya', await text('#chatTitle') === 'PANITIA ACARA' && await ada('chat seeCommunity {"chat":"666000@g.us"') && (await text('#chatList')).startsWith('Grup lain di komunitas iniDesain posterBelum diikuti'));
  cek('sesudah dilihat kabarnya hilang', await kembali() && await text('#chatTitle') === 'Komunitas' && await urut() === '[KOMUNITAS A]|Pengumuman|Mekatronika 24|Hanya materi');
  await klik('.com-head button'); await wait(700); await foto('hp-komunitas-semua');
  cek('Lihat semua menampilkan seluruh isinya', await urut() === 'Pengumuman|Grup yang kamu ikuti|Mekatronika 24|Hanya materi|Grup lain di komunitas ini|Futsal Mekatronika|Untuk bergabung, buka komunitasnya di WhatsApp HP utama. Grupnya langsung muncul di sini.');
  cek('grup yang belum diikuti tidak bisa dibuka', await nilai('#chatList .other', e => e.tagName) === 'DIV');
  await kembali();
  await klik('#chatList .wa-row[data-id="555003@g.us"]'); await wait(700);
  cek('pengumuman bisa dibuka', !(await hilang('#roomBox')) && (await text('#msgList')).includes('Selamat datang'));
  await kembali(); await wait(200);
  await klik('#chatNew'); await wait(1100); await foto('hp-komunitas-plus');
  cek('plus membuka Komunitas baru', await text('#freshTitle') === 'Komunitas baru' && await nilai('#freshName', e => document.activeElement === e));
  await page.type('#freshName', 'Angkatan 24'); await klik('#freshNext'); await wait(900);
  cek('komunitas dibuat dari sana', await ada('chat createGroup {"name":"Angkatan 24","parent":true,"members":[]}') && await hilang('#fresh') && await text('#chatTitle') === 'Komunitas');
  await klik('#chatNew'); await wait(900);
  cek('kembali dari sana langsung menutup lembarnya', await kembali() && await hilang('#fresh') && await kena('#chatNew'));
};

// Di tab Pembaruan.
exports.status = async (page, cek, out) => {
  const { wait, text, klik, nilai, ada, hilang, foto, jumlah, kembali, mati, ketuk, kena } = alat(page, cek, out);
  cek('ajakan menambah status', await text('.wa-mine .wa-story') === 'Status sayaTambah status' && await jumlah('.wa-mine > .wa-ic') === 2);
  await page.type('#chatFind', 'raka'); await wait(200); await foto('hp-status-cari');
  cek('status bisa dicari', await jumlah('#stories .wa-story') === 1 && (await text('#stories')).includes('Raka') && !(await nilai('#chatSide', e => e.classList.contains('finding'))));
  await nilai('#chatFind', e => { e.value = ''; e.oninput(); e.blur(); });
  await klik('.wa-mine > .wa-ic:last-child'); await wait(600);
  const warna = () => nilai('#post', e => getComputedStyle(e).backgroundColor), awal = await warna();
  await page.type('#postText', 'Semangat kuliahnya'); await klik('#postColor'); await wait(400); await foto('hp-status-tulis');
  cek('warna status tulisan bisa diganti', await warna() !== awal && !(await nilai('#postSend', e => e.disabled)));
  await klik('#postSend'); await wait(900);
  cek('status tulisan terkirim', await ada('chat postStatus {"text":"Semangat kuliahnya"') && await hilang('#post') && /^Status saya(Baru saja|\dm lalu)$/.test(await text('.wa-mine .wa-story .wa-name')));
  await klik('.wa-mine > .wa-ic'); await wait(700); await klik('#camSnap'); for (let i = 0; i < 40 && await hilang('#camShot'); i++) await wait(100); await wait(300);
  cek('foto untuk status', await text('#camTo') === 'Status saya');
  await klik('#camSend'); await wait(1000);
  cek('foto terkirim ke status', await ada('chat sendFile {"chat":"status"') && await jumlah('.wa-mine .segs circle') === 2 && await mati());
  await foto('hp-status-saya');
  await klik('.wa-mine .wa-story'); await wait(500);
  cek('status sendiri terbuka', !(await hilang('#viewer')) && !(await hilang('#viewTrash')));
  await klik('#viewTrash'); await wait(500); await foto('hp-status-hapus'); await klik('#sheetBox .danger'); await wait(1200);
  cek('status sendiri bisa dihapus', await ada('chat revoke {"chat":"status"') && await jumlah('.wa-mine .segs circle') === 1);
  if (!(await hilang('#viewer'))) await kembali();
  await wait(300);
  cek('daftar status bisa disentuh lagi', await hilang('#viewer') && await kena('.wa-mine > .wa-ic'));
};

// Di daftar chat.
exports.daftar = async (page, cek, out) => {
  const { wait, text, klik, nilai, ada, hilang, foto, jumlah, kembali, ketuk, kena, mati } = alat(page, cek, out);
  const tulis = async teks => { await nilai('#freshFind', e => { e.value = ''; }); await page.type('#freshFind', teks); await wait(150); };
  await page.evaluate(() => { window.__banyak = 'Adit,Agus,Bima,Citra,Dewa,Eka,Fajar,Gita,Hana,Indra,Joko,Kiki,Lala,Mega,Nina,Oki,Putri,Qori,Rizal,Umar,Vina,Wawan,Yusuf,Zaki,99 Motor'.split(',').map((name, i) => ({ id: '62877' + i + '@s.whatsapp.net', name })); });
  await klik('#chatNew'); await wait(900); await foto('hp-obrolan-baru');
  cek('lembar Obrolan baru', !(await hilang('#fresh')) && await page.$$eval('#freshList h4', l => l.slice(0, 4).map(e => e.textContent).join()) === 'Sering dihubungi,Kontak di WhatsApp,A,B' && await text('#freshList section:nth-child(1)') === 'Grup baruKomunitas baruKumpulkan grup berdasarkan topik');
  cek('sering dihubungi dan catatan sendiri', await text('#freshList section:nth-child(2) .card') === 'Raka PratamaSari Dewi' && await text('#freshList section:nth-child(3) .card') === 'Akun Contoh (Anda)Catatan saya' && await jumlah('#freshList h4') === 28);
  cek('tombolnya bisa disentuh', await kena('#freshOff') && await kena('#freshList .wa-pal') && await kena('#freshIndex span:nth-child(5)'));
  await nilai('#freshIndex', e => { const b = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, buttons: 1, clientX: b.x + 5, clientY: b.y + 6 + (b.height - 12) * 12.5 / 27 })); }); await wait(300);
  cek('huruf di samping melompat ke kontaknya', await page.$$eval('#freshList h4', l => { const e = l.find(x => x.textContent === 'M'), b = e.getBoundingClientRect(), a = document.querySelector('#freshList').getBoundingClientRect(); return b.top >= a.top - 2 && b.top < a.top + 60; }));
  await foto('hp-obrolan-huruf');
  await tulis('gi');
  cek('kontak bisa dicari', await text('#freshList') === 'Gita' && await hilang('#freshIndex'));
  await tulis('0812 0000 999');
  cek('nomor yang belum disimpan bisa dituju', (await text('#freshList')).includes('+6281200009'));
  await klik('#freshList .wa-pal'); await wait(300);
  cek('nomor yang tidak terdaftar diberitahukan', await ada('toast Nomor ini tidak terdaftar') && !(await hilang('#fresh')));
  await tulis('0899 1234 567'); await klik('#freshList .wa-pal'); await wait(1000);
  cek('chat ke nomor baru terbuka', await hilang('#fresh') && await text('#roomName') === '+62 899-9');
  await kembali(); await wait(200);
  await klik('#chatNew'); await wait(700); await ketuk('#freshList .wa-pal', 'Grup baru'); await wait(400);
  cek('grup baru memilih anggota dulu', await text('#freshTitle') === 'Tambah anggota' && await nilai('#freshNext', e => e.disabled) && !(await text('#freshList')).includes('Komunitas baru'));
  await ketuk('#freshList .wa-pal', 'Adit'); await ketuk('#freshList .wa-pal', 'Raka Pratama'); await wait(200); await foto('hp-grup-anggota');
  cek('anggota terpilih tampil di atas', await jumlah('#freshPicked button') === 2 && await page.$$eval('#freshList .wa-pal.on', l => l.length) === 2);
  await klik('#freshNext'); await wait(500); await page.type('#freshName', 'Kelompok PLC'); await wait(100); await foto('hp-grup-nama');
  cek('kembali dari nama grup ke anggota', await kembali() && await text('#freshTitle') === 'Tambah anggota' && await jumlah('#freshPicked button') === 2);
  await klik('#freshNext'); await wait(500); await page.type('#freshName', 'Kelompok PLC'); await klik('#freshNext'); await wait(1100);
  cek('grup dibuat lalu terbuka', await page.evaluate(() => window.__calls.some(c => c.startsWith('chat createGroup {"name":"Kelompok PLC","parent":false,"members":["628770@s.whatsapp.net","628333@s.whatsapp.net"]'))) && await text('#roomName') === 'Kelompok PLC' && await hilang('#fresh'));
  await kembali(); await wait(200);
  await klik('#chatNew'); await wait(700); await ketuk('#freshList .wa-pal', 'Komunitas baru'); await wait(500); await foto('hp-komunitas-baru');
  cek('kembali dari komunitas ke Obrolan baru, lalu ke daftar', await kembali() && await text('#freshTitle') === 'Obrolan baru' && await kembali() && await hilang('#fresh') && await kena('#chatNew'));
  await klik('#chatNew'); await wait(40); await page.evaluate(() => window.onAndroidBack()); await wait(30); await klik('#chatNew'); await wait(1000);
  cek('lembar yang ditutup lalu dibuka cepat tetap rapi', !(await hilang('#fresh')) && await jumlah('#freshList h4') === 28 && await nilai('#freshLeaf', e => e.getAnimations().length) === 0);
  await klik('#freshOff'); await wait(500);

  // Kamera dari daftar chat, tujuannya dipilih belakangan.
  await klik('#chatCam'); await wait(700); await klik('#camStrip button:nth-child(4)'); await wait(600);
  cek('foto terbaru bisa dipilih dari kamera', await ada('pakai 4falsefalse') && await text('#camTo') === 'Pilih chat' && await mati());
  await page.type('#camText', 'buat kamu'); await klik('#camSend'); await wait(700); await foto('hp-kamera-tujuan');
  cek('kamera dari daftar memilih chat dulu', await text('#chatTitle') === 'Kirim ke' && await hilang('#cam'));
  await klik('#chatList .wa-row[data-id="628333@s.whatsapp.net"]'); await wait(800);
  cek('fotonya menunggu di chat tujuan beserta keterangannya', await text('#roomName') === 'Raka Pratama' && !(await hilang('#attachBar')) && await nilai('#chatText', e => e.value) === 'buat kamu');
  await klik('#attachOff'); await nilai('#chatText', e => { e.value = ''; e.oninput(); }); await kembali(); await wait(200);

  // Layar penuh, bagian atas dan bawah tidak tertutup jam dan tombol navigasi.
  await page.evaluate(() => window.onEdges('40,0,24,0')); await wait(300); await foto('hp-tepi-daftar');
  const aman = (atas, bawah) => page.evaluate((atas, bawah) => { const s = screen.width / innerWidth, r = q => document.querySelector(q).getBoundingClientRect(); return r(atas).top * s >= 40 && r(bawah).bottom * s <= innerHeight * s - 24; }, atas, bawah);
  cek('daftar tidak tertutup jam dan navigasi', await aman('#chatMore', '#chatFilter'));
  await klik('#chatList .wa-row[data-id="12036@g.us"]'); await wait(800); await foto('hp-tepi-ruang');
  cek('isi chat tidak tertutup jam dan navigasi', await aman('#roomBack', '#chatText'));
  await klik('#stickerPick'); await wait(600); await foto('hp-tepi-stiker');
  cek('panel stiker tidak tertutup navigasi', await aman('#roomBack', '#stickTabs button'));
  await klik('#roomCam'); await wait(700); await foto('hp-tepi-kamera');
  cek('kamera tidak tertutup jam dan navigasi', await aman('#camOff', '#camPhoto'));
  await kembali(); await kembali();
  await kembali(); await klik('#chatNew'); await wait(700);
  cek('Obrolan baru tidak tertutup jam', await aman('#freshLeaf', '#freshFind')); await foto('hp-tepi-baru');
  await klik('#freshOff'); await wait(500);
  await page.evaluate(() => { window.__banyak = []; window.onEdges('0,0,0,0'); }); await wait(200);
};

exports.alat = alat;
