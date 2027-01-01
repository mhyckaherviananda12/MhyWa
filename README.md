# MhyWa

Aplikasi Android untuk membuka WhatsApp dari HP atau tablet lain. Cukup pindai QR, lalu semua chat bisa dibaca dan dibalas dari sini. Tidak ada bot dan tidak ada AI, jadi tidak ada pesan yang terkirim selain yang ditulis sendiri.

Bagian WhatsApp di sini disalin dari MhyAi lalu dipisahkan. Kedua aplikasi berdiri sendiri dan bisa dipasang bersamaan.

Yang bisa dilakukan

- Menautkan lewat QR, atau lewat kode kalau WhatsApp-nya ada di HP yang sama
- Membaca dan membalas chat pribadi dan grup, memberi reaksi, meneruskan pesan, dan menarik pesan sendiri
- Mengirim foto, video, dan berkas sampai 64 MB, serta pesan suara sampai lima menit
- Memilih foto dan video dari galeri di dalam aplikasi, lengkap dengan album, pilih banyak, pratinjau, keterangan, dan kualitas HD
- Mengirim lokasi, kontak, polling, dan acara dari panel di tombol plus, serta memilih jawaban polling
- Mengambil foto dan video dengan kamera di dalam aplikasi, lengkap dengan kilat, pilihan ukuran 3:4, 9:16, 1:1, dan Full, perbesaran, filter, dan deretan foto terbaru. Fotonya diambil penuh dari sensor kalau HP-nya mendukung
- Mengirim stiker dan GIF dari panel stiker, termasuk stiker bersuara, favorit dari HP utama, dan stiker buatan sendiri dari foto
- Melihat dan membalas status, mengunduhnya, serta membuat status tulisan, foto, dan video
- Melihat catatan panggilan. Menelepon dan menjawabnya tetap dari HP utama, karena perangkat tertaut tidak bisa menelepon
- Menyaring chat yang belum dibaca, favorit, dan grup, membuka arsip dan komunitas, serta mengumpulkan pesan berbintang
- Mencari chat, memulai chat baru dari kontak atau nomor yang belum disimpan, serta membuat grup dan komunitas
- Mengambil pesan lama dari HP utama

Catatan

- Lokasi hanya dibaca saat tombol Lokasi ditekan. Nama alamat dan pencarian tempat memakai layanan alamat bawaan HP, jadi butuh internet
- Menjawab hadir atau tidak di sebuah acara tetap dari HP utama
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
