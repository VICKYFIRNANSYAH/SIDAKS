// Membuat ulang database db_katering_sekolah di MongoDB: koleksi + validator $jsonSchema + index + data contoh.
// Data contoh diambil dari seed/data_mysql.json (ekspor tabel MySQL), sehingga isi MongoDB sama dengan MySQL.
// Tabel asosiatif MySQL diubah menjadi array tersemat (embedded) sesuai rancangan dokumen.
// Jalankan: npm run seed   (PERINGATAN: isi db_katering_sekolah di MongoDB yang lama akan dihapus)
// Opsi: SEED_PASSWORD=... mengganti kata sandi awal akun; --force diperlukan bila NODE_ENV=production.
const path = require('path');
const KOLEKSI = require('../config/koleksi');
const { hubungkan, tutup, NAMA_DB } = require('../lib/db');

const M = require(path.join(__dirname, 'data_mysql.json'));
const tgl = (s) => (s ? new Date(s.slice(0, 10) + 'T00:00:00Z') : undefined);
const wkt = (s) => (s ? new Date(s.slice(0, 16) + ':00Z') : undefined);
// buang field bernilai null agar dokumen tidak berisi field kosong
const bersih = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const kelompok = (rows, kunci) => rows.reduce((m, r) => ((m[r[kunci]] = m[r[kunci]] || []).push(r), m), {});

const katalog = kelompok(M.bahan_supplier, 'id_supplier');
const resep = kelompok(M.menu_bahan, 'id_menu');
const detail = kelompok(M.detail_pembelian, 'id_pembelian');
const penerimaan = kelompok(M.penerimaan_makanan, 'id_distribusi');
const evaluasi = kelompok(M.evaluasi_menu, 'id_distribusi');
const mutasi = kelompok(M.mutasi_stok.map((r) => ({ ...r, kunci: `${r.id_dapur}|${r.id_bahan}` })), 'kunci');

const DATA = {
  dapur: M.dapur.map((r) => ({ _id: r.id_dapur, ...bersih(r) })),
  petugas: M.petugas.map((r) => ({ _id: r.id_petugas, ...bersih(r), tanggal_bergabung: tgl(r.tanggal_bergabung) })),
  kendaraan: M.kendaraan.map((r) => ({ _id: r.id_kendaraan, ...bersih(r) })),
  sekolah: M.sekolah.map((r) => ({ _id: r.npsn, ...bersih(r) })),
  siswa: M.siswa.map((r) => ({ _id: r.nisn, ...bersih(r) })),
  bahan: M.bahan.map((r) => ({ _id: r.id_bahan, ...bersih(r) })),
  supplier: M.supplier.map((r) => ({
    _id: r.id_supplier, ...bersih(r),
    katalog: (katalog[r.id_supplier] || []).map((k) => ({ id_bahan: k.id_bahan, harga_satuan: k.harga_satuan })),
  })),
  menu: M.menu.map((r) => ({
    _id: r.id_menu, ...bersih(r),
    resep: (resep[r.id_menu] || []).map((x) => ({ id_bahan: x.id_bahan, jumlah_per_porsi: x.jumlah_per_porsi })),
  })),
  pembelian: M.pembelian.map((r) => bersih({
    _id: r.id_pembelian, ...r,
    tanggal_pembelian: tgl(r.tanggal_pembelian), tanggal_diterima: tgl(r.tanggal_diterima),
    detail: (detail[r.id_pembelian] || []).map((x) => ({ id_bahan: x.id_bahan, jumlah_dibeli: x.jumlah_dibeli, harga_satuan: x.harga_satuan })),
  })),
  produksi: M.produksi.map((r) => ({ _id: r.id_produksi, ...bersih(r), tanggal_produksi: tgl(r.tanggal_produksi) })),
  distribusi: M.distribusi.map((r) => bersih({
    _id: r.id_distribusi, ...r,
    tanggal_distribusi: tgl(r.tanggal_distribusi),
    penerimaan: (penerimaan[r.id_distribusi] || []).map((p) => bersih({ nisn: p.nisn, status_penerimaan: p.status_penerimaan, keterangan: p.keterangan })),
    evaluasi: (evaluasi[r.id_distribusi] || []).map((v) => bersih({
      id_evaluasi: v.id_evaluasi, nama_penilai: v.nama_penilai, rating_rasa: v.rating_rasa, porsi_sisa: v.porsi_sisa, catatan: v.catatan, tanggal: tgl(v.tanggal),
    })),
  })),
  akun: M.akun.map((r) => bersih({ _id: r.id_akun, ...r, status_aktif: !!r.status_aktif, terakhir_masuk: r.terakhir_masuk ? wkt(r.terakhir_masuk) : undefined })),
  stok_bahan: M.stok_bahan
    .sort((a, b) => (a.id_dapur + a.id_bahan).localeCompare(b.id_dapur + b.id_bahan))
    .map((r, i) => {
      const id = 'SB' + String(i + 1).padStart(2, '0');
      const mut = (mutasi[`${r.id_dapur}|${r.id_bahan}`] || [])
        .sort((a, b) => a.waktu.localeCompare(b.waktu))
        .map((x) => bersih({ id_mutasi: x.id_mutasi, jenis: x.jenis, jumlah: x.jumlah, waktu: wkt(x.waktu), ref_tipe: x.ref_tipe, ref_id: x.ref_id }));
      return { _id: id, id_dapur: r.id_dapur, id_bahan: r.id_bahan, stok_tersedia: KOLEKSI.hitungStok(mut), stok_minimum: r.stok_minimum, mutasi: mut };
    }),
};

// $jsonSchema dibuat dari konfigurasi, sehingga MongoDB ikut menolak data yang salah tipe
const BSON = { text: 'string', textarea: 'string', select: 'string', ref: 'string', number: 'number', date: 'date', datetime: 'date', bool: 'bool', rows: 'array', sandi: 'string' };
function properti(f) {
  const p = { bsonType: BSON[f.type] };
  if (f.type === 'select') p.enum = f.options;
  if (f.type === 'number' && f.min !== undefined) p.minimum = f.min;
  if (f.type === 'number' && f.max !== undefined) p.maximum = f.max;
  if (f.type === 'rows') {
    p.items = { bsonType: 'object', required: f.sub.filter((s) => s.required).map((s) => s.name), properties: {} };
    f.sub.forEach((s) => { p.items.properties[s.name] = properti(s); });
  }
  return p;
}
function skema(cfg) {
  const prop = { _id: { bsonType: 'string' }, [cfg.idField]: { bsonType: 'string' } };
  cfg.fields.filter((f) => !f.virtual).forEach((f) => { prop[f.name] = properti(f); });
  if (cfg.idField === 'id_akun') prop.kata_sandi_hash = { bsonType: 'string', minLength: 20 };
  if (cfg.idField === 'id_stok') prop.stok_tersedia = { bsonType: 'number', minimum: 0 };
  return { $jsonSchema: { bsonType: 'object', required: [cfg.idField, ...cfg.fields.filter((f) => f.required && !f.virtual).map((f) => f.name), ...(cfg.idField === 'id_akun' ? ['kata_sandi_hash'] : [])], properties: prop } };
}

const INDEX = {
  petugas: [{ id_dapur: 1, jabatan: 1 }],
  kendaraan: [{ id_dapur: 1 }],
  sekolah: [{ id_dapur: 1 }],
  siswa: [{ npsn: 1 }],
  supplier: [{ 'katalog.id_bahan': 1 }],
  menu: [{ 'resep.id_bahan': 1 }],
  pembelian: [{ id_dapur: 1, tanggal_pembelian: -1 }, { id_supplier: 1 }],
  produksi: [{ id_dapur: 1, tanggal_produksi: -1 }, { id_menu: 1 }],
  distribusi: [{ id_produksi: 1 }, { npsn: 1, tanggal_distribusi: -1 }, { 'penerimaan.nisn': 1 }],
};

(async () => {
  // Pengaman: seeder menghapus seluruh isi database, jadi di lingkungan produksi wajib disetujui dengan --force
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('NODE_ENV=production: seeder menghapus semua data. Jalankan ulang dengan: node seed/seed.js --force');
    process.exit(1);
  }
  // Kata sandi awal semua akun dapat diganti saat deploy: SEED_PASSWORD=... npm run seed
  const sandiAwal = process.env.SEED_PASSWORD || '12345678';
  if (process.env.SEED_PASSWORD) {
    if (sandiAwal.length < 8) { console.error('SEED_PASSWORD minimal 8 karakter.'); process.exit(1); }
    const { buatHash } = require('../lib/sandi');
    const hash = await buatHash(sandiAwal);
    DATA.akun.forEach((a) => { a.kata_sandi_hash = hash; });
  }
  const db = await hubungkan();
  console.log(`Mengisi database ${NAMA_DB} ...`);
  await db.dropDatabase();
  for (const [kol, cfg] of Object.entries(KOLEKSI)) {
    await db.createCollection(kol, { validator: skema(cfg), validationLevel: 'strict', validationAction: 'error' });
    const docs = (DATA[kol] || []).map((d) => ({ _id: d._id, [cfg.idField]: d._id, ...d }));
    if (docs.length) await db.collection(kol).insertMany(docs);
    for (const ix of INDEX[kol] || []) await db.collection(kol).createIndex(ix);
    console.log(`${kol.padEnd(11)} ${String(docs.length).padStart(3)} dokumen`);
  }
  // View (hanya baca): query disimpan dengan nama, isinya selalu dihitung dari koleksi dasar
  await db.createCollection('v_distribusi_lengkap', {
    viewOn: 'distribusi',
    pipeline: [
      { $lookup: { from: 'sekolah', localField: 'npsn', foreignField: '_id', as: 'sekolah' } },
      { $lookup: { from: 'produksi', localField: 'id_produksi', foreignField: '_id', as: 'produksi' } },
      { $lookup: { from: 'kendaraan', localField: 'id_kendaraan', foreignField: '_id', as: 'kendaraan' } },
      { $lookup: { from: 'petugas', localField: 'id_pengemudi', foreignField: '_id', as: 'pengemudi' } },
      { $lookup: { from: 'menu', localField: 'produksi.id_menu', foreignField: '_id', as: 'menu' } },
      {
        $project: {
          tanggal_distribusi: 1,
          nama_sekolah: { $first: '$sekolah.nama_sekolah' },
          nama_menu: { $first: '$menu.nama_menu' },
          plat_nomor: { $first: '$kendaraan.plat_nomor' },
          pengemudi: { $first: '$pengemudi.nama_petugas' },
          jumlah_dikirim: 1,
          jumlah_diterima: 1,
          status_distribusi: 1,
        },
      },
    ],
  });
  await db.createCollection('v_stok_menipis', {
    viewOn: 'stok_bahan',
    pipeline: [
      { $match: { $expr: { $lt: ['$stok_tersedia', '$stok_minimum'] } } },
      { $lookup: { from: 'dapur', localField: 'id_dapur', foreignField: '_id', as: 'dapur' } },
      { $lookup: { from: 'bahan', localField: 'id_bahan', foreignField: '_id', as: 'bahan' } },
      {
        $project: {
          nama_dapur: { $first: '$dapur.nama_dapur' },
          nama_bahan: { $first: '$bahan.nama_bahan' },
          satuan: { $first: '$bahan.satuan' },
          stok_tersedia: 1,
          stok_minimum: 1,
          kekurangan: { $subtract: ['$stok_minimum', '$stok_tersedia'] },
        },
      },
    ],
  });
  // Pandangan akun untuk tampilan admin: tanpa kolom hash kata sandi, dilengkapi nama pemilik akun
  await db.createCollection('v_akun_pemilik', {
    viewOn: 'akun',
    pipeline: [
      { $lookup: { from: 'petugas', localField: 'id_petugas', foreignField: '_id', as: 'petugas' } },
      { $lookup: { from: 'sekolah', localField: 'npsn', foreignField: '_id', as: 'sekolah' } },
      {
        $project: {
          username: 1, peran: 1, status_aktif: 1, terakhir_masuk: 1,
          pemilik: { $ifNull: [{ $first: '$petugas.nama_petugas' }, { $ifNull: [{ $first: '$sekolah.nama_sekolah' }, 'Administrator'] }] },
        },
      },
    ],
  });
  console.log('view        3 view: v_distribusi_lengkap, v_stok_menipis, v_akun_pemilik');
  // Username tidak membedakan huruf besar/kecil; satu petugas dan satu sekolah hanya punya satu akun (field opsional, jadi indeks parsial)
  await db.collection('akun').createIndex({ username: 1 }, { unique: true, collation: { locale: 'id', strength: 2 } });
  await db.collection('akun').createIndex({ id_petugas: 1 }, { unique: true, partialFilterExpression: { id_petugas: { $type: 'string' } } });
  await db.collection('akun').createIndex({ npsn: 1 }, { unique: true, partialFilterExpression: { npsn: { $type: 'string' } } });
  await db.collection('kendaraan').createIndex({ plat_nomor: 1 }, { unique: true });
  await db.collection('stok_bahan').createIndex({ id_dapur: 1, id_bahan: 1 }, { unique: true });
  console.log(`Selesai: database ${NAMA_DB} siap.`);
  console.log('\nAkun awal (username = nama peran, kata sandi sama untuk semua akun: ' + (process.env.SEED_PASSWORD ? 'sesuai SEED_PASSWORD' : sandiAwal) + ')');
  const peranAkun = {};
  DATA.akun.forEach((a) => { (peranAkun[a.peran] = peranAkun[a.peran] || []).push(a.username); });
  Object.entries(peranAkun).forEach(([peran, daftar]) => console.log('  ' + peran.padEnd(12) + daftar.join(', ')));
  await tutup();
})().catch(async (e) => { console.error(e); await tutup(); process.exit(1); });
