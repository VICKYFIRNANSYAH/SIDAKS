// Menguji view, bukti index dengan explain(), dan pemeriksa referensi yatim (pengganti foreign key).
// Jalankan setelah npm run seed:  node seed/uji_view_explain.js
const KOLEKSI = require('../config/koleksi');
const { hubungkan, tutup } = require('../lib/db');

const judul = (t) => console.log('\n=== ' + t + ' ===');

// Menelusuri winningPlan sampai ketemu IXSCAN / COLLSCAN
function tahapan(plan) {
  let p = plan.queryPlanner.winningPlan;
  const hasil = [];
  while (p) {
    hasil.push(p.stage + (p.indexName ? `(${p.indexName})` : ''));
    p = p.inputStage || (p.inputStages && p.inputStages[0]);
  }
  return hasil.join(' -> ');
}

(async () => {
  const db = await hubungkan();

  judul('V1. v_distribusi_lengkap: pengiriman ke SDN Sukamaju 01');
  console.table(await db.collection('v_distribusi_lengkap')
    .find({ nama_sekolah: 'SDN Sukamaju 01' }, { projection: { _id: 1, nama_sekolah: 1, nama_menu: 1, plat_nomor: 1, pengemudi: 1, status_distribusi: 1 } })
    .toArray());

  judul('V2. v_stok_menipis: bahan di bawah stok minimum');
  console.table(await db.collection('v_stok_menipis').find({}, { projection: { _id: 0, nama_dapur: 1, nama_bahan: 1, stok_tersedia: 1, stok_minimum: 1, kekurangan: 1 } }).toArray());

  judul('V3. v_akun_pemilik: akun beserta pemilik (tanpa hash kata sandi)');
  console.table(await db.collection('v_akun_pemilik').find({ status_aktif: true }, { projection: { _id: 0, username: 1, peran: 1, pemilik: 1 } }).sort({ peran: 1, username: 1 }).toArray());

  judul('V4. View bersifat hanya-baca: insert ke view ditolak');
  try {
    await db.collection('v_stok_menipis').insertOne({ x: 1 });
    console.log('TIDAK SEHARUSNYA SAMPAI SINI');
  } catch (e) {
    console.log('Ditolak: ' + e.message.slice(0, 90));
  }

  judul('E1. explain(): cari distribusi berdasarkan npsn memakai index npsn_1_tanggal_distribusi_-1');
  let e = await db.collection('distribusi').find({ npsn: '69900001' }).explain('executionStats');
  console.log(`rencana: ${tahapan(e)} | dokumen diperiksa: ${e.executionStats.totalDocsExamined} | dikembalikan: ${e.executionStats.nReturned}`);

  judul('E2. explain(): cari berdasarkan status_distribusi (tanpa index) = COLLSCAN');
  e = await db.collection('distribusi').find({ status_distribusi: 'Diterima' }).explain('executionStats');
  console.log(`rencana: ${tahapan(e)} | dokumen diperiksa: ${e.executionStats.totalDocsExamined} | dikembalikan: ${e.executionStats.nReturned}`);

  judul('E3. Setelah createIndex({ status_distribusi: 1 }): memakai IXSCAN');
  await db.collection('distribusi').createIndex({ status_distribusi: 1 }, { name: 'idx_status_uji' });
  e = await db.collection('distribusi').find({ status_distribusi: 'Diterima' }).explain('executionStats');
  console.log(`rencana: ${tahapan(e)} | dokumen diperiksa: ${e.executionStats.totalDocsExamined} | dikembalikan: ${e.executionStats.nReturned}`);
  await db.collection('distribusi').dropIndex('idx_status_uji');
  console.log('(index uji dihapus kembali)');

  judul('R1. cekReferensi(): mencari referensi yatim di seluruh koleksi');
  let yatim = 0;
  let diperiksa = 0;
  for (const [kol, cfg] of Object.entries(KOLEKSI)) {
    for (const f of cfg.fields) {
      const cek = async (ref, jalur, sub) => {
        const nilai = await db.collection(kol).aggregate(
          sub
            ? [{ $unwind: '$' + f.name }, { $group: { _id: '$' + jalur } }]
            : [{ $match: { [f.name]: { $exists: true } } }, { $group: { _id: '$' + f.name } }]
        ).toArray();
        const ids = nilai.map((x) => x._id).filter(Boolean);
        const ada = new Set((await db.collection(ref).find({ _id: { $in: ids } }, { projection: { _id: 1 } }).toArray()).map((d) => d._id));
        const hilang = ids.filter((i) => !ada.has(i));
        diperiksa += 1;
        if (hilang.length) { yatim += hilang.length; console.log(`  YATIM ${kol}.${jalur} -> ${ref}: ${hilang.join(', ')}`); }
      };
      if (f.type === 'ref') await cek(f.ref, f.name, false);
      if (f.type === 'rows') for (const s of f.sub.filter((x) => x.type === 'ref')) await cek(s.ref, `${f.name}.${s.name}`, true);
    }
  }
  console.log(yatim === 0 ? `cekReferensi: semua ${diperiksa} referensi valid.` : `cekReferensi: ${yatim} referensi yatim.`);

  await tutup();
})().catch(async (e) => { console.error(e); await tutup(); process.exit(1); });
