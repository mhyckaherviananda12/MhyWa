// Panel lampiran, galeri di dalam aplikasi, lokasi, kontak, polling, dan acara. Chat grupnya sudah terbuka.
const { alat } = require('./uji-baru.js');
module.exports = async (page, cek, out) => {
  const { wait, text, nilai, klik, ada, hilang, foto, jumlah, ketuk, kembali, kena } = alat(page, cek, out);
  const menu = async isi => { await klik('#attach'); await wait(550); await ketuk('#lamMenu button', isi); await wait(900); };
  const terakhir = (run, a) => page.$eval('#msgList .m:last-child', run, a);
  const tarik = async (dari, ke) => page.evaluate(async (dari, ke) => {
    const e = document.elementFromPoint(innerWidth / 2, dari), kirim = (t, y) => e.dispatchEvent(new TouchEvent(t, { bubbles: true, cancelable: true, touches: t === 'touchend' ? [] : [new Touch({ identifier: 1, target: e, clientX: innerWidth / 2, clientY: y })], changedTouches: [new Touch({ identifier: 1, target: e, clientX: innerWidth / 2, clientY: y })] }));
    kirim('touchstart', dari);
    for (let i = 1; i <= 12; i++) { kirim('touchmove', dari + (ke - dari) * i / 12); await new Promise(r => setTimeout(r, 16)); }
    kirim('touchend', ke);
  }, dari, ke);
  const atas = sel => nilai(sel, e => Math.round(e.getBoundingClientRect().top));
  await nilai('#msgs', e => { e.scrollTop = e.scrollHeight; }); await wait(200);

  /* Panel */
  await klik('#attach'); await wait(700); await foto('hp-lampiran');
  cek('panel lampiran berisi tujuh pilihan', await page.$$eval('#lamMenu button', l => l.map(e => e.textContent).join()) === 'Foto,Kamera,Lokasi,Kontak,Dokumen,Polling,Acara');
  cek('foto dari galeri HP tampil di bawahnya', await jumlah('#lamGrid .foto') === 80 && await nilai('#lamGrid .foto img', e => e.naturalWidth > 0) && await atas('#lamGrid') < await page.evaluate(() => innerHeight) - 90);
  cek('kolom ketik duduk di atas panel', await page.evaluate(() => Math.abs(document.querySelector('#roomWrite').getBoundingClientRect().bottom - document.querySelector('#lampir').getBoundingClientRect().top) < 2) && await nilai('#attach', e => e.getAttribute('aria-label')) === 'Papan ketik' && await page.evaluate(() => document.querySelector('#msgList .m:last-child').getBoundingClientRect().bottom <= document.querySelector('#roomWrite').getBoundingClientRect().top + 1));
  cek('tombol dan fotonya bisa disentuh', await kena('#lamMenu button') && await kena('#lamMenu button:nth-child(7)') && await kena('#lamGrid .foto:nth-child(2)'));
  const semula = await atas('#lampir'), tinggi = await page.evaluate(() => innerHeight);
  await tarik(semula + 250, 120); await wait(500); await foto('hp-lampiran-penuh');
  cek('ditarik ke atas panelnya jadi penuh', await atas('#lampir') < 30 && await nilai('#lampir', e => e.classList.contains('penuh')) && await nilai('#lamIsi', e => getComputedStyle(e).overflowY) === 'auto');
  await nilai('#lamIsi', e => { e.scrollTop = e.scrollHeight; }); await wait(500);
  cek('sisa fotonya dimuat saat digulir', await jumlah('#lamGrid .foto') === 130 && await ada('galeri  80'));
  await nilai('#lamIsi', e => { e.scrollTop = 0; }); await wait(100);
  await tarik(200, tinggi - 380); await wait(500);
  cek('ditarik ke bawah kembali setengah', Math.abs(await atas('#lampir') - semula) < 3);
  await tarik(semula + 60, tinggi - 10); await wait(500);
  cek('ditarik lagi panelnya tertutup', await hilang('#lampir') && await nilai('#attach', e => e.getAttribute('aria-label')) === 'Lampirkan');
  await klik('#attach'); await wait(500);
  cek('kembali menutup panel dulu', await kembali() && await hilang('#lampir') && !(await hilang('#roomBox')));
  await klik('#attach'); await wait(500); await klik('#stickerPick'); await wait(600);
  cek('panel stiker menggantikan panel lampiran', await hilang('#lampir') && !(await hilang('#stickers')));
  await klik('#attach'); await wait(600);
  cek('dan sebaliknya', !(await hilang('#lampir')) && await hilang('#stickers') && await page.evaluate(() => Math.abs(document.querySelector('#roomWrite').getBoundingClientRect().bottom - document.querySelector('#lampir').getBoundingClientRect().top) < 2));

  /* Satu foto dari panel */
  await klik('#lamGrid .foto:nth-child(2)'); await wait(900); await foto('hp-pratinjau');
  cek('foto dari panel dilihat dulu', !(await hilang('#lihat')) && await hilang('#galLembar') && await nilai('#lihatRol img', e => e.naturalWidth > 0) && await text('#lihatTo') === 'Kelas Mekatronika E1' && await hilang('#lampir'));
  await page.type('#lihatText', 'satu dari panel'); await klik('#lihatSend'); await wait(1200);
  cek('terkirim dengan keterangannya', await hilang('#galeri') && await ada('pakai 899falsefalse') && await ada('chat sendFile {"chat":"12036@g.us","text":"satu dari panel"') && await terakhir(e => e.textContent.includes('satu dari panel') && !!e.querySelector('.wa-pic img')));

  /* Galeri penuh */
  await menu('Foto'); await foto('hp-galeri');
  cek('galeri terbuka di dalam aplikasi, bukan galeri HP', !(await hilang('#galLembar')) && await jumlah('#galGrid .foto') === 80 && !(await ada('galeri HP')) && await text('#galTitle') === 'Terbaru');
  await klik('#galTitle'); await wait(500); await foto('hp-galeri-album');
  cek('album bisa dipilih', await page.$$eval('#galAlbums button', l => l.map(e => e.textContent).join()) === 'Terbaru1.296,Camera1.284,Screenshots12');
  cek('kembali menutup daftar album dulu', await kembali() && await hilang('#galAlbums') && !(await hilang('#galLembar')));
  await klik('#galTitle'); await wait(400); await klik('#galAlbums button:nth-child(3)'); await wait(400);
  cek('isi album tampil', await text('#galTitle') === 'Screenshots' && await jumlah('#galGrid .foto') === 12 && await ada('galeri 55 0'));
  await klik('#galTitle'); await wait(400); await klik('#galAlbums button:nth-child(1)'); await wait(400);
  for (const i of [3, 1, 5]) await nilai(`#galGrid .foto:nth-child(${i}) b`, e => e.click());
  await wait(300); await foto('hp-galeri-pilih');
  cek('memilih beberapa diberi nomor urut', await page.$$eval('#galGrid .on b', l => l.map(e => e.textContent).join()) === '2,1,3' && await text('#galCount') === '3 dipilih' && await kena('#galSend'));
  await klik('#galGrid .foto:nth-child(7)'); await klik('#galGrid .foto:nth-child(7)');
  cek('ketuk lagi membatalkan pilihannya', await text('#galCount') === '3 dipilih');
  await klik('#galSee'); await wait(600); await foto('hp-pratinjau-banyak');
  cek('pratinjau memuat semua pilihan', await jumlah('#lihatRol > div') === 3 && await jumlah('#lihatKecil button') === 4 && await jumlah('#lihatRol video') === 1);
  await klik('#lihatKecil button:nth-child(1)'); await wait(700); await page.type('#lihatText', 'yang pertama');
  await klik('#lihatKecil button:nth-child(2)'); await wait(700);
  cek('keterangan tiap foto sendiri-sendiri', await nilai('#lihatText', e => e.value) === '');
  await klik('#lihatKecil button:nth-child(2)'); await wait(300);
  cek('pilihan bisa dibuang dari pratinjau', await jumlah('#lihatRol > div') === 2);
  await klik('#lihatKecil .plus'); await wait(600);
  cek('tambah foto kembali ke galeri tanpa kehilangan pilihan', await hilang('#lihat') && await text('#galCount') === '2 dipilih');
  await klik('#galSee'); await wait(500); await klik('#lihatHd'); await wait(100); await klik('#lihatSend'); await wait(350);
  cek('langsung tampil sedang dikirim', await jumlah('#msgList .m .tick') > 0 && await hilang('#lihat'));
  for (let i = 0; i < 30 && !(await ada('"mime":"video/mp4"')); i++) await wait(250);
  await wait(900); await foto('hp-galeri-terkirim');
  cek('dua berkas terkirim berurutan dengan kualitas HD', await page.evaluate(() => { const k = window.__calls.filter(c => /^chat sendFile/.test(c)).slice(-2), p = window.__calls.filter(c => c.startsWith('pakai')).slice(-2); return p.join() === 'pakai 898falsetrue,pakai 896truetrue' && k[0].includes('yang pertama') && k[1].includes('VID 896') && /"thumb":"[A-Za-z0-9+/]{80}/.test(k[1]); }) || console.log(await page.evaluate(() => window.__calls.filter(c => /pakai|sendFile/.test(c)).slice(-4).map(c => c.slice(0, 200)).join(' | '))));

  /* Izin galeri */
  await page.evaluate(() => { window.__izin = 'belum'; window.__tanya = true; });
  await klik('#attach'); await wait(700); await foto('hp-lampiran-izin');
  cek('tanpa izin ada tombolnya', await jumlah('#lamGrid .gal-gate') === 1 && !(await ada('izin galeri')));
  await page.evaluate(() => { window.__beri = 'sebagian'; }); await klik('#lamGrid .gal-gate .primary'); await wait(600); await foto('hp-lampiran-sebagian');
  cek('sesudah diizinkan fotonya langsung tampil', await jumlah('#lamGrid .foto') === 80 && await jumlah('#lamGrid .gal-part') === 1);
  await page.evaluate(() => { window.__izin = ''; window.__tanya = false; }); await kembali();

  /* Polling */
  await menu('Polling');
  cek('polling kosong belum bisa dikirim', await text('#freshTitle') === 'Buat polling' && await nilai('#freshNext', e => e.disabled) && await hilang('#lampir') && await hilang('#freshSeek'));
  await page.type('#freshList section:nth-child(1) input', 'Makan di mana?'); await page.type('#freshList section:nth-child(2) input:nth-child(1)', 'Kantin'); await page.type('#freshList section:nth-child(2) input:nth-child(2)', 'Burjo'); await wait(150); await foto('hp-polling-buat');
  cek('pilihan baru muncul sendiri', await jumlah('#freshList section:nth-child(2) input') === 3 && !(await nilai('#freshNext', e => e.disabled)));
  await klik('.geser'); await wait(250); await klik('#freshNext'); await wait(1300); await foto('hp-polling-chat');
  cek('polling terkirim', await ada('chat sendPoll {"text":"Makan di mana?","options":["Kantin","Burjo",""],"on":false') && await hilang('#fresh') && await terakhir(e => e.querySelector('.wa-ask').textContent === 'Makan di mana?' && e.querySelectorAll('.wa-opt').length === 2));
  const pilih = async i => { await page.$eval(`#msgList .m:last-child .wa-opt:nth-of-type(${i})`, e => e.click()); await wait(500); };
  await pilih(1);
  cek('memilih satu jawaban', await ada('chat vote {"chat":"12036@g.us"') && await terakhir(e => e.querySelectorAll('.wa-opt.on').length === 1 && e.querySelector('.wa-opt .suara').textContent === '1'));
  await pilih(2);
  cek('pilihan tunggal berpindah', await page.evaluate(() => window.__calls.some(c => c.startsWith('chat vote') && c.includes('"options":["Burjo"]'))) && await terakhir(e => [...e.querySelectorAll('.wa-opt')].map(o => o.classList.contains('on') + o.querySelector('.suara').textContent).join() === 'false0,true1'));
  await terakhir(e => e.querySelector('.wa-suara').click()); await wait(400); await foto('hp-polling-suara');
  cek('siapa memilih apa bisa dilihat', (await text('#sheetBox')).includes('Burjo1 suaraAnda'));
  await kembali();

  /* Acara */
  await menu('Acara');
  await page.type('#freshList section:nth-child(1) input', 'Uji alat'); await page.type('#freshList section:nth-child(3) input', 'Bengkel'); await klik('.geser'); await wait(300); await foto('hp-acara-buat');
  cek('waktu selesai muncul saat dinyalakan', await jumlah('.waktu') === 2 && !(await nilai('#freshNext', e => e.disabled)));
  await klik('#freshNext'); await wait(1300); await foto('hp-acara-chat');
  cek('acara terkirim', await ada('chat sendEvent {"name":"Uji alat","text":"","place":"Bengkel","start":') && await terakhir(e => /^...\d+Uji alat.*\d\d\.00 sampai .*\d\d\.00Bengkel/.test(e.querySelector('.wa-acara').textContent)) || console.log(await terakhir(e => e.textContent)));

  /* Lokasi */
  await menu('Lokasi'); await foto('hp-lokasi');
  cek('lokasi dicari saat lembarnya dibuka', await ada('cari lokasi') && (await text('.lokasiku')).includes('Akurat sampai 12 meterKarangmalang'));
  await page.type('#freshList section input', 'tugu jogja'); await wait(1000); await foto('hp-lokasi-cari');
  cek('tempat lain bisa dicari', await ada('cari tempat tugu jogja') && await page.$$eval('.wa-pal.tempat', l => l.map(e => e.textContent).join()) === 'Tugu JogjaGowongan, Jetis, Yogyakarta');
  await klik('.wa-pal.tempat'); await wait(1300);
  cek('tempat pilihan terkirim', await ada('"lat":-7.78,"lon":110.36,"name":"Tugu Jogja"') && await terakhir(e => e.querySelector('.wa-loc strong').textContent === 'Tugu Jogja'));
  await page.evaluate(() => { window.__lokasi = 'mati'; }); await menu('Lokasi'); await foto('hp-lokasi-mati');
  cek('lokasi yang mati diberi jalan keluarnya', (await text('.lokasiku')).includes('sedang dimatikan'));
  await klik('.lokasiku .primary'); cek('tombolnya membuka pengaturan', await ada('atur lokasi false'));
  await page.evaluate(() => { window.__lokasi = ''; }); await kembali();
  await menu('Lokasi'); await klik('.lokasiku .primary'); await wait(1300); await foto('hp-lokasi-chat');
  cek('lokasi saat ini terkirim', await page.evaluate(() => window.__calls.some(c => c.startsWith('chat sendPlace') && c.includes('"lat":-7.7713') && c.includes('"name":""'))) && await hilang('#fresh'));

  /* Kontak */
  await menu('Kontak');
  cek('kirim kontak memilih dari daftar', await text('#freshTitle') === 'Kirim kontak' && await nilai('#freshNext', e => e.disabled) && !(await text('#freshList')).includes('Grup baru'));
  await ketuk('#freshList .wa-pal', 'Sari Dewi'); await ketuk('#freshList .wa-pal', '(Anda)'); await wait(200); await foto('hp-kontak-pilih');
  await klik('#freshNext'); await wait(1300); await foto('hp-kontak-chat');
  cek('dua kontak terkirim', await ada('chat sendContacts {"chat":"12036@g.us","members":["628222@s.whatsapp.net","628111@s.whatsapp.net"]') && await page.$$eval('#msgList .m:last-child .wa-kon', l => l.length) === 2 || console.log(await page.evaluate(() => window.__calls.filter(c => c.includes('sendContacts')).join())));
  cek('sesudah semuanya chatnya tetap bisa dipakai', await hilang('#fresh') && await hilang('#galeri') && await hilang('#lampir') && await kena('#attach') && await kena('#roomCam') && !(await nilai('#tabChat', e => e.classList.contains('covered'))));
};
