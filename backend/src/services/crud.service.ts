import { TABLE_CONFIG, type TableName } from "../lib/tables.js";
import type { Query } from "../lib/edge-database.js";

function quoteIdentifier(value: string) {
  if (!/^[_a-zA-Z][_a-zA-Z0-9]*$/.test(value)) {
    throw new Error(`Nama kolom tidak valid: ${value}`);
  }
  return `"${value}"`;
}

export async function listRows(query: Query, table: TableName) {
  const primaryKey = TABLE_CONFIG[table];
  return query(
    `SELECT * FROM ${quoteIdentifier(table)} ORDER BY ${quoteIdentifier(primaryKey)} DESC`,
  );
}

export async function createRow(
  query: Query,
  table: TableName,
  body: Record<string, unknown>,
) {
  const entries = Object.entries(body).filter(
    ([, value]) => value !== undefined,
  );
  if (!entries.length) throw new Error("Tidak ada data yang dapat disimpan");

  const columns = entries.map(([key]) => quoteIdentifier(key));
  const values = entries.map(([, value]) => value);
  const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");

  return query(
    `INSERT INTO ${quoteIdentifier(table)} (${columns.join(
      ", ",
    )}) VALUES (${placeholders}) RETURNING *`,
    values,
  );
}

export async function updateRow(
  query: Query,
  table: TableName,
  id: string,
  body: Record<string, unknown>,
) {
  const entries = Object.entries(body).filter(
    ([, value]) => value !== undefined,
  );
  if (!entries.length) throw new Error("Tidak ada data yang dapat diperbarui");

  const primaryKey = TABLE_CONFIG[table];
  const assignments = entries.map(
    ([key], index) => `${quoteIdentifier(key)} = $${index + 1}`,
  );
  const values = entries.map(([, value]) => value);

  return query(
    `UPDATE ${quoteIdentifier(table)} SET ${assignments.join(
      ", ",
    )} WHERE ${quoteIdentifier(primaryKey)} = $${values.length + 1} RETURNING *`,
    [...values, id],
  );
}

export async function deleteRow(query: Query, table: TableName, id: string) {
  const primaryKey = TABLE_CONFIG[table];
  await query(
    `DELETE FROM ${quoteIdentifier(table)} WHERE ${quoteIdentifier(primaryKey)} = $1`,
    [id],
  );
}
