-- Run once on an existing database created from the previous AngularSquad.sql.
ALTER TABLE table_barang
  ADD COLUMN kategori varchar(80) NOT NULL DEFAULT 'Umum' AFTER id;

UPDATE table_barang
SET kategori = CASE
  WHEN LOWER(nama_barang) LIKE '%mouse%' OR LOWER(nama_barang) LIKE '%keyboard%' THEN 'Elektronik'
  ELSE 'Perlengkapan Kantor'
END;

INSERT INTO table_barang (kategori, nama_barang, stok, harga)
SELECT 'Elektronik', 'Keyboard', 12, 250000.00
WHERE NOT EXISTS (SELECT 1 FROM table_barang WHERE nama_barang = 'Keyboard');

INSERT INTO table_barang (kategori, nama_barang, stok, harga)
SELECT 'Elektronik', 'Mouse', 24, 125000.00
WHERE NOT EXISTS (SELECT 1 FROM table_barang WHERE nama_barang = 'Mouse');

INSERT INTO table_barang (kategori, nama_barang, stok, harga)
SELECT 'Perlengkapan Kantor', 'Buku Catatan', 40, 18000.00
WHERE NOT EXISTS (SELECT 1 FROM table_barang WHERE nama_barang = 'Buku Catatan');

INSERT INTO table_barang (kategori, nama_barang, stok, harga)
SELECT 'Perlengkapan Kantor', 'Pulpen', 100, 5000.00
WHERE NOT EXISTS (SELECT 1 FROM table_barang WHERE nama_barang = 'Pulpen');

CREATE TABLE table_transaksi_penjualan (
  id int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  nama_pelanggan varchar(120) NOT NULL,
  tanggal date NOT NULL,
  id_barang int(10) UNSIGNED NOT NULL,
  jumlah int(10) UNSIGNED NOT NULL,
  harga_satuan decimal(12,2) NOT NULL,
  subtotal decimal(12,2) NOT NULL,
  ppn decimal(12,2) NOT NULL,
  total decimal(12,2) NOT NULL,
  PRIMARY KEY (id),
  KEY id_barang (id_barang),
  CONSTRAINT table_transaksi_penjualan_ibfk_1
    FOREIGN KEY (id_barang) REFERENCES table_barang (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO table_menu (menu_name, url_menu, parent_id, is_active)
SELECT 'Transaksi Penjualan', '/transaksi-penjualan', 0, 1
WHERE NOT EXISTS (
  SELECT 1 FROM table_menu WHERE url_menu = '/transaksi-penjualan'
);
