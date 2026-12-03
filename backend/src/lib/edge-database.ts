import { neon } from "@neondatabase/serverless";

export type Query = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<T[]>;

export function createQuery(databaseUrl: string): Query {
  const sql = neon(databaseUrl);

  return async <T = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ) => {
    const rows = await sql.query(text, params);
    return rows as T[];
  };
}
