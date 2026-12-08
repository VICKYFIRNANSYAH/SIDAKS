// Daftar query aggregate untuk halaman /aggregates.
// Setiap query: koleksi sumber, fungsi pembentuk pipeline (menerima filter dapur, boleh kosong),
// dan kolom hasil. Pipeline yang ditampilkan di halaman adalah pipeline yang benar-benar dijalankan.

const pakaiJika = (syarat, tahap) => (syarat ? [tahap] : []);

const AGGREGATES = [
  {
    id: 'penerimaan-sekolah',
    judul: 'Rekap penerimaan porsi per sekolah',
    tujuan: 'Berapa porsi yang dikirim ke tiap sekolah, berapa yang sudah dikonfirmasi diterima, dan sekolah mana yang tingkat penerimaannya paling rendah.',
    koleksi: 'distribusi',
    operator: ['$lookup', '$unwind', '$match', '$group', '$cond', '$set', '$round', '$sort'],
    pipeline: (dapur) => [
      { $lookup: { from: 'sekolah', localField: 'npsn', foreignField: '_id', as: 'sekolah' } },
      { $unwind: '$sekolah' },
      ...pakaiJika(dapur, { $match: { 'sekolah.id_dapur': dapur } }),
      {
        $group: {
          _id: '$npsn',
          nama_sekolah: { $first: '$sekolah.nama_sekolah' },
          jenjang: { $first: '$sekolah.jenjang' },
          pengiriman: { $sum: 1 },
          dikirim: { $sum: '$jumlah_dikirim' },
          diterima: { $sum: { $ifNull: ['$jumlah_diterima', 0] } },
          gagal: { $sum: { $cond: [{ $eq: ['$status_distribusi', 'Gagal'] }, 1, 0] } },
        },
      },
      {
        $set: {
          persen_diterima: {
            $cond: [{ $gt: ['$dikirim', 0] }, { $round: [{ $multiply: [{ $divide: ['$diterima', '$dikirim'] }, 100] }, 1] }, 0],
          },
        },
      },
      { $sort: { persen_diterima: 1, dikirim: -1 } },
    ],
    kolom: [
      { key: '_id', label: 'NPSN', tipe: 'kode', tautan: 'sekolah' },
      { key: 'nama_sekolah', label: 'Sekolah' },
      { key: 'jenjang', label: 'Jenjang' },
      { key: 'pengiriman', label: 'Pengiriman', tipe: 'angka' },
      { key: 'dikirim', label: 'Porsi dikirim', tipe: 'angka' },
      { key: 'diterima', label: 'Porsi diterima', tipe: 'angka' },
      { key: 'gagal', label: 'Gagal', tipe: 'angka' },
      { key: 'persen_diterima', label: 'Diterima', tipe: 'persen' },
    ],
  },

  {
    id: 'kinerja-dapur',
    judul: 'Kinerja produksi dan distribusi per dapur',
    tujuan: 'Total porsi yang diproduksi tiap dapur, berapa yang sudah dikirim, sisa porsi yang belum terdistribusi, dan rata-rata pemakaian kapasitas harian.',
    koleksi: 'produksi',
    operator: ['$match', '$lookup', '$group', '$sum', '$unwind', '$project', '$subtract', '$divide', '$round', '$sort'],
    pipeline: (dapur) => [
      ...pakaiJika(dapur, { $match: { id_dapur: dapur } }),
      { $lookup: { from: 'distribusi', localField: '_id', foreignField: 'id_produksi', as: 'kiriman' } },
      {
        $group: {
          _id: '$id_dapur',
          jumlah_produksi: { $sum: 1 },
          porsi: { $sum: '$jumlah_porsi' },
          dikirim: { $sum: { $sum: '$kiriman.jumlah_dikirim' } },
        },
      },
      { $lookup: { from: 'dapur', localField: '_id', foreignField: '_id', as: 'dapur' } },
      { $unwind: '$dapur' },
      {
        $project: {
          nama_dapur: '$dapur.nama_dapur',
          kapasitas: '$dapur.kapasitas_produksi',
          jumlah_produksi: 1,
          porsi: 1,
          dikirim: 1,
          sisa: { $subtract: ['$porsi', '$dikirim'] },
          pemakaian_kapasitas: {
            $round: [{ $multiply: [{ $divide: [{ $divide: ['$porsi', '$jumlah_produksi'] }, '$dapur.kapasitas_produksi'] }, 100] }, 1],
          },
        },
      },
      { $sort: { porsi: -1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'dapur' },
      { key: 'nama_dapur', label: 'Dapur' },
      { key: 'kapasitas', label: 'Kapasitas/hari', tipe: 'angka' },
      { key: 'jumlah_produksi', label: 'Produksi', tipe: 'angka' },
      { key: 'porsi', label: 'Porsi diproduksi', tipe: 'angka' },
      { key: 'dikirim', label: 'Porsi dikirim', tipe: 'angka' },
      { key: 'sisa', label: 'Sisa', tipe: 'angka' },
      { key: 'pemakaian_kapasitas', label: 'Rata-rata kapasitas terpakai', tipe: 'persen' },
    ],
  },

  {
    id: 'menu-terbanyak',
    judul: 'Menu yang paling banyak diproduksi',
    tujuan: 'Peringkat menu berdasarkan total porsi yang diproduksi, beserta kandungan kalori per porsi dan total kalori yang disalurkan.',
    koleksi: 'produksi',
    operator: ['$match', '$group', '$lookup', '$unwind', '$project', '$multiply', '$sort'],
    pipeline: (dapur) => [
      ...pakaiJika(dapur, { $match: { id_dapur: dapur } }),
      { $group: { _id: '$id_menu', kali_produksi: { $sum: 1 }, porsi: { $sum: '$jumlah_porsi' } } },
      { $lookup: { from: 'menu', localField: '_id', foreignField: '_id', as: 'menu' } },
      { $unwind: '$menu' },
      {
        $project: {
          nama_menu: '$menu.nama_menu',
          kategori: '$menu.kategori_menu',
          kalori_per_porsi: '$menu.total_kalori',
          kali_produksi: 1,
          porsi: 1,
          total_kalori: { $multiply: ['$porsi', '$menu.total_kalori'] },
        },
      },
      { $sort: { porsi: -1, nama_menu: 1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'menu' },
      { key: 'nama_menu', label: 'Menu' },
      { key: 'kategori', label: 'Kategori' },
      { key: 'kali_produksi', label: 'Kali diproduksi', tipe: 'angka' },
      { key: 'porsi', label: 'Total porsi', tipe: 'angka' },
      { key: 'kalori_per_porsi', label: 'Kalori/porsi (kkal)', tipe: 'angka' },
      { key: 'total_kalori', label: 'Total kalori (kkal)', tipe: 'angka' },
    ],
  },

  {
    id: 'kebutuhan-bahan',
    judul: 'Kebutuhan bahan dari seluruh produksi',
    tujuan: 'Menghitung jumlah tiap bahan yang terpakai: porsi produksi dikalikan takaran resep per porsi, lalu dijumlahkan per bahan.',
    koleksi: 'produksi',
    operator: ['$match', '$lookup', '$unwind (array tersemat resep)', '$group', '$multiply', '$addToSet', '$round', '$sort'],
    pipeline: (dapur) => [
      ...pakaiJika(dapur, { $match: { id_dapur: dapur } }),
      { $lookup: { from: 'menu', localField: 'id_menu', foreignField: '_id', as: 'menu' } },
      { $unwind: '$menu' },
      { $unwind: '$menu.resep' },
      {
        $group: {
          _id: '$menu.resep.id_bahan',
          kebutuhan: { $sum: { $multiply: ['$jumlah_porsi', '$menu.resep.jumlah_per_porsi'] } },
          dipakai_di: { $addToSet: '$menu.nama_menu' },
        },
      },
      { $lookup: { from: 'bahan', localField: '_id', foreignField: '_id', as: 'bahan' } },
      { $unwind: '$bahan' },
      {
        $project: {
          nama_bahan: '$bahan.nama_bahan',
          satuan: '$bahan.satuan',
          kebutuhan: { $round: ['$kebutuhan', 2] },
          dipakai_di: 1,
        },
      },
      { $sort: { kebutuhan: -1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'bahan' },
      { key: 'nama_bahan', label: 'Bahan' },
      { key: 'kebutuhan', label: 'Total kebutuhan', tipe: 'angka' },
      { key: 'satuan', label: 'Satuan' },
      { key: 'dipakai_di', label: 'Dipakai di menu', tipe: 'daftar' },
    ],
  },

  {
    id: 'belanja-supplier',
    judul: 'Total belanja bahan per supplier',
    tujuan: 'Nilai pembelian bahan (selain yang dibatalkan) per supplier, dihitung dari rincian jumlah dikali harga satuan.',
    koleksi: 'pembelian',
    operator: ['$match', '$ne', '$unwind (array tersemat detail)', '$group', '$multiply', '$addToSet', '$lookup', '$size', '$sort'],
    pipeline: (dapur) => [
      { $match: { status_pembelian: { $ne: 'Batal' }, ...(dapur ? { id_dapur: dapur } : {}) } },
      { $unwind: '$detail' },
      {
        $group: {
          _id: '$id_supplier',
          transaksi: { $addToSet: '$_id' },
          jumlah_item: { $sum: 1 },
          total_belanja: { $sum: { $multiply: ['$detail.jumlah_dibeli', '$detail.harga_satuan'] } },
        },
      },
      { $lookup: { from: 'supplier', localField: '_id', foreignField: '_id', as: 'supplier' } },
      { $unwind: '$supplier' },
      {
        $project: {
          nama_supplier: '$supplier.nama_supplier',
          jumlah_transaksi: { $size: '$transaksi' },
          jumlah_item: 1,
          total_belanja: 1,
        },
      },
      { $sort: { total_belanja: -1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'supplier' },
      { key: 'nama_supplier', label: 'Supplier' },
      { key: 'jumlah_transaksi', label: 'Transaksi', tipe: 'angka' },
      { key: 'jumlah_item', label: 'Baris item', tipe: 'angka' },
      { key: 'total_belanja', label: 'Total belanja', tipe: 'rupiah' },
    ],
  },

  {
    id: 'stok-menipis',
    judul: 'Bahan di bawah stok minimum',
    tujuan: 'Daftar bahan yang stoknya sudah di bawah batas minimum di tiap dapur, beserta kekurangannya, sebagai dasar pemesanan ke supplier.',
    koleksi: 'stok_bahan',
    operator: ['$match', '$expr', '$lt', '$lookup', '$unwind', '$project', '$subtract', '$sort'],
    pipeline: (dapur) => [
      { $match: { $expr: { $lt: ['$stok_tersedia', '$stok_minimum'] }, ...(dapur ? { id_dapur: dapur } : {}) } },
      { $lookup: { from: 'bahan', localField: 'id_bahan', foreignField: '_id', as: 'bahan' } },
      { $unwind: '$bahan' },
      { $lookup: { from: 'dapur', localField: 'id_dapur', foreignField: '_id', as: 'dapur' } },
      { $unwind: '$dapur' },
      {
        $project: {
          nama_dapur: '$dapur.nama_dapur',
          nama_bahan: '$bahan.nama_bahan',
          satuan: '$bahan.satuan',
          stok_tersedia: 1,
          stok_minimum: 1,
          kekurangan: { $subtract: ['$stok_minimum', '$stok_tersedia'] },
        },
      },
      { $sort: { kekurangan: -1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'stok_bahan' },
      { key: 'nama_dapur', label: 'Dapur' },
      { key: 'nama_bahan', label: 'Bahan' },
      { key: 'stok_tersedia', label: 'Stok', tipe: 'angka' },
      { key: 'stok_minimum', label: 'Minimum', tipe: 'angka' },
      { key: 'kekurangan', label: 'Kekurangan', tipe: 'angka' },
      { key: 'satuan', label: 'Satuan' },
    ],
  },

  {
    id: 'evaluasi-menu',
    judul: 'Rata-rata rating dan sisa makanan per menu',
    tujuan: 'Menggabungkan evaluasi dari sekolah (array tersemat di distribusi) dengan menu yang dikirim, untuk melihat menu mana yang paling disukai dan mana yang paling banyak tersisa.',
    koleksi: 'distribusi',
    operator: ['$unwind (array tersemat evaluasi)', '$lookup', '$unwind', '$match', '$group', '$avg', '$sum', '$ifNull', '$project', '$round', '$sort'],
    pipeline: (dapur) => [
      { $unwind: '$evaluasi' },
      { $lookup: { from: 'produksi', localField: 'id_produksi', foreignField: '_id', as: 'produksi' } },
      { $unwind: '$produksi' },
      ...pakaiJika(dapur, { $match: { 'produksi.id_dapur': dapur } }),
      {
        $group: {
          _id: '$produksi.id_menu',
          jumlah_evaluasi: { $sum: 1 },
          rata_rating: { $avg: '$evaluasi.rating_rasa' },
          porsi_sisa: { $sum: { $ifNull: ['$evaluasi.porsi_sisa', 0] } },
          porsi_diterima: { $sum: { $ifNull: ['$jumlah_diterima', 0] } },
        },
      },
      { $lookup: { from: 'menu', localField: '_id', foreignField: '_id', as: 'menu' } },
      { $unwind: '$menu' },
      {
        $project: {
          nama_menu: '$menu.nama_menu',
          jumlah_evaluasi: 1,
          rata_rating: { $round: ['$rata_rating', 2] },
          porsi_sisa: 1,
          persen_sisa: {
            $cond: [{ $gt: ['$porsi_diterima', 0] }, { $round: [{ $multiply: [{ $divide: ['$porsi_sisa', '$porsi_diterima'] }, 100] }, 1] }, 0],
          },
        },
      },
      { $sort: { rata_rating: -1, persen_sisa: 1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'menu' },
      { key: 'nama_menu', label: 'Menu' },
      { key: 'jumlah_evaluasi', label: 'Evaluasi', tipe: 'angka' },
      { key: 'rata_rating', label: 'Rata-rata rating', tipe: 'angka' },
      { key: 'porsi_sisa', label: 'Porsi sisa', tipe: 'angka' },
      { key: 'persen_sisa', label: 'Sisa dari diterima', tipe: 'persen' },
    ],
  },

  {
    id: 'kinerja-pengemudi',
    judul: 'Kinerja pengemudi',
    tujuan: 'Jumlah pengiriman tiap pengemudi dan rata-rata lama perjalanan. Jam kirim dan jam terima (teks HH:MM) diubah menjadi menit dengan $split dan $toInt.',
    koleksi: 'distribusi',
    operator: ['$match', '$exists', '$set', '$split', '$arrayElemAt', '$toInt', '$subtract', '$group', '$avg', '$lookup', '$project', '$sort'],
    pipeline: (dapur) => [
      { $match: { jam_kirim: { $exists: true }, jam_terima: { $exists: true } } },
      {
        $set: {
          menit_kirim: { $add: [{ $multiply: [{ $toInt: { $arrayElemAt: [{ $split: ['$jam_kirim', ':'] }, 0] } }, 60] }, { $toInt: { $arrayElemAt: [{ $split: ['$jam_kirim', ':'] }, 1] } }] },
          menit_terima: { $add: [{ $multiply: [{ $toInt: { $arrayElemAt: [{ $split: ['$jam_terima', ':'] }, 0] } }, 60] }, { $toInt: { $arrayElemAt: [{ $split: ['$jam_terima', ':'] }, 1] } }] },
        },
      },
      {
        $group: {
          _id: '$id_pengemudi',
          pengiriman: { $sum: 1 },
          porsi_diantar: { $sum: '$jumlah_dikirim' },
          rata_menit: { $avg: { $subtract: ['$menit_terima', '$menit_kirim'] } },
          kendaraan: { $addToSet: '$id_kendaraan' },
        },
      },
      { $lookup: { from: 'petugas', localField: '_id', foreignField: '_id', as: 'petugas' } },
      { $unwind: '$petugas' },
      ...pakaiJika(dapur, { $match: { 'petugas.id_dapur': dapur } }),
      {
        $project: {
          nama_petugas: '$petugas.nama_petugas',
          id_dapur: '$petugas.id_dapur',
          pengiriman: 1,
          porsi_diantar: 1,
          rata_menit: { $round: ['$rata_menit', 1] },
          kendaraan: 1,
        },
      },
      { $sort: { pengiriman: -1, rata_menit: 1 } },
    ],
    kolom: [
      { key: '_id', label: 'Kode', tipe: 'kode', tautan: 'petugas' },
      { key: 'nama_petugas', label: 'Pengemudi' },
      { key: 'id_dapur', label: 'Dapur' },
      { key: 'pengiriman', label: 'Pengiriman', tipe: 'angka' },
      { key: 'porsi_diantar', label: 'Porsi diantar', tipe: 'angka' },
      { key: 'rata_menit', label: 'Rata-rata menit', tipe: 'angka' },
      { key: 'kendaraan', label: 'Kendaraan', tipe: 'daftar' },
    ],
  },
  {
    id: 'rekap-harian',
    judul: 'Rekap distribusi per tanggal',
    tujuan: 'Jumlah pengiriman dan porsi dikirim dan diterima tiap hari. Tanggal diubah menjadi teks tahun-bulan-hari dengan $dateToString, lalu dikelompokkan.',
    koleksi: 'distribusi',
    operator: ['$lookup', '$unwind', '$match', '$group', '$dateToString', '$sum', '$ifNull', '$project', '$sort'],
    pipeline: (dapur) => [
      { $lookup: { from: 'produksi', localField: 'id_produksi', foreignField: '_id', as: 'produksi' } },
      { $unwind: '$produksi' },
      ...pakaiJika(dapur, { $match: { 'produksi.id_dapur': dapur } }),
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$tanggal_distribusi' } },
          pengiriman: { $sum: 1 },
          dikirim: { $sum: '$jumlah_dikirim' },
          diterima: { $sum: { $ifNull: ['$jumlah_diterima', 0] } },
        },
      },
      { $project: { tanggal: '$_id', pengiriman: 1, dikirim: 1, diterima: 1 } },
      { $sort: { tanggal: 1 } },
    ],
    kolom: [
      { key: 'tanggal', label: 'Tanggal' },
      { key: 'pengiriman', label: 'Pengiriman', tipe: 'angka' },
      { key: 'dikirim', label: 'Porsi dikirim', tipe: 'angka' },
      { key: 'diterima', label: 'Porsi diterima', tipe: 'angka' },
    ],
  },

  {
    id: 'ringkasan-facet',
    judul: 'Ringkasan distribusi berdasarkan status dan sekolah (satu query)',
    tujuan: 'Dua pengelompokan sekaligus dari satu kali membaca koleksi memakai $facet: jumlah pengiriman per status, dan per sekolah tujuan. Hasil kedua cabang digabung menjadi satu tabel.',
    koleksi: 'distribusi',
    operator: ['$lookup', '$unwind', '$match', '$facet', '$group', '$concatArrays', '$map', '$replaceRoot', '$sort'],
    pipeline: (dapur) => [
      { $lookup: { from: 'produksi', localField: 'id_produksi', foreignField: '_id', as: 'produksi' } },
      { $unwind: '$produksi' },
      ...pakaiJika(dapur, { $match: { 'produksi.id_dapur': dapur } }),
      {
        $facet: {
          per_status: [{ $group: { _id: '$status_distribusi', jumlah: { $sum: 1 }, porsi: { $sum: '$jumlah_dikirim' } } }],
          per_sekolah: [{ $group: { _id: '$npsn', jumlah: { $sum: 1 }, porsi: { $sum: '$jumlah_dikirim' } } }],
        },
      },
      {
        $project: {
          baris: {
            $concatArrays: [
              { $map: { input: '$per_status', as: 's', in: { kelompok: 'Status', nama: '$$s._id', jumlah: '$$s.jumlah', porsi: '$$s.porsi' } } },
              { $map: { input: '$per_sekolah', as: 's', in: { kelompok: 'Sekolah', nama: '$$s._id', jumlah: '$$s.jumlah', porsi: '$$s.porsi' } } },
            ],
          },
        },
      },
      { $unwind: '$baris' },
      { $replaceRoot: { newRoot: '$baris' } },
      { $sort: { kelompok: -1, jumlah: -1, nama: 1 } },
    ],
    kolom: [
      { key: 'kelompok', label: 'Kelompok' },
      { key: 'nama', label: 'Nama / kode' },
      { key: 'jumlah', label: 'Pengiriman', tipe: 'angka' },
      { key: 'porsi', label: 'Porsi dikirim', tipe: 'angka' },
    ],
  },

];

// Menampilkan pipeline dalam gaya mongosh: kunci tanpa tanda kutip, baris dipecah hanya bila terlalu panjang
const kunci = (s) => s.replace(/"([A-Za-z_$][\w$]*)":/g, '$1: ').replace(/"/g, "'").replace(/,(?=['\w{[$])/g, ', ');
function ringkas(v, ind) {
  const satu = kunci(JSON.stringify(v));
  if (satu.length + ind <= 92 || v === null || typeof v !== 'object') return satu;
  const sp = ' '.repeat(ind + 2);
  if (Array.isArray(v)) return '[\n' + v.map((x) => sp + ringkas(x, ind + 2)).join(',\n') + '\n' + ' '.repeat(ind) + ']';
  return '{\n' + Object.entries(v).map(([k, x]) => sp + (/^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k + "'") + ': ' + ringkas(x, ind + 2)).join(',\n') + '\n' + ' '.repeat(ind) + '}';
}
function keMongosh(koleksi, pipeline) {
  return `db.${koleksi}.aggregate(${ringkas(pipeline, 0)})`;
}

module.exports = { AGGREGATES, keMongosh };
