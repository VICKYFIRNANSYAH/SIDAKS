// Keterangan tiap laporan untuk halaman Laporan: pertanyaan yang dijawab, cara memakainya,
// kolom yang digambar sebagai batang, dan kalimat temuan yang dihitung dari hasil query.
const n = (v, d = 0) => Number(v || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
const jumlah = (b, k) => b.reduce((a, x) => a + Number(x[k] || 0), 0);
const maks = (b, k) => b.reduce((m, x) => (Number(x[k]) > Number(m[k]) ? x : m), b[0]);
const min_ = (b, k) => b.reduce((m, x) => (Number(x[k]) < Number(m[k]) ? x : m), b[0]);
const rp = (v) => 'Rp' + n(v);

const INFO = {
  'penerimaan-sekolah': {
    ikon: 'bi-building-check', bar: 'persen_diterima',
    pertanyaan: 'Apakah makanan yang dikirim benar-benar sampai ke siswa?',
    gunakan: 'Bandingkan porsi dikirim dengan porsi yang dikonfirmasi diterima. Sekolah dengan persentase rendah perlu dicek: bisa karena pengiriman gagal atau jumlah yang tidak sesuai.',
    temuan: (b) => {
      const t = b.filter((x) => x.dikirim > 0); if (!t.length) return [];
      const kirim = jumlah(t, 'dikirim'), terima = jumlah(t, 'diterima'); const rendah = min_(t, 'persen_diterima');
      return [`${n(terima / kirim * 100, 1)}% dari ${n(kirim)} porsi yang dikirim sudah dikonfirmasi diterima.`, `Penerimaan terendah ada di ${rendah.nama_sekolah} (${n(rendah.persen_diterima, 1)}%).`];
    },
  },
  'kinerja-dapur': {
    ikon: 'bi-fire', bar: 'pemakaian_kapasitas',
    pertanyaan: 'Seberapa penuh setiap dapur bekerja, dan berapa porsi yang belum sempat dikirim?',
    gunakan: 'Pemakaian kapasitas yang sangat tinggi berarti dapur hampir penuh; sisa porsi yang besar berarti hasil produksi belum terdistribusi.',
    temuan: (b) => {
      if (!b.length) return []; const a = maks(b, 'pemakaian_kapasitas');
      return [`${a.nama_dapur} paling padat dengan pemakaian kapasitas ${n(a.pemakaian_kapasitas, 1)}%.`, `Total ${n(jumlah(b, 'porsi'))} porsi diproduksi dan ${n(jumlah(b, 'sisa'))} porsi belum terkirim.`];
    },
  },
  'menu-terbanyak': {
    ikon: 'bi-egg-fried', bar: 'porsi',
    pertanyaan: 'Menu apa yang paling sering dimasak, dan berapa kalori yang tersalurkan?',
    gunakan: 'Dipakai ahli gizi untuk melihat variasi menu dan memastikan menu tidak monoton.',
    temuan: (b) => {
      if (!b.length) return []; const a = maks(b, 'porsi'); const total = jumlah(b, 'porsi');
      return [`${a.nama_menu} paling banyak diproduksi: ${n(a.porsi)} porsi atau ${n(a.porsi / total * 100, 1)}% dari seluruh produksi.`, `Total energi yang disalurkan sekitar ${n(jumlah(b, 'total_kalori') / 1000000, 2)} juta kkal.`];
    },
  },
  'kebutuhan-bahan': {
    ikon: 'bi-basket', bar: 'kebutuhan',
    pertanyaan: 'Berapa banyak setiap bahan yang dibutuhkan untuk seluruh produksi?',
    gunakan: 'Angka ini menjadi dasar menyusun pesanan ke supplier agar stok tidak kurang atau berlebih.',
    temuan: (b) => { if (!b.length) return []; const a = maks(b, 'kebutuhan'); return [`${b.length} jenis bahan terpakai. Kebutuhan terbesar: ${a.nama_bahan} (${n(a.kebutuhan, 1)} ${a.satuan}).`]; },
  },
  'belanja-supplier': {
    ikon: 'bi-cash-coin', bar: 'total_belanja',
    pertanyaan: 'Berapa uang yang dibelanjakan ke setiap supplier?',
    gunakan: 'Membantu akuntan melihat ketergantungan pada supplier tertentu dan membandingkan nilai belanja.',
    temuan: (b) => { if (!b.length) return []; const a = maks(b, 'total_belanja'); const t = jumlah(b, 'total_belanja'); return [`Total belanja bahan ${rp(t)}. ${a.nama_supplier} memegang ${n(a.total_belanja / t * 100, 1)}% dari nilai tersebut.`]; },
  },
  'stok-menipis': {
    ikon: 'bi-exclamation-triangle', bar: 'kekurangan',
    pertanyaan: 'Bahan apa yang harus segera dipesan?',
    gunakan: 'Daftar ini hanya berisi bahan yang stoknya sudah di bawah batas minimum. Jika kosong, semua stok masih aman.',
    temuan: (b) => (b.length ? [`${b.length} bahan perlu dipesan ulang. Paling kritis: ${maks(b, 'kekurangan').nama_bahan} di ${maks(b, 'kekurangan').nama_dapur}.`] : ['Semua stok bahan masih di atas batas minimum.']),
  },
  'evaluasi-menu': {
    ikon: 'bi-star', bar: 'persen_sisa',
    pertanyaan: 'Menu mana yang disukai siswa dan mana yang banyak tersisa?',
    gunakan: 'Rating tinggi dengan sisa rendah berarti menu disukai. Sisa tinggi menandakan menu perlu diganti atau diperbaiki rasanya.',
    temuan: (b) => { if (!b.length) return []; const a = maks(b, 'rata_rating'); const s = maks(b, 'persen_sisa'); return [`Rating tertinggi: ${a.nama_menu} (${n(a.rata_rating, 1)} dari 5).`, `Sisa makanan terbanyak: ${s.nama_menu} (${n(s.persen_sisa, 1)}% porsi).`]; },
  },
  'kinerja-pengemudi': {
    ikon: 'bi-truck', bar: 'rata_menit',
    pertanyaan: 'Berapa lama rata-rata perjalanan tiap pengemudi?',
    gunakan: 'Dipakai kepala dapur untuk membagi rute dan melihat pengiriman yang terlalu lama.',
    temuan: (b) => { if (!b.length) return []; const c = min_(b, 'rata_menit'); const l = maks(b, 'rata_menit'); return [`Perjalanan tercepat: ${c.nama_petugas} (${n(c.rata_menit)} menit). Terlama: ${l.nama_petugas} (${n(l.rata_menit)} menit).`]; },
  },
  'rekap-harian': {
    ikon: 'bi-calendar3', bar: 'dikirim',
    pertanyaan: 'Bagaimana jumlah porsi dari hari ke hari?',
    gunakan: 'Memperlihatkan tren pengiriman. Selisih antara dikirim dan diterima menunjukkan kiriman yang belum dikonfirmasi.',
    temuan: (b) => { if (!b.length) return []; const t = b[b.length - 1]; return [`Pengiriman terakhir tercatat pada ${t.tanggal}: ${n(t.dikirim)} porsi dikirim, ${n(t.diterima)} diterima.`]; },
  },
  'ringkasan-facet': {
    ikon: 'bi-pie-chart', bar: 'porsi',
    pertanyaan: 'Bagaimana pengiriman tersebar menurut status dan sekolah?',
    gunakan: 'Dua pengelompokan ditampilkan sekaligus: berapa pengiriman di setiap status dan berapa di setiap sekolah.',
    temuan: (b) => {
      const st = b.filter((x) => x.kelompok === 'Status'); const tot = jumlah(st, 'jumlah'); if (!tot) return [];
      const ok = st.find((x) => x.nama === 'Diterima');
      return [`${n(tot)} pengiriman tercatat. ${ok ? n(ok.jumlah / tot * 100, 0) + '% sudah berstatus Diterima.' : ''}`];
    },
  },
};

// Angka ikhtisar di bagian atas halaman, dihitung dari hasil laporan yang sama
function ikhtisar(hasil) {
  const ambil = (id) => (hasil.find((q) => q.id === id) || { baris: [] }).baris;
  const p = ambil('penerimaan-sekolah'), d = ambil('kinerja-dapur'), s = ambil('stok-menipis'), e = ambil('evaluasi-menu'), b = ambil('belanja-supplier');
  const kirim = jumlah(p, 'dikirim');
  const evalN = jumlah(e, 'jumlah_evaluasi');
  return [
    { label: 'Tingkat penerimaan', nilai: kirim ? n(jumlah(p, 'diterima') / kirim * 100, 1) + '%' : '-', ket: 'porsi diterima dari yang dikirim', ikon: 'bi-check2-circle' },
    { label: 'Pemakaian kapasitas', nilai: d.length ? n(jumlah(d, 'pemakaian_kapasitas') / d.length, 1) + '%' : '-', ket: 'rata-rata semua dapur', ikon: 'bi-speedometer2' },
    { label: 'Stok kritis', nilai: n(s.length), ket: 'bahan di bawah minimum', ikon: 'bi-box-seam' },
    { label: 'Rating menu', nilai: evalN ? n(e.reduce((a, x) => a + x.rata_rating * x.jumlah_evaluasi, 0) / evalN, 1) + ' / 5' : '-', ket: 'rata-rata dari evaluasi sekolah', ikon: 'bi-star' },
    { label: 'Total belanja', nilai: rp(jumlah(b, 'total_belanja')), ket: 'pembelian bahan', ikon: 'bi-cash-coin' },
  ];
}
module.exports = { INFO, ikhtisar };
