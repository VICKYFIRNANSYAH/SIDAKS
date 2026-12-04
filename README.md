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

Fokus utama sistem adalah **distribusi**. Data menu, bahan, alergen, dan alergi siswa berperan sebagai data pendukung agar setiap porsi yang dikirim dapat ditelusuri asal dapur, menu, dan bahannya.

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
Formulir dibentuk otomatis dari konfigurasi koleksi. Data tersemat seperti resep menu, rincian pembelian, dan kendaraan dapur dapat ditambah atau dihapus per baris langsung di formulir.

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

### 1. CRUD Lengkap untuk 10 Koleksi
- **Data master**: dapur, sekolah, siswa, alergen, bahan, supplier, menu.
- **Transaksi**: pembelian bahan, produksi, distribusi.
- Setiap koleksi memiliki daftar, pencarian, halaman, detail, tambah, ubah, dan hapus.
- **Kode otomatis** berurutan per koleksi (`DP04`, `MN0007`, `PB0005`, `PR0006`, `DS0009`).

### 2. Pemodelan Dokumen (Embedded dan Referenced)
| Koleksi | Keterangan | Data tersemat | Rujukan ke |
|---|---|---|---|
| `dapur` | Dapur produksi katering | `kendaraan[]` (plat, jenis, kapasitas) | - |
| `sekolah` | Sekolah pelanggan (NPSN 8 digit) | - | `dapur` |
| `siswa` | Siswa penerima (NISN 10 digit) | `alergi[]` | `sekolah`, `alergen` |
| `alergen` | Jenis alergen | - | - |
| `bahan` | Bahan baku | `alergen[]` | `alergen` |
| `supplier` | Pemasok bahan | - | - |
| `menu` | Menu beserta kandungan gizi | `resep[]` (bahan per porsi) | `bahan` |
| `pembelian` | Pembelian bahan oleh dapur | `detail[]` (bahan, jumlah, harga) | `dapur`, `supplier`, `bahan` |
| `produksi` | Produksi menu oleh dapur | - | `dapur`, `menu` |
| `distribusi` | Pengiriman porsi ke sekolah | - | `produksi`, `sekolah` |

### 3. Aturan Bisnis Distribusi
- Jumlah porsi produksi tidak boleh melebihi **kapasitas harian dapur**.
- Menu yang **nonaktif** tidak dapat diproduksi.
- Total porsi yang dikirim dari satu produksi tidak boleh melebihi **sisa porsi** produksi tersebut (dihitung dengan aggregate).
- Sekolah tujuan harus **dilayani oleh dapur** yang memproduksi.
- Jumlah diterima sekolah tidak boleh melebihi jumlah dikirim.
- Tanggal distribusi tidak boleh mendahului tanggal produksi; tanggal diterima pembelian tidak boleh mendahului tanggal pembelian.

### 4. Validasi dan Integritas Data Berlapis
- **Di aplikasi**: wajib isi, tipe angka/tanggal, batas nilai, pola (NPSN, NISN, nomor telepon), pilihan tetap, dan keberadaan setiap referensi.
- **Nama unik tanpa membedakan huruf besar/kecil** (contoh: alergen "Susu" dan "susu" dianggap sama).
- **Proteksi hapus**: dokumen yang masih dirujuk koleksi lain ditolak penghapusannya.
- **Di database**: setiap koleksi dibuat dengan validator `$jsonSchema` (`validationLevel: strict`), index pada field rujukan dan tanggal, serta index unik dengan *collation* pada `alergen.nama_alergen`.

### 5. Aggregates
Pipeline aggregate dipakai pada beranda (`$group`, `$sum`, `$ifNull`, `$sort`, `$limit`, `$lookup`, `$set`, `$project`) dan pada validasi sisa porsi produksi. Halaman khusus Aggregates sedang dikembangkan.

### 6. Antarmuka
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
│   └── koleksi.js          # Definisi koleksi: field, tipe, rujukan, aturan bisnis
├── lib/
│   ├── db.js               # Koneksi MongoDB (MONGO_URI, DB_NAME)
│   ├── form.js             # Parsing dan validasi formulir, kode otomatis, cek referensi
│   └── tampil.js           # Format tampilan (tanggal, rupiah, label rujukan)
├── seed/
│   └── seed.js             # Membuat database, validator $jsonSchema, index, dan data contoh
├── views/
│   ├── partials/           # Kerangka halaman, input per tipe field
│   ├── beranda.ejs         # Ringkasan operasional (aggregate)
│   ├── daftar.ejs          # Daftar + pencarian + halaman
│   ├── form.ejs            # Tambah / ubah
│   ├── detail.ejs          # Detail dokumen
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

Perintah ini membuat database `db_katering_sekolah` beserta validator, index, dan data contoh (3 dapur, 6 sekolah, 14 siswa, 10 bahan, 6 menu, 4 pembelian, 5 produksi, 8 distribusi).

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
| Alergen dengan nama sama beda huruf besar/kecil | Ditolak |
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

## Pengembang

| Nama | Peran | Akun GitHub | Tautan Tambahan |
|---|---|---|---|
| **Muhammad Vicky Firnansyah** | Perancang Basis Data & Fullstack Developer | [@VICKYFIRNANSYAH](https://github.com/VICKYFIRNANSYAH) | [firnansyah.web.id](https://www.firnansyah.web.id) |

- **Program Studi**: S1 Teknik Informatika, Angkatan 2025
- **Institusi**: Universitas Negeri Surabaya (UNESA)

---

> Dibuat untuk pemenuhan tugas Final Projek mata kuliah **Basis Data**, Universitas Negeri Surabaya.
