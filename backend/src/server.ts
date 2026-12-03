import { serve } from "@hono/node-server";
import { env } from "./config/env.js";
import { app } from "./app.js";

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`AquaFlow Backend API: http://localhost:${info.port}`);
});
