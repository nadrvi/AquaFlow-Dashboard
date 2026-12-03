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
  port: Number(process.env.PORT || 8787),
  corsOrigin: process.env.CORS_ORIGIN || "*",
  databaseSsl:
    process.env.DATABASE_SSL !== "false" &&
    process.env.DATABASE_SSL_MODE !== "disable",
};
