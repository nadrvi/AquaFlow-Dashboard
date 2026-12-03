import { Hono } from "hono";
import { getDashboard } from "../services/dashboard.service.js";
import type { AppEnvironment } from "../types/app.js";

export const dashboardRoutes = new Hono<AppEnvironment>().get("/", async (c) => {
  const data = await getDashboard(c.get("query"));
  return c.json({ success: true, data });
});
