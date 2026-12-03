import type { Context, Next } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import type { AppEnvironment } from "../types/app.js";

export const SESSION_COOKIE = "aquaflow_session";

export function isAllowedEmail(env: AppEnvironment["Bindings"], email: string) {
  const allowedEmails = env.ALLOWED_EMAILS?.split(",").map((item) =>
    item.trim().toLowerCase(),
  );
  return allowedEmails?.includes(email.trim().toLowerCase()) ?? false;
}

export function cookieOptions(env: AppEnvironment["Bindings"]) {
  return {
    httpOnly: true,
    secure: env.AUTH_COOKIE_SECURE !== "false",
    sameSite: "Strict" as const,
    path: "/",
    maxAge: 60 * 60 * 8,
  };
}

export async function requireSession(
  c: Context<AppEnvironment>,
  next: Next,
) {
  const secret = c.env.AUTH_TOKEN_SECRET;
  if (!secret || secret.length < 32) {
    return c.json(
      { success: false, message: "Autentikasi belum dikonfigurasi" },
      503,
    );
  }

  const token = getCookie(c, SESSION_COOKIE);
  if (!token) {
    return c.json({ success: false, message: "Silakan login kembali" }, 401);
  }

  try {
    const payload = await verify(token, secret, "HS256");
    const id_user = Number(payload.sub);
    const email = typeof payload.email === "string" ? payload.email : "";
    const nama = typeof payload.nama === "string" ? payload.nama : null;

    if (
      !Number.isSafeInteger(id_user) ||
      id_user < 1 ||
      !isAllowedEmail(c.env, email)
    ) {
      deleteCookie(c, SESSION_COOKIE, cookieOptions(c.env));
      return c.json({ success: false, message: "Silakan login kembali" }, 401);
    }

    c.set("session", { id_user, email, nama });
  } catch {
    deleteCookie(c, SESSION_COOKIE, cookieOptions(c.env));
    return c.json({ success: false, message: "Silakan login kembali" }, 401);
  }

  await next();
}
