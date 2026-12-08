// Aplikasi web CRUD SIDAKS (Sistem Informasi Distribusi Katering Sekolah)
// Node.js + Express + MongoDB (driver resmi) + EJS + Bootstrap
const path = require('path');
const express = require('express');
const KOLEKSI = require('./config/koleksi');
const { hubungkan, ambilDb, NAMA_DB } = require('./lib/db');
const { validasi, kodeBerikut, kosong } = require('./lib/form');
const tampil = require('./lib/tampil');
const { AGGREGATES, keMongosh } = require('./config/aggregates');
const { INFO, ikhtisar } = require('./config/laporan_info');
const alur = require('./lib/alur');
const izin = require('./lib/izin');
const sesi = require('./lib/sesi');
const { cocok } = require('./lib/sandi');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3002;
const PILIHAN_PER = [10, 25, 50, 100];
const PER_BAWAAN = 10;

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
  res.locals.akun = null;
  res.locals.NAMA_PERAN = izin.NAMA_PERAN;
  res.locals.bisa = () => false;
  res.locals.pesan = req.query.pesan || '';
  res.locals.jenisPesan = req.query.jenis || 'success';
  next();
});

const bungkus = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- Masuk / keluar dan pemeriksaan hak akses ----------
// Percobaan masuk gagal dibatasi: 5 kali per username+IP, lalu ditahan 1 menit
const gagal = new Map();
const kunciCoba = (req, user) => `${req.ip}|${String(user).toLowerCase()}`;
const terkunci = (k) => { const g = gagal.get(k); return g && g.n >= 5 && Date.now() - g.t < 60000; };

// Muat akun dari cookie sesi; data akun dibaca ulang dari MongoDB di setiap request
app.use(bungkus(async (req, res, next) => {
  if (req.path.startsWith('/static') || req.path.startsWith('/vendor')) return next();
  const id = sesi.idDariRequest(req);
  if (id) {
    const db = ambilDb();
    const a = await db.collection('akun').findOne({ _id: id, status_aktif: true });
    if (a) {
      if (a.id_petugas) { const p = await db.collection('petugas').findOne({ _id: a.id_petugas }); a.id_dapur = p && p.id_dapur; a.nama = p && p.nama_petugas; }
      if (a.npsn) { const s = await db.collection('sekolah').findOne({ _id: a.npsn }); a.nama = s && s.nama_sekolah; }
      a.nama = a.nama || 'Administrator';
      req.akun = a;
      res.locals.akun = a;
      res.locals.bisa = (kol, aksi) => (aksi === 'tulis' ? izin.bisaTulis(a, kol) : izin.bisaLihat(a, kol));
      res.locals.bisaLaporan = izin.bisaLaporan(a);
      res.locals.bisaStruktur = izin.bisaStruktur(a);
      res.locals.tautanRef = (kol, id) => (izin.bisaLihat(a, kol) ? `href="/${kol}/${encodeURIComponent(id)}"` : 'style="pointer-events:none;text-decoration:none"');
    }
  }
  next();
}));

app.get('/masuk', (req, res) => {
  if (req.akun) return res.redirect('/');
  res.render('masuk', { judul: 'Masuk', err: '', username: '', lanjut: req.query.lanjut || '' });
});

app.post('/masuk', bungkus(async (req, res) => {
  const username = String(req.body.username || '').trim();
  const sandi = String(req.body.kata_sandi || '');
  const lanjut = /^\/(?!\/)/.test(req.body.lanjut || '') ? req.body.lanjut : '/';
  const k = kunciCoba(req, username);
  const tolak = (pesan, st = 401) => res.status(st).render('masuk', { judul: 'Masuk', err: pesan, username, lanjut: req.body.lanjut || '' });
  if (terkunci(k)) return tolak('Terlalu banyak percobaan gagal. Coba lagi dalam satu menit.', 429);
  const db = ambilDb();
  const a = await db.collection('akun').findOne({ username }, { collation: { locale: 'id', strength: 2 } });
  // verifikasi tetap dijalankan walau akun tidak ada agar waktu respons seragam
  const benar = cocok(sandi, a ? a.kata_sandi_hash : 'scrypt$00$00');
  if (!a || !benar || !a.status_aktif) {
    const g = gagal.get(k) || { n: 0, t: 0 };
    gagal.set(k, { n: g.n + 1, t: Date.now() });
    return tolak(a && benar && !a.status_aktif ? 'Akun ini dinonaktifkan. Hubungi administrator.' : 'Username atau kata sandi salah.');
  }
  gagal.delete(k);
  await db.collection('akun').updateOne({ _id: a._id }, { $set: { terakhir_masuk: new Date() } });
  sesi.setSesi(req, res, a._id);
  res.redirect(lanjut);
}));

app.post('/keluar', (req, res) => { sesi.hapusSesi(req, res); res.redirect('/masuk'); });

// Semua halaman lain wajib masuk, lalu diperiksa menurut peran
app.use(bungkus(async (req, res, next) => {
  if (req.path.startsWith('/static') || req.path.startsWith('/vendor')) return next();
  if (!req.akun) return res.redirect('/masuk' + (req.method === 'GET' && req.path !== '/' ? `?lanjut=${encodeURIComponent(req.originalUrl)}` : ''));
  const tolak = await izin.periksa(ambilDb(), req.akun, req);
  if (tolak) return res.status(tolak.status).render('error', { judul: tolak.status === 403 ? 'Akses ditolak' : 'Tidak ditemukan', pesanError: tolak.pesan });
  next();
}));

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
  const akun = req.akun;
  const fDist = await izin.filterLingkup(db, akun, 'distribusi');
  const fProd = await izin.filterLingkup(db, akun, 'produksi');
  // Tiap peran punya beranda sendiri: tampilan dan isinya mengikuti pekerjaan peran tersebut
  const sekolahLookup = [
    { $lookup: { from: 'sekolah', localField: 'npsn', foreignField: '_id', as: 'sek' } },
    { $set: { nama_sekolah: { $first: '$sek.nama_sekolah' } } },
  ];
  if (akun.peran === 'pengemudi' || akun.peran === 'pic_sekolah') {
    const tugas = await db.collection('distribusi').aggregate([
      { $match: fDist },
      { $sort: { tanggal_distribusi: -1, _id: -1 } },
      ...sekolahLookup,
      { $lookup: { from: 'produksi', localField: 'id_produksi', foreignField: '_id', as: 'prod' } },
      { $lookup: { from: 'menu', localField: 'prod.id_menu', foreignField: '_id', as: 'mn' } },
      { $lookup: { from: 'kendaraan', localField: 'id_kendaraan', foreignField: '_id', as: 'kdr' } },
      { $set: { nama_menu: { $first: '$mn.nama_menu' }, plat_nomor: { $first: '$kdr.plat_nomor' } } },
      { $project: { sek: 0, prod: 0, mn: 0, kdr: 0 } },
    ]).toArray();
    if (akun.peran === 'pengemudi') return res.render('beranda_pengemudi', { judul: 'Beranda', tugas });
    const sekolah = await db.collection('sekolah').findOne({ _id: akun.npsn });
    const dapurSek = sekolah && await db.collection('dapur').findOne({ _id: sekolah.id_dapur });
    const jumlahSiswa = await db.collection('siswa').countDocuments({ npsn: akun.npsn });
    return res.render('beranda_pic', { judul: 'Beranda', tugas, sekolah: sekolah || {}, dapurSek: dapurSek || {}, jumlahSiswa });
  }
  if (akun.peran === 'petugas') {
    const [dapur, pembelian, produksi, siap, kirim, stokMenipis] = await Promise.all([
      db.collection('dapur').findOne({ _id: akun.id_dapur }),
      db.collection('pembelian').aggregate([
        { $match: { ...(await izin.filterLingkup(db, akun, 'pembelian')), status_pembelian: 'Dipesan' } }, { $sort: { tanggal_pembelian: 1 } },
        { $lookup: { from: 'supplier', localField: 'id_supplier', foreignField: '_id', as: 'sup' } }, { $set: { nama_supplier: { $first: '$sup.nama_supplier' } } },
      ]).toArray(),
      db.collection('produksi').aggregate([
        { $match: { ...fProd, status_produksi: { $in: ['Rencana', 'Proses'] } } }, { $sort: { tanggal_produksi: 1 } },
        { $lookup: { from: 'menu', localField: 'id_menu', foreignField: '_id', as: 'mn' } }, { $set: { nama_menu: { $first: '$mn.nama_menu' } } },
      ]).toArray(),
      db.collection('distribusi').aggregate([{ $match: { ...fDist, status_distribusi: 'Disiapkan' } }, ...sekolahLookup]).toArray(),
      db.collection('distribusi').aggregate([{ $match: { ...fDist, status_distribusi: 'Dikirim' } }, ...sekolahLookup]).toArray(),
      (async () => { const q = AGGREGATES.find((x) => x.id === 'stok-menipis'); return db.collection(q.koleksi).aggregate(q.pipeline(akun.id_dapur || '')).toArray(); })(),
    ]);
    return res.render('beranda_petugas', { judul: 'Beranda', dapur: dapur || {}, pembelian, produksi, siap, kirim, stokMenipis });
  }
  const ringkas = [];
  for (const [kol, cfg] of Object.entries(KOLEKSI)) {
    if (!izin.bisaLihat(akun, kol)) continue;
    ringkas.push({ kol, cfg, jumlah: await db.collection(kol).countDocuments(await izin.filterLingkup(db, akun, kol)) });
  }
  // Total porsi diproduksi
  const [prod] = await db.collection('produksi').aggregate([
    { $match: fProd },
    { $group: { _id: null, porsi: { $sum: '$jumlah_porsi' } } },
  ]).toArray();
  // Total porsi dikirim dan diterima
  const [dist] = await db.collection('distribusi').aggregate([
    { $match: fDist },
    { $group: { _id: null, dikirim: { $sum: '$jumlah_dikirim' }, diterima: { $sum: { $ifNull: ['$jumlah_diterima', 0] } } } },
  ]).toArray();
  // Jumlah distribusi per status
  const perStatus = await db.collection('distribusi').aggregate([
    { $match: fDist },
    { $group: { _id: '$status_distribusi', n: { $sum: 1 } } },
  ]).toArray();
  const urutanStatus = KOLEKSI.distribusi.fields.find((f) => f.name === 'status_distribusi').options;
  const status = urutanStatus.map((s) => ({ nama: s, n: (perStatus.find((p) => p._id === s) || {}).n || 0 }));
  // Distribusi terbaru beserta nama sekolah ($lookup)
  const terbaru = await db.collection('distribusi').aggregate([
    { $match: fDist },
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
  // Data grafik dan peringatan memakai pipeline yang sama dengan halaman Aggregates
  const jalankan = (id) => {
    const q = AGGREGATES.find((x) => x.id === id);
    return db.collection(q.koleksi).aggregate(q.pipeline(akun.id_dapur || '')).toArray();
  };
  const [harian, stokMenipis] = await Promise.all([
    jalankan('rekap-harian'), jalankan('stok-menipis'),
  ]);
  const akunPeran = await db.collection('akun').aggregate([{ $group: { _id: '$peran', n: { $sum: 1 } } }]).toArray();
  res.render('beranda', { judul: 'Beranda', ringkas, angka, status, terbaru, harian, stokMenipis, akunPeran });
}));

// ---------- Aggregates (laporan) ----------
// Harus didaftarkan sebelum rute generik /:kol
app.get('/aggregates', bungkus(async (req, res) => {
  const db = ambilDb();
  const daftarDapur = await db.collection('dapur').find({}, { projection: { nama_dapur: 1 } }).sort({ _id: 1 }).toArray();
  // filter dapur hanya diterima bila kodenya memang ada
  const dapur = req.akun.peran === 'petugas' ? req.akun.id_dapur : (daftarDapur.some((d) => d._id === req.query.dapur) ? req.query.dapur : '');
  const hasil = [];
  for (const q of AGGREGATES) {
    const pipeline = q.pipeline(dapur);
    const mulai = process.hrtime.bigint();
    const baris = await db.collection(q.koleksi).aggregate(pipeline).toArray();
    const ms = Number(process.hrtime.bigint() - mulai) / 1e6;
    const info = INFO[q.id] || {};
    hasil.push({ ...q, baris, ms, kode: keMongosh(q.koleksi, pipeline), info, temuan: info.temuan ? info.temuan(baris) : [] });
  }
  res.render('aggregates', { judul: 'Laporan', hasil, ikhtisar: ikhtisar(hasil), daftarDapur: req.akun.peran === 'petugas' ? daftarDapur.filter((d) => d._id === dapur) : daftarDapur, dapur, terkunciDapur: req.akun.peran === 'petugas' });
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
      contoh: await db.collection(kol).findOne({}, { sort: { _id: 1 } }).then((x) => (x && x.kata_sandi_hash ? { ...x, kata_sandi_hash: 'scrypt$…(disamarkan)' } : x)),
    });
  }
  res.render('struktur', { judul: 'Struktur Data', koleksi });
}));

// Alur kerja (terima barang, mulai produksi, kirim, konfirmasi penerimaan); dipasang sebelum route CRUD umum
alur.pasang(app, { ambilDb, bungkus, alihkan });

// ---------- Arsip laporan: hasil pipeline disimpan ke koleksi arsip_laporan dengan tahap $out ----------
app.post('/aggregates/arsip', bungkus(async (req, res) => {
  const db = ambilDb();
  const q = AGGREGATES.find((x) => x.id === req.body.laporan);
  if (!q) return alihkan(res, '/aggregates', 'Laporan tidak dikenal.', 'danger');
  const daftarDapur = await db.collection('dapur').find({}, { projection: { _id: 1 } }).toArray();
  const dapur = req.akun.peran === 'petugas' ? req.akun.id_dapur : (daftarDapur.some((d) => d._id === req.body.dapur) ? req.body.dapur : '');
  const meta = { _laporan: q.id, _dapur: dapur || 'semua', _diarsipkan: new Date(), _oleh: req.akun.username };
  await db.collection(q.koleksi).aggregate([...q.pipeline(dapur), { $addFields: meta }, { $out: 'arsip_laporan' }]).toArray();
  const n = await db.collection('arsip_laporan').countDocuments();
  res.redirect(`/aggregates?laporan=${q.id}${dapur ? '&dapur=' + dapur : ''}&pesan=${encodeURIComponent(`Hasil laporan "${q.judul}" (${n} baris) disimpan ke koleksi arsip_laporan.`)}&jenis=success`);
}));

// ---------- Impor massal (insertMany) dari CSV atau JSON ----------
const KOLEKSI_IMPOR = ['siswa', 'bahan', 'kendaraan', 'petugas'];
function bacaTabel(teks) {
  const t = String(teks || '').trim();
  if (!t) return { baris: [], err: ['Data kosong. Tempel isi CSV atau JSON terlebih dahulu.'] };
  if (t[0] === '[') {
    try { const a = JSON.parse(t); if (!Array.isArray(a) || a.some((x) => typeof x !== 'object' || !x)) throw new Error(); return { baris: a, err: [] }; } catch (e) { return { baris: [], err: ['Format JSON tidak valid. Gunakan array objek.'] }; }
  }
  const garis = t.split(/\r?\n/).filter((l) => l.trim());
  const sep = [',', ';', '\t'].reduce((b, c) => (garis[0].split(c).length > garis[0].split(b).length ? c : b), ',');
  const pecah = (l) => { const o = []; let cur = ''; let kutip = false; for (const ch of l) { if (ch === '"') kutip = !kutip; else if (ch === sep && !kutip) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
  const kepala = pecah(garis[0]);
  return { baris: garis.slice(1).map((l) => Object.fromEntries(pecah(l).map((v, i) => [kepala[i], v]))), err: [] };
}
const cfgImpor = (req, res) => {
  const cfg = KOLEKSI[req.params.kol];
  if (!cfg || !KOLEKSI_IMPOR.includes(req.params.kol)) { res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: 'Impor massal tidak tersedia untuk koleksi ini.' }); return null; }
  return cfg;
};
app.get('/:kol/impor', bungkus(async (req, res) => {
  const cfg = cfgImpor(req, res); if (!cfg) return;
  res.render('impor', { judul: `Impor ${cfg.judul}`, kol: req.params.kol, cfg, teks: '', err: [] });
}));
app.post('/:kol/impor', bungkus(async (req, res) => {
  const cfg = cfgImpor(req, res); if (!cfg) return;
  const db = ambilDb();
  const kol = req.params.kol;
  const teks = req.body.data || '';
  const { baris, err } = bacaTabel(teks);
  const siap = [];
  if (!err.length && !baris.length) err.push('Tidak ada baris data di bawah judul kolom.');
  if (!err.length && baris.length > 500) err.push('Maksimal 500 baris per impor.');
  let nomor = null;
  const pakai = new Set();
  for (let i = 0; !err.length || (err.length < 15 && i < baris.length && i > 0); i++) {
    if (i >= baris.length) break;
    const body = { ...baris[i] };
    let id = String(body._id || body[cfg.idField] || '').trim();
    if (!id && cfg.prefix) { if (nomor === null) nomor = parseInt((await kodeBerikut(db, kol, cfg)).slice(cfg.prefix.length), 10); id = cfg.prefix + String(nomor++).padStart(cfg.digit, '0'); }
    const { doc, err: e } = await validasi(db, kol, cfg, body, null);
    if (!id) e.unshift(`${cfg.idLabel} wajib diisi.`);
    else if (cfg.idPattern && !new RegExp(cfg.idPattern).test(id)) e.unshift(cfg.idPolaPesan);
    else if (pakai.has(id) || await db.collection(kol).findOne({ _id: id })) e.unshift(`${cfg.idLabel} ${id} sudah ada.`);
    pakai.add(id);
    if (e.length) err.push(...e.map((m) => `Baris ${i + 1}: ${m}`)); else siap.push({ _id: id, [cfg.idField]: id, ...doc });
    if (err.length >= 15) { err.push('Pemeriksaan dihentikan setelah 15 kesalahan.'); break; }
  }
  if (err.length) return res.status(400).render('impor', { judul: `Impor ${cfg.judul}`, kol, cfg, teks, err });
  await db.collection(kol).insertMany(siap);
  alihkan(res, `/${kol}`, `${siap.length} data ${cfg.judul.toLowerCase()} berhasil diimpor.`);
}));

// ---------- READ: daftar + cari + halaman ----------
app.get('/:kol', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const q = (req.query.q || '').trim();
  // Jumlah baris per halaman: dari ?per=, lalu cookie (pilihan terakhir), lalu bawaan
  const dariCookie = parseInt(((req.headers.cookie || '').match(/(?:^|;\s*)per=(\d+)/) || [])[1], 10);
  let per = parseInt(req.query.per, 10);
  if (!PILIHAN_PER.includes(per)) per = PILIHAN_PER.includes(dariCookie) ? dariCookie : PER_BAWAAN;
  if (parseInt(req.query.per, 10) === per) res.cookie('per', per, { maxAge: 365 * 24 * 3600 * 1000, sameSite: 'lax' });
  const lingkup = await izin.filterLingkup(db, req.akun, req.params.kol);
  const { peta, opsi } = await tampil.muatRujukan(db, cfg);

  // Filter dropdown dibentuk otomatis dari kolom bertipe select, ref, atau bool yang tampil di tabel
  const fieldFilter = cfg.kolom
    .filter((c) => c.charAt(0) !== '$')
    .map((c) => cfg.fields.find((f) => f.name === c))
    .filter((f) => f && ['select', 'ref', 'bool'].includes(f.type) && !(f.type === 'select' && /^status/.test(f.name)))
    .map((f) => ({
      f,
      pilihan: f.type === 'select' ? f.options.map((o) => ({ value: o, label: o }))
        : f.type === 'bool' ? [{ value: 'ya', label: 'Aktif' }, { value: 'tidak', label: 'Nonaktif' }]
          : (opsi[f.ref] || []),
    }))
    .filter((x) => x.pilihan.length > 1)
    .slice(0, 3);
  const fieldTanggal = cfg.fields.find((f) => f.type === 'date' && cfg.kolom.includes(f.name));
  const kolomUrut = cfg.kolom.filter((c) => c.charAt(0) !== '$' && ['text', 'number', 'date', 'select', 'ref', 'bool'].includes((cfg.fields.find((f) => f.name === c) || {}).type));

  const param = {};
  const kondisi = [lingkup];
  if (q) {
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    kondisi.push({ $or: [{ _id: re }, ...cfg.cari.map((c) => ({ [c]: re })) ] });
  }
  const fChip = cfg.fields.find((f) => f.type === 'select' && /^status/.test(f.name) && cfg.kolom.includes(f.name));
  if (fChip && fChip.options.includes(String(req.query['f_' + fChip.name] || ''))) {
    param['f_' + fChip.name] = String(req.query['f_' + fChip.name]);
    kondisi.push({ [fChip.name]: param['f_' + fChip.name] });
  }
  for (const { f, pilihan } of fieldFilter) {
    const v = String(req.query['f_' + f.name] || '');
    if (!pilihan.some((o) => o.value === v)) continue;
    param['f_' + f.name] = v;
    kondisi.push({ [f.name]: f.type === 'bool' ? v === 'ya' : v });
  }
  const POLA_TGL = /^\d{4}-\d{2}-\d{2}$/;
  const dari = POLA_TGL.test(req.query.dari || '') ? req.query.dari : '';
  const sampai = POLA_TGL.test(req.query.sampai || '') ? req.query.sampai : '';
  if (fieldTanggal && (dari || sampai)) {
    const rentang = {};
    if (dari) { rentang.$gte = new Date(dari + 'T00:00:00Z'); param.dari = dari; }
    if (sampai) { rentang.$lte = new Date(sampai + 'T23:59:59Z'); param.sampai = sampai; }
    kondisi.push({ [fieldTanggal.name]: rentang });
  }
  const filter = kondisi.length > 1 ? { $and: kondisi } : lingkup;

  // Urutan kolom: ?urut=nama_field&arah=asc|desc, bawaan urut kode
  const urut = kolomUrut.includes(req.query.urut) ? req.query.urut : '';
  const arah = req.query.arah === 'desc' ? 'desc' : 'asc';
  const urutan = urut ? { [urut]: arah === 'desc' ? -1 : 1, _id: 1 } : { _id: 1 };

  // Ringkasan jumlah per status memakai aggregation ($group) pada data dalam lingkup akun
  const fStatus = cfg.fields.find((f) => f.type === 'select' && /^status/.test(f.name) && cfg.kolom.includes(f.name));
  let ringkasan = null;
  if (fStatus) {
    const g = await db.collection(req.params.kol).aggregate([{ $match: lingkup }, { $group: { _id: '$' + fStatus.name, n: { $sum: 1 } } }]).toArray();
    const hit = Object.fromEntries(g.map((x) => [x._id, x.n]));
    ringkasan = { field: fStatus.name, total: g.reduce((a, x) => a + x.n, 0), item: fStatus.options.map((o) => ({ nama: o, n: hit[o] || 0 })) };
  }

  const total = await db.collection(req.params.kol).countDocuments(filter);
  const jumlahHal = Math.max(1, Math.ceil(total / per));
  const hal = Math.min(jumlahHal, Math.max(1, parseInt(req.query.hal, 10) || 1));
  const docs = await db.collection(req.params.kol).find(filter).sort(urutan)
    .skip((hal - 1) * per).limit(per).toArray();
  // Pembuat URL yang mempertahankan pencarian, filter, urutan, dan jumlah baris
  const url = (o = {}) => {
    const p = { q, per, urut, arah: urut ? arah : '', ...param, ...o };
    const qs = Object.entries(p).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
    return '/' + req.params.kol + (qs ? '?' + qs : '');
  };
  const filterAktif = !!(q || Object.keys(param).length);
  res.render('daftar', {
    judul: cfg.judul, kol: req.params.kol, cfg, docs, peta, q, hal, per, PILIHAN_PER, jumlahHal, total,
    dari_tgl: dari, sampai_tgl: sampai, fieldFilter, fieldTanggal, kolomUrut, urut, arah, ringkasan, param, url, filterAktif,
    dari: total ? (hal - 1) * per + 1 : 0, sampai: Math.min(total, hal * per),
  });
}));

// ---------- CREATE: form tambah ----------
app.get('/:kol/baru', bungkus(async (req, res) => {
  const cfg = ambilCfg(req, res); if (!cfg) return;
  const db = ambilDb();
  const { opsi } = await tampil.muatRujukan(db, cfg);
  const isi = { _id: cfg.prefix ? await kodeBerikut(db, req.params.kol, cfg) : '' };
  if (cfg.fields.some((f) => f.name === 'status_aktif')) isi.status_aktif = true;
  if (req.akun.id_dapur && cfg.fields.some((f) => f.name === 'id_dapur')) isi.id_dapur = req.akun.id_dapur;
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
  const langkah = await alur.untukDetail(db, req.params.kol, d);
  langkah.aksi = langkah.aksi.filter((a) => izin.bisaAksi(req.akun, req.params.kol, a.url.split('/').pop()));
  if (!izin.bisaTulis(req.akun, req.params.kol)) langkah.aksi.forEach((a) => { delete a.ubah; });
  res.render('detail', { judul: `${cfg.judul} ${d._id}`, kol: req.params.kol, cfg, d, peta, rujukan, langkah });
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
  if (kol === 'akun') {
    if (id === req.akun._id) return alihkan(res, `/akun/${encodeURIComponent(id)}`, 'Anda tidak dapat menghapus akun yang sedang dipakai.', 'danger');
    const target = await db.collection('akun').findOne({ _id: id });
    if (target && target.peran === 'admin' && target.status_aktif && !(await db.collection('akun').countDocuments({ peran: 'admin', status_aktif: true, _id: { $ne: id } }))) {
      return alihkan(res, `/akun/${encodeURIComponent(id)}`, 'Minimal satu akun admin aktif harus tersisa.', 'danger');
    }
  }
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
