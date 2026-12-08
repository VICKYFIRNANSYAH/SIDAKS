// Alur kerja SIDAKS: perubahan status yang melibatkan beberapa koleksi sekaligus.
//  - Pembelian  : "Terima barang"  -> status Diterima + mutasi stok masuk
//  - Produksi   : "Mulai produksi" -> cek stok dari resep, mutasi stok keluar, status Proses; lalu Selesai
//  - Distribusi : Disiapkan -> Dikirim (syarat produksi selesai) -> konfirmasi penerimaan
// Semua aturan dicek di sisi server; tombol di tampilan hanya mengikuti status data.
const KOLEKSI = require('../config/koleksi');
const { hitungStok } = KOLEKSI;
const { kodeBerikut } = require('./form');

const bulat2 = (n) => Math.round(n * 100) / 100;
const jamSekarang = () => new Date().toTimeString().slice(0, 5);
const hariIni = () => new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');

// ---------- tahapan status (dipakai stepper di halaman detail) ----------
const TAHAPAN = {
  pembelian: { field: 'status_pembelian', urut: ['Dipesan', 'Diterima'], batal: 'Batal' },
  produksi: { field: 'status_produksi', urut: ['Rencana', 'Proses', 'Selesai'] },
  distribusi: { field: 'status_distribusi', urut: ['Disiapkan', 'Dikirim', 'Diterima'], akhir: ['Diterima', 'Sebagian', 'Gagal'] },
};

function stepper(kol, d) {
  const t = TAHAPAN[kol];
  if (!t) return null;
  const sekarang = d[t.field];
  const langkah = t.urut.slice();
  let indeks = langkah.indexOf(sekarang);
  let catatan = null;
  if (t.batal && sekarang === t.batal) { indeks = -1; catatan = { teks: 'Dibatalkan', jenis: 'merah' }; }
  if (t.akhir && ['Sebagian', 'Gagal'].includes(sekarang)) {
    indeks = langkah.length - 1;
    langkah[langkah.length - 1] = sekarang;
    catatan = { teks: sekarang === 'Gagal' ? 'Pengiriman gagal' : 'Diterima sebagian', jenis: sekarang === 'Gagal' ? 'merah' : 'kuning' };
  }
  return { langkah, indeks, catatan };
}

// ---------- stok ----------
async function kodeMutasiBerikut(db) {
  const [r] = await db.collection('stok_bahan').aggregate([
    { $unwind: '$mutasi' },
    { $group: { _id: null, maks: { $max: { $toInt: { $substrCP: ['$mutasi.id_mutasi', 2, 10] } } } } },
  ]).toArray();
  return (r ? r.maks : 0) + 1;
}

// Menambah satu mutasi pada stok (id_dapur, id_bahan). Stok baru dibuat bila belum ada.
async function catatMutasi(db, { id_dapur, id_bahan, jenis, jumlah, ref_tipe, ref_id, nomor }) {
  const kol = db.collection('stok_bahan');
  let stok = await kol.findOne({ id_dapur, id_bahan });
  const mut = {
    id_mutasi: 'MS' + String(nomor).padStart(3, '0'), jenis, jumlah: bulat2(jumlah), waktu: new Date(), ref_tipe, ref_id,
  };
  if (!stok) {
    const id = await kodeBerikut(db, 'stok_bahan', KOLEKSI.stok_bahan);
    stok = { _id: id, id_stok: id, id_dapur, id_bahan, stok_minimum: 0, stok_tersedia: 0, mutasi: [] };
    await kol.insertOne(stok);
  }
  const baru = [...stok.mutasi, mut];
  const total = hitungStok(baru);
  if (total < 0) throw new Error(`Stok ${id_bahan} di dapur ${id_dapur} tidak cukup.`);
  // pembaruan bersyarat: gagal bila stok berubah oleh proses lain di antara baca dan tulis
  const hasil = await kol.updateOne({ _id: stok._id, stok_tersedia: stok.stok_tersedia }, { $set: { mutasi: baru, stok_tersedia: total } });
  if (!hasil.matchedCount) throw new Error('Stok baru saja berubah, coba lagi.');
  return total;
}

async function sudahDicatat(db, ref_tipe, ref_id) {
  return !!(await db.collection('stok_bahan').findOne({ mutasi: { $elemMatch: { ref_tipe, ref_id } } }));
}

// Kebutuhan bahan sebuah produksi (resep x porsi) dibandingkan dengan stok di dapurnya
async function kebutuhanProduksi(db, prod) {
  const menu = await db.collection('menu').findOne({ _id: prod.id_menu });
  const resep = (menu && menu.resep) || [];
  const bahan = await db.collection('bahan').find({ _id: { $in: resep.map((r) => r.id_bahan) } }).toArray();
  const stok = await db.collection('stok_bahan').find({ id_dapur: prod.id_dapur, id_bahan: { $in: resep.map((r) => r.id_bahan) } }).toArray();
  return resep.map((r) => {
    const b = bahan.find((x) => x._id === r.id_bahan) || {};
    const s = stok.find((x) => x.id_bahan === r.id_bahan);
    const perlu = bulat2(r.jumlah_per_porsi * prod.jumlah_porsi);
    const ada = s ? s.stok_tersedia : 0;
    return { id_bahan: r.id_bahan, nama: b.nama_bahan || r.id_bahan, satuan: b.satuan || '', per_porsi: r.jumlah_per_porsi, perlu, ada, sisa: bulat2(ada - perlu), cukup: ada >= perlu };
  });
}

// Tombol aksi yang tampil di halaman detail sesuai status data
function aksiDetail(kol, d) {
  if (kol === 'pembelian' && d.status_pembelian === 'Dipesan') {
    return [{ metode: 'post', url: `/pembelian/${d._id}/terima`, label: 'Terima barang', ikon: 'bi-box-arrow-in-down', info: 'Stok bahan bertambah sesuai rincian' }];
  }
  if (kol === 'produksi' && d.status_produksi === 'Rencana') {
    return [{ metode: 'get', url: `/produksi/${d._id}/mulai`, label: 'Mulai produksi', ikon: 'bi-play-fill' }];
  }
  if (kol === 'produksi' && d.status_produksi === 'Proses') {
    return [{ metode: 'post', url: `/produksi/${d._id}/selesai`, label: 'Tandai selesai', ikon: 'bi-check2-circle' }];
  }
  if (kol === 'distribusi' && d.status_distribusi === 'Disiapkan') {
    return [{ metode: 'post', url: `/distribusi/${d._id}/kirim`, label: 'Mulai pengiriman', ikon: 'bi-truck' }];
  }
  if (kol === 'distribusi' && d.status_distribusi === 'Dikirim') {
    return [{ metode: 'get', url: `/distribusi/${d._id}/terima`, label: 'Konfirmasi penerimaan', ikon: 'bi-clipboard-check' }];
  }
  return [];
}

// Syarat yang harus dipenuhi sebelum pengiriman dimulai (dipakai route dan tampilan)
async function hambatanKirim(db, d) {
  const masalah = [];
  if (!d.id_kendaraan) masalah.push('Kendaraan belum dipilih');
  if (!d.id_pengemudi) masalah.push('Pengemudi belum dipilih');
  const prod = await db.collection('produksi').findOne({ _id: d.id_produksi });
  if (!prod || prod.status_produksi !== 'Selesai') masalah.push(`Produksi ${d.id_produksi} belum selesai (status ${prod ? prod.status_produksi : 'tidak ada'})`);
  return masalah;
}

async function untukDetail(db, kol, d) {
  const hasil = { stepper: stepper(kol, d), aksi: aksiDetail(kol, d) };
  if (kol === 'distribusi' && d.status_distribusi === 'Disiapkan') {
    const h = await hambatanKirim(db, d);
    hasil.aksi.forEach((a) => { a.hambatan = h; a.ubah = `/distribusi/${d._id}/ubah`; });
  }
  return hasil;
}

// ---------- route ----------
function pasang(app, { ambilDb, bungkus, alihkan }) {
  const ambil = async (kol, id) => ambilDb().collection(kol).findOne({ _id: id });
  const tidakAda = (res, kol, id) => res.status(404).render('error', { judul: 'Tidak ditemukan', pesanError: `${KOLEKSI[kol].judul} ${id} tidak ditemukan.` });
  const kembali = (res, kol, id, pesan, jenis) => alihkan(res, `/${kol}/${encodeURIComponent(id)}`, pesan, jenis);

  // --- Pembelian: terima barang ---
  app.post('/pembelian/:id/terima', bungkus(async (req, res) => {
    const db = ambilDb();
    const p = await ambil('pembelian', req.params.id);
    if (!p) return tidakAda(res, 'pembelian', req.params.id);
    if (p.status_pembelian !== 'Dipesan') return kembali(res, 'pembelian', p._id, `Pembelian ${p._id} berstatus ${p.status_pembelian}, tidak bisa diterima.`, 'danger');
    if (await sudahDicatat(db, 'PEMBELIAN', p._id)) return kembali(res, 'pembelian', p._id, `Stok dari pembelian ${p._id} sudah pernah dicatat.`, 'danger');
    let nomor = await kodeMutasiBerikut(db);
    for (const r of p.detail) {
      await catatMutasi(db, { id_dapur: p.id_dapur, id_bahan: r.id_bahan, jenis: 'masuk', jumlah: r.jumlah_dibeli, ref_tipe: 'PEMBELIAN', ref_id: p._id, nomor: nomor++ });
    }
    await db.collection('pembelian').updateOne({ _id: p._id }, { $set: { status_pembelian: 'Diterima', tanggal_diterima: hariIni() } });
    kembali(res, 'pembelian', p._id, `Barang diterima. Stok ${p.detail.length} bahan di dapur ${p.id_dapur} bertambah.`);
  }));

  // --- Produksi: mulai (pratinjau kebutuhan bahan) ---
  app.get('/produksi/:id/mulai', bungkus(async (req, res) => {
    const db = ambilDb();
    const p = await ambil('produksi', req.params.id);
    if (!p) return tidakAda(res, 'produksi', req.params.id);
    if (p.status_produksi !== 'Rencana') return kembali(res, 'produksi', p._id, `Produksi ${p._id} berstatus ${p.status_produksi}, bukan Rencana.`, 'danger');
    const [menu, dapur] = await Promise.all([ambil('menu', p.id_menu), ambil('dapur', p.id_dapur)]);
    const kebutuhan = await kebutuhanProduksi(db, p);
    res.render('alur_produksi', { judul: `Mulai produksi ${p._id}`, p, menu, dapur, kebutuhan, cukup: kebutuhan.every((k) => k.cukup) });
  }));

  // --- Produksi: mulai (eksekusi) ---
  app.post('/produksi/:id/mulai', bungkus(async (req, res) => {
    const db = ambilDb();
    const p = await ambil('produksi', req.params.id);
    if (!p) return tidakAda(res, 'produksi', req.params.id);
    if (p.status_produksi !== 'Rencana') return kembali(res, 'produksi', p._id, `Produksi ${p._id} berstatus ${p.status_produksi}, bukan Rencana.`, 'danger');
    const kebutuhan = await kebutuhanProduksi(db, p);
    const kurang = kebutuhan.filter((k) => !k.cukup);
    if (kurang.length) return kembali(res, 'produksi', p._id, `Stok tidak cukup untuk ${kurang.map((k) => k.nama).join(', ')}. Terima pembelian bahan terlebih dahulu.`, 'danger');
    if (await sudahDicatat(db, 'PRODUKSI', p._id)) return kembali(res, 'produksi', p._id, `Stok untuk ${p._id} sudah pernah dipotong.`, 'danger');
    let nomor = await kodeMutasiBerikut(db);
    for (const k of kebutuhan) {
      await catatMutasi(db, { id_dapur: p.id_dapur, id_bahan: k.id_bahan, jenis: 'keluar', jumlah: k.perlu, ref_tipe: 'PRODUKSI', ref_id: p._id, nomor: nomor++ });
    }
    await db.collection('produksi').updateOne({ _id: p._id }, { $set: { status_produksi: 'Proses' } });
    kembali(res, 'produksi', p._id, `Produksi dimulai. Stok ${kebutuhan.length} bahan dipotong sesuai resep.`);
  }));

  app.post('/produksi/:id/selesai', bungkus(async (req, res) => {
    const p = await ambil('produksi', req.params.id);
    if (!p) return tidakAda(res, 'produksi', req.params.id);
    if (p.status_produksi !== 'Proses') return kembali(res, 'produksi', p._id, `Hanya produksi berstatus Proses yang bisa diselesaikan.`, 'danger');
    await ambilDb().collection('produksi').updateOne({ _id: p._id }, { $set: { status_produksi: 'Selesai' } });
    kembali(res, 'produksi', p._id, `Produksi ${p._id} selesai. Makanan siap dikirim.`);
  }));

  // --- Distribusi: mulai pengiriman ---
  app.post('/distribusi/:id/kirim', bungkus(async (req, res) => {
    const db = ambilDb();
    const d = await ambil('distribusi', req.params.id);
    if (!d) return tidakAda(res, 'distribusi', req.params.id);
    if (d.status_distribusi !== 'Disiapkan') return kembali(res, 'distribusi', d._id, `Distribusi ${d._id} berstatus ${d.status_distribusi}, tidak bisa dikirim.`, 'danger');
    const masalah = await hambatanKirim(db, d);
    if (masalah.length) return kembali(res, 'distribusi', d._id, `Belum bisa dikirim: ${masalah.map((m) => m.toLowerCase()).join(', ')}.`, 'danger');
    await db.collection('distribusi').updateOne({ _id: d._id }, { $set: { status_distribusi: 'Dikirim', jam_kirim: d.jam_kirim || jamSekarang() } });
    kembali(res, 'distribusi', d._id, `Pengiriman ${d._id} dimulai.`);
  }));

  // --- Distribusi: konfirmasi penerimaan (form) ---
  const muatTerima = async (d) => {
    const db = ambilDb();
    const [sekolah, prod] = await Promise.all([ambil('sekolah', d.npsn), ambil('produksi', d.id_produksi)]);
    const menu = prod ? await ambil('menu', prod.id_menu) : null;
    const siswa = await db.collection('siswa').find({ npsn: d.npsn }).sort({ kelas: 1, nama_siswa: 1 }).toArray();
    return { sekolah, menu, siswa };
  };

  app.get('/distribusi/:id/terima', bungkus(async (req, res) => {
    const d = await ambil('distribusi', req.params.id);
    if (!d) return tidakAda(res, 'distribusi', req.params.id);
    if (d.status_distribusi !== 'Dikirim') return kembali(res, 'distribusi', d._id, `Penerimaan hanya bisa dikonfirmasi saat status Dikirim.`, 'danger');
    res.render('alur_terima', { judul: `Penerimaan ${d._id}`, d, err: [], isi: {}, ...(await muatTerima(d)) });
  }));

  app.post('/distribusi/:id/terima', bungkus(async (req, res) => {
    const db = ambilDb();
    const d = await ambil('distribusi', req.params.id);
    if (!d) return tidakAda(res, 'distribusi', req.params.id);
    if (d.status_distribusi !== 'Dikirim') return kembali(res, 'distribusi', d._id, `Penerimaan hanya bisa dikonfirmasi saat status Dikirim.`, 'danger');
    const b = req.body;
    const err = [];
    const diterima = parseInt(b.jumlah_diterima, 10);
    if (!Number.isInteger(diterima) || diterima < 0) err.push('Jumlah diterima harus berupa bilangan bulat 0 atau lebih.');
    else if (diterima > d.jumlah_dikirim) err.push(`Jumlah diterima tidak boleh melebihi jumlah dikirim (${d.jumlah_dikirim}).`);
    const jam = (b.jam_terima || '').trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) err.push('Jam terima harus berformat HH:MM.');
    else if (d.jam_kirim && jam < d.jam_kirim) err.push(`Jam terima tidak boleh lebih awal dari jam kirim (${d.jam_kirim}).`);
    // penerimaan per siswa (opsional)
    const siswa = await db.collection('siswa').find({ npsn: d.npsn }).toArray();
    const sah = new Set(siswa.map((s) => s._id));
    const penerimaan = [];
    Object.entries(b.siswa || {}).forEach(([nisn, v]) => {
      if (!sah.has(nisn) || !v || !v.status) return;
      if (!['Diterima', 'Tidak Hadir', 'Ditolak'].includes(v.status)) return;
      const baris = { nisn, status_penerimaan: v.status };
      if ((v.keterangan || '').trim()) baris.keterangan = v.keterangan.trim().slice(0, 200);
      penerimaan.push(baris);
    });
    // evaluasi menu (opsional, tapi bila diisi harus lengkap)
    const adaEval = ['nama_penilai', 'rating_rasa', 'porsi_sisa', 'catatan'].some((k) => (b[k] || '').trim() !== '');
    let evaluasi = null;
    if (adaEval) {
      const rating = parseInt(b.rating_rasa, 10);
      if (!(b.nama_penilai || '').trim()) err.push('Nama penilai wajib diisi bila memberi evaluasi.');
      if (!(rating >= 1 && rating <= 5)) err.push('Rating rasa harus 1 sampai 5.');
      const sisa = (b.porsi_sisa || '').trim() === '' ? null : parseInt(b.porsi_sisa, 10);
      if (sisa !== null && !(sisa >= 0)) err.push('Porsi sisa tidak boleh negatif.');
      const nomor = 1 + Math.max(0, ...(await db.collection('distribusi').aggregate([{ $unwind: '$evaluasi' }, { $group: { _id: null, m: { $max: { $toInt: { $substrCP: ['$evaluasi.id_evaluasi', 2, 10] } } } } }]).toArray()).map((x) => x.m));
      evaluasi = { id_evaluasi: 'EV' + String(nomor).padStart(2, '0'), nama_penilai: (b.nama_penilai || '').trim().slice(0, 100), rating_rasa: rating, tanggal: hariIni() };
      if (sisa !== null) evaluasi.porsi_sisa = sisa;
      if ((b.catatan || '').trim()) evaluasi.catatan = b.catatan.trim().slice(0, 200);
    }
    if (err.length) {
      return res.status(400).render('alur_terima', { judul: `Penerimaan ${d._id}`, d, err, isi: b, ...(await muatTerima(d)) });
    }
    const status = diterima === d.jumlah_dikirim ? 'Diterima' : (diterima === 0 ? 'Gagal' : 'Sebagian');
    const ubah = { $set: { status_distribusi: status, jumlah_diterima: diterima, jam_terima: jam } };
    if (penerimaan.length) ubah.$set.penerimaan = penerimaan;
    if (evaluasi) ubah.$push = { evaluasi };
    await db.collection('distribusi').updateOne({ _id: d._id }, ubah);
    const teks = { Diterima: 'diterima penuh', Sebagian: `diterima sebagian (${diterima} dari ${d.jumlah_dikirim} porsi)`, Gagal: 'ditandai gagal' }[status];
    kembali(res, 'distribusi', d._id, `Distribusi ${d._id} ${teks}.`, status === 'Gagal' ? 'danger' : 'success');
  }));
}

module.exports = { pasang, untukDetail, kebutuhanProduksi };
