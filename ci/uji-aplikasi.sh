# Uji khusus MhyWa, dijalankan di dalam ci/emulator-test.sh. Tidak menautkan WhatsApp siapa pun.

layanan() { adb shell dumpsys activity services $PKG/.LinkService | grep -q "isForeground=true"; }
status() { js "String(JSON.parse(Android.status()).$1)"; }

# 1. Pertama dibuka langsung menampilkan QR sungguhan dari server WhatsApp (tidak dipindai)
periksa "halaman penautan tampil" "String(!document.querySelector('#tabLink').hidden && document.querySelector('#tabChat').hidden)" "^true$"
tunggu_js "JSON.parse(Android.status()).qrState === 'show'" 60 >/dev/null
sleep 3
periksa "QR dari WhatsApp tampil sendiri" "String(document.querySelector('#qrImg').naturalWidth)" "^640$"
layar 10_qr
layanan && lulus "layanan latar depan aktif" || gagal "layanan latar depan aktif"
adb shell dumpsys notification --noredact | grep -E "NotificationRecord.*$PKG" > "$OUT/notifikasi.txt"
[ -s "$OUT/notifikasi.txt" ] && gagal "tidak ada notifikasi ($(head -c 300 "$OUT/notifikasi.txt"))" || lulus "tidak ada notifikasi"
js "document.querySelector('#modeCode').click(); 'ok'" >/dev/null; sleep 3
periksa "pindah ke kode menutup QR" "String(JSON.parse(Android.status()).qrState === '' && !document.querySelector('#paneCode').hidden)" "^true$"
layar 11_kode
js "document.querySelector('#modeQr').click(); 'ok'" >/dev/null
tunggu_js "JSON.parse(Android.status()).qrState === 'show'" 60 >/dev/null
periksa "QR bisa dibuka lagi" "JSON.parse(Android.status()).qrState" "^show$"

# 2. Proses dimatikan paksa, layanan harus menyala sendiri
adb shell dumpsys deviceidle whitelist +$PKG >/dev/null
adb root >/dev/null 2>&1; sleep 3; adb wait-for-device
LAMA=$(adb shell pidof $PKG | tr -d '\r')
adb shell input keyevent KEYCODE_HOME
sleep 2
adb shell kill -9 $LAMA
BARU=""
for i in $(seq 1 60); do
  sleep 2
  BARU=$(adb shell pidof $PKG | tr -d '\r')
  [ -n "$BARU" ] && [ "$BARU" != "$LAMA" ] && layanan && break
done
if [ -n "$BARU" ] && [ "$BARU" != "$LAMA" ] && layanan; then lulus "menyala sendiri setelah dimatikan paksa"; else gagal "menyala sendiri setelah dimatikan paksa (lama $LAMA baru $BARU)"; fi

# 3. Tidak ditautkan dan tidak sedang dipakai, layanannya berhenti saat alarm penjaga memeriksa
sleep 5
adb shell am broadcast -n $PKG/.Wake -a app.mhywa.CHECK >/dev/null
sleep 6
layanan && gagal "berhenti sendiri kalau belum ditautkan" || lulus "berhenti sendiri kalau belum ditautkan"

# 4. Chat lama dibaca saat sambungannya mati. Isinya contoh karangan yang ditaruh langsung ke penyimpanan.
SUARA=0123456789abcdef0123456789abcdef.ogg
FOTO=fedcba9876543210fedcba9876543210.png
REKAMAN=0011223344556677889900aabbccddee.mp4
adb shell am force-stop $PKG
adb push ci/chat.sql ci/contoh/suara.ogg ci/contoh/foto.png ci/contoh/stiker.webp ci/contoh/rekaman.mp4 /data/local/tmp/ >/dev/null 2>&1
adb shell chmod 644 /data/local/tmp/chat.sql /data/local/tmp/suara.ogg /data/local/tmp/foto.png /data/local/tmp/stiker.webp /data/local/tmp/rekaman.mp4
adb shell "cat /data/local/tmp/chat.sql | run-as $PKG sqlite3 files/engine/chat.db" 2>&1 | head -3
adb shell "cat /data/local/tmp/suara.ogg | run-as $PKG sh -c 'mkdir -p files/engine/media files/engine/foto && cat > files/engine/media/$SUARA'"
adb shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'cat > files/engine/media/$FOTO'"
adb shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'cat > files/engine/foto/00112233445566778899aabbccddeeff.jpg'"
adb shell "cat /data/local/tmp/stiker.webp | run-as $PKG sh -c 'mkdir -p files/engine/stiker && cat > files/engine/stiker/a0a1a2a3a4a5a6a7a8a9b0b1b2b3b4b5.webp'"
adb shell "cat /data/local/tmp/rekaman.mp4 | run-as $PKG sh -c 'cat > files/engine/media/$REKAMAN'"
adb shell "echo '<map><boolean name=\"paired\" value=\"true\" /><boolean name=\"enabled\" value=\"false\" /></map>' | run-as $PKG sh -c 'cat > shared_prefs/mhywa.xml'"
adb shell am start -n $PKG/.MainActivity >/dev/null; sleep 8; ke_aplikasi; sambung_devtools
tunggu_js "document.querySelectorAll('#chatList .wa-row').length > 0" 20 >/dev/null
periksa "langsung ke daftar chat" "document.querySelectorAll('#chatList .wa-row').length + ' ' + document.querySelector('#chatFilter [data-tab=all] em').textContent + ' ' + document.querySelector('#chatNote').textContent.slice(0, 27)" "^3 2 Sambungannya sedang dimatik"
periksa "foto profil tampil" "String((document.querySelector('#chatList .wa-row .wa-face img')||{}).naturalWidth > 10)" "true"
layar 20_chat
# Isi halaman sampai tepi layar, tapi jamnya tetap tampil dan tombolnya tidak tertutup.
periksa "isi halaman sampai belakang jam" "(function(){ var s = screen.width / innerWidth, e = Android.edges().split(',').map(Number); return String(Math.abs(innerHeight * s - screen.height) < 3) + ' ' + (e[0] >= 20) + ' ' + (document.querySelector('#chatMore').getBoundingClientRect().top * s >= e[0]) + ' ' + ((innerHeight - document.querySelector('#chatFilter').getBoundingClientRect().bottom) * s >= e[2]) + ' ' + Android.edges(); })()" "^true true true true "
adb shell dumpsys window > "$OUT/jendela.txt" 2>&1
grep -qE "type=(ITYPE_STATUS_BAR|statusBars).*visible=true" "$OUT/jendela.txt" && lulus "jam dan baterai tetap tampil" || gagal "jam dan baterai tetap tampil"
periksa "foto sendiri tampil di tab Anda" "String(document.querySelector('#chatFilter [data-tab=set] .wa-face img').naturalWidth > 10)" "true"
periksa "ukuran tampilan mengecil" "String(Math.round(100 * screen.width / innerWidth))" "^(8[234]|7[0-9])$"
periksa "chat yang disematkan di paling atas" "document.querySelector('#chatList .wa-row').dataset.id + ' ' + !!document.querySelector('#chatList .wa-row svg.pin')" "^628222@s.whatsapp.net true$"
js "document.querySelector('#chatFilter [data-tab=status]').click(); 'ok'" >/dev/null; sleep 2
periksa "status yang dihapus ditandai merah" "document.querySelector('#stories .segs circle').getAttribute('class') + ' ' + document.querySelector('#stories .wa-del').textContent" "^gone Dihapus$"
layar 20b_status
js "document.querySelector('#stories > .wa-story').click(); 'ok'" >/dev/null; sleep 2
layar 20c_status_dibuka
js "document.querySelector('#viewSave').click(); 'ok'" >/dev/null; sleep 4
adb shell "content query --uri content://media/external/images/media --projection _display_name:relative_path:is_pending" > "$OUT/galeri.txt" 2>&1
grep -q "Status Sari Contoh.*Pictures/MhyWa/.*is_pending=0" "$OUT/galeri.txt" && lulus "status tersimpan ke Galeri" || gagal "status tersimpan ke Galeri ($(tail -c 300 "$OUT/galeri.txt"))"
js "document.querySelector('#viewBack').click(); document.querySelector('#chatFilter [data-tab=all]').click(); 'ok'" >/dev/null; sleep 1
js "document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" >/dev/null; sleep 3
periksa "isi chat dari mesin" "String(document.querySelectorAll('#msgList .m').length) + document.querySelectorAll('#msgList .m.out').length" "^82$"
periksa "media yang sudah diunduh tampil" "String(document.querySelector('#msgList .wa-pic img:not(.blur)').naturalWidth > 10)" "true"
layar 21_ruang
js "document.querySelector('#stickerPick').click(); 'ok'" >/dev/null; sleep 3
periksa "panel stiker berisi stiker yang tersimpan" "String((document.querySelector('#stickGrid img')||{}).naturalWidth) + ' ' + (Math.abs(document.querySelector('#roomWrite').getBoundingClientRect().bottom - document.querySelector('#stickers').getBoundingClientRect().top) < 2)" "^512 true$"
layar 21b_stiker
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
periksa "pesan yang disematkan tampil di atas chat" "String(!document.querySelector('#pinBar').hidden) + ' ' + document.querySelector('#pinText').textContent" "^true Ada yang paham relay"
periksa "gelombang suara digambar" "String(new Set(document.querySelector('#msgList .wa-wave path').getAttribute('d').split('v').slice(1).map(parseFloat)).size > 5)" "true"
js "document.querySelector('#msgList .wa-voice button').click(); 'ok'" >/dev/null; sleep 2
periksa "pesan suara diputar" "String(+document.querySelector('#msgList .wa-wave').getAttribute('aria-valuenow') > 0 || document.querySelector('#msgList .wa-voice span').textContent)" "true|0\\.0[1-9]"
js "window.__r=''; fetch('/media/$SUARA',{headers:{Range:'bytes=4-9'}}).then(function(r){return r.arrayBuffer().then(function(b){window.__r=r.status+' '+b.byteLength+' '+r.headers.get('Content-Range').split('/')[0]})}); 'ok'" >/dev/null; sleep 2
periksa "potongan media dilayani" "window.__r" "^206 6 bytes 4-9$"
js "window.__r=''; Promise.all(['/media/wa.db','/media/..%2Fwa.db','/kirim/../wa.db','/media/'].map(function(u){return fetch(u).then(function(r){return r.status})})).then(function(l){window.__r=l.join(' ')}); 'ok'" >/dev/null; sleep 2
periksa "sesi WhatsApp tidak bisa dibaca halaman" "window.__r" "^404 404 404 404$"
js "document.querySelector('#chatText').value='halo'; document.querySelector('#chatText').oninput(); document.querySelector('#chatSend').click(); 'ok'" >/dev/null; sleep 1
periksa "mati tidak bisa mengirim, tulisannya tetap ada" "document.querySelector('#chatText').value" "^halo$"
# Dialog peluncur emulator bisa menelan satu ketukan, jadi langkahnya dicek dan diulang paling banyak tiga kali.
for i in 1 2 3; do
  ke_aplikasi
  adb shell input keyevent KEYCODE_BACK; sleep 3
  [ "$(js "String(document.querySelector('#roomBox').hidden)")" = "true" ] && break
done
periksa "tombol kembali menutup obrolan dulu" "String(document.querySelector('#roomBox').hidden && !document.querySelector('#tabChat').hidden)" "true"
js "document.querySelector('#chatFilter [data-tab=set]').click(); 'ok'" >/dev/null; sleep 3
periksa "halaman Anda tampil" "document.querySelector('#chatTitle').textContent + ' ' + document.querySelector('#meState').textContent + ' ' + document.querySelector('#useText').textContent" "^Anda Sambungan dimatikan [0-9]+ KB"
layar 22_atur

# 4a. Layar seukuran HP, chatnya bergeser masuk dan keluar di atas daftarnya
adb shell wm size 1080x2340; adb shell wm density 420; sleep 9
ke_aplikasi
tunggu_js "document.querySelectorAll('#chatList .wa-row').length > 0" 20 >/dev/null
js "document.querySelector('#chatFilter [data-tab=set]').click(); 'ok'" >/dev/null; sleep 2
layar 22b_hp_anda
# Emulator ini mematikan animasi sistem, jadi dinyalakan lewat saklar di aplikasinya.
periksa "animasi mengikuti HP" "String(Gerak.on())" "^false$"
js "document.querySelector('#chatMotion').click(); document.querySelector('#chatFilter [data-tab=all]').click(); 'ok'" >/dev/null; sleep 2
periksa "ukuran HP memakai satu panel" "String(innerWidth < 760) + ' ' + getComputedStyle(document.querySelector('#chatRoom')).display" "^true none$"
js "document.querySelector('#chatNew').click(); 'ok'" >/dev/null; sleep 3
periksa "lembar Obrolan baru berisi kontak" "String(!document.querySelector('#fresh').hidden) + ' ' + document.querySelector('#freshList').textContent" "^true Grup baruKomunitas baru.*Sari Contoh"
layar 22e_hp_obrolan_baru
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
js "document.querySelector('#chatFilter [data-tab=status]').click(); 'ok'" >/dev/null; sleep 2
layar 22f_hp_pembaruan
js "document.querySelector('#chatFilter [data-tab=com]').click(); 'ok'" >/dev/null; sleep 2
periksa "komunitas dikelompokkan seperti di WhatsApp" "document.querySelector('#chatList .com-head').textContent + ' ' + !!document.querySelector('#chatList .wa-face.horn') + ' ' + document.querySelectorAll('#chatList .wa-row').length + ' ' + document.querySelector('#chatList .note p').textContent" "^PLK CONTOHLihat semua true 3 Grup baru .Desain. ditambahkan$"
layar 22h_hp_komunitas
js "document.querySelector('#chatFilter [data-tab=all]').click(); 'ok'" >/dev/null; sleep 2
# Emulator menggambar dengan prosesor, jadi bingkainya bisa jarang sekali. Yang dipastikan animasinya berjalan dan berakhir di tempatnya.
REKAM="window.__g=[]; window.__t=[]; window.__a=0; (function f(){ var r=document.querySelector('#chatRoom'); window.__g.push(Math.round(r.getBoundingClientRect().left)); window.__t.push(Math.round(performance.now())); window.__a=Math.max(window.__a, r.getAnimations().length); if (performance.now() - window.__t[0] < 3500) requestAnimationFrame(f); })();"
RINCI="' gerak ' + window.__g.filter(function(x, i, a){ return !i || x !== a[i - 1]; }).slice(0, 12).join(',') + ' bingkai ' + window.__t.slice(0, 9).map(function(x){ return x - window.__t[0]; }).join(',')"
js "$REKAM document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" >/dev/null; sleep 5
periksa "chat bergeser masuk" "Gerak.on() + ' ' + (window.__a > 0) + ' ' + window.__g[window.__g.length - 1] + ' ' + getComputedStyle(document.querySelector('#chatSide')).contentVisibility + ' ' + document.querySelector('#tabChat').className + $RINCI" "^true true 0 hidden wa in-room gerak"
layar 22c_hp_ruang
# Papan ketik sungguhan. Kolom ketiknya harus naik di atasnya, tidak tertutup.
adb shell settings put secure show_ime_with_hard_keyboard 1
js "window.__h = innerHeight; 'ok'" >/dev/null
TITIK=$(js "(function(){ var b = document.querySelector('#chatText').getBoundingClientRect(), k = 1080 / innerWidth; return Math.round((b.x + 60) * k) + ' ' + Math.round((b.y + b.height / 2) * k); })()")
adb shell input tap $TITIK; sleep 6
layar 22g_hp_papan_ketik
periksa "papan ketik tidak menutupi kolom ketik" "String(innerHeight < window.__h * .8) + ' ' + (document.querySelector('#roomWrite').getBoundingClientRect().bottom <= innerHeight + 1) + ' ' + (document.activeElement.id) + ' ' + (document.querySelector('#msgList .m:last-child').getBoundingClientRect().bottom <= document.querySelector('#roomWrite').getBoundingClientRect().top + 1)" "^true true chatText true$"
adb shell input keyevent KEYCODE_BACK; sleep 4
periksa "papan ketik tertutup, layarnya penuh lagi" "String(Math.abs(innerHeight - window.__h) < 2) + ' ' + document.querySelector('#roomBox').hidden" "^true false$"
adb shell settings put secure show_ime_with_hard_keyboard 0
js "$REKAM window.onAndroidBack(); 'ok'" >/dev/null; sleep 5
periksa "chat bergeser keluar" "Gerak.on() + ' ' + (window.__a > 0) + ' ' + document.querySelector('#roomBox').hidden + ' ' + getComputedStyle(document.querySelector('#chatSide')).contentVisibility + ' ' + document.querySelector('#tabChat').className + $RINCI" "^true true true visible wa gerak"
js "document.querySelector('#chatMore').click(); 'ok'" >/dev/null; sleep 2
layar 22d_hp_pilihan
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
periksa "pilihan tertutup lagi" "String(document.querySelector('#sheet').hidden)" "true"
adb shell wm size reset; adb shell wm density reset; sleep 9
# WebView kadang salah memperbesar halaman kalau kerapatan layarnya diganti saat aplikasinya hidup, jadi aplikasinya dibuka ulang.
catat "INFO  sesudah ganti layar $(js "devicePixelRatio + ' ' + visualViewport.scale.toFixed(2) + ' ' + Math.round(visualViewport.width) + ' ' + innerWidth")"
adb shell am force-stop $PKG; sleep 2; adb shell am start -n $PKG/.MainActivity >/dev/null; sleep 9
ke_aplikasi
catat "INFO  sesudah dibuka ulang $(js "devicePixelRatio + ' ' + visualViewport.scale.toFixed(2) + ' ' + Math.round(visualViewport.width) + ' ' + innerWidth")"
tunggu_js "document.querySelectorAll('#chatList .wa-row').length > 0" 20 >/dev/null
periksa "kembali ke ukuran tablet tetap rapi" "String(innerWidth >= 760) + ' ' + (Math.abs(innerWidth * 100 / screen.width - 120) < 4) + ' ' + (Math.abs(innerHeight * screen.width / innerWidth - screen.height) < 3)" "^true true true$"

# 4b. Rekaman suara dan kamera sungguhan di HP, hasilnya ditampung halaman
for i in RECORD_AUDIO CAMERA READ_MEDIA_IMAGES READ_MEDIA_VIDEO; do adb shell pm grant $PKG android.permission.$i; done
# Kamera di dalam aplikasi. Sambungannya sedang mati, jadi pura pura tersambung supaya kameranya mau dibuka.
# Dulu muncul gambar tombol putar abu-abu sebelum kameranya siap. Kameranya ditahan sebentar, lalu titik tengah layarnya dilihat.
js "ChatView.kit.online = function(){ return true; }; var m=navigator.mediaDevices, asli=m.getUserMedia.bind(m); m.getUserMedia=function(o){ return new Promise(function(r){ setTimeout(r, 9000); }).then(function(){ m.getUserMedia=asli; return asli(o); }); }; Kamera.open('pick'); 'ok'" >/dev/null; sleep 4
layar 23_kamera_menunggu
TENGAH=$(adb exec-out screencap | python3 -c "
import sys, struct
d = sys.stdin.buffer.read(); w, h = struct.unpack('<II', d[:8]); n = (len(d) - w * h * 4)
t = [d[n + (y * w + x) * 4 + k] for y in range(h * 3 // 10, h * 6 // 10, 20) for x in range(w * 3 // 10, w * 7 // 10, 20) for k in range(3)]
a = [d[n + (y * w + x) * 4 + k] for y in range(h // 60, h // 11, 4) for x in range(w * 94 // 100, w - 8, 4) for k in range(3)]
print(max(t), max(a))")
UJUNG=${TENGAH#* }; TENGAH=${TENGAH% *}
[ "${UJUNG:-0}" -gt 120 ] && lulus "tombol kamera di pojok kanan atas terlihat ($UJUNG)" || gagal "tombol kamera di pojok kanan atas terlihat ($UJUNG)"
[ "${TENGAH:-255}" -lt 12 ] && lulus "layar kamera hitam selama menunggu (paling terang $TENGAH)" || gagal "layar kamera hitam selama menunggu (paling terang $TENGAH)"
tunggu_js "document.querySelector('#camLive').videoWidth > 0" 25 >/dev/null; sleep 3
periksa "kamera jalan di dalam aplikasi" "document.querySelector('#camLive').videoWidth + 'x' + document.querySelector('#camLive').videoHeight + ' ' + document.querySelector('#camNote').hidden" "^[1-9][0-9]+x[1-9][0-9]+ true$"
js "window.__d=''; navigator.mediaDevices.enumerateDevices().then(function(l){ window.__d=l.filter(function(d){ return d.kind==='videoinput'; }).map(function(d){ return d.label || 'tanpa nama'; }).join(' | '); }); 'ok'" >/dev/null; sleep 2
catat "INFO  lensa utama $(js "Android.lenses()"), daftar $(js "window.__d")"
periksa "kamera memakai lensa utama belakang" "(function(){ var m=JSON.parse(Android.lenses()).back, n=(/camera2? (\\d+), facing back/.exec(Kamera.lens)||[])[1]; return (n!==undefined && (+n===m.n || n===m.id)) + ' ' + Kamera.lens; })()" "^true "
periksa "deretan foto terbaru tampil" "String((document.querySelector('#camStrip img')||{}).naturalWidth > 1)" "^true$"
layar 23a_kamera_halaman
js "window.__kap=''; try { new ImageCapture(document.querySelector('#camLive').srcObject.getVideoTracks()[0]).getPhotoCapabilities().then(function(c){ window.__kap=c.imageWidth.max+'x'+c.imageHeight.max; }, function(e){ window.__kap=String(e); }); } catch (e) { window.__kap=String(e); } 'ok'" >/dev/null; sleep 2
js "document.querySelector('#camSnap').click(); 'ok'" >/dev/null
tunggu_js "!document.querySelector('#camShot').hidden" 25 >/dev/null; sleep 2
catat "INFO  asal foto $(js "Kamera.how + ', lensa paling besar ' + window.__kap + ', hasil ' + document.querySelector('#camView img').naturalWidth + 'x' + document.querySelector('#camView img').naturalHeight")"
periksa "hasil jepretan dilihat dulu" "String(!document.querySelector('#camShot').hidden) + ' ' + ((document.querySelector('#camView img')||{}).naturalWidth > 200)" "^true true$"
layar 23b_kamera_hasil
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 4
js "document.querySelector('#camStrip button').click(); 'ok'" >/dev/null; sleep 4
periksa "foto dari deretan bisa dipakai" "String(!document.querySelector('#camShot').hidden) + ' ' + ((document.querySelector('#camView img')||{}).naturalWidth > 1)" "^true true$"
js "window.onAndroidBack(); window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
periksa "kamera dilepas saat ditutup" "String(document.querySelector('#cam').hidden) + ' ' + document.querySelector('#camLive').srcObject" "^true null$"
# Kamera dan mikrofon sekaligus, seperti yang diminta mode video di WebView baru. Dulu gagal karena izin pengaturan suara belum ditulis.
js "window.__av=''; navigator.mediaDevices.getUserMedia({audio:true, video:{facingMode:'environment'}}).then(function(s){ window.__av='jalan ' + s.getAudioTracks().length + ' ' + s.getVideoTracks().length + ' ' + s.getAudioTracks()[0].readyState; s.getTracks().forEach(function(t){ t.stop(); }); }, function(e){ window.__av='gagal ' + e.name + ' ' + e.message; }); 'ok'" >/dev/null
tunggu_js "window.__av !== ''" 25 >/dev/null
periksa "kamera dan mikrofon bisa dipakai bersamaan" "window.__av" "^jalan 1 1 live$"
js "Kamera.open('pick'); 'ok'" >/dev/null
tunggu_js "document.querySelector('#camLive').videoWidth > 0" 25 >/dev/null; sleep 2
js "document.querySelector('#camMovie').click(); 'ok'" >/dev/null; sleep 5
periksa "mode video menampilkan kamera" "document.querySelector('#camNote').hidden + ' ' + (document.querySelector('#camLive').videoWidth > 0) + ' ' + document.querySelector('#camLive').classList.contains('siap')" "^true true true$"
layar 23e_kamera_video
catat "INFO  perekam MP4 di WebView ini $(js "['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].filter(function(t){ return window.MediaRecorder && MediaRecorder.isTypeSupported(t); }).join(' | ') || 'tidak ada'")"
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
# Ukuran foto. Tabletnya rebah, jadi 3:4 menjadi 4:3 dan seterusnya.
js "Kamera.open('pick'); 'ok'" >/dev/null
tunggu_js "document.querySelector('#camLive').videoWidth > 0" 25 >/dev/null; sleep 2
n=0
for u in "3:4 1.33" "9:16 1.78" "1:1 1.00" "Full LAYAR"; do
  n=$((n+1)); nama=${u% *}; mau=${u#* }
  js "document.querySelector('#camSize').click(); document.querySelectorAll('#camSizes button')[$((n-1))].click(); 'ok'" >/dev/null; sleep 2
  layar "23c_ukuran_$n"
  js "window.__k=(function(b){ return b.clientWidth / b.clientHeight; })(document.querySelector('#camBox')); window.__m='$mau' === 'LAYAR' ? (function(b){ return b.clientWidth / b.clientHeight; })(document.querySelector('.cam-stage')) : $([ "$mau" = LAYAR ] && echo 0 || echo "$mau"); document.querySelector('#camSnap').click(); 'ok'" >/dev/null
  tunggu_js "!document.querySelector('#camShot').hidden && document.querySelector('#camView img').naturalWidth > 0" 25 >/dev/null; sleep 1
  periksa "foto ukuran $nama" "(function(i){ var r=i.naturalWidth/i.naturalHeight; return (Math.abs(r-window.__m)<.02 && Math.abs(window.__k-window.__m)<.02) + ' ' + i.naturalWidth + 'x' + i.naturalHeight + ' ' + Kamera.how; })(document.querySelector('#camView img'))" "^true "
  js "window.onAndroidBack(); 'ok'" >/dev/null
  tunggu_js "document.querySelector('#camLive').videoWidth > 0" 25 >/dev/null; sleep 2
done
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
# Galeri HP di dalam aplikasi, dengan satu video sungguhan di album Kamera
adb shell mkdir -p /sdcard/DCIM/Camera
adb push ci/contoh/rekaman.mp4 /sdcard/DCIM/Camera/VID_CONTOH.mp4 >/dev/null 2>&1
adb push ci/contoh/foto.png /sdcard/Pictures/Contoh.png >/dev/null 2>&1
for f in DCIM/Camera/VID_CONTOH.mp4 Pictures/Contoh.png; do adb shell content call --uri content://media --method scan_file --arg /storage/emulated/0/$f >/dev/null 2>&1; done
sleep 3
js "document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" >/dev/null; sleep 3
js "document.querySelector('#attach').click(); 'ok'" >/dev/null; sleep 4
periksa "panel lampiran berisi foto dari HP" "document.querySelectorAll('#lamMenu button').length + ' ' + (document.querySelectorAll('#lamGrid .foto').length > 1) + ' ' + ((document.querySelector('#lamGrid .foto img')||{}).naturalWidth > 1) + ' ' + (Math.abs(document.querySelector('#roomWrite').getBoundingClientRect().bottom - document.querySelector('#lampir').getBoundingClientRect().top) < 2)" "^7 true true true$"
layar 25a_lampiran
js "document.querySelector('#lamMenu button').click(); 'ok'" >/dev/null; sleep 4
js "document.querySelector('#galTitle').click(); 'ok'" >/dev/null; sleep 3
periksa "album HP terbaca" "document.querySelector('#galAlbums').textContent" "^Terbaru[0-9]+.*(Camera|Pictures)[0-9]"
layar 25b_galeri_album
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
js "document.querySelectorAll('#galGrid .foto b').forEach(function(b,i){ if (i < 2) b.click(); }); 'ok'" >/dev/null; sleep 2
layar 25c_galeri
js "document.querySelector('#galSee').click(); 'ok'" >/dev/null; sleep 4
periksa "pratinjau memuat foto dan video dari HP" "document.querySelector('#galCount').textContent + ' ' + !!document.querySelector('#lihatRol img') + ' ' + ((document.querySelector('#lihatRol img')||{}).naturalWidth > 1) + ' ' + ((document.querySelector('#lihatRol video')||{}).videoWidth || 'gambar')" "^2 dipilih true true 320$"
layar 25d_pratinjau
js "window.__ambil=''; window.__lama=window.onItem; window.onItem=function(e,f){ window.__ambil += (e || f.mime + ' ' + (f.size > 300)) + ';'; }; window.onGallery && 0; var g=window.onGallery; window.onGallery=function(e,r){ window.onGallery=g; var a=r.items.filter(function(x){return !x.video})[0], b=r.items.filter(function(x){return x.video})[0]; Android.takeItem(a.id,false,false); Android.takeItem(b.id,true,false); }; Android.gallery('',0); 'ok'" >/dev/null; sleep 5
periksa "foto dan video galeri siap dikirim" "window.__ambil" "^image/jpeg true;video/mp4 true;$"
js "window.onItem=window.__lama; window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
# Lokasi sungguhan dari GPS emulator
for i in ACCESS_COARSE_LOCATION ACCESS_FINE_LOCATION; do adb shell pm grant $PKG android.permission.$i; done
adb shell cmd location set-location-enabled true >/dev/null 2>&1
# GPS emulator tidak selalu menjawab, jadi sumbernya diganti sumber uji bawaan Android. Aplikasinya tetap bertanya lewat jalur yang sama.
# adb di sini berjalan sebagai root, sedangkan sumber uji hanya boleh dipasang oleh pengguna shell (2000).
GPS="adb shell su 2000 cmd location providers"
{ adb emu geo fix 110.3775 -7.7713
  adb shell appops set com.android.shell android:mock_location allow
  $GPS add-test-provider gps
  $GPS set-test-provider-enabled gps true; } > "$OUT/lokasi.txt" 2>&1
( for i in $(seq 1 30); do $GPS set-test-provider-location gps --location -7.7713,110.3775 --accuracy 10 2>&1 | head -4 >> "$OUT/lokasi.txt"; sleep 1; done ) &
js "document.querySelector('#attach').click(); document.querySelectorAll('#lamMenu button')[2].click(); 'ok'" >/dev/null
tunggu_js "/Akurat/.test((document.querySelector('.lokasiku')||{}).textContent)" 25 >/dev/null
js "window.__l=''; window.__p=window.onPlace; window.onPlace=function(e,p){ window.__l = e || p.lat.toFixed(3) + ' ' + p.lon.toFixed(3); window.__p(e,p); }; Android.where(); 'ok'" >/dev/null; sleep 9
periksa "lokasi HP terbaca" "window.__l + ' ' + document.querySelector('.lokasiku').textContent" "^-7.77[0-9] 110.37[0-9] Akurat"
layar 25e_lokasi
adb shell dumpsys location 2>/dev/null | head -120 >> "$OUT/lokasi.txt"
js "window.onPlace=window.__p; window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
# Polling dan acara yang tersimpan, suaranya dihitung mesin
periksa "polling dan acara tampil dari mesin" "[].map.call(document.querySelectorAll('#msgList .wa-opt'), function(o){ return o.textContent; }).join() + ' ' + (document.querySelector('#msgList .wa-acara')||{}).textContent" "^Senin2,Selasa0 .*Uji alat"
js "document.querySelector('#msgList .wa-opt').scrollIntoView({block:'center'}); 'ok'" >/dev/null; sleep 2
layar 25f_polling
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
# Rekaman dari halaman dipotong potong, harus dirapikan jadi MP4 biasa yang bisa diputar.
js "window.__v=''; fetch('/media/$REKAMAN').then(function(r){return r.arrayBuffer()}).then(function(b){ var t=''; new Uint8Array(b).forEach(function(c){t+=String.fromCharCode(c)}); window.onShot=function(e,f){ if(e){window.__v=e;return} var v=document.createElement('video'); v.onloadedmetadata=function(){window.__v=f.mime+' '+v.videoWidth+' '+(v.duration>1.5&&v.duration<2.6)}; v.onerror=function(){window.__v='tidak bisa diputar'}; v.src='/kirim/v/'+f.file; window.__el=v; fetch('/kirim/v/'+f.file).then(function(r){return r.text()}).then(function(s){window.__u=String(s.indexOf('moof')<0)}) }; Android.shot('', btoa(t), true, 'video/mp4') }); 'ok'" >/dev/null; sleep 6
periksa "video dari halaman dirapikan" "window.__v + ' ' + window.__u" "^video/mp4 320 true true$"
js "window.__rek=''; window.onRecord=function(s,f,d){window.__rek+=s+(d>1?' panjang':'')+';'}; Android.startRecord(); 'ok'" >/dev/null; sleep 4
js "Android.stopRecord(true); 'ok'" >/dev/null; sleep 2
periksa "rekaman suara jalan" "window.__rek" "^mulai;selesai panjang;$"
js "window.__foto=''; window.onAttach=function(e,f){if(e||f)window.__foto=e||f.mime+' '+(f.size>2000)}; Android.takePhoto(); 'ok'" >/dev/null; sleep 8
for i in 1 2 3; do python3 ci/ui.py has "^(NEXT|Next|While using the app)$" >/dev/null 2>&1 && python3 ci/ui.py tap "^(NEXT|Next|While using the app)$"; sleep 1; done
layar 23_kamera
adb shell input keyevent KEYCODE_CAMERA; sleep 6
layar 24_jepret
python3 ci/ui.py tap "^(Done|OK|Selesai)$"; sleep 6
ke_aplikasi
periksa "foto dari kamera siap dikirim" "window.__foto" "^image/jpeg true$"

# 5. Dinyalakan lagi. Mesinnya tahu nomor ini belum tertaut, jadi halamannya kembali ke QR.
js "document.querySelector('#power').click(); 'ok'" >/dev/null
tunggu_js "JSON.parse(Android.status()).qrState === 'show'" 60 >/dev/null
sleep 2
periksa "dinyalakan tanpa tautan kembali ke QR" "String(!document.querySelector('#tabLink').hidden) + ' ' + JSON.parse(Android.info()).paired + ' ' + JSON.parse(Android.status()).running" "^true false true$"

# 6. HP dinyalakan ulang, sambungannya ikut menyala
adb reboot
sleep 20
adb wait-for-device
for i in $(seq 1 90); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
  sleep 4
done
HIDUP=0
for i in $(seq 1 45); do
  sleep 4
  layanan && { HIDUP=1; break; }
done
[ $HIDUP = 1 ] && lulus "menyala sendiri setelah HP dinyalakan ulang" || gagal "menyala sendiri setelah HP dinyalakan ulang"
adb shell input keyevent 82
sleep 10
adb shell am start -n $PKG/.MainActivity >/dev/null
sleep 8
ke_aplikasi
sambung_devtools
layar 30_setelah_reboot

# 7. Dimatikan benar benar berhenti
js "Android.stop(); 'ok'" >/dev/null
sleep 6
periksa "mesin mati" "String(JSON.parse(Android.status()).running)" "^false$"
layanan && gagal "layanan berhenti" || lulus "layanan berhenti"
