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
adb shell am force-stop $PKG
adb push ci/chat.sql ci/contoh/suara.ogg ci/contoh/foto.png /data/local/tmp/ >/dev/null 2>&1
adb shell chmod 644 /data/local/tmp/chat.sql /data/local/tmp/suara.ogg /data/local/tmp/foto.png
adb shell "cat /data/local/tmp/chat.sql | run-as $PKG sqlite3 files/engine/chat.db" 2>&1 | head -3
adb shell "cat /data/local/tmp/suara.ogg | run-as $PKG sh -c 'mkdir -p files/engine/media files/engine/foto && cat > files/engine/media/$SUARA'"
adb shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'cat > files/engine/media/$FOTO'"
adb shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'cat > files/engine/foto/00112233445566778899aabbccddeeff.jpg'"
adb shell "echo '<map><boolean name=\"paired\" value=\"true\" /><boolean name=\"enabled\" value=\"false\" /></map>' | run-as $PKG sh -c 'cat > shared_prefs/mhywa.xml'"
adb shell am start -n $PKG/.MainActivity >/dev/null; sleep 8; ke_aplikasi; sambung_devtools
tunggu_js "document.querySelectorAll('#chatList .wa-row').length > 0" 20 >/dev/null
periksa "langsung ke daftar chat" "document.querySelectorAll('#chatList .wa-row').length + ' ' + document.querySelector('#chatFilter [data-tab=all] em').textContent + ' ' + document.querySelector('#chatNote').textContent.slice(0, 27)" "^2 1 Sambungannya sedang dimatik"
periksa "foto profil tampil" "String((document.querySelector('#chatList .wa-row .wa-face img')||{}).naturalWidth > 10)" "true"
layar 20_chat
periksa "foto sendiri tampil di tab Anda" "String(document.querySelector('#chatFilter [data-tab=set] .wa-face img').naturalWidth > 10)" "true"
periksa "ukuran tampilan mengecil" "String(Math.round(100 * screen.width / innerWidth))" "^(8[234]|7[0-9])$"
periksa "chat yang disematkan di paling atas" "document.querySelector('#chatList .wa-row').dataset.id + ' ' + !!document.querySelector('#chatList .wa-row svg.pin')" "^628222@s.whatsapp.net true$"
js "document.querySelector('#chatFilter [data-tab=status]').click(); 'ok'" >/dev/null; sleep 2
periksa "status yang dihapus ditandai merah" "document.querySelector('#stories .segs circle').getAttribute('class') + ' ' + document.querySelector('#stories .wa-del').textContent" "^gone Dihapus$"
layar 20b_status
js "document.querySelector('#stories .wa-story').click(); 'ok'" >/dev/null; sleep 2
layar 20c_status_dibuka
js "document.querySelector('#viewSave').click(); 'ok'" >/dev/null; sleep 4
adb shell "content query --uri content://media/external/images/media --projection _display_name:relative_path:is_pending" > "$OUT/galeri.txt" 2>&1
grep -q "Status Sari Contoh.*Pictures/MhyWa/.*is_pending=0" "$OUT/galeri.txt" && lulus "status tersimpan ke Galeri" || gagal "status tersimpan ke Galeri ($(tail -c 300 "$OUT/galeri.txt"))"
js "document.querySelector('#viewBack').click(); document.querySelector('#chatFilter [data-tab=all]').click(); 'ok'" >/dev/null; sleep 1
js "document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" >/dev/null; sleep 3
periksa "isi chat dari mesin" "String(document.querySelectorAll('#msgList .m').length) + document.querySelectorAll('#msgList .m.out').length" "^62$"
periksa "media yang sudah diunduh tampil" "String(document.querySelector('#msgList .wa-pic img:not(.blur)').naturalWidth > 10)" "true"
layar 21_ruang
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
adb shell wm size 1080x2340; adb shell wm density 420; sleep 6
ke_aplikasi
layar 22b_hp_anda
# Emulator ini mematikan animasi sistem, jadi dinyalakan lewat saklar di aplikasinya.
periksa "animasi mengikuti HP" "String(Gerak.on())" "^false$"
js "document.querySelector('#chatMotion').click(); document.querySelector('#chatFilter [data-tab=all]').click(); 'ok'" >/dev/null; sleep 2
periksa "ukuran HP memakai satu panel" "String(innerWidth < 760) + ' ' + getComputedStyle(document.querySelector('#chatRoom')).display" "^true none$"
REKAM="window.__g=[]; (function f(){ window.__g.push(Math.round(document.querySelector('#chatRoom').getBoundingClientRect().left)); if (window.__g.length < 70) requestAnimationFrame(f); })();"
HALUS="window.__g.filter(function(x, i, a){ return x > 0 && x < innerWidth && a.indexOf(x) === i; }).length"
js "$REKAM document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" >/dev/null; sleep 5
periksa "chat bergeser masuk" "String($HALUS > 2) + ' ' + window.__g[69] + ' ' + getComputedStyle(document.querySelector('#chatSide')).visibility + ' ' + document.querySelector('#tabChat').className" "^true 0 hidden wa in-room$"
layar 22c_hp_ruang
js "$REKAM window.onAndroidBack(); 'ok'" >/dev/null; sleep 5
periksa "chat bergeser keluar" "String($HALUS > 2) + ' ' + document.querySelector('#roomBox').hidden + ' ' + getComputedStyle(document.querySelector('#chatSide')).visibility + ' ' + document.querySelector('#tabChat').className" "^true true visible wa$"
js "document.querySelector('#chatMore').click(); 'ok'" >/dev/null; sleep 2
layar 22d_hp_pilihan
js "window.onAndroidBack(); 'ok'" >/dev/null; sleep 2
periksa "pilihan tertutup lagi" "String(document.querySelector('#sheet').hidden)" "true"
adb shell wm size reset; adb shell wm density reset; sleep 6
ke_aplikasi

# 4b. Rekaman suara dan kamera sungguhan di HP, hasilnya ditampung halaman
adb shell pm grant $PKG android.permission.RECORD_AUDIO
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
