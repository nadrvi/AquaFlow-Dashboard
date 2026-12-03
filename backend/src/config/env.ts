import "dotenv/config";

function requiredDatabaseUrl(): string {
  const value = process.env.DATABASE_URL?.trim();
  if (!value)
    throw new Error("DATABASE_URL wajib diset untuk koneksi Neon/PostgreSQL");
  if (!/^postgres(ql)?:\/\//i.test(value)) {
    throw new Error("DATABASE_URL harus berupa connection string PostgreSQL");
  }
  return value;
}

export const env = {
  databaseUrl: requiredDatabaseUrl(),
  openRouterApiKey: process.env.OPENROUTER_API_KEY?.trim(),
  openRouterModel:
    process.env.OPENROUTER_MODEL?.trim() || "z-ai/glm-4.5-air:free",
  aiDemoMode: process.env.AI_DEMO_MODE === "true",
  authTokenSecret: process.env.AUTH_TOKEN_SECRET?.trim(),
  authSignupSecret: process.env.AUTH_SIGNUP_SECRET?.trim(),
  allowedEmails: process.env.ALLOWED_EMAILS?.trim() || "",
  corsOrigins:
    process.env.CORS_ORIGINS?.trim() ||
    process.env.CORS_ORIGIN?.trim() ||
    "http://localhost:5173",
  authCookieSecure: process.env.AUTH_COOKIE_SECURE !== "false",
  port: Number(process.env.PORT || 8787),
  databaseSsl:
    process.env.DATABASE_SSL !== "false" &&
    process.env.DATABASE_SSL_MODE !== "disable",
};
