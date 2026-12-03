import { Hono } from "hono";
import { env } from "hono/adapter";
import { cors } from "hono/cors";
import { createQuery } from "./lib/edge-database.js";
import { requireSession } from "./middleware/auth.js";
import { authRoutes } from "./routes/auth.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";
import { crudRoutes } from "./routes/crud.routes.js";
import { aiRoutes } from "./routes/ai.routes.js";
import type { AppEnvironment, RuntimeBindings } from "./types/app.js";

export const app = new Hono<AppEnvironment>();

app.use("*", async (c, next) => {
  c.env = env<RuntimeBindings & Record<string, unknown>>(c);
  await next();
});

app.use(
  "*",
  (c, next) =>
    cors({
      origin:
        c.env.CORS_ORIGINS?.split(",")
          .map((item) => item.trim())
          .filter(Boolean) ?? [],
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    })(c, next),
);

app.use("/api/*", async (c, next) => {
  if (c.req.path === "/api/session" || c.req.path === "/api/logout") {
    return next();
  }
  const databaseUrl = c.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return c.json(
      { success: false, message: "Database belum dikonfigurasi" },
      503,
    );
  }
  c.set("query", createQuery(databaseUrl));
  await next();
});

app.use("/api/dashboard", requireSession);
app.use("/api/dashboard/*", requireSession);
app.use("/api/crud", requireSession);
app.use("/api/crud/*", requireSession);
app.use("/api/ai-chat", requireSession);
app.use("/api/ai-chat/*", requireSession);

app.get("/", (c) =>
  c.json({
    name: "AquaFlow Backend API",
    status: "ok",
    endpoints: [
      "/api/dashboard",
      "/api/login",
      "/api/signup",
      "/api/reset-password",
      "/api/crud/:table",
      "/api/ai-chat",
    ],
  }),
);
app.get("/health", (c) => c.json({ status: "ok" }));

app.route("/api", authRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/api/crud", crudRoutes);
app.route("/api/ai-chat", aiRoutes);

app.onError((error, c) => {
  console.error(error);
  const isZodError = error.name === "ZodError";
  return c.json(
    {
      success: false,
      message: isZodError
        ? "Request tidak valid atau data tidak lengkap"
        : "Terjadi kesalahan pada server",
    },
    isZodError ? 400 : 500,
  );
});

app.notFound((c) =>
  c.json({ success: false, message: "Endpoint tidak ditemukan" }, 404),
);

export default app;
