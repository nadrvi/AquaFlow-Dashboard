import { readFile } from "node:fs/promises";
import { pool, closeDatabase } from "../lib/database.js";

const migrationFiles = [
  "001_initial_aquaflow.sql",
  "002_workspace_isolation.sql",
];

try {
  for (const migrationFile of migrationFiles) {
    const migrationPath = new URL(
      `../../migrations/${migrationFile}`,
      import.meta.url,
    );
    const sql = await readFile(migrationPath, "utf8");
    await pool.query(sql);
    console.log(`Migrasi ${migrationFile} berhasil dijalankan.`);
  }
} catch (error) {
  console.error("Migrasi gagal:", error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
