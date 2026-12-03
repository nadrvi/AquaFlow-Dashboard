import { Hono } from "hono";
import { z } from "zod";
import { isTableName } from "../lib/tables.js";
import {
  createRow,
  deleteRow,
  listRows,
  updateRow,
} from "../services/crud.service.js";

export const crudRoutes = new Hono()
  .get("/:table", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    return c.json({ success: true, data: await listRows(table) });
  })
  .post("/:table", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    const body = z.record(z.string(), z.unknown()).parse(await c.req.json());
    return c.json({ success: true, data: await createRow(table, body) }, 201);
  })
  .put("/:table/:id", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    const body = z.record(z.string(), z.unknown()).parse(await c.req.json());
    const data = await updateRow(table, c.req.param("id"), body);
    return c.json({ success: true, data });
  })
  .delete("/:table/:id", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    await deleteRow(table, c.req.param("id"));
    return c.json({ success: true, message: "Data berhasil dihapus" });
  });
