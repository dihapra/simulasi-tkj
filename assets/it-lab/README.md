# IT Lab Simulator — aset Blender tahap pertama

Blockout dan aset modular berdasarkan referensi `IT_Lab_Simulator_LowPoly`.
Ini hasil tahap pembuatan aset, belum implementasi gameplay Three.js.

## File utama

- `it_lab_cartoon_v03.blend`: versi aktif dengan karakter kartun ramah dan scene `Cartoon_Design_v03`. Scene review memuat animasi 40 frame dari pose game. Preview: `output/preview/cartoon-v03.png` dan `output/preview/cartoon-walk-v03.gif` pada root project.
- `it_lab_humanoid_v02.blend`: lab yang sudah diperbarui dengan karakter humanoid, ditambah scene `Humanoid_Design_v02` untuk meninjau kedua karakter. Preview tersedia di `output/preview/humanoid-v02.png` pada root project.
- `it_lab_blockout.blend`: proyek editable, berisi scene lab dan scene PC terpisah. Scene bawaan pengguna tetap disimpan.
- `lab_environment.glb`: ruangan, furnitur, tiga workstation, periferal, inventaris, router/switch, dua karakter humanoid kartun versi 3, dan titik interaksi. Tidak memuat PC preview, kamera, atau lampu studio.
- `pc_modular.glb`: PC pada origin `(0,0,0)` dengan 12 grup komponen dan 13 titik socket. Semua komponen diekspor dalam posisi terpasang.
- `asset-manifest.json`: nama node, urutan tutorial, posisi pemasangan, offset snap, port, dan workstation dalam koordinat Three.js.
- `lab-overview.png` / `pc-detail.png`: preview hasil render.
- `validation-report.json`: hasil pemeriksaan struktur file GLB yang benar-benar diekspor.

## Buka di Blender

Pilih scene `ITLab_Blockout_v01` untuk lab; `ITLab_PC_Modular_v01` untuk PC.
Di scene PC, panel samping diletakkan di lantai untuk memperlihatkan interior. Ekspor GLB menggunakan posisi panel terpasang yang tersimpan di `installed_position`.

Lab menggunakan contoh ukuran 12 x 8 x 3,2 meter, bukan pengukuran sekolah asli.
Tiga meja berisi monitor, keyboard, mouse, dan marker posisi PC. Meja rakit menampilkan duplikat preview PC. Karakter versi 2 memiliki bahu lebih lebar, torso menyempit ke pinggang, leher pendek, rahang, serta bentuk siku, pergelangan, paha, lutut, dan betis. Seragam putih dan biru membedakan pemain dan NPC. Karakter belum memiliki rig skeletal; gerakan game memakai pivot bahu dan pinggul dari glTF extras.

Versi aktif adalah kartun versi 3: kepala dan mata lebih besar, wajah tersenyum, rambut berlapis, tubuh ringkas, dan tangan membulat. Metadata `motion_group` serta `animation_joint_positions_gltf` mengatur hierarki sendi runtime, termasuk siku dan lutut yang bisa menekuk. Koordinat metadata sendi sudah dalam glTF. Animasi dibuat oleh `src/walk.js` dan diterapkan oleh `src/character.js`; semua bagian mata ditandai `blink`. Scene review memakai hierarki objek dengan keyframe, bukan armature skeletal.

## Integrasi Three.js

1. Muat environment dan PC dengan `GLTFLoader`.
2. Gunakan `asset-manifest.json` sebagai pemetaan nama node. Properti khusus Blender tersedia sebagai glTF extras / `Object3D.userData`.
3. Untuk kamera tampak atas, sembunyikan empat node `environment.hideInCutaway`. Dinding tersebut tetap ada di GLB untuk eksplorasi dalam ruangan.
4. Clone root `PC_Modular` untuk tiap unit. Jangan menaruh seluruh `gltf.scene` di origin yang berbeda-beda tanpa root yang jelas.
5. Mode rakit: pertahankan `Part_Case`, lalu sembunyikan komponen yang belum dipasang. Titik pemasangan berada di bawah root PC, sehingga tetap tersedia ketika komponen disembunyikan.
6. Pasang komponen dengan `installedPosition`. Alternatifnya, pakai `socket.position - snapOffset`; offset diperlukan terutama untuk kabel yang origin-nya berada di dasar casing. Arah dan posisi dihitung pada koordinat lokal root PC.
7. Port PC bernama `Socket_LAN_PC01`; pada clone, cari port melalui root unit tersebut. Port switch 01–07 untuk PC; port 08 sudah dipakai uplink router.
8. Bentuk kabel LAN secara prosedural di runtime berdasarkan posisi dunia kedua port. Kabel ATX/EPS/SATA di dalam PC merupakan mesh statis yang dapat ditampilkan sesuai progres.
9. Marker meja dan periferal sudah tersedia sebagai objek terpisah; visibilitas dan statusnya harus dikendalikan state gameplay.

Koordinat Blender `(x,y,z)` dikonversi exporter menjadi glTF `(x,z,-y)`.
Jangan mengonversi koordinat dari manifest sekali lagi. Skala aset 1 unit = 1 meter.

## Cakupan dan batasan

- Termasuk casing terbuka, motherboard, CPU, pendingin, RAM, SSD SATA, PSU, ATX, EPS, data SATA, daya SATA, dan panel samping.
- Model adalah penyederhanaan edukatif; bukan spesifikasi kompatibilitas hardware nyata.
- Belum ada WASD, drag-and-snap, validasi uji daya, misi, atau tes jaringan. Itu dikerjakan pada tahap Three.js.
- Pencahayaan preview memakai lampu Blender; belum baked dan tidak ikut dalam GLB.
- Geometri low-poly sudah ringan, tetapi objek statis masih terpisah untuk pengeditan. Gabungkan mesh statis menurut material / gunakan instancing sebelum optimasi produksi. Belum ada pengukuran FPS pada laptop sekolah.

## Regenerasi dan verifikasi

Builder: `tools/blender/build_lab.py`; exporter: `tools/blender/export_lab.py`.
Jalankan builder di file Blender baru; builder menolak jika scene ITLab sudah ada agar tidak menimpa pekerjaan. Jalankan exporter setelah kedua scene tersedia. Exporter menyimpan ulang file output pada folder ini.

Untuk karakter versi 2, jalankan `tools/blender/upgrade_humanoid.py` pada scene lab yang sudah melalui refinement. Script membangun ulang hanya dua hierarki karakter, mengekspor environment, dan menyimpan `it_lab_humanoid_v02.blend`. Jalankan `tools/blender/preview_humanoid.py` untuk membuat ulang scene studio dan render. File blockout awal tetap tersedia.

Untuk versi aktif, jalankan `tools/blender/upgrade_cartoon.py`, lalu `tools/blender/preview_cartoon.py`. Script `tools/blender/animate_cartoon_preview.py` memakai sampel pose dari `output/preview/cartoon-motion.json` yang dihasilkan dengan memanggil `walkPose()` dari game, lalu membuat keyframe review dan PNG animasi. Kamera, lampu, objek review, dan keyframe tidak masuk GLB game. Jalankan `pnpm test` untuk memeriksa animasi dan hierarki sendi terhadap GLB yang sebenarnya.

Validasi mandiri tanpa Blender:

```powershell
python tools/blender/validate_glb.py
```

Pemeriksaan mencakup header GLB, satu scene per file, batas buffer, hierarki, nama unik, tidak ada objek bawaan / presentasi, semua komponen, posisi pemasangan, socket, tiga workstation, dan delapan port switch.
