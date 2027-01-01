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
  cek('kamera terbuka di dalam aplikasi', !(await hilang('#cam')) && await ada('kamera {"ideal":"environment"} suara false') && await nilai('#camLive', e => e.videoWidth === 1280 && e.videoHeight === 960 && !e.paused) && await jumlah('#camStrip img') === 6);
  cek('tombol kamera bisa disentuh', await kena('#camSnap') && await kena('#camOff') && await kena('#camFlash') && await kena('#camSize') && await kena('#camStrip button') && await kena('#camMovie'));
  cek('tulisan FOTO di tengah', await page.evaluate(() => { const b = document.querySelector('#camPhoto').getBoundingClientRect(); return Math.abs(b.x + b.width / 2 - innerWidth / 2) < 2; }));
  await klik('#camFlash'); await klik('#camZoom'); await klik('#camWand'); await wait(100); await klik('#camLooks button:nth-child(2)'); await wait(200); await foto('hp-kamera-filter');
  cek('zoom dan filter terlihat langsung', await text('#camZoom') === '2×' && !(await hilang('#camSee')) && await nilai('#camSee', e => e.width > 500 && e.style.filter.includes('sepia') && e.style.transform === 'scale(2, 2)'));
  await klik('#camFlip'); await wait(500);
  cek('kamera bisa dibalik', await ada('kamera {"ideal":"user"}') && await nilai('#camLive', e => e.style.transform === 'scale(-1, 1)'));
  await klik('#camSnap'); for (let i = 0; i < 120 && await hilang('#camShot'); i++) await wait(100); await wait(400);
  cek('hasil foto dilihat dulu dan kameranya mati', !(await hilang('#camShot')) && await nilai('#camView img', e => e.naturalWidth > 300) && await text('#camTo') === 'Kelas Mekatronika E1' && await mati());
  await foto('hp-kamera-hasil');
  await page.type('#camText', 'dari kamera'); await klik('#camSend'); await wait(1300);
  cek('foto kamera terkirim dengan keterangannya', await hilang('#cam') && await ada('hasil image/jpeg true') && await ada('chat sendFile {"chat":"12036@g.us","text":"dari kamera"') && await nilai('#msgList .m:last-child', e => e.textContent.includes('dari kamera')));
  // Foto diambil penuh dari sensornya, dipotong persis seperti pratinjaunya. Kalau gagal, pratinjaunya yang dipakai.
  const jepret = async cara => {
    await page.evaluate(c => { window.__jepret = c; }, cara); await klik('#roomCam'); await wait(900); await klik('#camSnap');
    for (let i = 0; i < 120 && await hilang('#camShot'); i++) await wait(100);
    if (await hilang('#camShot')) console.log('jepretan ' + cara + ' tidak jadi', await page.evaluate(() => JSON.stringify([document.querySelector('#cam').hidden, document.querySelector('#camSnap').className, document.querySelector('#camLive').videoWidth, Kamera.how, document.querySelector('#camBox').getAttribute('style'), window.__calls.slice(-6)])));
    await wait(300);
    const r = await page.evaluate(() => { const i = document.querySelector('#camView img'), l = { clientWidth: 3, clientHeight: 4 }, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 60; c.height = 120; x.drawImage(i, 0, 0, 60, 120); const d = x.getImageData(0, 0, 60, 120).data; let merah = 0; for (let n = 0; n < d.length; n += 4) if (d[n] > 200 && d[n + 1] < 60) merah++; return { w: i.naturalWidth, h: i.naturalHeight, bentuk: Math.abs(i.naturalWidth / i.naturalHeight - l.clientWidth / l.clientHeight) < .01, merah, cara: Kamera.how, hd: !document.querySelector('#camHd').hidden }; });
    await foto('hp-jepret-' + (cara || 'penuh')); await kembali(); await kembali(); await wait(500); return r;
  };
  const penuh = await jepret('');
  cek('foto diambil penuh dari sensor', penuh.cara === 'penuh 4000x3000' && penuh.h > 2200 && penuh.bentuk && penuh.merah === 0 && penuh.hd && await ada('jepret 4000x3000') || console.log(JSON.stringify(penuh)));
  for (const [c, kata] of [['gagal', 'gagal'], ['miring', 'arahnya'], ['hitam', 'terangnya']]) { const r = await jepret(c); cek('jepretan ' + c + ' memakai gambar pratinjau', r.cara.includes(kata) && r.h === 960 && r.bentuk && !r.hd || console.log(JSON.stringify(r))); }
  await page.evaluate(() => { window.__jepret = ''; window.__lambat = 1200; }); await klik('#roomCam'); await wait(700); await foto('hp-kamera-menunggu');
  cek('layarnya hitam sebelum kameranya siap', await nilai('#camLive', e => getComputedStyle(e).opacity === '0' && getComputedStyle(e.closest('.cam-stage')).backgroundColor === 'rgb(0, 0, 0)') && await hilang('#camSee'));
  await wait(1400);
  cek('lalu gambarnya muncul', await nilai('#camLive', e => getComputedStyle(e).opacity === '1'));
  await klik('#camFlip'); await wait(300); cek('membalik kamera juga lewat hitam', await nilai('#camLive', e => getComputedStyle(e).opacity === '0'));
  await page.evaluate(() => { window.__lambat = 0; }); await wait(1600); cek('gambar kamera baliknya muncul', await nilai('#camLive', e => getComputedStyle(e).opacity === '1')); await kembali(); await wait(500);

  // Ukuran foto. Hasilnya dibandingkan dengan yang terlihat di kotak pratinjau, dihitung sendiri oleh uji ini.
  const ukuran = async (i, lebar) => {
    await page.evaluate(l => { window.__diam = true; window.__lebar = l; }, lebar); await klik('#roomCam'); await wait(900);
    if (i) { await klik('#camSize'); await wait(250); if (i === 2) await foto('hp-ukuran-pilih'); await klik(`#camSizes button:nth-child(${i})`); await wait(400); }
    const nama = await text('#camSize'); await foto('hp-ukuran-' + nama.replace(':', '-') + (lebar ? '-lebar' : ''));
    const kotak = await page.evaluate(() => {
      const v = document.querySelector('#camLive'), b = document.querySelector('#camBox').getBoundingClientRect(), t = document.querySelector('.cam-stage').getBoundingClientRect(), k = Math.max(b.width / v.videoWidth, b.height / v.videoHeight), w = b.width / k, h = b.height / k, c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = c.height = 24; x.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, 24, 24); window.__lihat = x.getImageData(0, 0, 24, 24).data;
      return { r: b.width / b.height, layar: t.width / t.height, pas: b.left >= t.left - 1 && b.right <= t.right + 1 && b.top >= t.top - 1 && b.bottom <= t.bottom + 1, atas: Math.round(b.top - t.top) };
    });
    await klik('#camSnap'); for (let n = 0; n < 120 && await hilang('#camShot'); n++) await wait(100); await wait(300);
    const jadi = await nilai('#camView img', e => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 24; x.drawImage(e, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; let s = 0, n = 0; for (let i = 0; i < d.length; i++) if (i % 4 < 3) { s += Math.abs(d[i] - window.__lihat[i]); n++; } return { r: e.naturalWidth / e.naturalHeight, h: e.naturalHeight, beda: s / n }; });
    await kembali(); const tetap = await text('#camSize'); await kembali(); await wait(500);
    return Object.assign(kotak, { nama, jadi, tetap });
  };
  for (const [i, nama, r, lebar] of [[0, '3:4', .75, false], [2, '9:16', .5625, false], [3, '1:1', 1, false], [4, 'Full', 0, false], [0, '3:4', .75, true]]) {
    const u = await ukuran(i, lebar), mau = r || u.layar;
    cek('ukuran ' + nama + (i ? '' : ' bawaan') + (lebar ? ' dari siaran lebar' : ''), u.nama === nama && u.tetap === nama && u.pas && Math.abs(u.r - mau) < .01 && Math.abs(u.jadi.r - mau) < .01 && u.jadi.h > 2000 && u.jadi.beda < 7 || console.log(JSON.stringify(u)));
  }
  await page.evaluate(() => { window.__diam = window.__lebar = false; });
  await klik('#roomCam'); await wait(700); await klik('#camSize'); await wait(300);
  cek('pilihan ukuran bisa disentuh semua', await kena('#camSizes button') && await kena('#camSizes button:nth-child(4)') && await kena('#camOff') && await page.$$eval('#camSizes button', l => l.map(e => e.textContent + (e.classList.contains('on') ? '*' : '')).join()) === '3:4*,9:16,1:1,Full');
  cek('kembali menutup pilihannya dulu', await kembali() && await hilang('#camSizes') && !(await hilang('#camSize')) && !(await hilang('#camFlash')) && !(await hilang('#cam')));
  cek('tidak ada lagi tombol mode malam', await jumlah('#camNight') === 0 && await jumlah('#camHold') === 0);
  await klik('#camMovie'); await wait(700);
  cek('video selalu 9 banding 16', await hilang('#camSize') && await nilai('#camBox', e => Math.abs(e.clientWidth / e.clientHeight - .5625) < .01) && await ada('suara true 1920x1080') || console.log(await nilai('#camBox', e => e.clientWidth + 'x' + e.clientHeight)));
  await kembali(); await wait(500);

  // Mikrofon yang bermasalah tidak boleh mematikan kameranya, dan perekam yang gagal harus punya cadangan.
  await page.evaluate(() => { window.__bisu = true; }); await klik('#roomCam'); await wait(700); await klik('#camMovie'); await wait(900); await foto('hp-video-bisu');
  cek('video tetap jalan walau mikrofonnya bermasalah', await hilang('#camNote') && await nilai('#camLive', e => e.videoWidth === 1280 && !e.paused) && await ada('toast Mikrofonnya belum bisa dipakai'));
  await page.evaluate(() => { window.__bisu = false; window.__perekam = 1; window.__calls = window.__calls.filter(c => !/^(perekam|video HP)/.test(c)); });
  await klik('#camPhoto'); await wait(600); await klik('#camMovie'); await wait(800); await klik('#camSnap'); await wait(1500); await klik('#camSnap'); await wait(1000);
  const jenis = await page.evaluate(() => window.__calls.filter(c => c.startsWith('perekam')).length);
  cek('perekam pertama gagal lalu memakai yang kedua', jenis === 2 && !(await hilang('#camShot')) && await jumlah('#camView video') === 1 || console.log(jenis));
  await kembali(); await wait(700); await page.evaluate(() => { window.__perekam = 99; }); await klik('#camSnap'); await wait(600);
  cek('semua perekam gagal, kamera HP yang dipakai', await ada('video HP') && await ada('toast Perekamnya belum bisa dipakai'));
  await page.evaluate(() => { window.__perekam = 0; }); await kembali(); await kembali(); await wait(500);

  // Lensa. Android kadang memberi lensa lebar, jadi yang didapat harus selalu dicocokkan dengan lensa utama.
  const lensa = async (ngawur, tanpanama, angkatan) => {
    await page.evaluate((a, b, c) => { window.__ngawur = a; window.__tanpanama = b; window.__angkatan = c; window.__calls = window.__calls.filter(c => !c.startsWith('kamera')); }, ngawur, tanpanama, angkatan);
    await klik('#roomCam'); await wait(900);
    const r = await page.evaluate(() => ({ lensa: Kamera.lens, hidup: window.__kamera.filter(s => s.getVideoTracks()[0].readyState === 'live').length, minta: window.__calls.filter(c => c.startsWith('kamera')).map(c => c.slice(7)), jalan: document.querySelector('#camLive').videoWidth }));
    await kembali(); await wait(500); return r;
  };
  const benar = r => r.lensa === 'camera2 0, facing back' && r.hidup === 1 && r.jalan === 1280;
  let l = await lensa(false, false, 1);
  cek('kamera memakai lensa utama', benar(l) && l.minta[l.minta.length - 1] === '{"ideal":"environment"} suara false 1440x1080' || console.log(JSON.stringify(l)));
  l = await lensa(true, false, 2);
  cek('lensa lebar ditukar ke lensa utama', benar(l) && l.minta.join() === 'lensa0-1 suara false 1440x1080,{"ideal":"environment"} suara false 1440x1080,lensa0-2 suara false 1440x1080' || console.log(JSON.stringify(l)));
  l = await lensa(true, false, 2);
  cek('sesudahnya langsung lensa utama tanpa bolak-balik', benar(l) && l.minta.join() === 'lensa0-2 suara false 1440x1080' || console.log(JSON.stringify(l)));
  l = await lensa(true, true, 3);
  cek('tanpa nama lensa pun tetap lensa utama', benar(l) && l.minta[l.minta.length - 1] === '{"ideal":"environment"} suara false 1920x1080' || console.log(JSON.stringify(l)));
  await klik('#roomCam'); await wait(700); await klik('#camFlip'); await wait(700);
  cek('kamera depan memakai lensa depan utama', await page.evaluate(() => Kamera.lens) === 'camera2 1, facing front'); await kembali(); await wait(500);
  await page.evaluate(() => { window.__ngawur = window.__tanpanama = false; });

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
  await klik('.wa-mine > .wa-ic'); await wait(700); await klik('#camSnap'); for (let i = 0; i < 120 && await hilang('#camShot'); i++) await wait(100); await wait(300);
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
