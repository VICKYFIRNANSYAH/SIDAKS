// Menguji validator $jsonSchema langsung di MongoDB (tanpa melewati form aplikasi).
// Setiap insert di bawah sengaja salah dan harus ditolak dengan "Document failed validation".
// Jalankan: node seed/uji_validator.js
const { hubungkan, tutup } = require('../lib/db');

const UJI = [
  ['Jenjang di luar pilihan', 'sekolah',
    { _id: '69900099', npsn: '69900099', nama_sekolah: 'Uji', alamat_sekolah: 'Jl. Uji', jenjang: 'TK', nama_pic: 'Uji', no_telepon: '0210000', id_dapur: 'D01' }],
  ['Field wajib tidak ada (kapasitas_porsi)', 'kendaraan',
    { _id: 'K99', id_kendaraan: 'K99', plat_nomor: 'Z 9999 SM', jenis: 'Pick Up', id_dapur: 'D01' }],
  ['Tipe salah (jumlah_porsi berupa teks)', 'produksi',
    { _id: 'PR99', id_produksi: 'PR99', id_dapur: 'D01', id_menu: 'M01', id_petugas: 'PT01', tanggal_produksi: new Date('2026-12-04'), jumlah_porsi: 'seratus', status_produksi: 'Rencana' }],
  ['Rating di luar 1-5 pada array tersemat evaluasi', 'distribusi',
    { _id: 'DS99', id_distribusi: 'DS99', id_produksi: 'PR01', npsn: '69900001', tanggal_distribusi: new Date('2026-12-01'), jumlah_dikirim: 1, status_distribusi: 'Disiapkan',
      evaluasi: [{ nama_penilai: 'Uji', rating_rasa: 9, tanggal: new Date('2026-12-01') }] }],
  ['Stok tersedia negatif', 'stok_bahan',
    { _id: 'SB99', id_stok: 'SB99', id_dapur: 'D01', id_bahan: 'B12', stok_tersedia: -5, stok_minimum: 0,
      mutasi: [{ jenis: 'keluar', jumlah: 5, waktu: new Date(), ref_tipe: 'KOREKSI' }] }],
  ['Plat nomor kembar (index unik)', 'kendaraan',
    { _id: 'K98', id_kendaraan: 'K98', plat_nomor: 'Z 1001 SM', jenis: 'Pick Up', kapasitas_porsi: 100, id_dapur: 'D01' }],
];

(async () => {
  const db = await hubungkan();
  for (const [nama, kol, doc] of UJI) {
    try {
      await db.collection(kol).insertOne(doc);
      console.log(`[GAGAL UJI] ${nama}: data salah ternyata masuk`);
      await db.collection(kol).deleteOne({ _id: doc._id });
    } catch (e) {
      const alasan = e.code === 121
        ? JSON.stringify(e.errInfo.details.schemaRulesNotSatisfied).slice(0, 160)
        : e.message.slice(0, 160);
      console.log(`[DITOLAK] ${nama} -> db.${kol}: ${e.code === 121 ? 'Document failed validation' : 'E' + e.code}`);
      console.log(`          ${alasan}`);
    }
  }
  await tutup();
})();
