import bcrypt from "bcryptjs";
import { query, queryOne } from "../lib/database.js";

export interface UserRecord {
  id_user: number;
  email: string;
  nama: string | null;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function login(
  email: string,
  password: string,
): Promise<UserRecord | null> {
  const data = await queryOne<{
    id_user: number;
    email: string;
    nama: string | null;
    password_hash: string;
  }>(
    "SELECT id_user, email, nama, password_hash FROM users WHERE email = $1 LIMIT 1",
    [normalizeEmail(email)],
  );

  if (!data) return null;

  const stored = String(data.password_hash);
  let valid = false;

  if (stored.startsWith("$2")) {
    valid = await bcrypt.compare(password, stored);
  } else {
    valid = stored === password;
    if (valid) {
      const passwordHash = await bcrypt.hash(password, 12);
      await query("UPDATE users SET password_hash = $1 WHERE id_user = $2", [
        passwordHash,
        data.id_user,
      ]);
    }
  }

  if (!valid) return null;
  return { id_user: data.id_user, email: data.email, nama: data.nama };
}

export async function signup(
  email: string,
  password: string,
  nama?: string,
): Promise<UserRecord> {
  const passwordHash = await bcrypt.hash(password, 12);
  const data = await queryOne<UserRecord>(
    "INSERT INTO users (email, password_hash, nama) VALUES ($1, $2, $3) RETURNING id_user, email, nama",
    [normalizeEmail(email), passwordHash, nama?.trim() || null],
  );
  if (!data) throw new Error("Gagal membuat akun pengguna");
  return data;
}

export async function resetPassword(email: string, newPassword: string) {
  const data = await queryOne<{ id_user: number }>(
    "SELECT id_user FROM users WHERE email = $1 LIMIT 1",
    [normalizeEmail(email)],
  );
  if (!data) return false;

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await query("UPDATE users SET password_hash = $1 WHERE id_user = $2", [
    passwordHash,
    data.id_user,
  ]);
  return true;
}
