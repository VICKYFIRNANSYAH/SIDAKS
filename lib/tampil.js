// Pembantu tampilan: label dokumen, peta referensi, dan format nilai.
const KOLEKSI = require('../config/koleksi');

function labelDok(kol, d) {
  const cfg = KOLEKSI[kol];
  if (cfg.labelFn) return cfg.labelFn(d);
  if (cfg.labelField) return `${d._id} - ${d[cfg.labelField]}`;
  return d._id;
}

// Koleksi lain yang dirujuk oleh sebuah konfigurasi
function koleksiRujukan(cfg) {
  const set = new Set();
  cfg.fields.forEach((f) => {
    if (f.ref) set.add(f.ref);
    (f.sub || []).forEach((s) => s.ref && set.add(s.ref));
  });
  return [...set];
}

// { dapur: { DP01: 'DP01 - Dapur Wonokromo', ... }, ... } dan daftar opsi untuk dropdown
async function muatRujukan(db, cfg) {
  const peta = {};
  const opsi = {};
  for (const kol of koleksiRujukan(cfg)) {
    const docs = await db.collection(kol).find().sort({ _id: 1 }).toArray();
    peta[kol] = {};
    opsi[kol] = docs.map((d) => {
      const label = labelDok(kol, d);
      peta[kol][d._id] = label;
      return { value: d._id, label };
    });
  }
  return { peta, opsi };
}

function tgl(v) {
  return v instanceof Date ? v.toISOString().slice(0, 10) : (v || '');
}

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });

// Nilai siap tampil di tabel/detail
function format(f, v, peta) {
  if (v === undefined || v === null || v === '') return '-';
  switch (f.type) {
    case 'date': return tgl(v);
    case 'datetime': return v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ') : String(v);
    case 'bool': return v ? 'Ya' : 'Tidak';
    case 'number': return Number(v).toLocaleString('id-ID', { maximumFractionDigits: 3 });
    case 'ref': return (peta[f.ref] && peta[f.ref][v]) || `${v} (tidak ditemukan)`;
    case 'multiref': return v.length ? v.map((x) => ((peta[f.ref] && peta[f.ref][x]) || x).replace(/^\S+ - /, '')).join(', ') : '-';
    case 'rows': return `${v.length} ${f.satuan || 'item'}`;
    default: return String(v);
  }
}

// Nilai untuk diisi kembali ke input form
function nilaiInput(f, v) {
  if (v === undefined || v === null) return '';
  if (f.type === 'date') return tgl(v);
  if (f.type === 'datetime') return v instanceof Date ? v.toISOString().slice(0, 16) : v;
  return v;
}

module.exports = { labelDok, muatRujukan, format, nilaiInput, tgl, rupiah };
