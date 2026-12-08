// Hak akses berbasis peran (RBAC). Satu tempat untuk: menu yang tampil, aksi yang boleh, dan lingkup data tiap peran.
//   admin           : semua data, termasuk akun dan struktur data
//   petugas         : data dapurnya sendiri; mencatat pembelian, produksi, distribusi, stok; master data hanya baca
//   pengemudi           : hanya pengiriman miliknya; boleh memulai pengiriman
//   pic_sekolah  : hanya data sekolahnya; boleh mengonfirmasi penerimaan
const KOLEKSI = require('../config/koleksi');

const NAMA_PERAN = { admin: 'Administrator', petugas: 'Petugas dapur', pengemudi: 'Pengemudi', pic_sekolah: 'PIC sekolah' };
const SEMUA = Object.keys(KOLEKSI);

const LIHAT = {
  admin: SEMUA,
  petugas: ['dapur', 'petugas', 'kendaraan', 'sekolah', 'siswa', 'bahan', 'supplier', 'menu', 'pembelian', 'produksi', 'distribusi', 'stok_bahan'],
  pengemudi: ['distribusi'],
  pic_sekolah: ['sekolah', 'siswa', 'menu', 'distribusi'],
};
const TULIS = {
  admin: SEMUA,
  petugas: ['pembelian', 'produksi', 'distribusi', 'stok_bahan'],
  pengemudi: [],
  pic_sekolah: [],
};
// Aksi alur kerja: koleksi.aksi -> peran yang boleh
const AKSI = {
  'pembelian.terima': ['admin', 'petugas'],
  'produksi.mulai': ['admin', 'petugas'],
  'produksi.selesai': ['admin', 'petugas'],
  'distribusi.kirim': ['admin', 'petugas', 'pengemudi'],
  'distribusi.terima': ['admin', 'pic_sekolah'],
};
const PERAN_LAPORAN = ['admin', 'petugas'];

const bisaLihat = (akun, kol) => !!akun && (LIHAT[akun.peran] || []).includes(kol);
const bisaTulis = (akun, kol) => !!akun && (TULIS[akun.peran] || []).includes(kol);
const bisaAksi = (akun, kol, aksi) => !!akun && (AKSI[`${kol}.${aksi}`] || []).includes(akun.peran);
const bisaLaporan = (akun) => !!akun && PERAN_LAPORAN.includes(akun.peran);
const bisaStruktur = (akun) => !!akun && akun.peran === 'admin';

// Filter MongoDB yang membatasi dokumen yang boleh dilihat peran ini ({} = semua)
async function filterLingkup(db, akun, kol) {
  if (akun.peran === 'admin') return {};
  if (akun.peran === 'petugas') {
    const dapur = akun.id_dapur;
    if (['pembelian', 'produksi', 'stok_bahan', 'petugas', 'kendaraan', 'sekolah'].includes(kol)) return { id_dapur: dapur };
    if (kol === 'dapur') return { _id: dapur };
    if (kol === 'siswa') {
      const sekolah = await db.collection('sekolah').find({ id_dapur: dapur }, { projection: { _id: 1 } }).toArray();
      return { npsn: { $in: sekolah.map((s) => s._id) } };
    }
    if (kol === 'distribusi') {
      const produksi = await db.collection('produksi').find({ id_dapur: dapur }, { projection: { _id: 1 } }).toArray();
      return { id_produksi: { $in: produksi.map((p) => p._id) } };
    }
    return {};
  }
  if (akun.peran === 'pengemudi') return kol === 'distribusi' ? { id_pengemudi: akun.id_petugas } : { _id: null };
  if (akun.peran === 'pic_sekolah') {
    if (kol === 'distribusi' || kol === 'siswa') return { npsn: akun.npsn };
    if (kol === 'sekolah') return { _id: akun.npsn };
    return {};
  }
  return { _id: null };
}

const dalamLingkup = async (db, akun, kol, id) =>
  (await db.collection(kol).countDocuments({ $and: [{ _id: id }, await filterLingkup(db, akun, kol)] })) > 0;

// Petugas hanya boleh menulis data untuk dapurnya sendiri (cek isi formulir yang dikirim)
async function bodyDalamLingkup(db, akun, kol, body) {
  if (akun.peran !== 'petugas') return true;
  const dapur = akun.id_dapur;
  if (['pembelian', 'produksi', 'stok_bahan'].includes(kol)) return !body.id_dapur || body.id_dapur === dapur;
  if (kol === 'distribusi') {
    if (body.id_produksi) {
      const p = await db.collection('produksi').findOne({ _id: body.id_produksi });
      if (p && p.id_dapur !== dapur) return false;
    }
    if (body.npsn) {
      const s = await db.collection('sekolah').findOne({ _id: body.npsn });
      if (s && s.id_dapur !== dapur) return false;
    }
  }
  return true;
}

const TOLAK = { status: 403, pesan: 'Peran Anda tidak memiliki izin untuk membuka halaman atau melakukan aksi ini.' };

// Memeriksa satu request. Mengembalikan null bila boleh, atau { status, pesan } bila ditolak.
async function periksa(db, akun, req) {
  const seg = req.path.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  if (!seg.length) return null;
  const [kol, b, c] = seg;
  if (kol === 'aggregates') return bisaLaporan(akun) ? null : TOLAK;
  if (kol === 'struktur') return bisaStruktur(akun) ? null : TOLAK;
  if (!KOLEKSI[kol]) return null; // biarkan 404 biasa
  const tulis = req.method !== 'GET';

  if (seg.length === 1) {
    if (!tulis) return bisaLihat(akun, kol) ? null : TOLAK;
    if (!bisaTulis(akun, kol)) return TOLAK;
    return (await bodyDalamLingkup(db, akun, kol, req.body || {})) ? null : TOLAK;
  }
  if (b === 'baru' || (b === 'impor' && seg.length === 2)) return bisaTulis(akun, kol) ? null : TOLAK;
  if (seg.length === 2) {
    if (!bisaLihat(akun, kol)) return TOLAK;
    return (await dalamLingkup(db, akun, kol, b)) ? null : { status: 404, pesan: 'Data tidak ditemukan atau di luar lingkup akun Anda.' };
  }
  if (seg.length === 3) {
    if (c === 'ubah' || c === 'hapus') {
      if (!bisaTulis(akun, kol)) return TOLAK;
    } else if (!bisaAksi(akun, kol, c)) return TOLAK;
    if (!(await dalamLingkup(db, akun, kol, b))) return { status: 404, pesan: 'Data tidak ditemukan atau di luar lingkup akun Anda.' };
    if (c === 'ubah' && tulis && !(await bodyDalamLingkup(db, akun, kol, req.body || {}))) return TOLAK;
  }
  return null;
}

module.exports = { NAMA_PERAN, bisaLihat, bisaTulis, bisaAksi, bisaLaporan, bisaStruktur, filterLingkup, dalamLingkup, periksa };
