import { Hono } from "hono";
import { z } from "zod";
import { deleteCookie, setCookie } from "hono/cookie";
import { sign } from "hono/jwt";
import {
  constantTimeEqual,
  login,
  resetPassword,
  signup,
} from "../services/auth.service.js";
import {
  cookieOptions,
  isAllowedEmail,
  requireSession,
  SESSION_COOKIE,
} from "../middleware/auth.js";
import type { AppEnvironment } from "../types/app.js";

const emailSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi").max(256),
});

const signupSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(12, "Password minimal 12 karakter").max(256),
  nama: z.string().trim().min(1).optional(),
  signupSecret: z.string().min(1, "Kode pendaftaran wajib diisi"),
});

export const authRoutes = new Hono<AppEnvironment>()
  .post("/login", async (c) => {
    const parsed = emailSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.issues[0]?.message },
        400,
      );
    const secret = c.env.AUTH_TOKEN_SECRET;
    if (!secret || secret.length < 32) {
      return c.json(
        { success: false, message: "AUTH_TOKEN_SECRET harus berisi minimal 32 karakter" },
        503,
      );
    }
    if (!isAllowedEmail(c.env, parsed.data.email)) {
      return c.json(
        { success: false, message: "Email atau password salah!" },
        401,
      );
    }

    const user = await login(
      c.get("query"),
      parsed.data.email,
      parsed.data.password,
    );
    if (!user)
      return c.json(
        { success: false, message: "Email atau password salah!" },
        401,
      );

    const now = Math.floor(Date.now() / 1000);
    const token = await sign(
      {
        sub: String(user.id_user),
        email: user.email,
        nama: user.nama ?? "",
        iat: now,
        exp: now + 60 * 60 * 8,
      },
      secret,
      "HS256",
    );
    setCookie(c, SESSION_COOKIE, token, cookieOptions(c.env));
    return c.json({ success: true, user });
  })
  .post("/signup", async (c) => {
    const parsed = signupSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.issues[0]?.message },
        400,
      );
    if (!c.env.AUTH_TOKEN_SECRET || c.env.AUTH_TOKEN_SECRET.length < 32) {
      return c.json(
        {
          success: false,
          message: "AUTH_TOKEN_SECRET harus berisi minimal 32 karakter",
        },
        503,
      );
    }
    if (!c.env.AUTH_SIGNUP_SECRET || c.env.AUTH_SIGNUP_SECRET.length < 32) {
      return c.json(
        { success: false, message: "AUTH_SIGNUP_SECRET belum dikonfigurasi" },
        503,
      );
    }
    if (!constantTimeEqual(parsed.data.signupSecret, c.env.AUTH_SIGNUP_SECRET)) {
      return c.json(
        { success: false, message: "Kode pendaftaran tidak valid" },
        403,
      );
    }
    if (!isAllowedEmail(c.env, parsed.data.email))
      return c.json(
        { success: false, message: "Email ini tidak diizinkan membuat akun" },
        403,
      );

    const user = await signup(
      c.get("query"),
      parsed.data.email,
      parsed.data.password,
      parsed.data.nama,
    );
    return c.json({ success: true, user }, 201);
  })
  .get("/session", requireSession, (c) =>
    c.json({ success: true, user: c.get("session") }),
  )
  .post("/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE, cookieOptions(c.env));
    return c.json({ success: true });
  })
  .post("/reset-password", requireSession, async (c) => {
    const parsed = z
      .object({
        email: z.string().email("Format email tidak valid"),
        newPassword: z
          .string()
          .min(12, "Password minimal 12 karakter")
          .max(256),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.issues[0]?.message },
        400,
      );
    if (parsed.data.email.trim().toLowerCase() !== c.get("session").email) {
      return c.json(
        { success: false, message: "Tidak boleh mengubah password akun lain" },
        403,
      );
    }
    const updated = await resetPassword(
      c.get("query"),
      parsed.data.email,
      parsed.data.newPassword,
    );
    if (!updated)
      return c.json(
        { success: false, message: "Email tidak terdaftar di sistem!" },
        404,
      );
    return c.json({ success: true, message: "Password berhasil di-reset!" });
  });
