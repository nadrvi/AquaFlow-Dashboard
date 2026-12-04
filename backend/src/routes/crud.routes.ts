import { Hono } from "hono";
import { z } from "zod";
import { isTableName } from "../lib/tables.js";
import type { AppEnvironment } from "../types/app.js";
import {
  createRow,
  deleteRow,
  listRows,
  updateRow,
} from "../services/crud.service.js";

export const crudRoutes = new Hono<AppEnvironment>()
  .get("/:table", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    return c.json({
      success: true,
      data: await listRows(c.get("query"), table, c.get("session").id_workspace),
    });
  })
  .post("/:table", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    const body = z.record(z.string(), z.unknown()).parse(await c.req.json());
    return c.json(
      {
        success: true,
        data: await createRow(
          c.get("query"),
          table,
          c.get("session").id_workspace,
          body,
        ),
      },
      201,
    );
  })
  .put("/:table/:id", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    const body = z.record(z.string(), z.unknown()).parse(await c.req.json());
    const data = await updateRow(
      c.get("query"),
      table,
      c.get("session").id_workspace,
      c.req.param("id"),
      body,
    );
    return c.json({ success: true, data });
  })
  .delete("/:table/:id", async (c) => {
    const table = c.req.param("table");
    if (!isTableName(table))
      return c.json({ success: false, message: "Tabel tidak diizinkan" }, 400);
    await deleteRow(
      c.get("query"),
      table,
      c.get("session").id_workspace,
      c.req.param("id"),
    );
    return c.json({ success: true, message: "Data berhasil dihapus" });
  });
