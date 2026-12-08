// Membuat ulang database db_katering_sekolah di MongoDB: koleksi + validator $jsonSchema + index + data contoh.
// Data contoh diambil dari seed/data_mysql.json (ekspor tabel MySQL), sehingga isi MongoDB sama dengan MySQL.
// Tabel asosiatif MySQL diubah menjadi array tersemat (embedded) sesuai rancangan dokumen.
// Jalankan: npm run seed   (PERINGATAN: isi db_katering_sekolah di MongoDB yang lama akan dihapus)
const path = require('path');
const KOLEKSI = require('../config/koleksi');
const { hubungkan, tutup, NAMA_DB } = require('../lib/db');

const M = require(path.join(__dirname, 'data_mysql.json'));
const tgl = (s) => (s ? new Date(s.slice(0, 10) + 'T00:00:00Z') : undefined);
const wkt = (s) => (s ? new Date(s.slice(0, 16) + ':00Z') : undefined);
// buang field bernilai null agar dokumen tidak berisi field kosong
const bersih = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const kelompok = (rows, kunci) => rows.reduce((m, r) => ((m[r[kunci]] = m[r[kunci]] || []).push(r), m), {});

const alergiSiswa = kelompok(M.alergi_siswa, 'nisn');
const alergenBahan = kelompok(M.bahan_alergen, 'id_bahan');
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
  siswa: M.siswa.map((r) => ({
    _id: r.nisn, ...bersih(r),
    alergi: (alergiSiswa[r.nisn] || []).map((a) => bersih({
      id_alergen: a.id_alergen, tingkat: a.tingkat, catatan_medis: a.catatan_medis, tanggal_dicatat: tgl(a.tanggal_dicatat),
    })),
  })),
  alergen: M.alergen.map((r) => ({ _id: r.id_alergen, ...bersih(r) })),
  bahan: M.bahan.map((r) => ({
    _id: r.id_bahan, ...bersih(r),
    alergen: (alergenBahan[r.id_bahan] || []).map((a) => bersih({ id_alergen: a.id_alergen, kadar: a.kadar, keterangan: a.keterangan })),
  })),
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
const BSON = { text: 'string', textarea: 'string', select: 'string', ref: 'string', number: 'number', date: 'date', datetime: 'date', bool: 'bool', rows: 'array' };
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
  cfg.fields.forEach((f) => { prop[f.name] = properti(f); });
  if (cfg.idField === 'id_stok') prop.stok_tersedia = { bsonType: 'number', minimum: 0 };
  return { $jsonSchema: { bsonType: 'object', required: [cfg.idField, ...cfg.fields.filter((f) => f.required).map((f) => f.name)], properties: prop } };
}

const INDEX = {
  petugas: [{ id_dapur: 1, jabatan: 1 }],
  kendaraan: [{ id_dapur: 1 }],
  sekolah: [{ id_dapur: 1 }],
  siswa: [{ npsn: 1 }, { 'alergi.id_alergen': 1 }],
  bahan: [{ 'alergen.id_alergen': 1 }],
  supplier: [{ 'katalog.id_bahan': 1 }],
  menu: [{ 'resep.id_bahan': 1 }],
  pembelian: [{ id_dapur: 1, tanggal_pembelian: -1 }, { id_supplier: 1 }],
  produksi: [{ id_dapur: 1, tanggal_produksi: -1 }, { id_menu: 1 }],
  distribusi: [{ id_produksi: 1 }, { npsn: 1, tanggal_distribusi: -1 }, { 'penerimaan.nisn': 1 }],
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
  await db.collection('kendaraan').createIndex({ plat_nomor: 1 }, { unique: true });
  await db.collection('stok_bahan').createIndex({ id_dapur: 1, id_bahan: 1 }, { unique: true });
  console.log(`Selesai: database ${NAMA_DB} siap.`);
  await tutup();
})().catch(async (e) => { console.error(e); await tutup(); process.exit(1); });
