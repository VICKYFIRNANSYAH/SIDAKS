# Contoh CSV untuk Impor Massal

Masuk sebagai `admin`, buka menu Siswa, Bahan, Kendaraan, atau Petugas, klik **Impor**, lalu tempel isi file ke kotak data.

| File | Menu | Hasil |
|------|------|-------|
| siswa_demo.csv | Siswa | 12 siswa baru tersebar di 6 sekolah |
| bahan_demo.csv | Bahan | 5 bahan baru, kode B14 dan seterusnya dibuat otomatis |
| kendaraan_demo.csv | Kendaraan | 3 kendaraan baru, kode K05 dan seterusnya |
| petugas_demo.csv | Petugas | 4 petugas baru, kode PT19 dan seterusnya |
| kendaraan_salah.csv | Kendaraan | Sengaja salah: ditolak seluruhnya (plat kembar, jenis tidak dikenal, kapasitas kurang dari 1) |

Tiap file hanya bisa diimpor sekali. Untuk mengulang demo, jalankan `npm run seed`.
