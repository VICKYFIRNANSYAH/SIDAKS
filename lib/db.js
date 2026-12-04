// Koneksi ke MongoDB memakai driver resmi "mongodb".
const { MongoClient } = require('mongodb');

const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const NAMA_DB = process.env.DB_NAME || 'db_katering_sekolah';

const client = new MongoClient(URI);
let db = null;

async function hubungkan() {
  if (!db) {
    await client.connect();
    db = client.db(NAMA_DB);
    await db.command({ ping: 1 });
    console.log(`Terhubung ke MongoDB ${URI}, database ${NAMA_DB}`);
  }
  return db;
}

function ambilDb() {
  if (!db) throw new Error('Database belum terhubung');
  return db;
}

async function tutup() {
  await client.close();
  db = null;
}

module.exports = { hubungkan, ambilDb, tutup, NAMA_DB, URI };
