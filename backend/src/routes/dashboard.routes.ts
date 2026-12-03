import { Hono } from "hono";
import { getDashboard } from "../services/dashboard.service.js";

export const dashboardRoutes = new Hono().get("/", async (c) => {
  const data = await getDashboard();
  return c.json({ success: true, data });
});
