// Aplikasi web CRUD SIDAKS (Sistem Informasi Distribusi Katering Sekolah)
// Node.js + Express + MongoDB (driver resmi) + EJS + Bootstrap
const path = require('path');
const express = require('express');
const KOLEKSI = require('./config/koleksi');
const { hubungkan, ambilDb, NAMA_DB } = require('./lib/db');
const { validasi, kodeBerikut, kosong } = require('./lib/form');
const tampil = require('./lib/tampil');
const { AGGREGATES, keMongosh } = require('./config/aggregates');

const app = express();
const PORT = process.env.PORT || 3001;
const PER_HALAMAN = 10;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true, parameterLimit: 5000 }));
app.use('/static', express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/icons', express.static(path.join(__dirname, 'node_modules/bootstrap-icons/font')));
app.use('/vendor/font', express.static(path.join(__dirname, 'node_modules/@fontsource-variable')));

// Variabel yang tersedia di semua halaman
app.use((req, res, next) => {
  res.locals.KOLEKSI = KOLEKSI;
  res.locals.tampil = tampil;
  res.locals.NAMA_DB = NAMA_DB;
  res.locals.aktif = req.path.split('/')[1] || '';
  res.locals.pesan = req.query.pesan || '';
  res.locals.jenisPesan = req.query.jenis || 'success';
  next();
});

const bungkus = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function ambilCfg(req, res) {
  const cfg = KOLEKSI[req.params.kol];
  if (!cfg) {
    res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: `Koleksi "${req.params.kol}" tidak ada.` });
    return null;
  }
  return cfg;
}

const alihkan = (res, url, pesan, jenis = 'success') =>
  res.redirect(`${url}?pesan=${encodeURIComponent(pesan)}&jenis=${jenis}`);

// Isi form mentah -> bentuk yang bisa ditampilkan ulang saat ada error
function isiDariBody(cfg, body) {
  const isi = { _id: (body._id || '').trim() };
  cfg.fields.forEach((f) => {
    const v = body[f.name];
    if (f.type === 'rows') isi[f.name] = Array.isArray(v) ? v : Object.values(v || {});
    else if (f.type === 'multiref') isi[f.name] = kosong(v) ? [] : [].concat(v);
    else if (f.type === 'bool') isi[f.name] = v === 'on';
    else isi[f.name] = v;
  });
  return isi;
}

// ---------- Beranda ----------
app.get('/', bungkus(async (req, res) => {
  const db = ambilDb();
  const ringkas = [];
  for (const [kol, cfg] of Object.entries(KOLEKSI)) {
    ringkas.push({ kol, cfg, jumlah: await db.collection(kol).countDocuments() });
  }
  // Total porsi diproduksi
  const [prod] = await db.collection('produksi').aggregate([
    { $group: { _id: null, porsi: { $sum: '$jumlah_porsi' } } },
  ]).toArray();
  // Total porsi dikirim dan diterima
  const [dist] = await db.collection('distribusi').aggregate([
    { $group: { _id: null, dikirim: { $sum: '$jumlah_dikirim' }, diterima: { $sum: { $ifNull: ['$jumlah_diterima', 0] } } } },
  ]).toArray();
  // Jumlah distribusi per status
  const perStatus = await db.collection('distribusi').aggregate([
    { $group: { _id: '$status_distribusi', n: { $sum: 1 } } },
  ]).toArray();
  const urutanStatus = KOLEKSI.distribusi.fields.find((f) => f.name === 'status_distribusi').options;
  const status = urutanStatus.map((s) => ({ nama: s, n: (perStatus.find((p) => p._id === s) || {}).n || 0 }));
  // Distribusi terbaru beserta nama sekolah ($lookup)
  const terbaru = await db.collection('distribusi').aggregate([
    { $sort: { tanggal_distribusi: -1, _id: -1 } },
    { $limit: 6 },
    { $lookup: { from: 'sekolah', localField: 'npsn', foreignField: '_id', as: 'sek' } },
    { $set: { nama_sekolah: { $first: '$sek.nama_sekolah' } } },
    { $project: { sek: 0 } },
  ]).toArray();
  const angka = {
    produksi: prod ? prod.porsi : 0,
    dikirim: dist ? dist.dikirim : 0,
    diterima: dist ? dist.diterima : 0,
  };
  res.render('beranda', { judul: 'Beranda', ringkas, angka, status, terbaru });
}));

// ---------- Aggregates (laporan) ----------
// Harus didaftarkan sebelum rute generik /:kol
app.get('/aggregates', bungkus(async (req, res) => {
  const db = ambilDb();
  const daftarDapur = await db.collection('dapur').find({}, { projection: { nama_dapur: 1 } }).sort({ _id: 1 }).toArray();
  // filter dapur hanya diterima bila kodenya memang ada
  const dapur = daftarDapur.some((d) => d._id === req.query.dapur) ? req.query.dapur : '';
  const hasil = [];
  for (const q of AGGREGATES) {
    const pipeline = q.pipeline(dapur);
    const mulai = process.hrtime.bigint();
    const baris = await db.collection(q.koleksi).aggregate(pipeline).toArray();
    const ms = Number(process.hrtime.bigint() - mulai) / 1e6;
    hasil.push({ ...q, baris, ms, kode: keMongosh(q.koleksi, pipeline) });
  }
  res.render('aggregates', { judul: 'Aggregates', hasil, daftarDapur, dapur });
}));

// ---------- Struktur database (dibaca langsung dari MongoDB) ----------
app.get('/struktur', bungkus(async (req, res) => {
  const db = ambilDb();
  const info = await db.listCollections().toArray();
  const koleksi = [];
  for (const kol of Object.keys(KOLEKSI)) {
    const c = info.find((x) => x.name === kol);
    if (!c) continue;
    const skema = (c.options.validator || {}).$jsonSchema || {};
    const props = skema.properties || {};
    koleksi.push({
      nama: kol,
      jumlah: await db.collection(kol).countDocuments(),
      level: c.options.validationLevel,
      action: c.options.validationAction,
      validator: c.options.validator,
      wajib: skema.required || [],
      tersemat: Object.keys(props).filter((k) => props[k].bsonType === 'array'),
      index: await db.collection(kol).indexes(),
      contoh: await db.collection(kol).findOne({}, { sort: { _id: 1 } }),
    });
  }
  res.render('struktur', { judul: 'Struktur Database', koleksi });
}));

// ---------- READ: daftar + cari + halaman ----------
app.get('/:kol', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const q = (req.query.q || '').trim();
  const hal = Math.max(1, parseInt(req.query.hal, 10) || 1);
  let filter = {};
  if (q) {
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter = { $or: [{ _id: re }, ...cfg.cari.map((c) => ({ [c]: re }))] };
  }
  const total = await db.collection(req.params.kol).countDocuments(filter);
  const docs = await db.collection(req.params.kol).find(filter).sort({ _id: 1 })
    .skip((hal - 1) * PER_HALAMAN).limit(PER_HALAMAN).toArray();
  const { peta } = await tampil.muatRujukan(db, cfg);
  res.render('daftar', {
    judul: cfg.judul, kol: req.params.kol, cfg, docs, peta, q, hal,
    jumlahHal: Math.max(1, Math.ceil(total / PER_HALAMAN)), total,
  });
}));

// ---------- CREATE: form tambah ----------
app.get('/:kol/baru', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const { opsi } = await tampil.muatRujukan(db, cfg);
  const isi = { _id: cfg.prefix ? await kodeBerikut(db, req.params.kol, cfg) : '' };
  if (cfg.fields.some((f) => f.name === 'status_aktif')) isi.status_aktif = true;
  res.render('form', { judul: `Tambah ${cfg.judul}`, kol: req.params.kol, cfg, isi, opsi, err: [], mode: 'baru' });
}));

// ---------- CREATE: simpan ----------
app.post('/:kol', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const kol = req.params.kol;
  let id = (req.body._id || '').trim();
  const { doc, err } = await validasi(db, kol, cfg, req.body, null);
  if (!id && cfg.prefix) id = await kodeBerikut(db, kol, cfg);
  if (!id) err.unshift(`${cfg.idLabel} wajib diisi.`);
  else if (cfg.idPattern && !new RegExp(cfg.idPattern).test(id)) err.unshift(cfg.idPolaPesan);
  else if (await db.collection(kol).findOne({ _id: id })) err.unshift(`${cfg.idLabel} ${id} sudah ada.`);

  if (err.length) {
    const { opsi } = await tampil.muatRujukan(db, cfg);
    return res.status(400).render('form', { judul: `Tambah ${cfg.judul}`, kol, cfg, isi: isiDariBody(cfg, req.body), opsi, err, mode: 'baru' });
  }
  await db.collection(kol).insertOne({ _id: id, [cfg.idField]: id, ...doc });
  alihkan(res, `/${kol}/${encodeURIComponent(id)}`, `${cfg.judul} ${id} berhasil ditambahkan.`);
}));

// ---------- READ: detail ----------
app.get('/:kol/:id', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const d = await db.collection(req.params.kol).findOne({ _id: req.params.id });
  if (!d) return res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: `${cfg.judul} ${req.params.id} tidak ditemukan.` });
  const { peta } = await tampil.muatRujukan(db, cfg);
  // daftar data lain yang merujuk dokumen ini
  const rujukan = [];
  for (const r of cfg.dirujuk) {
    const n = await db.collection(r.kol).countDocuments({ [r.field]: d._id });
    if (n) rujukan.push({ ...r, n });
  }
  res.render('detail', { judul: `${cfg.judul} ${d._id}`, kol: req.params.kol, cfg, d, peta, rujukan });
}));

// ---------- UPDATE: form ubah ----------
app.get('/:kol/:id/ubah', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const d = await db.collection(req.params.kol).findOne({ _id: req.params.id });
  if (!d) return res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: `${cfg.judul} ${req.params.id} tidak ditemukan.` });
  const { opsi } = await tampil.muatRujukan(db, cfg);
  res.render('form', { judul: `Ubah ${cfg.judul} ${d._id}`, kol: req.params.kol, cfg, isi: d, opsi, err: [], mode: 'ubah' });
}));

// ---------- UPDATE: simpan ----------
app.post('/:kol/:id/ubah', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const kol = req.params.kol;
  const id = req.params.id;
  const lama = await db.collection(kol).findOne({ _id: id });
  if (!lama) return alihkan(res, `/${kol}`, `${cfg.judul} ${id} tidak ditemukan.`, 'danger');
  const { doc, err } = await validasi(db, kol, cfg, req.body, id);
  if (err.length) {
    const { opsi } = await tampil.muatRujukan(db, cfg);
    const isi = isiDariBody(cfg, req.body); isi._id = id;
    return res.status(400).render('form', { judul: `Ubah ${cfg.judul} ${id}`, kol, cfg, isi, opsi, err, mode: 'ubah' });
  }
  await db.collection(kol).replaceOne({ _id: id }, { [cfg.idField]: id, ...doc });
  alihkan(res, `/${kol}/${encodeURIComponent(id)}`, `${cfg.judul} ${id} berhasil diperbarui.`);
}));

// ---------- DELETE ----------
app.post('/:kol/:id/hapus', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const kol = req.params.kol;
  const id = req.params.id;
  // tolak penghapusan bila masih dirujuk data lain (menjaga integritas referensial)
  const masih = [];
  for (const r of cfg.dirujuk) {
    const n = await db.collection(r.kol).countDocuments({ [r.field]: id });
    if (n) masih.push(`${n} data ${KOLEKSI[r.kol].judul}`);
  }
  if (masih.length) {
    return alihkan(res, `/${kol}/${encodeURIComponent(id)}`, `${cfg.judul} ${id} tidak dapat dihapus karena masih dipakai oleh ${masih.join(' dan ')}.`, 'danger');
  }
  const hasil = await db.collection(kol).deleteOne({ _id: id });
  if (!hasil.deletedCount) return alihkan(res, `/${kol}`, `${cfg.judul} ${id} tidak ditemukan.`, 'danger');
  alihkan(res, `/${kol}`, `${cfg.judul} ${id} berhasil dihapus.`);
}));

// ---------- Error ----------
app.use((req, res) => res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: 'Halaman tidak ditemukan.' }));
app.use((e, req, res, next) => {
  console.error(e);
  res.status(500).render('error', { judul: 'Terjadi kesalahan', pesanError: e.message });
});

hubungkan()
  .then(() => app.listen(PORT, () => console.log(`Aplikasi berjalan di http://localhost:${PORT}`)))
  .catch((e) => {
    console.error('Gagal terhubung ke MongoDB:', e.message);
    process.exit(1);
  });
