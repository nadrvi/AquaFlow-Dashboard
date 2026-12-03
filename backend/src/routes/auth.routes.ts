import { Hono } from "hono";
import { z } from "zod";
import { login, signup, resetPassword } from "../services/auth.service.js";

const emailSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const authRoutes = new Hono()
  .post("/login", async (c) => {
    const parsed = emailSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.errors[0]?.message },
        400,
      );
    const user = await login(parsed.data.email, parsed.data.password);
    if (!user)
      return c.json(
        { success: false, message: "Email atau password salah!" },
        401,
      );
    return c.json({ success: true, user });
  })
  .post("/signup", async (c) => {
    const parsed = z
      .object({
        email: z.string().email("Format email tidak valid"),
        password: z.string().min(6, "Password minimal 6 karakter"),
        nama: z.string().trim().min(1).optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.errors[0]?.message },
        400,
      );
    const user = await signup(
      parsed.data.email,
      parsed.data.password,
      parsed.data.nama,
    );
    return c.json({ success: true, user }, 201);
  })
  .post("/reset-password", async (c) => {
    const parsed = z
      .object({
        email: z.string().email("Format email tidak valid"),
        newPassword: z.string().min(6, "Password baru minimal 6 karakter"),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json(
        { success: false, message: parsed.error.errors[0]?.message },
        400,
      );
    const updated = await resetPassword(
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
