# IT Lab Simulator — game edukasi Three.js

Latihan satu PC berbasis model GLB yang dibuat di Blender. Berjalan lokal tanpa backend, akun, atau koneksi ke perangkat jaringan nyata.

## Jalankan

Gunakan Node.js 22.12+ atau Node.js 24, dan pnpm 11.

```powershell
pnpm install
pnpm dev
```

Buka `http://127.0.0.1:5173/`. Jalankan melalui server, bukan membuka `index.html` langsung.

```powershell
pnpm test
pnpm build
pnpm preview
```

Build tersedia di `dist/`. Preview produksi memakai `http://127.0.0.1:4173/`.
Server hanya bind ke loopback. Dependensi terkunci di `pnpm-lock.yaml`; cache dan store package manager berada di folder project yang diabaikan Git.

## Alur yang sudah bisa dimainkan

1. Mulai praktik, klik lemari komponen, ambil item satu per satu atau satu set.
2. Bawa kotak ke meja perakitan; karakter otomatis mencari jalur di antara furnitur.
3. Pasang motherboard, CPU, pendingin, RAM, SSD, PSU, kabel ATX/EPS/SATA, lalu panel casing. Seret komponen ke tanda + atau pilih dan tekan tombol Pasang.
4. Jalankan uji daya. Komponen salah atau rakitan belum lengkap akan mendapat diagnosis tanpa kehilangan progres.
5. Bawa PC ke meja PC-01. Monitor, keyboard, dan mouse disiapkan otomatis pada prototipe ini.
6. Klik port switch 01–07, kemudian port RJ45 PC. Port 08 sudah dipakai uplink router. Kabel LAN dibuat dari posisi port GLB.
7. Jalankan tes link fisik, DHCP, dan gateway virtual. Tutorial selesai setelah semua pemeriksaan berhasil.

Kamera berpindah halus mengikuti interaksi: close-up lemari saat mengambil barang, mode meja saat merakit, lalu close-up switch saat memasang LAN. Pilih nomor port langsung pada model switch; kamera kemudian fokus ke port RJ45 belakang PC. Setelah kabel terpasang, kamera memperlihatkan jalur koneksi dan kembali ke lab setelah praktik selesai. Panel jaringan juga menyediakan tombol Lihat switch / Lihat port PC / Lihat kabel untuk inspeksi ulang tanpa mengubah progres.

Progres otomatis disimpan di `localStorage`. Refresh melanjutkan tahap dan komponen yang sudah dipasang. Tombol Ulang praktik meminta konfirmasi sebelum mereset progres tutorial pada browser ini.

## Misi dan penilaian

Tombol **Pilih misi** menyediakan tutorial, praktik mandiri, perbaikan PC yang tidak menyala, dan perbaikan jaringan. Memilih misi mengganti progres misi yang sedang aktif. Hasil terbaik setiap misi disimpan terpisah di browser.

Praktik mandiri memperbolehkan komponen dipasang dalam urutan pilihan pemain. Pilih komponen yang telah terpasang untuk melepasnya, lalu uji daya untuk memeriksa rakitan. Dalam misi perbaikan, gunakan uji daya atau periksa sambungan untuk menemukan masalah. Petunjuk tersedia di panel perakitan dan jaringan.

Nilai awal 100, dikurangi 5 untuk setiap tindakan gagal dan 10 untuk setiap petunjuk, dengan batas minimum 0. Waktu ditampilkan sebagai informasi dan tidak mengurangi nilai. Ini penilaian latihan lokal, bukan nilai resmi siswa; data tidak tersinkron antar browser atau perangkat.

WASD atau tombol panah langsung memulai praktik dari layar pembuka. Klik area 3D untuk memberi fokus keyboard. Karakter pemain ditandai label KAMU dan lingkaran hijau; karakter biru adalah NPC.

## Kontrol

| Kontrol | Fungsi |
| --- | --- |
| WASD / tombol panah | Berjalan mengikuti arah kamera |
| Klik penanda atau objek interaktif | Berjalan otomatis lalu membuka interaksi |
| E / tombol interaksi bawah | Berinteraksi dengan target misi yang dekat |
| Drag tombol kanan mouse | Memutar kamera |
| Drag kiri saat merakit | Memutar kamera PC (mode Putar) |
| Shift + drag / mode Geser | Menggeser kamera PC |
| WASD / panah saat merakit | Menggeser kamera, bukan karakter |
| Tombol + / - / Reset | Zoom dan mengembalikan kamera PC |
| Scroll mouse | Zoom |
| Drag komponen | Memasang ke titik snap aktif |
| Pilih komponen + tombol Pasang | Alternatif drag, termasuk dengan keyboard |
| Esc | Menutup panel / kembali ke lab |

## Struktur

- `src/main.js`: HUD bahasa Indonesia, inventaris, panel rakit/jaringan, penyimpanan progres.
- `src/scene.js`: GLTFLoader, dua scene (lab & perakitan), kamera, karakter, collision, navigasi grid, drag/snap, kabel prosedural.
- `src/game.js`: transisi tahap, inventaris, urutan rakit, diagnosis daya, validasi jaringan, pemulihan save.
- `src/camera.js`: pemilihan fokus kamera menurut interaksi dan interpolasi transisi.
- `tests/game.test.js`: pengujian alur dan kondisi gagal yang perlu ditangani.
- `assets/it-lab/`: model GLB, file Blender, manifest socket, dan dokumentasi aset.
- `tools/blender/`: builder, exporter, dan validator GLB.

## Batasan prototipe

- Fokus satu komputer; dua meja lainnya tersedia sebagai lingkungan.
- Karakter pemain dan NPC memakai humanoid kartun versi 3: kepala dan mata besar, senyum, proporsi ringkas, serta seragam lab putih/biru. Animasi memakai sendi bahu, siku, pinggul, lutut, pergelangan kaki, dan kepala; dilengkapi pantulan langkah, goyangan badan, squash/stretch ringan, napas idle, kedipan, dan pose membawa barang. Pengaturan pengurangan gerak menonaktifkan gerakan tambahan. Ini rig hierarki objek, belum rig skeletal dengan skin weights.
- Tutorial menggunakan perakitan berurutan; praktik mandiri memberi kebebasan urutan. Toleransi snap dibuat longgar agar mudah dipahami.
- Monitor, keyboard, dan mouse tidak perlu dipasang manual pada versi ini.
- Semua tes daya dan jaringan adalah aturan simulasi. Alamat IP yang ditampilkan merupakan contoh virtual.
- Tidak ada backend, sinkronisasi akun, audio, atau simulasi hardware/jaringan nyata.
- Belum diuji FPS pada laptop sekolah. Pixel ratio dibatasi 1,5 dan shadow map 1024 untuk menjaga beban render.

Validasi pengembangan: 15 tes (state machine, kontrol keyboard, dan alur kamera), build produksi, serta uji manual browser dari inventaris sampai selesai. Termasuk menahan WASD dari layar pembuka, kamera perakitan (putar, geser, zoom, reset), drag motherboard setelah sudut kamera diubah, close-up inventaris, pemilihan port pada model switch, transisi ke port PC dan kembali ke lab, port uplink, serta pemulihan setelah refresh.
