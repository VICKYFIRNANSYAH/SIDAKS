<p align="center">
  <img
    src="./docs/logo/sidaks-logo-wordmark.png"
    alt="Logo SIDAKS"
    width="300"
  />
</p>

# SIDAKS: Sistem Informasi Distribusi Katering Sekolah
### **Aplikasi Web CRUD dan Aggregates MongoDB untuk Produksi dan Distribusi Katering Sekolah**

![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-9.0-47A248?logo=mongodb&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-3.1-B4CA65?logo=ejs&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?logo=bootstrap&logoColor=white)
![Status](https://img.shields.io/badge/Status-Dalam%20Pengembangan-yellow)

<p align="center">
  <a href="https://www.unesa.ac.id/" title="Universitas Negeri Surabaya">
    <img
      src="./docs/preview/logo_unesa.png"
      alt="Logo Universitas Negeri Surabaya (UNESA)"
      width="130"
    />
  </a>
</p>

<p align="center">
  <strong>Basis Data - Final Projek</strong><br />
  <a href="https://www.unesa.ac.id/">Universitas Negeri Surabaya (UNESA)</a>
</p>

---

**SIDAKS** adalah aplikasi web untuk mengelola penyediaan makanan katering bagi sekolah, mulai dari pembelian bahan, produksi porsi di dapur, sampai pengiriman ke sekolah. Sistem ini dibuat untuk menggantikan pencatatan manual yang rawan salah hitung: porsi yang dikirim melebihi hasil produksi, sekolah menerima kiriman dari dapur yang bukan penanggung jawabnya, atau data master terhapus padahal masih dipakai transaksi.

Fokus utama sistem adalah **distribusi**. Data menu dan bahan berperan sebagai data pendukung agar setiap porsi yang dikirim dapat ditelusuri asal dapur, menu, dan bahannya.

Aplikasi dibangun dengan **Node.js + Express** dan **driver resmi MongoDB** (tanpa ODM), antarmuka **EJS + Bootstrap 5**, serta validasi berlapis: di aplikasi (tipe, referensi, aturan bisnis) dan di database (validator `$jsonSchema` dan index).

---

## Pratinjau Antarmuka

### 1. Beranda (Ringkasan Operasional)
Ringkasan yang dihitung langsung dari database menggunakan pipeline aggregate: total porsi diproduksi, dikirim, dan diterima sekolah, tingkat penerimaan, jumlah pengiriman per status, enam distribusi terbaru (dengan `$lookup` nama sekolah), serta jumlah dokumen tiap koleksi.

<p align="center">
  <img
    src="./docs/preview/preview_beranda.png"
    alt="SIDAKS - Beranda ringkasan operasional"
    width="840"
  />
</p>

### 2. Daftar Data dengan Pencarian dan Halaman
Setiap koleksi memiliki daftar dengan pencarian (kode dan kolom penting), halaman per 10 data, status berwarna, serta kolom rujukan yang menampilkan nama dan kode data yang dirujuk.

<p align="center">
  <img
    src="./docs/preview/preview_distribusi.png"
    alt="SIDAKS - Daftar distribusi"
    width="840"
  />
</p>

### 3. Formulir dengan Data Tersemat (Embedded)
Formulir dibentuk otomatis dari konfigurasi koleksi. Data tersemat seperti resep menu, rincian pembelian, penerimaan siswa, evaluasi, dan mutasi stok dapat ditambah atau dihapus per baris langsung di formulir.

<p align="center">
  <img
    src="./docs/preview/preview_form_menu.png"
    alt="SIDAKS - Formulir ubah menu beserta resep"
    width="840"
  />
</p>

### 4. Detail Dokumen dan Nilai Turunan
Halaman detail menampilkan seluruh field, tabel data tersemat, nilai turunan (misalnya total harga pembelian), serta daftar data lain yang merujuk dokumen tersebut.

<p align="center">
  <img
    src="./docs/preview/preview_detail_pembelian.png"
    alt="SIDAKS - Detail pembelian bahan"
    width="840"
  />
</p>

### 5. Proteksi Integritas Referensial
Dokumen yang masih dirujuk data lain tidak dapat dihapus. Sistem menolak penghapusan dan menjelaskan data mana yang masih memakainya.

<p align="center">
  <img
    src="./docs/preview/preview_proteksi_hapus.png"
    alt="SIDAKS - Penghapusan dapur ditolak karena masih dirujuk"
    width="840"
  />
</p>

### 6. Mode Gelap
Tema mengikuti pengaturan terang/gelap sistem operasi secara otomatis.

<p align="center">
  <img
    src="./docs/preview/preview_beranda_gelap.png"
    alt="SIDAKS - Beranda dalam mode gelap"
    width="840"
  />
</p>

---

## Fitur Unggulan

### 1. CRUD Lengkap untuk 13 Koleksi
- **Data master**: dapur, petugas, kendaraan, sekolah, siswa, bahan, supplier, menu, akun.
- **Transaksi**: pembelian bahan, produksi, distribusi (beserta penerimaan siswa dan evaluasi), stok bahan (beserta mutasi).
- Setiap koleksi memiliki daftar, pencarian, halaman, detail, tambah, ubah, dan hapus.
- **Kode otomatis** berurutan per koleksi (`D04`, `PT19`, `M08`, `PB08`, `PR07`, `DS10`, `SB27`).
- Data contoh sama dengan database MySQL (`seed/data_mysql.json` adalah ekspor tabel MySQL).

### 2. Pemodelan Dokumen (Embedded dan Referenced)
| Koleksi | Keterangan | Data tersemat | Rujukan ke |
|---|---|---|---|
| `dapur` | Dapur SPPG | - | - |
| `petugas` | Pegawai dan relawan dapur | - | `dapur` |
| `kendaraan` | Armada pengantar (plat unik) | - | `dapur` |
| `sekolah` | Sekolah penerima (NPSN 8 digit) | - | `dapur` |
| `siswa` | Siswa penerima (NISN 10 digit) | - | `sekolah` |
| `bahan` | Bahan makanan | - | - |
| `akun` | Akun masuk beserta peran (kata sandi di-hash scrypt) | - | `petugas`, `sekolah` |
| `supplier` | Pemasok bahan | `katalog[]` (bahan, harga) | `bahan` |
| `menu` | Menu beserta kandungan gizi | `resep[]` (bahan per porsi) | `bahan` |
| `pembelian` | Pembelian bahan oleh dapur | `detail[]` (bahan, jumlah, harga) | `dapur`, `supplier`, `petugas`, `bahan` |
| `produksi` | Produksi menu oleh dapur | - | `dapur`, `menu`, `petugas` |
| `distribusi` | Pengiriman porsi ke sekolah | `penerimaan[]`, `evaluasi[]` | `produksi`, `sekolah`, `kendaraan`, `petugas`, `siswa` |
| `stok_bahan` | Stok bahan per dapur | `mutasi[]` (riwayat masuk/keluar) | `dapur`, `bahan` |

### 3. Aturan Bisnis
- Jumlah porsi produksi tidak boleh melebihi **kapasitas harian dapur**; menu **nonaktif** tidak dapat diproduksi.
- Total porsi yang dikirim dari satu produksi tidak boleh melebihi **sisa porsi** produksi tersebut (dihitung dengan aggregate).
- Sekolah tujuan, kendaraan, dan pengemudi harus **milik dapur yang memproduksi**; pengemudi harus berjabatan Pengemudi.
- Siswa pada penerimaan harus **terdaftar di sekolah tujuan**.
- Petugas pembuat pembelian dan penanggung jawab produksi harus dari dapur yang sama.
- **Stok tersedia dihitung otomatis** dari riwayat mutasi dan tidak boleh negatif.
- Jumlah diterima tidak boleh melebihi jumlah dikirim; jam terima tidak boleh mendahului jam kirim; tanggal distribusi tidak boleh mendahului tanggal produksi.

### 4. Validasi dan Integritas Data Berlapis
- **Di aplikasi**: wajib isi, tipe angka/tanggal/waktu, batas nilai, pola (NPSN, NISN, telepon, jam), pilihan tetap, dan keberadaan setiap referensi.
- **Nama unik tanpa membedakan huruf besar/kecil** (username, bahan, plat nomor).
- **Proteksi hapus**: dokumen yang masih dirujuk koleksi lain ditolak penghapusannya.
- **Di database**: validator `$jsonSchema` (`validationLevel: strict`) termasuk isi array tersemat, index pada field rujukan, serta index unik untuk `akun.username` (dan indeks parsial `akun.id_petugas`, `akun.npsn`), `kendaraan.plat_nomor`, dan pasangan `stok_bahan(id_dapur, id_bahan)`.
- `node seed/uji_validator.js` menguji validator langsung di MongoDB (semua dokumen salah harus ditolak).
- Tiga **view** hanya-baca dibuat oleh seed (`v_distribusi_lengkap`, `v_stok_menipis`, `v_akun_pemilik`); `node seed/uji_view_explain.js` menguji view, `explain()` (IXSCAN vs COLLSCAN), dan pemeriksa referensi yatim.
- Halaman teknis `/struktur` (hanya admin, tidak ada di menu) menampilkan koleksi, validator, index, dan contoh dokumen yang dibaca langsung dari MongoDB.

### 5. Aggregates
Halaman **Laporan > Aggregates** (`/aggregates`) menjalankan 10 pipeline dan menampilkan hasil beserta pipeline yang dijalankan (gaya `mongosh`, bisa disalin). Semua laporan dapat disaring per dapur; filter ditambahkan sebagai tahap `$match`.

| Laporan | Koleksi sumber | Operator utama |
|---|---|---|
| Rekap penerimaan porsi per sekolah | `distribusi` | `$lookup`, `$unwind`, `$group`, `$cond`, `$set`, `$round` |
| Kinerja produksi dan distribusi per dapur | `produksi` | `$lookup`, `$group`, `$subtract`, `$divide` |
| Menu yang paling banyak diproduksi | `produksi` | `$group`, `$lookup`, `$multiply`, `$sort` |
| Kebutuhan bahan dari seluruh produksi | `produksi` | `$lookup`, `$unwind` array `resep`, `$multiply`, `$addToSet` |
| Total belanja bahan per supplier | `pembelian` | `$match` + `$ne`, `$unwind` array `detail`, `$size` |
| Bahan di bawah stok minimum | `stok_bahan` | `$match` + `$expr`, `$lookup`, `$subtract` |
| Rata-rata rating dan sisa makanan per menu | `distribusi` | `$unwind` array `evaluasi`, `$avg`, `$ifNull` |
| Kinerja pengemudi | `distribusi` | `$split`, `$toInt`, `$avg`, `$lookup` |
| Rekap distribusi per tanggal | `distribusi` | `$dateToString`, `$group`, `$ifNull` |
| Ringkasan per status dan sekolah (satu query) | `distribusi` | `$facet`, `$concatArrays`, `$map`, `$replaceRoot` |

Hasil laporan sudah dicocokkan dengan query MySQL pada data yang sama (`../mysql/03_query.sql`).

### 6. Filter, Urutan, Impor, dan Arsip
- Setiap daftar data punya pencarian, filter dropdown dan rentang tanggal (dibentuk otomatis dari tipe field), urutan kolom, serta chip ringkasan jumlah per status (`$group`).
- Impor massal CSV/JSON dengan `insertMany()` untuk siswa, bahan, kendaraan, dan petugas; seluruh baris divalidasi dulu dan disimpan semua-atau-tidak.
- Hasil laporan dapat diarsipkan ke koleksi `arsip_laporan` dengan tahap `$out`.

### 7. Antarmuka
- Notifikasi berhasil/gagal yang hilang otomatis, dialog konfirmasi sebelum menghapus.
- Tampilan responsif dengan menu samping yang dapat dibuka di layar kecil.
- Mode gelap otomatis, tautan "lewati ke konten", dan fokus keyboard yang terlihat.
- Seluruh aset (Bootstrap, ikon, font) disajikan dari `node_modules`, sehingga aplikasi tetap berjalan tanpa internet setelah `npm install`.

---

## Struktur Proyek

```
aplikasi-katering/
├── app.js                  # Server Express: rute beranda dan CRUD generik per koleksi
├── config/
│   ├── koleksi.js          # Definisi 13 koleksi (termasuk akun): field, tipe, rujukan, aturan bisnis
│   └── aggregates.js       # 10 aggregation pipeline untuk laporan
├── lib/
│   ├── db.js               # Koneksi MongoDB (MONGO_URI, DB_NAME)
│   ├── form.js             # Parsing dan validasi formulir, kode otomatis, cek referensi
│   └── tampil.js           # Format tampilan (tanggal, rupiah, label rujukan)
├── seed/
│   ├── seed.js             # Membuat database, validator $jsonSchema, index, dan data contoh
│   ├── data_mysql.json     # Data contoh hasil ekspor MySQL
│   └── uji_validator.js    # Uji validator langsung di MongoDB
├── views/
│   ├── partials/           # Kerangka halaman, input per tipe field
│   ├── beranda.ejs         # Ringkasan operasional (aggregate)
│   ├── daftar.ejs          # Daftar + pencarian + halaman
│   ├── form.ejs            # Tambah / ubah
│   ├── detail.ejs          # Detail dokumen
│   ├── aggregates.ejs      # Laporan aggregate
│   ├── struktur.ejs        # Struktur database (koleksi, validator, index)
│   └── error.ejs           # Halaman 404 / 500
├── public/
│   ├── css/style.css       # Tema (terang dan gelap)
│   └── js/app.js           # Notifikasi, dialog hapus, baris tersemat
└── docs/preview/           # Tangkapan layar untuk dokumentasi
```

---

## Persyaratan Sistem

- **Node.js**: versi **20** atau lebih baru (diuji pada **24.12**)
- **MongoDB Community Server**: berjalan di `mongodb://127.0.0.1:27017` (diuji pada **9.0**)
- **MongoDB Compass** (opsional) untuk melihat isi database

---

## Panduan Instalasi dan Menjalankan Proyek

### 1. Kloning Repositori

```bash
git clone https://github.com/VICKYFIRNANSYAH/SIDAKS.git
cd SIDAKS
```

### 2. Pasang Dependensi

```bash
npm install
```

### 3. Buat Database dan Data Contoh

```bash
npm run seed
```

Perintah ini membuat database `db_katering_sekolah` beserta validator, index, dan data contoh (3 dapur, 6 sekolah, 24 siswa, 13 bahan, 7 menu, 7 pembelian, 6 produksi, 9 distribusi, 13 akun).

Opsi untuk deploy: `SEED_PASSWORD=...` mengganti kata sandi awal semua akun (bawaan `12345678`), dan `node seed/seed.js --force` diperlukan bila `NODE_ENV=production`.

> **Peringatan:** isi `db_katering_sekolah` yang sudah ada akan dihapus dan diganti data contoh.

### 4. Jalankan Server

```bash
npm start
```

Aplikasi dapat diakses di **`http://localhost:3000`**.

### Konfigurasi Opsional

| Variabel | Bawaan | Keterangan |
|---|---|---|
| `MONGO_URI` | `mongodb://127.0.0.1:27017` | Alamat server MongoDB |
| `DB_NAME` | `db_katering_sekolah` | Nama database |
| `PORT` | `3000` | Port aplikasi web |

Contoh (PowerShell):

```powershell
$env:DB_NAME = "db_katering_uji"; npm run seed; npm start
```

---

## Pengujian

Skenario berikut sudah diuji melalui permintaan HTTP ke aplikasi yang berjalan:

| Skenario | Hasil yang diharapkan |
|---|---|
| Tambah, ubah, hapus siswa | Berhasil, diarahkan ke detail/daftar dengan notifikasi |
| NISN bukan 10 digit, field wajib kosong | Ditolak (HTTP 400) dengan daftar kesalahan |
| Hapus dapur `DP01` yang masih punya sekolah, produksi, pembelian | Ditolak, disebutkan data yang masih merujuk |
| Produksi melebihi kapasitas dapur | Ditolak |
| Produksi menu nonaktif | Ditolak |
| Distribusi ke sekolah yang tidak dilayani dapur produksi | Ditolak |
| Total kiriman melebihi sisa porsi produksi | Ditolak |
| Jumlah diterima lebih besar dari jumlah dikirim | Ditolak |
| Resep dengan bahan yang sama dua kali | Ditolak |
| Halaman atau koleksi yang tidak ada | Halaman 404 |

---

## Kredit dan Referensi

| Aset / Pustaka | Sumber / Keterangan |
|---|---|
| **Runtime dan Server** | [Node.js](https://nodejs.org/), [Express](https://expressjs.com/) |
| **Database** | [MongoDB](https://www.mongodb.com/) dan [MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/current/) |
| **Template** | [EJS](https://ejs.co/) |
| **CSS Framework** | [Bootstrap 5.3](https://getbootstrap.com/) |
| **Ikon Antarmuka** | [Bootstrap Icons](https://icons.getbootstrap.com/) |
| **Font** | [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), [JetBrains Mono](https://www.jetbrains.com/lp/mono/) via [Fontsource](https://fontsource.org/) |
| **Logo UNESA** | [Universitas Negeri Surabaya](https://www.unesa.ac.id/) (aset lokal `docs/preview/logo_unesa.png`) |

Data contoh (nama dapur, sekolah, siswa, NPSN, NISN) bersifat fiktif dan hanya untuk demonstrasi.

---

## Demo Daring

Aplikasi dapat dicoba di **https://sidaks.codea25.my.id**. Situs ini otomatis dipasang ulang dari repositori GitHub ini setiap ada pembaruan.

## Alur Kerja

Selain CRUD, aplikasi menjalankan alur yang melibatkan beberapa koleksi (`lib/alur.js`):

| Langkah | Efek pada data |
|---|---|
| Pembelian: **Terima barang** | status Diterima dan mutasi stok `masuk` per bahan |
| Produksi: **Mulai produksi** | menghitung kebutuhan bahan dari resep x porsi, menolak bila stok kurang, mutasi stok `keluar`, status Proses |
| Produksi: **Tandai selesai** | status Selesai (syarat pengiriman) |
| Distribusi: **Mulai pengiriman** | syarat: kendaraan, pengemudi, produksi Selesai |
| Distribusi: **Konfirmasi penerimaan** | jumlah diterima menentukan status Diterima, Sebagian, atau Gagal; ceklis siswa dan evaluasi opsional |

Semua aturan diperiksa di server dan stok hanya berubah lewat mutasi.

## Login dan Peran (RBAC)

Semua halaman wajib login (`/masuk`). Sesi memakai cookie bertanda tangan HMAC (`lib/sesi.js`, berisi id akun dan masa berlaku 8 jam); data akun dibaca ulang dari MongoDB tiap request sehingga akun yang dinonaktifkan langsung kehilangan akses. Kata sandi disimpan sebagai hash scrypt dengan salt acak (`lib/sandi.js`), percobaan gagal dibatasi 5 kali per menit. Hak akses ada di satu tempat, `lib/izin.js`.

| Peran | Boleh melihat | Boleh melakukan |
|---|---|---|
| `admin` | semua, termasuk Akun dan Laporan | semua CRUD dan alur |
| `petugas` | data dapurnya sendiri; master hanya baca; Laporan terkunci ke dapurnya | CRUD pembelian, produksi, distribusi, stok; terima barang, mulai produksi, mulai pengiriman |
| `pengemudi` | hanya pengiriman miliknya | mulai pengiriman |
| `pic_sekolah` | hanya data sekolahnya | konfirmasi penerimaan |

Akun contoh (kata sandi `12345678`): `admin`; `petugas`, `petugas2`, `petugas3` (satu per dapur); `pengemudi`, `pengemudi2`, `pengemudi3`; `pic_sekolah`, `pic_sekolah2`..`pic_sekolah6` (satu per sekolah). Akun sendiri dan admin aktif terakhir tidak dapat dihapus.

## Tampilan

- **Beranda** berupa dashboard: kartu statistik, grafik per tanggal, status distribusi, peringatan (stok menipis), rating menu, dan distribusi terbaru. Semua angka dihitung dari pipeline aggregate; grafik dibuat dengan CSS/SVG tanpa library.
- **Daftar data** tiap koleksi dirapikan: judul kolom singkat, array tersemat ditampilkan sebagai jumlah (mis. "3 bahan"), teks panjang dipotong, kolom aksi tetap terlihat.

---

## Pengembang

| Nama | Peran | Akun GitHub | Tautan Tambahan |
|---|---|---|---|
| **Muhammad Vicky Firnansyah** | Perancang Basis Data & Fullstack Developer | [@VICKYFIRNANSYAH](https://github.com/VICKYFIRNANSYAH) | [firnansyah.web.id](https://www.firnansyah.web.id) |

- **Program Studi**: S1 Teknik Informatika, Angkatan 2025
- **Institusi**: Universitas Negeri Surabaya (UNESA)

---

> Dibuat untuk pemenuhan tugas Final Projek mata kuliah **Basis Data**, Universitas Negeri Surabaya.
