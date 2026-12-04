// Membuat ulang database db_katering_sekolah: koleksi + validator $jsonSchema + index + data contoh.
// Jalankan: npm run seed   (PERINGATAN: isi db_katering_sekolah yang lama akan dihapus)
const KOLEKSI = require('../config/koleksi');
const { hubungkan, tutup, NAMA_DB } = require('../lib/db');

const t = (s) => new Date(s + 'T00:00:00Z');

const DATA = {
  alergen: [
    { _id: 'AL01', nama_alergen: 'Kacang' },
    { _id: 'AL02', nama_alergen: 'Susu' },
    { _id: 'AL03', nama_alergen: 'Telur' },
    { _id: 'AL04', nama_alergen: 'Ikan dan Seafood' },
    { _id: 'AL05', nama_alergen: 'Gluten' },
  ],
  dapur: [
    { _id: 'DP01', nama_dapur: 'Dapur Wonokromo', alamat_dapur: 'Jl. Wonokromo No. 12, Surabaya', kota: 'Surabaya', kapasitas_produksi: 3000, no_telepon: '0318123456',
      kendaraan: [{ plat_nomor: 'L 1234 AB', jenis: 'Mobil Box', kapasitas_porsi: 400 }, { plat_nomor: 'L 5678 CD', jenis: 'Pikap', kapasitas_porsi: 250 }] },
    { _id: 'DP02', nama_dapur: 'Dapur Gubeng', alamat_dapur: 'Jl. Gubeng Kertajaya No. 5, Surabaya', kota: 'Surabaya', kapasitas_produksi: 2500, no_telepon: '0315012345',
      kendaraan: [{ plat_nomor: 'L 2468 EF', jenis: 'Mobil Box', kapasitas_porsi: 400 }] },
    { _id: 'DP03', nama_dapur: 'Dapur Rungkut', alamat_dapur: 'Jl. Rungkut Madya No. 8, Surabaya', kota: 'Surabaya', kapasitas_produksi: 2000, no_telepon: '0318765432',
      kendaraan: [{ plat_nomor: 'L 1357 GH', jenis: 'Pikap', kapasitas_porsi: 300 }] },
  ],
  sekolah: [
    { _id: '20532101', nama_sekolah: 'SDN Wonokromo 1', alamat_sekolah: 'Jl. Wonokromo No. 20, Surabaya', jenjang: 'SD', id_dapur: 'DP01' },
    { _id: '20532102', nama_sekolah: 'SDN Wonokromo 2', alamat_sekolah: 'Jl. Jemur Sari No. 14, Surabaya', jenjang: 'SD', id_dapur: 'DP01' },
    { _id: '20532103', nama_sekolah: 'SMPN 3 Wonokromo', alamat_sekolah: 'Jl. Pacar No. 4, Surabaya', jenjang: 'SMP', id_dapur: 'DP01' },
    { _id: '20532201', nama_sekolah: 'SDN Gubeng 1', alamat_sekolah: 'Jl. Gubeng Pojok No. 3, Surabaya', jenjang: 'SD', id_dapur: 'DP02' },
    { _id: '20532202', nama_sekolah: 'SMPN 2 Gubeng', alamat_sekolah: 'Jl. Kertajaya Indah No. 9, Surabaya', jenjang: 'SMP', id_dapur: 'DP02' },
    { _id: '20532301', nama_sekolah: 'SDN Rungkut Kidul 1', alamat_sekolah: 'Jl. Rungkut Kidul No. 7, Surabaya', jenjang: 'SD', id_dapur: 'DP03' },
  ],
  siswa: [
    ['0101010001', 'Ahmad Fauzi', '4A', 'L', '20532101', ['AL01']],
    ['0101010002', 'Bunga Lestari', '4A', 'P', '20532101', []],
    ['0101010003', 'Citra Maharani', '5B', 'P', '20532101', ['AL02']],
    ['0101010004', 'Dimas Prasetyo', '5B', 'L', '20532101', []],
    ['0101020001', 'Eka Putri Ayu', '3A', 'P', '20532102', ['AL03']],
    ['0101020002', 'Fajar Ramadhan', '3A', 'L', '20532102', []],
    ['0101020003', 'Gita Permata', '6A', 'P', '20532102', ['AL04']],
    ['0201030001', 'Hendra Wijaya', 'VII-A', 'L', '20532103', []],
    ['0201030002', 'Intan Nuraini', 'VII-A', 'P', '20532103', ['AL01', 'AL02']],
    ['0101040001', 'Joko Santoso', '2B', 'L', '20532201', []],
    ['0101040002', 'Kartika Sari', '2B', 'P', '20532201', ['AL04']],
    ['0201050001', 'Lukman Hakim', 'VIII-B', 'L', '20532202', []],
    ['0101060001', 'Maya Anggraini', '4C', 'P', '20532301', ['AL03']],
    ['0101060002', 'Naufal Akbar', '4C', 'L', '20532301', []],
  ].map(([nisn, nama, kelas, jk, npsn, alergi]) => ({ _id: nisn, nama_siswa: nama, kelas, jenis_kelamin: jk, npsn, alergi })),
  bahan: [
    ['BH0001', 'Beras', 'Karbohidrat', 'kg', []],
    ['BH0002', 'Daging Ayam', 'Protein Hewani', 'kg', []],
    ['BH0003', 'Telur Ayam', 'Protein Hewani', 'butir', ['AL03']],
    ['BH0004', 'Ikan Tongkol', 'Protein Hewani', 'kg', ['AL04']],
    ['BH0005', 'Tempe', 'Protein Nabati', 'kg', []],
    ['BH0006', 'Kangkung', 'Sayur', 'ikat', []],
    ['BH0007', 'Wortel', 'Sayur', 'kg', []],
    ['BH0008', 'Susu UHT', 'Susu', 'liter', ['AL02']],
    ['BH0009', 'Kacang Tanah', 'Protein Nabati', 'kg', ['AL01']],
    ['BH0010', 'Tepung Terigu', 'Karbohidrat', 'kg', ['AL05']],
  ].map(([id, nama, kat, sat, al]) => ({ _id: id, nama_bahan: nama, kategori_bahan: kat, satuan: sat, alergen: al })),
  supplier: [
    { _id: 'SP0001', nama_supplier: 'UD Sumber Pangan', kontak_supplier: '081234567801', alamat_supplier: 'Pasar Wonokromo, Surabaya' },
    { _id: 'SP0002', nama_supplier: 'CV Tani Makmur', kontak_supplier: '081234567802', alamat_supplier: 'Jl. Raya Waru No. 10, Sidoarjo' },
    { _id: 'SP0003', nama_supplier: 'Toko Ikan Kenjeran', kontak_supplier: '081234567803', alamat_supplier: 'Jl. Kenjeran No. 45, Surabaya' },
    { _id: 'SP0004', nama_supplier: 'KUD Susu Sejahtera', kontak_supplier: '081234567804', alamat_supplier: 'Jl. Raya Pasuruan No. 7, Pasuruan' },
  ],
  menu: [
    { _id: 'MN0001', nama_menu: 'Nasi Ayam Goreng Sayur', kategori_menu: 'Makanan Utama', total_kalori: 550, protein_g: 25.5, karbohidrat_g: 70, lemak_g: 15, status_aktif: true,
      resep: [{ id_bahan: 'BH0001', jumlah_per_porsi: 0.1 }, { id_bahan: 'BH0002', jumlah_per_porsi: 0.08 }, { id_bahan: 'BH0007', jumlah_per_porsi: 0.03 }, { id_bahan: 'BH0010', jumlah_per_porsi: 0.01 }] },
    { _id: 'MN0002', nama_menu: 'Nasi Ikan Bakar Kangkung', kategori_menu: 'Makanan Utama', total_kalori: 520, protein_g: 27, karbohidrat_g: 68, lemak_g: 12, status_aktif: true,
      resep: [{ id_bahan: 'BH0001', jumlah_per_porsi: 0.1 }, { id_bahan: 'BH0004', jumlah_per_porsi: 0.08 }, { id_bahan: 'BH0006', jumlah_per_porsi: 0.2 }] },
    { _id: 'MN0003', nama_menu: 'Nasi Telur Balado Sop', kategori_menu: 'Makanan Utama', total_kalori: 480, protein_g: 20, karbohidrat_g: 65, lemak_g: 14, status_aktif: true,
      resep: [{ id_bahan: 'BH0001', jumlah_per_porsi: 0.1 }, { id_bahan: 'BH0003', jumlah_per_porsi: 1 }, { id_bahan: 'BH0007', jumlah_per_porsi: 0.04 }] },
    { _id: 'MN0004', nama_menu: 'Nasi Tempe Orek Capcay', kategori_menu: 'Makanan Utama', total_kalori: 500, protein_g: 18, karbohidrat_g: 72, lemak_g: 13, status_aktif: true,
      resep: [{ id_bahan: 'BH0001', jumlah_per_porsi: 0.1 }, { id_bahan: 'BH0005', jumlah_per_porsi: 0.07 }, { id_bahan: 'BH0007', jumlah_per_porsi: 0.03 }] },
    { _id: 'MN0005', nama_menu: 'Bubur Ayam Sayur', kategori_menu: 'Sarapan', total_kalori: 400, protein_g: 15, karbohidrat_g: 55, lemak_g: 8, status_aktif: true,
      resep: [{ id_bahan: 'BH0001', jumlah_per_porsi: 0.06 }, { id_bahan: 'BH0002', jumlah_per_porsi: 0.05 }, { id_bahan: 'BH0009', jumlah_per_porsi: 0.01 }] },
    { _id: 'MN0006', nama_menu: 'Roti Susu Kacang Hijau', kategori_menu: 'Snack', total_kalori: 300, protein_g: 9, karbohidrat_g: 45, lemak_g: 9, status_aktif: false,
      resep: [{ id_bahan: 'BH0010', jumlah_per_porsi: 0.05 }, { id_bahan: 'BH0008', jumlah_per_porsi: 0.2 }] },
  ],
  pembelian: [
    { _id: 'PB0001', id_dapur: 'DP01', id_supplier: 'SP0001', tanggal_pembelian: t('2026-09-03'), tanggal_diterima: t('2026-09-04'), status_pembelian: 'Diterima',
      detail: [{ id_bahan: 'BH0001', jumlah: 120, harga_satuan: 13000 }, { id_bahan: 'BH0002', jumlah: 50, harga_satuan: 38000 }, { id_bahan: 'BH0007', jumlah: 20, harga_satuan: 12000 }] },
    { _id: 'PB0002', id_dapur: 'DP01', id_supplier: 'SP0003', tanggal_pembelian: t('2026-09-05'), tanggal_diterima: t('2026-09-06'), status_pembelian: 'Diterima',
      detail: [{ id_bahan: 'BH0004', jumlah: 45, harga_satuan: 42000 }, { id_bahan: 'BH0006', jumlah: 110, harga_satuan: 4000 }] },
    { _id: 'PB0003', id_dapur: 'DP02', id_supplier: 'SP0002', tanggal_pembelian: t('2026-09-03'), tanggal_diterima: t('2026-09-05'), status_pembelian: 'Diterima',
      detail: [{ id_bahan: 'BH0001', jumlah: 80, harga_satuan: 12800 }, { id_bahan: 'BH0003', jumlah: 450, harga_satuan: 2200 }, { id_bahan: 'BH0005', jumlah: 30, harga_satuan: 15000 }] },
    { _id: 'PB0004', id_dapur: 'DP03', id_supplier: 'SP0004', tanggal_pembelian: t('2026-09-10'), status_pembelian: 'Dipesan',
      detail: [{ id_bahan: 'BH0008', jumlah: 100, harga_satuan: 18000 }] },
  ],
  produksi: [
    { _id: 'PR0001', id_dapur: 'DP01', id_menu: 'MN0001', tanggal_produksi: t('2026-09-07'), jumlah_porsi: 600, status_produksi: 'Selesai' },
    { _id: 'PR0002', id_dapur: 'DP01', id_menu: 'MN0002', tanggal_produksi: t('2026-09-08'), jumlah_porsi: 560, status_produksi: 'Selesai' },
    { _id: 'PR0003', id_dapur: 'DP02', id_menu: 'MN0003', tanggal_produksi: t('2026-09-07'), jumlah_porsi: 400, status_produksi: 'Selesai' },
    { _id: 'PR0004', id_dapur: 'DP02', id_menu: 'MN0004', tanggal_produksi: t('2026-09-08'), jumlah_porsi: 390, status_produksi: 'Proses' },
    { _id: 'PR0005', id_dapur: 'DP03', id_menu: 'MN0002', tanggal_produksi: t('2026-09-08'), jumlah_porsi: 310, status_produksi: 'Selesai' },
  ],
  distribusi: [
    ['DS0001', 'PR0001', '20532101', '2026-09-07', 300, 300, 'Diterima'],
    ['DS0002', 'PR0001', '20532102', '2026-09-07', 200, 198, 'Sebagian'],
    ['DS0003', 'PR0001', '20532103', '2026-09-07', 100, 100, 'Diterima'],
    ['DS0004', 'PR0002', '20532101', '2026-09-08', 300, 300, 'Diterima'],
    ['DS0005', 'PR0002', '20532102', '2026-09-08', 250, null, 'Dikirim'],
    ['DS0006', 'PR0003', '20532201', '2026-09-07', 250, 250, 'Diterima'],
    ['DS0007', 'PR0003', '20532202', '2026-09-07', 150, 150, 'Diterima'],
    ['DS0008', 'PR0005', '20532301', '2026-09-08', 300, null, 'Disiapkan'],
  ].map(([id, pr, npsn, tg, kirim, terima, st]) => {
    const d = { _id: id, id_produksi: pr, npsn, tanggal_distribusi: t(tg), jumlah_dikirim: kirim, status_distribusi: st };
    if (terima !== null) d.jumlah_diterima = terima;
    return d;
  }),
};

// $jsonSchema dibuat dari konfigurasi, sehingga MongoDB ikut menolak data yang salah tipe
const BSON = { text: 'string', textarea: 'string', select: 'string', ref: 'string', number: 'number', date: 'date', bool: 'bool', multiref: 'array', rows: 'array' };
function skema(cfg) {
  const prop = { _id: { bsonType: 'string' }, [cfg.idField]: { bsonType: 'string' } };
  cfg.fields.forEach((f) => {
    const p = { bsonType: BSON[f.type] };
    if (f.type === 'select') p.enum = f.options;
    if (f.type === 'number' && f.min !== undefined) p.minimum = f.min;
    if (f.type === 'number' && f.max !== undefined) p.maximum = f.max;
    if (f.type === 'rows') {
      p.items = { bsonType: 'object', required: f.sub.filter((s) => s.required).map((s) => s.name), properties: {} };
      f.sub.forEach((s) => { p.items.properties[s.name] = { bsonType: BSON[s.type], ...(s.options ? { enum: s.options } : {}) }; });
    }
    prop[f.name] = p;
  });
  return { $jsonSchema: { bsonType: 'object', required: [cfg.idField, ...cfg.fields.filter((f) => f.required).map((f) => f.name)], properties: prop } };
}

const INDEX = {
  sekolah: [{ id_dapur: 1 }],
  siswa: [{ npsn: 1 }, { alergi: 1 }],
  bahan: [{ alergen: 1 }],
  menu: [{ 'resep.id_bahan': 1 }],
  pembelian: [{ id_dapur: 1, tanggal_pembelian: -1 }, { id_supplier: 1 }],
  produksi: [{ id_dapur: 1, tanggal_produksi: -1 }, { id_menu: 1 }],
  distribusi: [{ id_produksi: 1 }, { npsn: 1, tanggal_distribusi: -1 }],
};

(async () => {
  const db = await hubungkan();
  await db.dropDatabase();
  for (const [kol, cfg] of Object.entries(KOLEKSI)) {
    await db.createCollection(kol, { validator: skema(cfg), validationLevel: 'strict', validationAction: 'error' });
    const docs = (DATA[kol] || []).map((d) => ({ _id: d._id, [cfg.idField]: d._id, ...d }));
    if (docs.length) await db.collection(kol).insertMany(docs);
    for (const ix of INDEX[kol] || []) await db.collection(kol).createIndex(ix);
    console.log(`${kol.padEnd(11)} ${String(docs.length).padStart(3)} dokumen`);
  }
  await db.collection('alergen').createIndex({ nama_alergen: 1 }, { unique: true, collation: { locale: 'id', strength: 2 } });
  console.log(`Selesai: database ${NAMA_DB} siap.`);
  await tutup();
})().catch(async (e) => { console.error(e); await tutup(); process.exit(1); });
