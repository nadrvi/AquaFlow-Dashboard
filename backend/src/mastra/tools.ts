import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { query } from "../lib/database.js";

const fishRowSchema = z.object({
  nama_ikan: z.string().min(1),
  spesies: z.string().optional(),
  harga: z.number().min(0),
  umur_bulan: z.number().min(0).optional(),
});

const customerRowSchema = z.object({
  nama: z.string().min(1),
  email: z.string().email().optional(),
  level_member: z.enum(["Silver", "Gold", "Platinum"]).optional(),
  poin: z.number().min(0).optional(),
});

export const getStoreSummaryTool = createTool({
  id: "get_store_summary",
  description: "Ambil ringkasan data toko AquaFlow dari PostgreSQL/Neon.",
  inputSchema: z.object({}),
  execute: async () => {
    const [ikanRes, pelangganRes, stokRes, transaksiRes, reviewRes] =
      await Promise.all([
        query(
          `select id_ikan,nama_ikan,spesies,harga,umur_bulan from ikan limit 20`,
        ),
        query(
          `select id_pelanggan,nama,email,level_member,poin from pelanggan limit 20`,
        ),
        query(`select jumlah from stok_ikan`),
        query(`select total from transaksi`),
        query(`select rating from review_pelanggan`),
      ]);

    const totalOmset = transaksiRes.reduce(
      (acc, row) => acc + Number(row.total || 0),
      0,
    );

    const totalStok = stokRes.reduce(
      (acc, row) => acc + Number(row.jumlah || 0),
      0,
    );

    const rataRataRating =
      reviewRes.length > 0
        ? (
            reviewRes.reduce((acc, row) => acc + Number(row.rating || 0), 0) /
            reviewRes.length
          ).toFixed(1)
        : "0.0";

    return {
      total_ikan: ikanRes.length,
      total_pelanggan: pelangganRes.length,
      total_stok: totalStok,
      total_omset: totalOmset,
      rata_rata_rating: rataRataRating,
      sample_ikan: ikanRes,
      sample_pelanggan: pelangganRes,
    };
  },
});

export const createFishTool = createTool({
  id: "create_fish",
  description:
    "Input satu atau banyak data ikan ke katalog ikan. Data dibuat oleh AI, backend hanya validasi dan insert.",
  inputSchema: z.object({
    rows: z.array(fishRowSchema).min(1).max(20),
  }),
  execute: async ({ rows }) => {
    const inserted = await insertRows("ikan", rows);

    return {
      success: true,
      table: "ikan",
      total_inserted: inserted.length,
      inserted,
      shouldRefresh: true,
    };
  },
});

export const createCustomersTool = createTool({
  id: "create_customers",
  description:
    "Input satu atau banyak data pelanggan. AI boleh generate nama, email, level_member, dan poin sesuai permintaan user.",
  inputSchema: z.object({
    rows: z.array(customerRowSchema).min(1).max(20),
  }),
  execute: async ({ rows }) => {
    const normalizedRows = rows.map((row, index) => ({
      nama: row.nama,
      email:
        row.email ||
        row.nama.toLowerCase().replace(/\s+/g, ".") +
          `${Date.now()}${index}@mail.com`,
      level_member: row.level_member || "Silver",
      poin: row.poin ?? 0,
    }));

    const inserted = await insertRows("pelanggan", normalizedRows);

    return {
      success: true,
      table: "pelanggan",
      total_inserted: inserted.length,
      inserted,
      shouldRefresh: true,
    };
  },
});

export const deleteFishCatalogTool = createTool({
  id: "delete_fish_catalog",
  description:
    "Hapus seluruh katalog ikan. Tool ini hanya boleh dijalankan kalau user sudah mengetik konfirmasi hapus katalog ikan.",
  inputSchema: z.object({
    confirmation: z.literal("konfirmasi hapus katalog ikan"),
  }),
  execute: async () => {
    await query("DELETE FROM stok_ikan");
    await query("DELETE FROM kualitas_air");
    await query("DELETE FROM perawatan_aquarium");
    await query("DELETE FROM riwayat_kesehatan");
    await query("DELETE FROM review_pelanggan");
    await query("DELETE FROM ikan_supplier");
    await query("DELETE FROM detail_transaksi");
    await query("DELETE FROM ikan");

    return {
      success: true,
      table: "ikan",
      deleted: "all",
      shouldRefresh: true,
    };
  },
});

function quoteIdentifier(value: string) {
  if (!/^[_a-zA-Z][_a-zA-Z0-9]*$/.test(value)) {
    throw new Error(`Nama kolom tidak valid: ${value}`);
  }
  return `"${value}"`;
}

async function insertRows(
  table: "ikan" | "pelanggan",
  rows: Record<string, unknown>[],
) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  const columns = keys.map(quoteIdentifier);
  const values: unknown[] = [];
  const tuples = rows.map((row, rowIndex) => {
    const placeholders = keys.map((key, columnIndex) => {
      values.push(row[key]);
      return `$${rowIndex * keys.length + columnIndex + 1}`;
    });
    return `(${placeholders.join(", ")})`;
  });

  return query(
    `INSERT INTO ${quoteIdentifier(table)} (${columns.join(
      ", ",
    )}) VALUES ${tuples.join(", ")} RETURNING *`,
    values,
  );
}
