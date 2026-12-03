import type { Query } from "../lib/edge-database.js";

export interface RuntimeBindings {
  DATABASE_URL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  AI_DEMO_MODE?: string;
  AUTH_TOKEN_SECRET?: string;
  AUTH_SIGNUP_SECRET?: string;
  ALLOWED_EMAILS?: string;
  CORS_ORIGINS?: string;
  AUTH_COOKIE_SECURE?: string;
}

export interface SessionUser {
  id_user: number;
  email: string;
  nama: string | null;
}

export type AppEnvironment = {
  Bindings: RuntimeBindings;
  Variables: {
    query: Query;
    session: SessionUser;
  };
};
