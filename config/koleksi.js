// Definisi setiap koleksi MongoDB yang dikelola lewat halaman CRUD.
// Satu konfigurasi dipakai untuk: form tambah/ubah, validasi, tabel daftar,
// halaman detail, pencarian, validator $jsonSchema, dan pengecekan relasi sebelum hapus.
//
// Jenis field (type):
//   text, textarea, number, date, datetime, select, bool
//   ref       -> menyimpan _id dokumen dari koleksi lain (dropdown)
//   rows      -> array dokumen tersemat (embedded), contoh: resep menu, mutasi stok

const JAM = { pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', polaPesan: 'format jam HH:MM' };
const TELP = { pattern: '^[0-9+\\- ]{6,15}$', polaPesan: '6-15 digit angka' };

// stok tersedia selalu dihitung dari riwayat mutasi (koreksi/masuk menambah, keluar mengurangi)
const hitungStok = (mutasi) => Math.round((mutasi || []).reduce((s, m) => s + (m.jenis === 'keluar' ? -m.jumlah : m.jumlah), 0) * 100) / 100;

const KOLEKSI = {
  dapur: {
    judul: 'Dapur',
    keterangan: 'Dapur SPPG yang memasak dan mengirim makanan',
    ikon: 'bi-building',
    grup: 'Master',
    idField: 'id_dapur',
    idLabel: 'Kode Dapur',
    prefix: 'D', digit: 2,
    labelField: 'nama_dapur',
    cari: ['nama_dapur', 'alamat_dapur'],
    kolom: ['nama_dapur', 'alamat_dapur', 'kapasitas_produksi', 'no_telepon'],
    fields: [
      { name: 'nama_dapur', label: 'Nama Dapur', type: 'text', required: true, max: 100 },
      { name: 'alamat_dapur', label: 'Alamat', type: 'textarea', required: true, max: 200 },
      { name: 'kapasitas_produksi', label: 'Kapasitas Produksi (porsi/hari)', type: 'number', int: true, min: 1, required: true },
      { name: 'no_telepon', label: 'No. Telepon', type: 'text', required: true, ...TELP },
    ],
    dirujuk: [
      { kol: 'petugas', field: 'id_dapur' },
      { kol: 'kendaraan', field: 'id_dapur' },
      { kol: 'sekolah', field: 'id_dapur' },
      { kol: 'produksi', field: 'id_dapur' },
      { kol: 'pembelian', field: 'id_dapur' },
      { kol: 'stok_bahan', field: 'id_dapur' },
    ],
  },

  petugas: {
    judul: 'Petugas',
    keterangan: 'Pegawai dan relawan dapur',
    ikon: 'bi-person-badge',
    grup: 'Master',
    idField: 'id_petugas',
    idLabel: 'Kode Petugas',
    prefix: 'PT', digit: 2,
    labelField: 'nama_petugas',
    cari: ['nama_petugas', 'jabatan'],
    kolom: ['nama_petugas', 'jabatan', 'no_hp', 'id_dapur'],
    fields: [
      { name: 'nama_petugas', label: 'Nama Petugas', type: 'text', required: true, max: 100 },
      { name: 'jabatan', label: 'Jabatan', type: 'select', required: true,
        options: ['Kepala SPPG', 'Ahli Gizi', 'Akuntan', 'Juru Masak', 'Pengemudi', 'Relawan'] },
      { name: 'no_hp', label: 'No. HP', type: 'text', required: true, ...TELP },
      { name: 'tanggal_bergabung', label: 'Tanggal Bergabung', type: 'date', required: true },
      { name: 'id_dapur', label: 'Dapur', type: 'ref', ref: 'dapur', required: true },
    ],
    dirujuk: [
      { kol: 'pembelian', field: 'id_petugas' },
      { kol: 'produksi', field: 'id_petugas' },
      { kol: 'distribusi', field: 'id_pengemudi' },
    ],
  },

  kendaraan: {
    judul: 'Kendaraan',
    keterangan: 'Armada pengantar makanan',
    ikon: 'bi-truck-front',
    grup: 'Master',
    idField: 'id_kendaraan',
    idLabel: 'Kode Kendaraan',
    prefix: 'K', digit: 2,
    labelField: 'plat_nomor',
    cari: ['plat_nomor', 'jenis'],
    kolom: ['plat_nomor', 'jenis', 'kapasitas_porsi', 'id_dapur'],
    fields: [
      { name: 'plat_nomor', label: 'Plat Nomor', type: 'text', required: true, max: 12, unik: true },
      { name: 'jenis', label: 'Jenis', type: 'select', required: true, options: ['Mobil Box', 'Pick Up', 'Motor'] },
      { name: 'kapasitas_porsi', label: 'Kapasitas (porsi)', type: 'number', int: true, min: 1, required: true },
      { name: 'id_dapur', label: 'Dapur Pemilik', type: 'ref', ref: 'dapur', required: true },
    ],
    dirujuk: [{ kol: 'distribusi', field: 'id_kendaraan' }],
  },

  sekolah: {
    judul: 'Sekolah',
    keterangan: 'Sekolah penerima makanan',
    ikon: 'bi-mortarboard',
    grup: 'Master',
    idField: 'npsn',
    idLabel: 'NPSN',
    idPattern: '^\\d{8}$', idPolaPesan: 'NPSN harus 8 digit angka',
    labelField: 'nama_sekolah',
    cari: ['nama_sekolah', 'alamat_sekolah', 'jenjang', 'nama_pic'],
    kolom: ['nama_sekolah', 'jenjang', 'nama_pic', 'id_dapur'],
    fields: [
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, max: 100 },
      { name: 'alamat_sekolah', label: 'Alamat', type: 'textarea', required: true, max: 200 },
      { name: 'jenjang', label: 'Jenjang', type: 'select', options: ['SD', 'SMP', 'SMA', 'SMK'], required: true },
      { name: 'nama_pic', label: 'Nama PIC Sekolah', type: 'text', required: true, max: 100 },
      { name: 'no_telepon', label: 'No. Telepon', type: 'text', required: true, ...TELP },
      { name: 'id_dapur', label: 'Dilayani Dapur', type: 'ref', ref: 'dapur', required: true },
    ],
    dirujuk: [
      { kol: 'siswa', field: 'npsn' },
      { kol: 'distribusi', field: 'npsn' },
    ],
  },

  siswa: {
    judul: 'Siswa',
    keterangan: 'Siswa penerima beserta catatan alerginya',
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
      {
        name: 'alergi', label: 'Alergi', type: 'rows', satuan: 'alergi', unikSub: 'id_alergen',
        sub: [
          { name: 'id_alergen', label: 'Alergen', type: 'ref', ref: 'alergen', required: true },
          { name: 'tingkat', label: 'Tingkat', type: 'select', options: ['ringan', 'berat'], required: true },
          { name: 'catatan_medis', label: 'Catatan Medis', type: 'text', max: 200 },
          { name: 'tanggal_dicatat', label: 'Tanggal Dicatat', type: 'date', required: true },
        ],
      },
    ],
    dirujuk: [{ kol: 'distribusi', field: 'penerimaan.nisn' }],
  },

  alergen: {
    judul: 'Alergen',
    keterangan: 'Jenis zat pemicu alergi',
    ikon: 'bi-exclamation-triangle',
    grup: 'Master',
    idField: 'id_alergen',
    idLabel: 'Kode Alergen',
    prefix: 'A', digit: 2,
    labelField: 'nama_alergen',
    cari: ['nama_alergen', 'kategori'],
    kolom: ['nama_alergen', 'kategori', 'gejala_umum'],
    fields: [
      { name: 'nama_alergen', label: 'Nama Alergen', type: 'text', required: true, max: 50, unik: true },
      { name: 'kategori', label: 'Kategori', type: 'text', required: true, max: 30 },
      { name: 'gejala_umum', label: 'Gejala Umum', type: 'textarea', max: 200 },
    ],
    dirujuk: [
      { kol: 'siswa', field: 'alergi.id_alergen' },
      { kol: 'bahan', field: 'alergen.id_alergen' },
    ],
  },

  bahan: {
    judul: 'Bahan',
    keterangan: 'Bahan makanan beserta kandungan alergennya',
    ikon: 'bi-basket',
    grup: 'Master',
    idField: 'id_bahan',
    idLabel: 'Kode Bahan',
    prefix: 'B', digit: 2,
    labelField: 'nama_bahan',
    cari: ['nama_bahan', 'kategori_bahan'],
    kolom: ['nama_bahan', 'kategori_bahan', 'satuan', 'alergen'],
    fields: [
      { name: 'nama_bahan', label: 'Nama Bahan', type: 'text', required: true, max: 100, unik: true },
      { name: 'kategori_bahan', label: 'Kategori', type: 'select', required: true,
        options: ['Pokok', 'Protein Hewani', 'Protein Nabati', 'Sayuran', 'Buah', 'Minuman', 'Bumbu dan Minyak'] },
      { name: 'satuan', label: 'Satuan', type: 'select', required: true, options: ['kg', 'gram', 'liter', 'butir', 'buah', 'kotak', 'ikat'] },
      {
        name: 'alergen', label: 'Kandungan Alergen', type: 'rows', satuan: 'alergen', unikSub: 'id_alergen',
        sub: [
          { name: 'id_alergen', label: 'Alergen', type: 'ref', ref: 'alergen', required: true },
          { name: 'kadar', label: 'Kadar', type: 'select', options: ['Utama', 'Jejak'], required: true },
          { name: 'keterangan', label: 'Keterangan', type: 'text', max: 200 },
        ],
      },
    ],
    dirujuk: [
      { kol: 'menu', field: 'resep.id_bahan' },
      { kol: 'pembelian', field: 'detail.id_bahan' },
      { kol: 'supplier', field: 'katalog.id_bahan' },
      { kol: 'stok_bahan', field: 'id_bahan' },
    ],
  },

  supplier: {
    judul: 'Supplier',
    keterangan: 'Pemasok bahan beserta harga penawarannya',
    ikon: 'bi-shop',
    grup: 'Master',
    idField: 'id_supplier',
    idLabel: 'Kode Supplier',
    prefix: 'SP', digit: 2,
    labelField: 'nama_supplier',
    cari: ['nama_supplier', 'alamat_supplier'],
    kolom: ['nama_supplier', 'kontak_supplier', 'alamat_supplier', 'katalog'],
    fields: [
      { name: 'nama_supplier', label: 'Nama Supplier', type: 'text', required: true, max: 100 },
      { name: 'kontak_supplier', label: 'Kontak', type: 'text', required: true, ...TELP },
      { name: 'alamat_supplier', label: 'Alamat', type: 'textarea', required: true, max: 200 },
      {
        name: 'katalog', label: 'Katalog Bahan', type: 'rows', satuan: 'bahan', unikSub: 'id_bahan',
        sub: [
          { name: 'id_bahan', label: 'Bahan', type: 'ref', ref: 'bahan', required: true },
          { name: 'harga_satuan', label: 'Harga Satuan (Rp)', type: 'number', min: 0, required: true },
        ],
      },
    ],
    dirujuk: [{ kol: 'pembelian', field: 'id_supplier' }],
  },

  menu: {
    judul: 'Menu',
    keterangan: 'Menu makanan beserta resep (takaran bahan per porsi)',
    ikon: 'bi-egg-fried',
    grup: 'Master',
    idField: 'id_menu',
    idLabel: 'Kode Menu',
    prefix: 'M', digit: 2,
    labelField: 'nama_menu',
    cari: ['nama_menu', 'kategori_menu'],
    kolom: ['nama_menu', 'kategori_menu', 'total_kalori', 'status_aktif', 'resep'],
    fields: [
      { name: 'nama_menu', label: 'Nama Menu', type: 'text', required: true, max: 100 },
      { name: 'kategori_menu', label: 'Kategori', type: 'select', required: true, options: ['Makanan Utama', 'Makanan Selingan'] },
      { name: 'total_kalori', label: 'Total Kalori (kkal)', type: 'number', int: true, min: 0, max: 2000, required: true },
      { name: 'protein_g', label: 'Protein (g)', type: 'number', min: 0, required: true },
      { name: 'karbohidrat_g', label: 'Karbohidrat (g)', type: 'number', min: 0, required: true },
      { name: 'lemak_g', label: 'Lemak (g)', type: 'number', min: 0, required: true },
      { name: 'status_aktif', label: 'Menu aktif', type: 'bool' },
      {
        name: 'resep', label: 'Resep (bahan per porsi)', type: 'rows', satuan: 'bahan', minRows: 1, unikSub: 'id_bahan',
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
    keterangan: 'Pembelian bahan ke supplier beserta rinciannya',
    ikon: 'bi-cart3',
    grup: 'Transaksi',
    idField: 'id_pembelian',
    idLabel: 'No. Pembelian',
    prefix: 'PB', digit: 2,
    labelField: null,
    cari: ['status_pembelian'],
    kolom: ['tanggal_pembelian', 'id_dapur', 'id_supplier', 'status_pembelian', 'detail', '$total'],
    hitung: {
      $total: { label: 'Total (Rp)', fn: (d) => (d.detail || []).reduce((s, r) => s + r.jumlah_dibeli * r.harga_satuan, 0), rupiah: true },
    },
    fields: [
      { name: 'id_dapur', label: 'Dapur Pemesan', type: 'ref', ref: 'dapur', required: true },
      { name: 'id_supplier', label: 'Supplier', type: 'ref', ref: 'supplier', required: true },
      { name: 'id_petugas', label: 'Dibuat oleh', type: 'ref', ref: 'petugas', required: true },
      { name: 'tanggal_pembelian', label: 'Tanggal Pembelian', type: 'date', required: true },
      { name: 'tanggal_diterima', label: 'Tanggal Diterima', type: 'date' },
      { name: 'status_pembelian', label: 'Status', type: 'select', required: true, options: ['Dipesan', 'Diterima', 'Batal'] },
      {
        name: 'detail', label: 'Rincian Bahan', type: 'rows', satuan: 'bahan', minRows: 1, unikSub: 'id_bahan',
        sub: [
          { name: 'id_bahan', label: 'Bahan', type: 'ref', ref: 'bahan', required: true },
          { name: 'jumlah_dibeli', label: 'Jumlah', type: 'number', min: 0.01, required: true },
          { name: 'harga_satuan', label: 'Harga Satuan (Rp)', type: 'number', min: 0, required: true },
        ],
      },
    ],
    validasi: async (doc, db) => {
      const e = [];
      if (doc.tanggal_diterima && doc.tanggal_diterima < doc.tanggal_pembelian) e.push('Tanggal diterima tidak boleh sebelum tanggal pembelian.');
      if (doc.status_pembelian === 'Diterima' && !doc.tanggal_diterima) e.push('Status "Diterima" harus disertai tanggal diterima.');
      const pt = await db.collection('petugas').findOne({ _id: doc.id_petugas });
      if (pt && pt.id_dapur !== doc.id_dapur) e.push(`Petugas ${pt.nama_petugas} bukan petugas dapur ${doc.id_dapur}.`);
      return e;
    },
    dirujuk: [],
  },

  produksi: {
    judul: 'Produksi',
    keterangan: 'Kegiatan memasak satu menu di satu dapur',
    ikon: 'bi-fire',
    grup: 'Transaksi',
    idField: 'id_produksi',
    idLabel: 'No. Produksi',
    prefix: 'PR', digit: 2,
    labelField: null,
    labelFn: (d) => `${d._id} | ${d.tanggal_produksi ? d.tanggal_produksi.toISOString().slice(0, 10) : ''} | ${d.jumlah_porsi} porsi`,
    cari: ['status_produksi'],
    kolom: ['tanggal_produksi', 'id_dapur', 'id_menu', 'jumlah_porsi', 'status_produksi'],
    fields: [
      { name: 'id_dapur', label: 'Dapur', type: 'ref', ref: 'dapur', required: true },
      { name: 'id_menu', label: 'Menu', type: 'ref', ref: 'menu', required: true },
      { name: 'id_petugas', label: 'Penanggung Jawab', type: 'ref', ref: 'petugas', required: true },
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
      const pt = await db.collection('petugas').findOne({ _id: doc.id_petugas });
      if (pt && pt.id_dapur !== doc.id_dapur) e.push(`Petugas ${pt.nama_petugas} bukan petugas dapur ${doc.id_dapur}.`);
      return e;
    },
    dirujuk: [{ kol: 'distribusi', field: 'id_produksi' }],
  },

  distribusi: {
    judul: 'Distribusi',
    keterangan: 'Pengiriman ke sekolah, penerimaan siswa, dan evaluasi menu',
    ikon: 'bi-send',
    grup: 'Transaksi',
    idField: 'id_distribusi',
    idLabel: 'No. Distribusi',
    prefix: 'DS', digit: 2,
    labelField: null,
    cari: ['status_distribusi'],
    kolom: ['tanggal_distribusi', 'id_produksi', 'npsn', 'jumlah_dikirim', 'jumlah_diterima', 'status_distribusi'],
    fields: [
      { name: 'id_produksi', label: 'Dari Produksi', type: 'ref', ref: 'produksi', required: true },
      { name: 'npsn', label: 'Sekolah Tujuan', type: 'ref', ref: 'sekolah', required: true },
      { name: 'id_kendaraan', label: 'Kendaraan', type: 'ref', ref: 'kendaraan' },
      { name: 'id_pengemudi', label: 'Pengemudi', type: 'ref', ref: 'petugas' },
      { name: 'tanggal_distribusi', label: 'Tanggal Distribusi', type: 'date', required: true },
      { name: 'jam_kirim', label: 'Jam Kirim', type: 'text', ...JAM },
      { name: 'jam_terima', label: 'Jam Terima', type: 'text', ...JAM },
      { name: 'jumlah_dikirim', label: 'Jumlah Dikirim (porsi)', type: 'number', int: true, min: 1, required: true },
      { name: 'jumlah_diterima', label: 'Jumlah Diterima (porsi)', type: 'number', int: true, min: 0 },
      { name: 'status_distribusi', label: 'Status', type: 'select', required: true, options: ['Disiapkan', 'Dikirim', 'Diterima', 'Sebagian', 'Gagal'] },
      {
        name: 'penerimaan', label: 'Penerimaan Siswa', type: 'rows', satuan: 'siswa', unikSub: 'nisn',
        sub: [
          { name: 'nisn', label: 'Siswa', type: 'ref', ref: 'siswa', required: true },
          { name: 'status_penerimaan', label: 'Status', type: 'select', options: ['Diterima', 'Tidak Hadir', 'Ditolak'], required: true },
          { name: 'keterangan', label: 'Keterangan', type: 'text', max: 200 },
        ],
      },
      {
        name: 'evaluasi', label: 'Evaluasi Menu', type: 'rows', satuan: 'evaluasi',
        sub: [
          { name: 'nama_penilai', label: 'Penilai', type: 'text', required: true, max: 100 },
          { name: 'rating_rasa', label: 'Rating (1-5)', type: 'number', int: true, min: 1, max: 5, required: true },
          { name: 'porsi_sisa', label: 'Porsi Sisa', type: 'number', int: true, min: 0 },
          { name: 'catatan', label: 'Catatan', type: 'text', max: 200 },
          { name: 'tanggal', label: 'Tanggal', type: 'date', required: true },
        ],
      },
    ],
    validasi: async (doc, db, idLama) => {
      const e = [];
      if (doc.jumlah_diterima != null && doc.jumlah_diterima > doc.jumlah_dikirim) e.push('Jumlah diterima tidak boleh melebihi jumlah dikirim.');
      if (['Diterima', 'Sebagian'].includes(doc.status_distribusi) && doc.jumlah_diterima == null) e.push(`Status "${doc.status_distribusi}" harus disertai jumlah diterima.`);
      if (doc.jam_kirim && doc.jam_terima && doc.jam_terima < doc.jam_kirim) e.push('Jam terima tidak boleh lebih awal dari jam kirim.');
      const prod = await db.collection('produksi').findOne({ _id: doc.id_produksi });
      if (prod) {
        if (doc.tanggal_distribusi < prod.tanggal_produksi) e.push('Tanggal distribusi tidak boleh sebelum tanggal produksi.');
        const sek = await db.collection('sekolah').findOne({ _id: doc.npsn });
        if (sek && sek.id_dapur !== prod.id_dapur) e.push(`Sekolah ${sek.nama_sekolah} tidak dilayani oleh dapur produksi ini (${prod.id_dapur}).`);
        if (doc.id_kendaraan) {
          const k = await db.collection('kendaraan').findOne({ _id: doc.id_kendaraan });
          if (k && k.id_dapur !== prod.id_dapur) e.push(`Kendaraan ${k.plat_nomor} bukan milik dapur ${prod.id_dapur}.`);
        }
        if (doc.id_pengemudi) {
          const p = await db.collection('petugas').findOne({ _id: doc.id_pengemudi });
          if (p && (p.id_dapur !== prod.id_dapur || p.jabatan !== 'Pengemudi')) e.push(`${p.nama_petugas} bukan pengemudi dari dapur ${prod.id_dapur}.`);
        }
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
      // siswa penerima harus terdaftar di sekolah tujuan
      const nisn = (doc.penerimaan || []).map((r) => r.nisn);
      if (nisn.length) {
        const salah = await db.collection('siswa').find({ _id: { $in: nisn }, npsn: { $ne: doc.npsn } }).toArray();
        salah.forEach((s) => e.push(`Siswa ${s.nama_siswa} tidak terdaftar di sekolah tujuan.`));
      }
      return e;
    },
    dirujuk: [],
  },

  stok_bahan: {
    judul: 'Stok Bahan',
    keterangan: 'Stok bahan per dapur beserta riwayat mutasinya',
    ikon: 'bi-box-seam',
    grup: 'Transaksi',
    idField: 'id_stok',
    idLabel: 'Kode Stok',
    prefix: 'SB', digit: 2,
    labelField: null,
    labelFn: (d) => `${d._id} | ${d.id_dapur} - ${d.id_bahan}`,
    cari: ['id_dapur', 'id_bahan'],
    kolom: ['id_dapur', 'id_bahan', '$stok', 'stok_minimum', 'mutasi'],
    hitung: {
      $stok: { label: 'Stok Tersedia', fn: (d) => d.stok_tersedia },
    },
    fields: [
      { name: 'id_dapur', label: 'Dapur', type: 'ref', ref: 'dapur', required: true },
      { name: 'id_bahan', label: 'Bahan', type: 'ref', ref: 'bahan', required: true },
      { name: 'stok_minimum', label: 'Stok Minimum', type: 'number', min: 0, required: true },
      {
        name: 'mutasi', label: 'Mutasi Stok', type: 'rows', satuan: 'mutasi', minRows: 1,
        sub: [
          { name: 'jenis', label: 'Jenis', type: 'select', options: ['masuk', 'keluar', 'koreksi'], required: true },
          { name: 'jumlah', label: 'Jumlah', type: 'number', min: 0.01, required: true },
          { name: 'waktu', label: 'Waktu', type: 'datetime', required: true },
          { name: 'ref_tipe', label: 'Sumber', type: 'select', options: ['PEMBELIAN', 'PRODUKSI', 'KOREKSI'], required: true },
          { name: 'ref_id', label: 'No. Sumber', type: 'text', max: 10 },
        ],
      },
    ],
    validasi: async (doc, db, idLama) => {
      const e = [];
      const dobel = await db.collection('stok_bahan').findOne({ id_dapur: doc.id_dapur, id_bahan: doc.id_bahan, _id: { $ne: idLama } });
      if (dobel) e.push(`Stok ${doc.id_bahan} di dapur ${doc.id_dapur} sudah ada (${dobel._id}).`);
      doc.stok_tersedia = hitungStok(doc.mutasi);
      if (doc.stok_tersedia < 0) e.push(`Stok menjadi negatif (${doc.stok_tersedia}); periksa jumlah mutasi keluar.`);
      return e;
    },
    dirujuk: [],
  },
};

module.exports = KOLEKSI;
Object.defineProperty(module.exports, 'hitungStok', { value: hitungStok, enumerable: false });
