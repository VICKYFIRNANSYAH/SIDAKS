// Penyimpanan kata sandi: scrypt (bawaan Node) dengan salt acak per akun.
// Format tersimpan: scrypt$<salt hex>$<hash hex>. Kata sandi asli tidak pernah disimpan.
const crypto = require('crypto');

function buatHash(sandi, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(sandi, salt, 32);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function cocok(sandi, tersimpan) {
  const [skema, salt, hash] = String(tersimpan || '').split('$');
  if (skema !== 'scrypt' || !salt || !hash) return false;
  const hitung = crypto.scryptSync(sandi, Buffer.from(salt, 'hex'), 32);
  const asli = Buffer.from(hash, 'hex');
  return hitung.length === asli.length && crypto.timingSafeEqual(hitung, asli);
}

module.exports = { buatHash, cocok };
