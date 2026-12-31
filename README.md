# MhyWa

Aplikasi Android untuk membuka WhatsApp dari HP atau tablet lain. Cukup pindai QR, lalu semua chat bisa dibaca dan dibalas dari sini. Tidak ada bot dan tidak ada AI, jadi tidak ada pesan yang terkirim selain yang ditulis sendiri.

Bagian WhatsApp di sini disalin dari MhyAi lalu dipisahkan. Kedua aplikasi berdiri sendiri dan bisa dipasang bersamaan.

Yang bisa dilakukan

- Menautkan lewat QR, atau lewat kode kalau WhatsApp-nya ada di HP yang sama
- Membaca dan membalas chat pribadi dan grup, memberi reaksi, meneruskan pesan, dan menarik pesan sendiri
- Mengirim foto, video, dan berkas sampai 64 MB, foto langsung dari kamera, pesan suara sampai lima menit, dan stiker yang pernah diunduh
- Melihat dan membalas status
- Melihat catatan panggilan. Menelepon dan menjawabnya tetap dari HP utama, karena perangkat tertaut tidak bisa menelepon
- Menyaring chat yang belum dibaca, favorit, dan grup, membuka arsip dan komunitas, serta mengumpulkan pesan berbintang
- Mencari chat dan memulai chat baru dari kontak
- Mengambil pesan lama dari HP utama

Catatan

- Foto, video, dan berkas baru diunduh saat diketuk
- Pesan yang dihapus pengirimnya tetap terbaca di sini dengan tanda merah
- Media sekali lihat tidak dikirim WhatsApp ke perangkat tertaut, jadi yang tampil hanya tandanya
- Tanda sudah dibaca tidak dikirim, kecuali dinyalakan di Pengaturan
- Semua chat disimpan di HP itu saja, dan terhapus saat tautannya diputus

Susunan folder

- `go/engine` berisi mesin WhatsApp (pustaka whatsmeow) beserta ujinya
- `app` berisi aplikasi Android
- `ci` berisi uji layar dan uji emulator

Setiap perubahan di cabang `main` dibangun oleh GitHub Actions. APK rilisnya ada di cabang `apk-output` tanpa tanda tangan, karena repo ini publik dan kunci tanda tangan tidak boleh disimpan di sini.

Sambungan ke WhatsApp memakai jalur tidak resmi, jadi nomor yang dipakai bisa saja dibatasi atau diblokir.
