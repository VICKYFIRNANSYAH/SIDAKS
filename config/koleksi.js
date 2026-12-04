// Definisi setiap koleksi MongoDB yang dikelola lewat halaman CRUD.
// Satu konfigurasi dipakai untuk: form tambah/ubah, validasi, tabel daftar,
// halaman detail, pencarian, dan pengecekan relasi sebelum hapus.
//
// Jenis field (type):
//   text, textarea, number, date, select, bool
//   ref       -> menyimpan _id dokumen dari koleksi lain (dropdown)
//   multiref  -> array _id dari koleksi lain (checkbox), contoh: alergi siswa
//   rows      -> array dokumen tersemat (embedded), contoh: resep menu

const KOLEKSI = {
  dapur: {
    judul: 'Dapur',
    keterangan: 'Dapur produksi katering',
    ikon: 'bi-building',
    grup: 'Master',
    idField: 'id_dapur',
    idLabel: 'Kode Dapur',
    prefix: 'DP', digit: 2,
    labelField: 'nama_dapur',
    cari: ['nama_dapur', 'kota', 'alamat_dapur'],
    kolom: ['nama_dapur', 'kota', 'kapasitas_produksi', 'kendaraan'],
    fields: [
      { name: 'nama_dapur', label: 'Nama Dapur', type: 'text', required: true, max: 100 },
      { name: 'alamat_dapur', label: 'Alamat', type: 'textarea', max: 200 },
      { name: 'kota', label: 'Kota', type: 'text', required: true, max: 50 },
      { name: 'kapasitas_produksi', label: 'Kapasitas Produksi (porsi/hari)', type: 'number', int: true, min: 1, required: true },
      { name: 'no_telepon', label: 'No. Telepon', type: 'text', pattern: '^[0-9+\\- ]{6,15}$', polaPesan: '6-15 digit angka' },
      {
        name: 'kendaraan', label: 'Kendaraan Distribusi', type: 'rows', satuan: 'kendaraan',
        sub: [
          { name: 'plat_nomor', label: 'Plat Nomor', type: 'text', required: true, max: 12 },
          { name: 'jenis', label: 'Jenis', type: 'select', options: ['Mobil Box', 'Pikap', 'Motor'], required: true },
          { name: 'kapasitas_porsi', label: 'Kapasitas (porsi)', type: 'number', int: true, min: 1, required: true },
        ],
      },
    ],
    dirujuk: [
      { kol: 'sekolah', field: 'id_dapur' },
      { kol: 'produksi', field: 'id_dapur' },
      { kol: 'pembelian', field: 'id_dapur' },
    ],
  },

  sekolah: {
    judul: 'Sekolah',
    keterangan: 'Sekolah pelanggan katering',
    ikon: 'bi-mortarboard',
    grup: 'Master',
    idField: 'npsn',
    idLabel: 'NPSN',
    idPattern: '^\\d{8}$', idPolaPesan: 'NPSN harus 8 digit angka',
    labelField: 'nama_sekolah',
    cari: ['nama_sekolah', 'alamat_sekolah', 'jenjang'],
    kolom: ['nama_sekolah', 'jenjang', 'id_dapur'],
    fields: [
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, max: 100 },
      { name: 'alamat_sekolah', label: 'Alamat', type: 'textarea', max: 200 },
      { name: 'jenjang', label: 'Jenjang', type: 'select', options: ['SD', 'SMP', 'SMA', 'SMK'], required: true },
      { name: 'id_dapur', label: 'Dilayani Dapur', type: 'ref', ref: 'dapur', required: true },
    ],
    dirujuk: [
      { kol: 'siswa', field: 'npsn' },
      { kol: 'distribusi', field: 'npsn' },
    ],
  },

  siswa: {
    judul: 'Siswa',
    keterangan: 'Siswa penerima beserta data alerginya',
    ikon: 'bi-people',
    grup: 'Master',
    idField: 'nisn',
    idLabel: 'NISN',
    idPattern: '^\\d{10}$', idPolaPesan: 'NISN harus 10 digit angka',
    labelField: 'nama_siswa',
    cari: ['nama_siswa', 'kelas'],
    kolom: ['nama_siswa', 'kelas', 'jenis_kelamin', 'npsn', 'alergi'],
    fields: [
      { name: 'nama_siswa', label: 'Nama Siswa', type: 'text', required: true, max: 100 },
      { name: 'kelas', label: 'Kelas', type: 'text', required: true, max: 10 },
      { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', options: ['L', 'P'], required: true },
      { name: 'npsn', label: 'Sekolah', type: 'ref', ref: 'sekolah', required: true },
      { name: 'alergi', label: 'Alergi', type: 'multiref', ref: 'alergen' },
    ],
    dirujuk: [],
  },

  alergen: {
    judul: 'Alergen',
    keterangan: 'Jenis alergen makanan',
    ikon: 'bi-exclamation-triangle',
    grup: 'Master',
    idField: 'id_alergen',
    idLabel: 'Kode Alergen',
    prefix: 'AL', digit: 2,
    labelField: 'nama_alergen',
    cari: ['nama_alergen'],
    kolom: ['nama_alergen'],
    fields: [
      { name: 'nama_alergen', label: 'Nama Alergen', type: 'text', required: true, max: 50, unik: true },
    ],
    dirujuk: [
      { kol: 'siswa', field: 'alergi' },
      { kol: 'bahan', field: 'alergen' },
    ],
  },

  bahan: {
    judul: 'Bahan',
    keterangan: 'Bahan baku makanan',
    ikon: 'bi-basket',
    grup: 'Master',
    idField: 'id_bahan',
    idLabel: 'Kode Bahan',
    prefix: 'BH', digit: 4,
    labelField: 'nama_bahan',
    cari: ['nama_bahan', 'kategori_bahan'],
    kolom: ['nama_bahan', 'kategori_bahan', 'satuan', 'alergen'],
    fields: [
      { name: 'nama_bahan', label: 'Nama Bahan', type: 'text', required: true, max: 100, unik: true },
      { name: 'kategori_bahan', label: 'Kategori', type: 'select', required: true,
        options: ['Karbohidrat', 'Protein Hewani', 'Protein Nabati', 'Sayur', 'Buah', 'Susu', 'Bumbu & Lainnya'] },
      { name: 'satuan', label: 'Satuan', type: 'select', required: true, options: ['kg', 'gram', 'liter', 'butir', 'ikat', 'pcs'] },
      { name: 'alergen', label: 'Mengandung Alergen', type: 'multiref', ref: 'alergen' },
    ],
    dirujuk: [
      { kol: 'menu', field: 'resep.id_bahan' },
      { kol: 'pembelian', field: 'detail.id_bahan' },
    ],
  },

  supplier: {
    judul: 'Supplier',
    keterangan: 'Pemasok bahan makanan',
    ikon: 'bi-truck',
    grup: 'Master',
    idField: 'id_supplier',
    idLabel: 'Kode Supplier',
    prefix: 'SP', digit: 4,
    labelField: 'nama_supplier',
    cari: ['nama_supplier', 'alamat_supplier'],
    kolom: ['nama_supplier', 'kontak_supplier', 'alamat_supplier'],
    fields: [
      { name: 'nama_supplier', label: 'Nama Supplier', type: 'text', required: true, max: 100 },
      { name: 'kontak_supplier', label: 'Kontak', type: 'text', pattern: '^[0-9+\\- ]{6,15}$', polaPesan: '6-15 digit angka' },
      { name: 'alamat_supplier', label: 'Alamat', type: 'textarea', max: 200 },
    ],
    dirujuk: [{ kol: 'pembelian', field: 'id_supplier' }],
  },

  menu: {
    judul: 'Menu',
    keterangan: 'Menu makanan beserta resep (bahan per porsi)',
    ikon: 'bi-egg-fried',
    grup: 'Master',
    idField: 'id_menu',
    idLabel: 'Kode Menu',
    prefix: 'MN', digit: 4,
    labelField: 'nama_menu',
    cari: ['nama_menu', 'kategori_menu'],
    kolom: ['nama_menu', 'kategori_menu', 'total_kalori', 'status_aktif', 'resep'],
    fields: [
      { name: 'nama_menu', label: 'Nama Menu', type: 'text', required: true, max: 100 },
      { name: 'kategori_menu', label: 'Kategori', type: 'select', required: true, options: ['Makanan Utama', 'Sarapan', 'Snack'] },
      { name: 'total_kalori', label: 'Total Kalori (kkal)', type: 'number', int: true, min: 0, max: 2000, required: true },
      { name: 'protein_g', label: 'Protein (g)', type: 'number', min: 0, required: true },
      { name: 'karbohidrat_g', label: 'Karbohidrat (g)', type: 'number', min: 0, required: true },
      { name: 'lemak_g', label: 'Lemak (g)', type: 'number', min: 0, required: true },
      { name: 'status_aktif', label: 'Menu aktif', type: 'bool' },
      {
        name: 'resep', label: 'Resep (bahan per porsi)', type: 'rows', satuan: 'bahan', unikSub: 'id_bahan',
        sub: [
          { name: 'id_bahan', label: 'Bahan', type: 'ref', ref: 'bahan', required: true },
          { name: 'jumlah_per_porsi', label: 'Jumlah per Porsi', type: 'number', min: 0.001, required: true },
        ],
      },
    ],
    dirujuk: [{ kol: 'produksi', field: 'id_menu' }],
  },

  pembelian: {
    judul: 'Pembelian',
    keterangan: 'Pembelian bahan dari supplier beserta rinciannya',
    ikon: 'bi-cart3',
    grup: 'Transaksi',
    idField: 'id_pembelian',
    idLabel: 'No. Pembelian',
    prefix: 'PB', digit: 4,
    labelField: null,
    cari: ['status_pembelian'],
    kolom: ['tanggal_pembelian', 'id_dapur', 'id_supplier', 'status_pembelian', 'detail', '$total'],
    hitung: {
      $total: { label: 'Total (Rp)', fn: (d) => (d.detail || []).reduce((s, r) => s + r.jumlah * r.harga_satuan, 0), rupiah: true },
    },
    fields: [
      { name: 'id_dapur', label: 'Dapur Pemesan', type: 'ref', ref: 'dapur', required: true },
      { name: 'id_supplier', label: 'Supplier', type: 'ref', ref: 'supplier', required: true },
      { name: 'tanggal_pembelian', label: 'Tanggal Pembelian', type: 'date', required: true },
      { name: 'tanggal_diterima', label: 'Tanggal Diterima', type: 'date' },
      { name: 'status_pembelian', label: 'Status', type: 'select', required: true, options: ['Dipesan', 'Diterima', 'Batal'] },
      {
        name: 'detail', label: 'Rincian Bahan', type: 'rows', satuan: 'bahan', minRows: 1, unikSub: 'id_bahan',
        sub: [
          { name: 'id_bahan', label: 'Bahan', type: 'ref', ref: 'bahan', required: true },
          { name: 'jumlah', label: 'Jumlah', type: 'number', min: 0.01, required: true },
          { name: 'harga_satuan', label: 'Harga Satuan (Rp)', type: 'number', min: 0, required: true },
        ],
      },
    ],
    validasi: async (doc) => {
      const e = [];
      if (doc.tanggal_diterima && doc.tanggal_diterima < doc.tanggal_pembelian) e.push('Tanggal diterima tidak boleh sebelum tanggal pembelian.');
      if (doc.status_pembelian === 'Diterima' && !doc.tanggal_diterima) e.push('Status "Diterima" harus disertai tanggal diterima.');
      return e;
    },
    dirujuk: [],
  },

  produksi: {
    judul: 'Produksi',
    keterangan: 'Kegiatan produksi menu oleh dapur',
    ikon: 'bi-fire',
    grup: 'Transaksi',
    idField: 'id_produksi',
    idLabel: 'No. Produksi',
    prefix: 'PR', digit: 4,
    labelField: null,
    labelFn: (d) => `${d._id} | ${d.tanggal_produksi ? d.tanggal_produksi.toISOString().slice(0, 10) : ''} | ${d.jumlah_porsi} porsi`,
    cari: ['status_produksi'],
    kolom: ['tanggal_produksi', 'id_dapur', 'id_menu', 'jumlah_porsi', 'status_produksi'],
    fields: [
      { name: 'id_dapur', label: 'Dapur', type: 'ref', ref: 'dapur', required: true },
      { name: 'id_menu', label: 'Menu', type: 'ref', ref: 'menu', required: true },
      { name: 'tanggal_produksi', label: 'Tanggal Produksi', type: 'date', required: true },
      { name: 'jumlah_porsi', label: 'Jumlah Porsi', type: 'number', int: true, min: 1, required: true },
      { name: 'status_produksi', label: 'Status', type: 'select', required: true, options: ['Rencana', 'Proses', 'Selesai'] },
    ],
    validasi: async (doc, db) => {
      const e = [];
      const dapur = await db.collection('dapur').findOne({ _id: doc.id_dapur });
      if (dapur && doc.jumlah_porsi > dapur.kapasitas_produksi) {
        e.push(`Jumlah porsi (${doc.jumlah_porsi}) melebihi kapasitas ${dapur.nama_dapur} (${dapur.kapasitas_produksi} porsi).`);
      }
      const menu = await db.collection('menu').findOne({ _id: doc.id_menu });
      if (menu && menu.status_aktif === false) e.push(`Menu "${menu.nama_menu}" sedang tidak aktif.`);
      return e;
    },
    dirujuk: [{ kol: 'distribusi', field: 'id_produksi' }],
  },

  distribusi: {
    judul: 'Distribusi',
    keterangan: 'Pengiriman hasil produksi ke sekolah',
    ikon: 'bi-send',
    grup: 'Transaksi',
    idField: 'id_distribusi',
    idLabel: 'No. Distribusi',
    prefix: 'DS', digit: 4,
    labelField: null,
    cari: ['status_distribusi'],
    kolom: ['tanggal_distribusi', 'id_produksi', 'npsn', 'jumlah_dikirim', 'jumlah_diterima', 'status_distribusi'],
    fields: [
      { name: 'id_produksi', label: 'Dari Produksi', type: 'ref', ref: 'produksi', required: true },
      { name: 'npsn', label: 'Sekolah Tujuan', type: 'ref', ref: 'sekolah', required: true },
      { name: 'tanggal_distribusi', label: 'Tanggal Distribusi', type: 'date', required: true },
      { name: 'jumlah_dikirim', label: 'Jumlah Dikirim (porsi)', type: 'number', int: true, min: 1, required: true },
      { name: 'jumlah_diterima', label: 'Jumlah Diterima (porsi)', type: 'number', int: true, min: 0 },
      { name: 'status_distribusi', label: 'Status', type: 'select', required: true, options: ['Disiapkan', 'Dikirim', 'Diterima', 'Sebagian', 'Gagal'] },
    ],
    validasi: async (doc, db, idLama) => {
      const e = [];
      if (doc.jumlah_diterima != null && doc.jumlah_diterima > doc.jumlah_dikirim) e.push('Jumlah diterima tidak boleh melebihi jumlah dikirim.');
      if (['Diterima', 'Sebagian'].includes(doc.status_distribusi) && doc.jumlah_diterima == null) e.push(`Status "${doc.status_distribusi}" harus disertai jumlah diterima.`);
      const prod = await db.collection('produksi').findOne({ _id: doc.id_produksi });
      if (prod) {
        if (doc.tanggal_distribusi < prod.tanggal_produksi) e.push('Tanggal distribusi tidak boleh sebelum tanggal produksi.');
        const sek = await db.collection('sekolah').findOne({ _id: doc.npsn });
        if (sek && sek.id_dapur !== prod.id_dapur) e.push(`Sekolah ${sek.nama_sekolah} tidak dilayani oleh dapur produksi ini (${prod.id_dapur}).`);
        // total kiriman dari satu produksi tidak boleh melebihi jumlah porsinya
        const lain = await db.collection('distribusi').aggregate([
          { $match: { id_produksi: doc.id_produksi, _id: { $ne: idLama } } },
          { $group: { _id: null, total: { $sum: '$jumlah_dikirim' } } },
        ]).toArray();
        const terpakai = lain.length ? lain[0].total : 0;
        if (terpakai + doc.jumlah_dikirim > prod.jumlah_porsi) {
          e.push(`Sisa porsi produksi ${prod._id} hanya ${prod.jumlah_porsi - terpakai}, sedangkan yang dikirim ${doc.jumlah_dikirim}.`);
        }
      }
      return e;
    },
    dirujuk: [],
  },
};

module.exports = KOLEKSI;
