import { readFile } from "node:fs/promises";
import { pool, closeDatabase } from "../lib/database.js";

const migrationPath = new URL(
  "../../migrations/001_initial_aquaflow.sql",
  import.meta.url,
);

try {
  const sql = await readFile(migrationPath, "utf8");
  await pool.query(sql);
  console.log("Migrasi Neon/PostgreSQL berhasil dijalankan.");
} catch (error) {
  console.error("Migrasi gagal:", error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
