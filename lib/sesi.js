// Sesi masuk berbasis cookie bertanda tangan (HMAC-SHA256). Isi cookie hanya id akun dan waktu kedaluwarsa;
// data akun selalu dibaca ulang dari MongoDB sehingga akun yang dinonaktifkan langsung kehilangan akses.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const NAMA_COOKIE = 'sidaks_sesi';
const DURASI_MS = 8 * 3600 * 1000;
const BERKAS_RAHASIA = path.join(__dirname, '..', '.sesi_rahasia');

// Kunci tanda tangan: dari SESSION_SECRET bila ada, kalau tidak dibuat acak sekali lalu disimpan di berkas lokal
function ambilRahasia() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  try { return fs.readFileSync(BERKAS_RAHASIA, 'utf8').trim(); } catch (e) { /* belum ada */ }
  const baru = crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(BERKAS_RAHASIA, baru, { mode: 0o600 }); } catch (e) { /* folder tidak bisa ditulis: pakai kunci sementara */ }
  return baru;
}
const RAHASIA = ambilRahasia();
const tandai = (isi) => crypto.createHmac('sha256', RAHASIA).update(isi).digest('base64url');

function buatToken(idAkun) {
  const isi = Buffer.from(JSON.stringify({ id: idAkun, exp: Date.now() + DURASI_MS })).toString('base64url');
  return `${isi}.${tandai(isi)}`;
}

function bacaToken(token) {
  const [isi, tanda] = String(token || '').split('.');
  if (!isi || !tanda) return null;
  const benar = Buffer.from(tandai(isi));
  const diberi = Buffer.from(tanda);
  if (benar.length !== diberi.length || !crypto.timingSafeEqual(benar, diberi)) return null;
  try {
    const data = JSON.parse(Buffer.from(isi, 'base64url').toString('utf8'));
    return data.exp > Date.now() && data.id ? data.id : null;
  } catch (e) { return null; }
}

function bacaCookie(req, nama) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(nama + '='));
  return m ? decodeURIComponent(m.slice(nama.length + 1)) : '';
}

const opsiCookie = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
const setSesi = (req, res, idAkun) => res.cookie(NAMA_COOKIE, buatToken(idAkun), { ...opsiCookie(req), maxAge: DURASI_MS });
const hapusSesi = (req, res) => res.clearCookie(NAMA_COOKIE, opsiCookie(req));
const idDariRequest = (req) => bacaToken(bacaCookie(req, NAMA_COOKIE));

module.exports = { setSesi, hapusSesi, idDariRequest };
