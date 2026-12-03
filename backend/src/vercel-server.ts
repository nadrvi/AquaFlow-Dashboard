import { serve } from "@hono/node-server";
import { app } from "./app.js";

const port = Number(process.env.PORT || 80);

serve({ fetch: (request) => app.fetch(request), port }, (info) => {
  console.log(`AquaFlow Backend API listening on port ${info.port}`);
});
