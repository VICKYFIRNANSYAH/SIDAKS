<p align="center">
  <img
    src="./docs/logo/sidaks-logo-wordmark.png"
    alt="Logo SIDAKS"
    width="300"
  />
</p>

# SIDAKS: Sistem Informasi Distribusi Katering Sekolah
### **Aplikasi web CRUD dan Aggregation MongoDB untuk produksi dan distribusi katering sekolah**

![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-9.0-47A248?logo=mongodb&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-3.1-B4CA65?logo=ejs&logoColor=black)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?logo=bootstrap&logoColor=white)
![Status](https://img.shields.io/badge/Status-Selesai-2ea44f)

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
  <a href="https://www.unesa.ac.id/">Universitas Negeri Surabaya (UNESA)</a><br />
  <a href="https://sidaks.codea25.my.id"><strong>Coba aplikasinya: sidaks.codea25.my.id</strong></a>
</p>

---

## Tentang SIDAKS

SIDAKS membantu mengelola penyediaan makanan bergizi untuk sekolah: pembelian bahan, produksi porsi di dapur, pengiriman, sampai konfirmasi penerimaan dan evaluasi dari sekolah. Fokus utamanya adalah **distribusi**; data menu dan bahan menjadi pendukung agar setiap porsi yang dikirim dapat ditelusuri asal dapur, menu, dan bahannya.

Aplikasi dibangun dengan **Node.js + Express** dan **driver resmi MongoDB** (tanpa ODM), antarmuka **EJS + Bootstrap 5**, serta validasi berlapis di aplikasi dan di database (`$jsonSchema`). Data yang sama berasal dari rancangan relasional 19 tabel yang diimplementasikan juga pada MySQL (data contoh diekspor dari tabel MySQL).

| Pengguna | Yang dikerjakan di SIDAKS |
|---|---|
| Administrator | mengelola seluruh data, akun, dan laporan semua dapur |
| Petugas dapur | mencatat pembelian, produksi, pengiriman, dan stok di dapurnya |
| Pengemudi | melihat dan memulai pengiriman miliknya |
| PIC sekolah | memantau kiriman dan mengonfirmasi penerimaan di sekolahnya |

---

## Pratinjau

### Beranda administrator
Ringkasan yang dihitung dengan pipeline aggregation: porsi diproduksi, dikirim, diterima, tingkat penerimaan, grafik per tanggal, peringatan stok, jumlah akun per peran, dan distribusi terbaru.

<p align="center"><img src="./docs/preview/preview_beranda.png" alt="SIDAKS - Beranda administrator" width="840" /></p>

### Tampilan berbeda untuk setiap peran
Petugas melihat papan kerja dapur, pengemudi melihat kartu pengiriman bergaya aplikasi ponsel, dan PIC sekolah melihat profil sekolah beserta garis waktu kiriman. Warna aksen tiap peran juga berbeda.

<p align="center">
  <img src="./docs/preview/preview_peran_petugas.png" alt="Beranda petugas dapur" width="270" />
  <img src="./docs/preview/preview_peran_pengemudi.png" alt="Beranda pengemudi" width="270" />
  <img src="./docs/preview/preview_peran_pic.png" alt="Beranda PIC sekolah" width="270" />
</p>

### Daftar data dengan filter
Setiap daftar punya pencarian, filter dropdown dan rentang tanggal (dibentuk otomatis dari tipe field), urutan kolom, serta chip jumlah per status yang juga menjadi filter cepat.

<p align="center"><img src="./docs/preview/preview_daftar_filter.png" alt="Daftar distribusi dengan filter" width="840" /></p>

### Laporan
Sepuluh laporan aggregation dipilih lewat filter. Setiap laporan menyebut pertanyaan yang dijawabnya, memberi temuan otomatis, dan menampilkan batang persentase; pipeline-nya dapat dibuka dan disalin, dan hasilnya dapat diarsipkan dengan `$out`.

<p align="center"><img src="./docs/preview/preview_laporan.png" alt="Halaman Laporan" width="840" /></p>

### Formulir dengan data tersemat
Formulir dibentuk dari konfigurasi koleksi. Data tersemat (resep menu, rincian pembelian, penerimaan siswa, evaluasi, mutasi stok) ditambah atau dihapus per baris.

<p align="center"><img src="./docs/preview/preview_form_menu.png" alt="Formulir ubah menu beserta resep" width="840" /></p>

### Detail dokumen
Detail memuat seluruh field, tabel data tersemat, nilai turunan (misalnya total pembelian), dan daftar data lain yang merujuk dokumen tersebut.

<p align="center"><img src="./docs/preview/preview_detail_pembelian.png" alt="Detail pembelian bahan" width="840" /></p>

### Impor massal
Data banyak sekaligus (siswa, bahan, kendaraan, petugas) dapat ditempel sebagai CSV atau JSON. Semua baris diperiksa lebih dulu, lalu disimpan sekaligus dengan `insertMany()`.

<p align="center"><img src="./docs/preview/preview_impor.png" alt="Impor siswa" width="840" /></p>

### Proteksi integritas referensial
Dokumen yang masih dirujuk data lain tidak dapat dihapus, dan sistem menjelaskan data mana yang masih memakainya.

<p align="center"><img src="./docs/preview/preview_proteksi_hapus.png" alt="Penghapusan dapur ditolak" width="840" /></p>

### Mode gelap
Tema mengikuti pengaturan terang atau gelap sistem operasi, dan dapat diganti manual.

<p align="center"><img src="./docs/preview/preview_beranda_gelap.png" alt="Beranda mode gelap" width="840" /></p>

---

## Login dan Peran (RBAC)

Semua halaman wajib login (`/masuk`). Sesi memakai cookie bertanda tangan HMAC (`lib/sesi.js`, berlaku 8 jam), dan data akun dibaca ulang dari MongoDB pada setiap request sehingga akun yang dinonaktifkan langsung kehilangan akses. Kata sandi disimpan sebagai hash `scrypt` dengan salt acak (`lib/sandi.js`). Hak akses dipusatkan di `lib/izin.js` dan diperiksa di server pada setiap rute.

| Peran | Boleh melihat | Boleh melakukan |
|---|---|---|
| `admin` | semua data, termasuk Akun dan Laporan | semua CRUD dan alur kerja |
| `petugas` | data dapurnya; master hanya baca; Laporan dikunci ke dapurnya | CRUD pembelian, produksi, distribusi, stok; terima barang, mulai produksi, mulai pengiriman |
| `pengemudi` | hanya pengiriman miliknya | memulai pengiriman |
| `pic_sekolah` | hanya data sekolahnya | konfirmasi penerimaan |

Akun awal dari seeder (kata sandi `12345678`): `admin`; `petugas`, `petugas2`, `petugas3` (satu per dapur); `pengemudi`, `pengemudi2`, `pengemudi3`; `pic_sekolah`, `pic_sekolah2` sampai `pic_sekolah6` (satu per sekolah). Ganti kata sandi awal saat deploy dengan `SEED_PASSWORD`.

---

## Fitur

### 1. CRUD untuk 13 koleksi
- **Data master**: dapur, petugas, kendaraan, sekolah, siswa, bahan, supplier, menu, akun.
- **Transaksi**: pembelian bahan, produksi, distribusi (beserta penerimaan siswa dan evaluasi), stok bahan (beserta mutasi).
- Daftar, pencarian, filter, urutan, halaman, detail, tambah, ubah, dan hapus untuk setiap koleksi, dengan kode otomatis berurutan (`D04`, `PT19`, `M08`, `PB08`, `PR07`, `DS10`, `SB27`).
- Data contoh sama dengan database MySQL (`seed/data_mysql.json` adalah ekspor tabel MySQL).

### 2. Pemodelan dokumen (embedded dan referenced)
| Koleksi | Keterangan | Data tersemat | Rujukan ke |
|---|---|---|---|
| `dapur` | Dapur SPPG | - | - |
| `petugas` | Pegawai dan relawan dapur | - | `dapur` |
| `kendaraan` | Armada pengantar (plat unik) | - | `dapur` |
| `sekolah` | Sekolah penerima (NPSN 8 digit) | - | `dapur` |
| `siswa` | Siswa penerima (NISN 10 digit) | - | `sekolah` |
| `bahan` | Bahan makanan | - | - |
| `akun` | Akun masuk beserta peran (hash scrypt) | - | `petugas`, `sekolah` |
| `supplier` | Pemasok bahan | `katalog[]` (bahan, harga) | `bahan` |
| `menu` | Menu beserta kandungan gizi | `resep[]` (bahan per porsi) | `bahan` |
| `pembelian` | Pembelian bahan oleh dapur | `detail[]` (bahan, jumlah, harga) | `dapur`, `supplier`, `petugas`, `bahan` |
| `produksi` | Produksi menu oleh dapur | - | `dapur`, `menu`, `petugas` |
| `distribusi` | Pengiriman porsi ke sekolah | `penerimaan[]`, `evaluasi[]` | `produksi`, `sekolah`, `kendaraan`, `petugas`, `siswa` |
| `stok_bahan` | Stok bahan per dapur | `mutasi[]` (riwayat masuk dan keluar) | `dapur`, `bahan` |

### 3. Alur kerja
Selain CRUD, aplikasi menjalankan alur yang melibatkan beberapa koleksi (`lib/alur.js`):

| Langkah | Efek pada data |
|---|---|
| Pembelian: **Terima barang** | status Diterima dan mutasi stok `masuk` per bahan |
| Produksi: **Mulai produksi** | kebutuhan bahan dihitung dari resep x porsi, ditolak bila stok kurang, mutasi stok `keluar`, status Proses |
| Produksi: **Tandai selesai** | status Selesai (syarat pengiriman) |
| Distribusi: **Mulai pengiriman** | syarat kendaraan, pengemudi, dan produksi Selesai |
| Distribusi: **Konfirmasi penerimaan** | jumlah diterima menentukan status Diterima, Sebagian, atau Gagal; ceklis siswa dan evaluasi opsional |

### 4. Aturan bisnis
- Porsi produksi tidak boleh melebihi **kapasitas harian dapur**; menu **nonaktif** tidak dapat diproduksi.
- Total porsi yang dikirim dari satu produksi tidak boleh melebihi **sisa porsi** produksi (dihitung dengan aggregation).
- Sekolah tujuan, kendaraan, dan pengemudi harus **milik dapur yang memproduksi**; pengemudi harus berjabatan Pengemudi.
- Siswa pada penerimaan harus **terdaftar di sekolah tujuan**.
- Petugas pembuat pembelian dan penanggung jawab produksi harus dari dapur yang sama.
- **Stok tersedia dihitung otomatis** dari riwayat mutasi dan tidak boleh negatif.
- Jumlah diterima tidak boleh melebihi jumlah dikirim; jam terima tidak boleh mendahului jam kirim; tanggal distribusi tidak boleh mendahului tanggal produksi.

### 5. Validasi dan integritas data berlapis
- **Di aplikasi**: wajib isi, tipe angka, tanggal, dan waktu, batas nilai, pola (NPSN, NISN, telepon, jam), pilihan tetap, dan keberadaan setiap referensi.
- **Proteksi hapus**: dokumen yang masih dirujuk koleksi lain ditolak penghapusannya.
- **Di database**: validator `$jsonSchema` (`validationLevel: strict`) termasuk isi array tersemat, index pada field rujukan, index unik untuk `akun.username`, `kendaraan.plat_nomor`, dan pasangan `stok_bahan(id_dapur, id_bahan)`.
- `node seed/uji_validator.js` menguji validator langsung di MongoDB; semua dokumen yang salah harus ditolak.
- Tiga **view** hanya-baca (`v_distribusi_lengkap`, `v_stok_menipis`, `v_akun_pemilik`) dibuat oleh seeder; `node seed/uji_view_explain.js` menguji view, `explain()` (IXSCAN dan COLLSCAN), dan pemeriksa referensi yatim.

### 6. Laporan (aggregation pipeline)
Halaman **Laporan** (`/aggregates`) menjalankan 10 pipeline. Laporan dipilih lewat filter, dapat disaring per dapur (tahap `$match`), dan menampilkan ringkasan lima angka, pertanyaan yang dijawab, temuan otomatis, serta pipeline gaya `mongosh` yang bisa disalin.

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

Hasil laporan sudah dicocokkan dengan query MySQL pada data yang sama. Hasil sebuah laporan juga dapat diarsipkan ke koleksi `arsip_laporan` dengan tahap `$out`.

### 7. Operasi MongoDB yang dipakai
| Operasi | Dipakai untuk |
|---|---|
| `insertOne`, `insertMany` | tambah data lewat form; impor massal dan seeder |
| `find`, `sort`, `skip`, `limit` | daftar, pencarian, filter, urutan, dan halaman |
| `updateOne` + `$set`, `replaceOne` | alur kerja dan ubah data |
| `deleteOne` | hapus data setelah pemeriksaan rujukan |
| `aggregate` dengan `$match`, `$group`, `$sort`, `$project`, `$limit`, `$lookup`, `$unwind`, `$facet`, `$out` | beranda, chip ringkasan, laporan, dan arsip |
| `countDocuments`, `createIndex`, validator `$jsonSchema`, view | integritas dan performa |

### 8. Antarmuka
- Notifikasi yang hilang otomatis dan dialog konfirmasi sebelum menghapus.
- Tampilan responsif dengan menu samping yang dapat dibuka di layar kecil.
- Mode gelap, tautan "lewati ke konten", dan fokus keyboard yang terlihat.
- Aset (Bootstrap, ikon, font) disajikan dari `node_modules`, sehingga aplikasi berjalan tanpa internet setelah `npm install`.

---

## Struktur proyek

```
aplikasi-katering/
├── app.js                  # Server Express: login, rute beranda, laporan, impor, dan CRUD generik
├── config/
│   ├── koleksi.js          # Definisi 13 koleksi: field, tipe, rujukan, aturan bisnis
│   ├── aggregates.js       # 10 aggregation pipeline
│   └── laporan_info.js     # Pertanyaan, kegunaan, dan temuan tiap laporan
├── lib/
│   ├── db.js               # Koneksi MongoDB (MONGO_URI, DB_NAME)
│   ├── sandi.js            # Hash kata sandi (scrypt)
│   ├── sesi.js             # Cookie sesi bertanda tangan HMAC
│   ├── izin.js             # Hak akses berbasis peran dan filter lingkup data
│   ├── form.js             # Parsing, validasi, kode otomatis, cek referensi
│   ├── alur.js             # Alur kerja pembelian, produksi, dan distribusi
│   └── tampil.js           # Format tampilan (tanggal, rupiah, label rujukan)
├── seed/
│   ├── seed.js             # Membuat database, validator, index, view, dan data contoh
│   ├── data_mysql.json     # Data contoh hasil ekspor MySQL
│   ├── uji_validator.js    # Uji validator langsung di MongoDB
│   └── uji_view_explain.js # Uji view, explain(), dan referensi yatim
├── views/
│   ├── partials/           # Kerangka halaman, pagination, input per tipe field
│   ├── masuk.ejs           # Halaman login
│   ├── beranda*.ejs        # Beranda admin, petugas, pengemudi, dan PIC sekolah
│   ├── daftar.ejs, form.ejs, detail.ejs, impor.ejs
│   ├── alur_produksi.ejs, alur_terima.ejs
│   ├── aggregates.ejs      # Halaman Laporan
│   └── struktur.ejs, error.ejs
├── public/                 # style.css (tema terang dan gelap) dan app.js
└── docs/                   # Logo dan tangkapan layar pratinjau
```

---

## Instalasi

**Persyaratan:** Node.js 20 atau lebih baru (diuji pada 24.12) dan MongoDB Community Server di `mongodb://127.0.0.1:27017` (diuji pada 9.0). MongoDB Compass bersifat opsional.

```bash
git clone https://github.com/VICKYFIRNANSYAH/SIDAKS.git
cd SIDAKS
npm install
npm run seed
npm start
```

Aplikasi dapat dibuka di `http://localhost:3002` dan login dengan akun `admin` (kata sandi `12345678`).

`npm run seed` membuat database `db_katering_sekolah` beserta validator, index, view, dan data contoh (3 dapur, 6 sekolah, 24 siswa, 13 bahan, 7 menu, 7 pembelian, 6 produksi, 9 distribusi, 13 akun).

> **Peringatan:** seeder menghapus seluruh isi database sebelum mengisinya. Bila `NODE_ENV=production`, seeder hanya berjalan dengan `node seed/seed.js --force`.

### Konfigurasi

| Variabel | Bawaan | Keterangan |
|---|---|---|
| `MONGO_URI` | `mongodb://127.0.0.1:27017` | Alamat server MongoDB |
| `DB_NAME` | `db_katering_sekolah` | Nama database |
| `PORT` | `3002` | Port aplikasi web |
| `SEED_PASSWORD` | `12345678` | Kata sandi awal semua akun saat seeding (minimal 8 karakter) |

Contoh (PowerShell):

```powershell
$env:DB_NAME = "db_katering_uji"; npm run seed; npm start
```

---

## Pengujian

Skenario berikut diuji melalui permintaan HTTP ke aplikasi yang berjalan:

| Skenario | Hasil yang diharapkan |
|---|---|
| Tambah, ubah, hapus siswa | Berhasil, diarahkan ke detail atau daftar dengan notifikasi |
| NISN bukan 10 digit, field wajib kosong | Ditolak (HTTP 400) dengan daftar kesalahan |
| Hapus dapur `D01` yang masih punya sekolah, produksi, pembelian | Ditolak, disebutkan data yang masih merujuk |
| Produksi melebihi kapasitas dapur, atau memakai menu nonaktif | Ditolak |
| Distribusi ke sekolah yang tidak dilayani dapur produksi | Ditolak |
| Total kiriman melebihi sisa porsi produksi | Ditolak |
| Jumlah diterima lebih besar dari jumlah dikirim | Ditolak |
| Resep dengan bahan yang sama dua kali | Ditolak |
| Pengemudi membuka daftar petugas, atau PIC sekolah membuka data sekolah lain | Ditolak (403) atau tidak ditemukan (404) |
| Filter status, sekolah, rentang tanggal, dan urutan kolom pada daftar distribusi | Baris yang tampil sesuai kondisi, filter bertahan saat pindah halaman |
| Impor siswa dengan NISN ganda atau nama kosong | Ditolak seluruhnya dengan nomor baris yang salah |
| Impor tiga siswa yang valid | Tersimpan sekaligus dengan `insertMany()` |
| Simpan hasil laporan ke arsip | Koleksi `arsip_laporan` terisi sesuai jumlah baris laporan |
| Halaman atau koleksi yang tidak ada | Halaman 404 |

---

## Demo daring

Aplikasi dapat dicoba di **https://sidaks.codea25.my.id**. Situs ini otomatis dipasang ulang dari repositori ini setiap ada pembaruan pada branch `main`.

---

## Kredit dan referensi

| Aset / Pustaka | Sumber |
|---|---|
| Runtime dan server | [Node.js](https://nodejs.org/), [Express](https://expressjs.com/) |
| Database | [MongoDB](https://www.mongodb.com/) dan [MongoDB Node.js Driver](https://www.mongodb.com/docs/drivers/node/current/) |
| Template | [EJS](https://ejs.co/) |
| CSS framework | [Bootstrap 5.3](https://getbootstrap.com/) |
| Ikon antarmuka | [Bootstrap Icons](https://icons.getbootstrap.com/) |
| Font | [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), [JetBrains Mono](https://www.jetbrains.com/lp/mono/) melalui [Fontsource](https://fontsource.org/) |
| Logo UNESA | [Universitas Negeri Surabaya](https://www.unesa.ac.id/) (aset lokal `docs/preview/logo_unesa.png`) |

Data contoh (nama dapur, sekolah, siswa, NPSN, NISN) bersifat fiktif dan hanya untuk demonstrasi.

---

## Pengembang

| Nama | Peran | Akun GitHub | Tautan |
|---|---|---|---|
| **Muhammad Vicky Firnansyah** | Perancang Basis Data dan Fullstack Developer | [@VICKYFIRNANSYAH](https://github.com/VICKYFIRNANSYAH) | [firnansyah.web.id](https://www.firnansyah.web.id) |

- **Program Studi**: S1 Teknik Informatika, Angkatan 2025
- **Institusi**: Universitas Negeri Surabaya (UNESA)

---

> Dibuat untuk pemenuhan tugas Final Projek mata kuliah **Basis Data**, Universitas Negeri Surabaya.
