IT LAB SIMULATOR — LOW-POLY REFERENCE PACK

ISI:
- 00_Storyboard_LowPoly_8_Flow.png = gambar konsep gabungan.
- 01 s.d. 08 = panel gambar per tahap, dipisahkan dari storyboard low-poly.
- 09_Denah_Blockout_Blender.png = usulan tata letak tampak atas.
- DAFTAR_ASSET_DAN_KOORDINAT_CONTOH.csv = nama objek, posisi contoh, fungsi.
- PRD_IT_Lab_Simulator_LowPoly.docx = dokumen kebutuhan produk.

CATATAN PENTING:
- Gambar adalah ilustrasi konsep 2D yang DI-CROP dan DI-UPSCALING dari storyboard, bukan render masing-masing scene 3D atau model 3D siap ekspor.
- Ukuran gambar individual yang besar karena upscale; detail visual asli tetap mengikuti sumber.
- Jadikan referensi bentuk, posisi objek, proporsi, dan alur gameplay, bukan blueprint teknik presisi.
- Denah 12 x 8 meter adalah CONTOH desain yang bebas kamu sesuaikan, bukan pengukuran lab asli.
- Lakukan blockout dengan bentuk kotak di Blender, lalu model low-poly dan ekspor .glb.
- Target gameplay: low-poly ruangan, detail visual lebih pada socket RAM, slot SSD, port LAN, dan konektor PSU.
- Jangan gunakan rute atau angka pada storyboard sebagai spesifikasi teknis final; ikuti PRD.

SUSUNAN KERJA BLENDER:
1. Buat room 12m x 8m x 3.2m, pintu, jendela, lantai.
2. Buat lemari, meja rakit, tiga meja PC, rak jaringan.
3. Buat casing PC, motherboard, RAM, SSD, CPU, PSU, monitor, keyboard, mouse, kabel LAN.
4. Beri empty atau sockets (mis. Socket_RAM_01, Socket_SSD_01, Socket_LAN_PC01).
5. Tetapkan origin & skala konsisten; Apply Transforms sebelum ekspor GLB.
6. Gunakan material sederhana, instancing, dan texture atlas bila perlu.
