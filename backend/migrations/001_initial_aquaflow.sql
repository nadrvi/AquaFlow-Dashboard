CREATE TABLE IF NOT EXISTS users (
  id_user SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nama TEXT
);

CREATE TABLE IF NOT EXISTS ikan (
  id_ikan SERIAL PRIMARY KEY,
  nama_ikan TEXT NOT NULL,
  spesies TEXT,
  harga NUMERIC(12,2) NOT NULL DEFAULT 0,
  umur_bulan INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pelanggan (
  id_pelanggan SERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  email TEXT,
  level_member TEXT NOT NULL DEFAULT 'Silver' CHECK (level_member IN ('Silver','Gold','Platinum')),
  poin INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS saluran_pemesanan (
  id_saluran SERIAL PRIMARY KEY,
  nama_saluran TEXT NOT NULL,
  deskripsi TEXT
);

CREATE TABLE IF NOT EXISTS supplier (
  id_supplier SERIAL PRIMARY KEY,
  nama_supplier TEXT NOT NULL,
  rating NUMERIC(3,2),
  id_saluran INTEGER REFERENCES saluran_pemesanan(id_saluran)
);

CREATE TABLE IF NOT EXISTS stok_ikan (
  id_stok SERIAL PRIMARY KEY,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  jumlah INTEGER NOT NULL DEFAULT 0,
  last_update TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kualitas_air (
  id_kualitas SERIAL PRIMARY KEY,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  ph NUMERIC(5,2),
  suhu NUMERIC(5,2),
  oksigen NUMERIC(5,2),
  tanggal_cek DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS perawatan_aquarium (
  id_perawatan SERIAL PRIMARY KEY,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  jenis_perawatan TEXT,
  keterangan TEXT,
  tanggal DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS riwayat_kesehatan (
  id_riwayat SERIAL PRIMARY KEY,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  kondisi TEXT,
  tindakan TEXT,
  tanggal DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS transaksi (
  id_transaksi SERIAL PRIMARY KEY,
  id_pelanggan INTEGER NOT NULL REFERENCES pelanggan(id_pelanggan),
  tanggal DATE DEFAULT CURRENT_DATE,
  total NUMERIC(14,2) NOT NULL DEFAULT 0,
  id_saluran INTEGER REFERENCES saluran_pemesanan(id_saluran)
);

CREATE TABLE IF NOT EXISTS detail_transaksi (
  id_detail SERIAL PRIMARY KEY,
  id_transaksi INTEGER NOT NULL REFERENCES transaksi(id_transaksi) ON DELETE CASCADE,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan),
  jumlah INTEGER NOT NULL DEFAULT 1,
  harga_saat_itu NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pembayaran (
  id_pembayaran SERIAL PRIMARY KEY,
  id_transaksi INTEGER NOT NULL REFERENCES transaksi(id_transaksi) ON DELETE CASCADE,
  metode TEXT,
  status TEXT,
  tanggal_bayar DATE DEFAULT CURRENT_DATE,
  bukti_pembayaran TEXT
);

CREATE TABLE IF NOT EXISTS review_pelanggan (
  id_review SERIAL PRIMARY KEY,
  id_pelanggan INTEGER REFERENCES pelanggan(id_pelanggan),
  id_ikan INTEGER REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  komentar TEXT,
  id_transaksi INTEGER REFERENCES transaksi(id_transaksi)
);

CREATE TABLE IF NOT EXISTS ikan_supplier (
  id SERIAL PRIMARY KEY,
  id_ikan INTEGER NOT NULL REFERENCES ikan(id_ikan) ON DELETE CASCADE,
  id_supplier INTEGER NOT NULL REFERENCES supplier(id_supplier) ON DELETE CASCADE,
  tanggal_supply DATE DEFAULT CURRENT_DATE,
  UNIQUE (id_ikan, id_supplier)
);
