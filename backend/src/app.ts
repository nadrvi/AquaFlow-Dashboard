import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "./config/env.js";
import { authRoutes } from "./routes/auth.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";
import { crudRoutes } from "./routes/crud.routes.js";
import { aiRoutes } from "./routes/ai.routes.js";

export const app = new Hono();

app.use(
  "*",
  cors({
    origin:
      env.corsOrigin === "*"
        ? "*"
        : env.corsOrigin.split(",").map((item) => item.trim()),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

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
