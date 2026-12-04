BEGIN;

DO $$
DECLARE
  user_count INTEGER;
  has_existing_data BOOLEAN;
  workspace_column_exists BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'ikan'
      AND column_name = 'id_workspace'
  ) INTO workspace_column_exists;

  IF NOT workspace_column_exists THEN
    SELECT COUNT(*) INTO user_count FROM users;
    SELECT
      EXISTS (SELECT 1 FROM ikan)
      OR EXISTS (SELECT 1 FROM pelanggan)
      OR EXISTS (SELECT 1 FROM saluran_pemesanan)
      OR EXISTS (SELECT 1 FROM supplier)
      OR EXISTS (SELECT 1 FROM stok_ikan)
      OR EXISTS (SELECT 1 FROM kualitas_air)
      OR EXISTS (SELECT 1 FROM perawatan_aquarium)
      OR EXISTS (SELECT 1 FROM riwayat_kesehatan)
      OR EXISTS (SELECT 1 FROM transaksi)
      OR EXISTS (SELECT 1 FROM detail_transaksi)
      OR EXISTS (SELECT 1 FROM pembayaran)
      OR EXISTS (SELECT 1 FROM review_pelanggan)
      OR EXISTS (SELECT 1 FROM ikan_supplier)
    INTO has_existing_data;

    IF has_existing_data AND user_count = 0 THEN
      RAISE EXCEPTION 'Workspace migration stopped: existing data has no user to own it.';
    END IF;
    IF has_existing_data AND user_count > 1 THEN
      RAISE EXCEPTION 'Workspace migration stopped: multiple users and existing data require an explicit legacy-data owner.';
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS workspaces (
  id_workspace SERIAL PRIMARY KEY,
  owner_user_id INTEGER NOT NULL UNIQUE REFERENCES users(id_user) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO workspaces (owner_user_id)
SELECT id_user FROM users
ON CONFLICT (owner_user_id) DO NOTHING;

DO $$
DECLARE
  table_name TEXT;
  constraint_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'ikan',
    'pelanggan',
    'saluran_pemesanan',
    'supplier',
    'stok_ikan',
    'kualitas_air',
    'perawatan_aquarium',
    'riwayat_kesehatan',
    'transaksi',
    'detail_transaksi',
    'pembayaran',
    'review_pelanggan',
    'ikan_supplier'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS id_workspace INTEGER', table_name);
    EXECUTE format(
      'UPDATE %I SET id_workspace = (SELECT id_workspace FROM workspaces ORDER BY owner_user_id LIMIT 1) WHERE id_workspace IS NULL',
      table_name
    );
    EXECUTE format('ALTER TABLE %I ALTER COLUMN id_workspace SET NOT NULL', table_name);

    constraint_name := table_name || '_id_workspace_fkey';
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = to_regclass(table_name)
        AND conname = constraint_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (id_workspace) REFERENCES workspaces (id_workspace) ON DELETE CASCADE',
        table_name,
        constraint_name
      );
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  relation RECORD;
  constraint_name TEXT;
BEGIN
  FOR relation IN
    SELECT * FROM (VALUES
      ('ikan', 'id_ikan'),
      ('pelanggan', 'id_pelanggan'),
      ('saluran_pemesanan', 'id_saluran'),
      ('supplier', 'id_supplier'),
      ('stok_ikan', 'id_stok'),
      ('kualitas_air', 'id_kualitas'),
      ('perawatan_aquarium', 'id_perawatan'),
      ('riwayat_kesehatan', 'id_riwayat'),
      ('transaksi', 'id_transaksi'),
      ('detail_transaksi', 'id_detail'),
      ('pembayaran', 'id_pembayaran'),
      ('review_pelanggan', 'id_review'),
      ('ikan_supplier', 'id')
    ) AS primary_keys(table_name, primary_key)
  LOOP
    constraint_name := relation.table_name || '_workspace_' || relation.primary_key || '_key';
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = to_regclass(relation.table_name)
        AND conname = constraint_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I UNIQUE (id_workspace, %I)',
        relation.table_name,
        constraint_name,
        relation.primary_key
      );
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  relation RECORD;
  old_constraint TEXT;
BEGIN
  FOR relation IN
    SELECT * FROM (VALUES
      ('supplier', 'id_saluran', 'saluran_pemesanan', 'id_saluran', '', 'supplier_workspace_saluran_fkey'),
      ('stok_ikan', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'stok_ikan_workspace_ikan_fkey'),
      ('kualitas_air', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'kualitas_air_workspace_ikan_fkey'),
      ('perawatan_aquarium', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'perawatan_aquarium_workspace_ikan_fkey'),
      ('riwayat_kesehatan', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'riwayat_kesehatan_workspace_ikan_fkey'),
      ('transaksi', 'id_pelanggan', 'pelanggan', 'id_pelanggan', '', 'transaksi_workspace_pelanggan_fkey'),
      ('transaksi', 'id_saluran', 'saluran_pemesanan', 'id_saluran', '', 'transaksi_workspace_saluran_fkey'),
      ('detail_transaksi', 'id_transaksi', 'transaksi', 'id_transaksi', ' ON DELETE CASCADE', 'detail_transaksi_workspace_transaksi_fkey'),
      ('detail_transaksi', 'id_ikan', 'ikan', 'id_ikan', '', 'detail_transaksi_workspace_ikan_fkey'),
      ('pembayaran', 'id_transaksi', 'transaksi', 'id_transaksi', ' ON DELETE CASCADE', 'pembayaran_workspace_transaksi_fkey'),
      ('review_pelanggan', 'id_pelanggan', 'pelanggan', 'id_pelanggan', '', 'review_pelanggan_workspace_pelanggan_fkey'),
      ('review_pelanggan', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'review_pelanggan_workspace_ikan_fkey'),
      ('review_pelanggan', 'id_transaksi', 'transaksi', 'id_transaksi', '', 'review_pelanggan_workspace_transaksi_fkey'),
      ('ikan_supplier', 'id_ikan', 'ikan', 'id_ikan', ' ON DELETE CASCADE', 'ikan_supplier_workspace_ikan_fkey'),
      ('ikan_supplier', 'id_supplier', 'supplier', 'id_supplier', ' ON DELETE CASCADE', 'ikan_supplier_workspace_supplier_fkey')
    ) AS foreign_keys(source_table, source_column, target_table, target_column, on_delete, constraint_name)
  LOOP
    old_constraint := relation.source_table || '_' || relation.source_column || '_fkey';
    EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', relation.source_table, old_constraint);

    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = to_regclass(relation.source_table)
        AND conname = relation.constraint_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (id_workspace, %I) REFERENCES %I (id_workspace, %I)%s',
        relation.source_table,
        relation.constraint_name,
        relation.source_column,
        relation.target_table,
        relation.target_column,
        relation.on_delete
      );
    END IF;
  END LOOP;
END $$;

COMMIT;
