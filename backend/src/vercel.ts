import { Hono } from "hono";
import app from "./app.js";
import type { AppEnvironment, RuntimeBindings } from "./types/app.js";

const bindings: RuntimeBindings = {
  DATABASE_URL: process.env.DATABASE_URL,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
  AI_DEMO_MODE: process.env.AI_DEMO_MODE,
  AUTH_TOKEN_SECRET: process.env.AUTH_TOKEN_SECRET,
  AUTH_SIGNUP_SECRET: process.env.AUTH_SIGNUP_SECRET,
  ALLOWED_EMAILS: process.env.ALLOWED_EMAILS,
  CORS_ORIGINS: process.env.CORS_ORIGINS,
  AUTH_COOKIE_SECURE: process.env.AUTH_COOKIE_SECURE,
};

const vercelApp = new Hono<AppEnvironment>();
vercelApp.all("*", (c) => app.fetch(c.req.raw, bindings));

export default vercelApp;
