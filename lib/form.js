// Mengubah isi form (teks) menjadi dokumen MongoDB bertipe benar, sekaligus memvalidasi.
const KOLEKSI = require('../config/koleksi');

function kosong(v) {
  return v === undefined || v === null || String(v).trim() === '';
}

function parseSatu(f, raw, err, awalan = '') {
  const label = awalan + f.label;
  switch (f.type) {
    case 'bool':
      return raw === 'on' || raw === 'true' || raw === true;

    case 'multiref': {
      const arr = kosong(raw) ? [] : [].concat(raw).map(String);
      return [...new Set(arr)];
    }

    case 'rows':
      return parseRows(f, raw, err);

    case 'sandi': {
      const s = kosong(raw) ? '' : String(raw);
      if (!s) return undefined;
      if (f.min && s.length < f.min) err.push(`${label} minimal ${f.min} karakter.`);
      return s;
    }

    case 'number': {
      if (kosong(raw)) {
        if (f.required) err.push(`${label} wajib diisi.`);
        return undefined;
      }
      const n = Number(String(raw).replace(',', '.'));
      if (Number.isNaN(n)) { err.push(`${label} harus berupa angka.`); return undefined; }
      if (f.int && !Number.isInteger(n)) err.push(`${label} harus bilangan bulat.`);
      if (f.min !== undefined && n < f.min) err.push(`${label} minimal ${f.min}.`);
      if (f.max !== undefined && n > f.max) err.push(`${label} maksimal ${f.max}.`);
      return n;
    }

    case 'date': {
      if (kosong(raw)) {
        if (f.required) err.push(`${label} wajib diisi.`);
        return undefined;
      }
      const d = new Date(String(raw) + 'T00:00:00Z');
      if (Number.isNaN(d.getTime())) { err.push(`${label} bukan tanggal yang valid.`); return undefined; }
      return d;
    }

    case 'datetime': {
      if (kosong(raw)) {
        if (f.required) err.push(`${label} wajib diisi.`);
        return undefined;
      }
      const d = new Date(String(raw).slice(0, 16) + ':00Z');
      if (Number.isNaN(d.getTime())) { err.push(`${label} bukan waktu yang valid.`); return undefined; }
      return d;
    }

    default: { // text, textarea, select, ref
      const s = kosong(raw) ? '' : String(raw).trim();
      if (!s) {
        if (f.required) err.push(`${label} wajib diisi.`);
        return undefined;
      }
      if (f.max && s.length > f.max) err.push(`${label} maksimal ${f.max} karakter.`);
      if (f.pattern && !new RegExp(f.pattern).test(s)) err.push(`${label} tidak valid${f.polaPesan ? ' (' + f.polaPesan + ')' : ''}.`);
      if (f.type === 'select' && !f.options.includes(s)) err.push(`${label} harus salah satu dari: ${f.options.join(', ')}.`);
      return s;
    }
  }
}

function parseRows(f, raw, err) {
  let baris = [];
  if (Array.isArray(raw)) baris = raw;
  else if (raw && typeof raw === 'object') baris = Object.keys(raw).sort((a, b) => a - b).map((k) => raw[k]);
  const hasil = [];
  baris.forEach((r) => {
    if (!r || f.sub.every((s) => kosong(r[s.name]))) return; // baris kosong dilewati
    const no = hasil.length + 1;
    const obj = {};
    f.sub.forEach((s) => {
      const v = parseSatu(s, r[s.name], err, `${f.label} baris ${no}: `);
      if (v !== undefined) obj[s.name] = v;
    });
    hasil.push(obj);
  });
  if (f.minRows && hasil.length < f.minRows) err.push(`${f.label} minimal ${f.minRows} baris.`);
  if (f.unikSub) {
    const ids = hasil.map((r) => r[f.unikSub]);
    if (new Set(ids).size !== ids.length) err.push(`${f.label}: ada ${f.unikSub} yang dobel.`);
  }
  return hasil;
}

// Mengambil isi form menjadi dokumen (tanpa _id)
function parseForm(cfg, body) {
  const doc = {};
  const err = [];
  cfg.fields.filter((f) => !f.sistem).forEach((f) => {
    const v = parseSatu(f, body[f.name], err);
    if (v !== undefined) doc[f.name] = v;
  });
  return { doc, err };
}

// Kode otomatis, contoh: MN0006 setelah MN0005
async function kodeBerikut(db, kol, cfg) {
  const pola = new RegExp(`^${cfg.prefix}\\d{${cfg.digit}}$`);
  const akhir = await db.collection(kol).find({ _id: pola }).sort({ _id: -1 }).limit(1).toArray();
  const n = akhir.length ? parseInt(akhir[0]._id.slice(cfg.prefix.length), 10) + 1 : 1;
  return cfg.prefix + String(n).padStart(cfg.digit, '0');
}

// Memastikan setiap referensi benar-benar ada di koleksi tujuan
async function cekReferensi(db, cfg, doc, err) {
  const cek = async (refKol, ids, label) => {
    const unik = [...new Set(ids.filter((x) => !kosong(x)))];
    if (!unik.length) return;
    const ada = await db.collection(refKol).find({ _id: { $in: unik } }, { projection: { _id: 1 } }).toArray();
    const set = new Set(ada.map((d) => d._id));
    const hilang = unik.filter((x) => !set.has(x));
    if (hilang.length) err.push(`${label}: data ${hilang.join(', ')} tidak ditemukan di ${KOLEKSI[refKol].judul}.`);
  };
  for (const f of cfg.fields) {
    if (f.type === 'ref') await cek(f.ref, [doc[f.name]], f.label);
    if (f.type === 'multiref') await cek(f.ref, doc[f.name] || [], f.label);
    if (f.type === 'rows') {
      for (const s of f.sub.filter((x) => x.type === 'ref')) {
        await cek(s.ref, (doc[f.name] || []).map((r) => r[s.name]), `${f.label} (${s.label})`);
      }
    }
  }
}

// Field bertanda unik (misal username) tidak boleh dobel
async function cekUnik(db, kol, cfg, doc, idLama, err) {
  for (const f of cfg.fields.filter((x) => x.unik && !kosong(doc[x.name]))) {
    const re = new RegExp(`^${doc[f.name].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const dobel = await db.collection(kol).findOne({ [f.name]: re, _id: { $ne: idLama } });
    if (dobel) err.push(`${f.label} "${doc[f.name]}" sudah dipakai oleh ${dobel._id}.`);
  }
}

// Validasi lengkap: tipe data, referensi, keunikan, dan aturan khusus koleksi
async function validasi(db, kol, cfg, body, idLama) {
  const { doc, err } = parseForm(cfg, body);
  if (!err.length) {
    await cekReferensi(db, cfg, doc, err);
    await cekUnik(db, kol, cfg, doc, idLama, err);
  }
  if (!err.length && cfg.validasi) err.push(...(await cfg.validasi(doc, db, idLama)));
  return { doc, err };
}

module.exports = { validasi, kodeBerikut, kosong };
