import { serve } from "@hono/node-server";
import { env } from "./config/env.js";
import { app } from "./app.js";

const bindings = {
  DATABASE_URL: env.databaseUrl,
  OPENROUTER_API_KEY: env.openRouterApiKey,
  OPENROUTER_MODEL: env.openRouterModel,
  AI_DEMO_MODE: String(env.aiDemoMode),
  AUTH_TOKEN_SECRET: env.authTokenSecret,
  AUTH_SIGNUP_SECRET: env.authSignupSecret,
  ALLOWED_EMAILS: env.allowedEmails,
  CORS_ORIGINS: env.corsOrigins,
  AUTH_COOKIE_SECURE: String(env.authCookieSecure),
};

serve({ fetch: (request) => app.fetch(request, bindings), port: env.port }, (info) => {
  console.log(`AquaFlow Backend API: http://localhost:${info.port}`);
});
