import type { Query } from "../lib/edge-database.js";

export interface UserRecord {
  id_user: number;
  email: string;
  nama: string | null;
}

const PASSWORD_HASH_ITERATIONS = 600_000;
const PASSWORD_HASH_PREFIX = "pbkdf2-sha256";

async function queryOne<T>(
  query: Query,
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function fromHex(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return null;
  return Uint8Array.from(
    value.match(/.{2}/g) || [],
    (byte) => Number.parseInt(byte, 16),
  );
}

async function derivePasswordHash(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePasswordHash(
    password,
    salt,
    PASSWORD_HASH_ITERATIONS,
  );
  return `${PASSWORD_HASH_PREFIX}$${PASSWORD_HASH_ITERATIONS}$${toHex(
    salt,
  )}$${toHex(hash)}`;
}

async function verifyPassword(password: string, stored: string) {
  const [prefix, rawIterations, rawSalt, rawHash] = stored.split("$");
  if (prefix !== PASSWORD_HASH_PREFIX) return false;

  const iterations = Number(rawIterations);
  const salt = fromHex(rawSalt || "");
  const expectedHash = fromHex(rawHash || "");
  if (
    !Number.isInteger(iterations) ||
    iterations < 100_000 ||
    iterations > 1_000_000 ||
    !salt ||
    salt.length !== 16 ||
    !expectedHash ||
    expectedHash.length !== 32
  ) {
    return false;
  }

  const actualHash = await derivePasswordHash(password, salt, iterations);
  let difference = 0;
  for (let index = 0; index < expectedHash.length; index++) {
    difference |= expectedHash[index] ^ actualHash[index];
  }
  return difference === 0;
}

export function constantTimeEqual(left: string, right: string) {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  if (leftBytes.length !== rightBytes.length) return false;
  let difference = 0;
  for (let index = 0; index < leftBytes.length; index++) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }
  return difference === 0;
}

export async function login(
  query: Query,
  email: string,
  password: string,
): Promise<UserRecord | null> {
  const data = await queryOne<{
    id_user: number;
    email: string;
    nama: string | null;
    password_hash: string;
  }>(
    query,
    "SELECT id_user, email, nama, password_hash FROM users WHERE email = $1 LIMIT 1",
    [normalizeEmail(email)],
  );

  if (!data) return null;

  const stored = String(data.password_hash);
  const isPbkdf2Hash = stored.startsWith(`${PASSWORD_HASH_PREFIX}$`);
  const valid = isPbkdf2Hash
    ? await verifyPassword(password, stored)
    : !stored.startsWith("$2") && constantTimeEqual(stored, password);

  if (!valid) return null;
  if (!isPbkdf2Hash) {
    await query("UPDATE users SET password_hash = $1 WHERE id_user = $2", [
      await hashPassword(password),
      data.id_user,
    ]);
  }
  return { id_user: data.id_user, email: data.email, nama: data.nama };
}

export async function signup(
  query: Query,
  email: string,
  password: string,
  nama?: string,
): Promise<UserRecord> {
  const passwordHash = await hashPassword(password);
  const data = await queryOne<UserRecord>(
    query,
    "INSERT INTO users (email, password_hash, nama) VALUES ($1, $2, $3) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, nama = COALESCE(EXCLUDED.nama, users.nama) RETURNING id_user, email, nama",
    [normalizeEmail(email), passwordHash, nama?.trim() || null],
  );
  if (!data) throw new Error("Gagal membuat akun pengguna");
  return data;
}

export async function resetPassword(
  query: Query,
  email: string,
  newPassword: string,
) {
  const data = await queryOne<{ id_user: number }>(
    query,
    "SELECT id_user FROM users WHERE email = $1 LIMIT 1",
    [normalizeEmail(email)],
  );
  if (!data) return false;

  const passwordHash = await hashPassword(newPassword);
  await query("UPDATE users SET password_hash = $1 WHERE id_user = $2", [
    passwordHash,
    data.id_user,
  ]);
  return true;
}
