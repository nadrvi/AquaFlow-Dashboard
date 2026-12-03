import { Hono } from "hono";
import { z } from "zod";
import { env } from "../config/env.js";
import { aquabotAgent } from "../mastra/aquabot-agent.js";
import { query } from "../lib/database.js";

const chatSchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong"),
  history: z
    .array(
      z.object({
        sender: z.enum(["user", "assistant", "ai"]),
        text: z.string(),
      }),
    )
    .optional()
    .default([]),
  user: z
    .object({ nama: z.string().optional(), email: z.string().optional() })
    .optional(),
  currentTable: z.string().optional(),
});

export const aiRoutes = new Hono().post("/", async (c) => {
  const parsed = chatSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success)
    return c.json(
      { success: false, reply: parsed.error.errors[0]?.message },
      400,
    );

  const { message, history, user, currentTable } = parsed.data;
  const lower = message.toLowerCase();
  const userName = user?.nama?.trim() || user?.email?.trim() || "bos";

  if (env.aiDemoMode) {
    const identity =
      lower.includes("siapa gua") ||
      lower.includes("nama gua siapa") ||
      lower.includes("siapa aku");
    if (identity)
      return c.json({
        success: true,
        reply: `Lu ${userName}, bro.`,
        mode: "demo-user-name",
      });

    const deleteRequest =
      (lower.includes("hapus") || lower.includes("delete")) &&
      lower.includes("ikan");
    if (deleteRequest) {
      if (!lower.includes("konfirmasi hapus katalog ikan")) {
        return c.json({
          success: true,
          reply: 'Aksi besar. Ketik tepat: "konfirmasi hapus katalog ikan".',
          mode: "demo-delete-confirmation-needed",
        });
      }
      await query("DELETE FROM ikan");
      return c.json({
        success: true,
        reply: "Katalog ikan berhasil dihapus.",
        mode: "demo-delete-fish-success",
        table: "ikan",
        shouldRefresh: true,
      });
    }

    const summaryRequest = [
      "cek data",
      "data toko",
      "omset",
      "stok",
      "rating",
      "jumlah pelanggan",
      "jumlah ikan",
    ].some((word) => lower.includes(word));
    if (summaryRequest) {
      const [fish, customers, stock, transactions, reviews] = await Promise.all(
        [
          query<{ id_ikan: number }>("SELECT id_ikan FROM ikan"),
          query<{ id_pelanggan: number }>("SELECT id_pelanggan FROM pelanggan"),
          query<{ jumlah: number | string }>("SELECT jumlah FROM stok_ikan"),
          query<{ total: number | string }>("SELECT total FROM transaksi"),
          query<{ rating: number | string }>(
            "SELECT rating FROM review_pelanggan",
          ),
        ],
      );
      const totalStock = stock.reduce(
        (sum, row) => sum + Number(row.jumlah || 0),
        0,
      );
      const revenue = transactions.reduce(
        (sum, row) => sum + Number(row.total || 0),
        0,
      );
      const rating =
        reviews.length > 0
          ? reviews.reduce((sum, row) => sum + Number(row.rating || 0), 0) /
            reviews.length
          : 0;
      return c.json({
        success: true,
        reply: `Data toko: ${fish.length} ikan, ${customers.length} pelanggan, stok ${totalStock}, omset Rp ${revenue.toLocaleString(
          "id-ID",
        )}, rating ${rating.toFixed(1)}.`,
        mode: "demo-store-summary",
      });
    }
  }

  const messages = [
    {
      role: "system",
      content: `Nama user login: ${userName}. Tabel aktif: ${currentTable || "tidak ada"}.`,
    },
    ...history.slice(-8).map((item) => ({
      role: item.sender === "user" ? "user" : "assistant",
      content: item.text,
    })),
    { role: "user", content: message },
  ] as Array<{ role: "system" | "user" | "assistant"; content: string }>;

  const result = await aquabotAgent.generate(messages);
  const text =
    typeof result.text === "string" ? result.text : "Request sudah diproses.";
  return c.json({ success: true, reply: text, mode: "mastra-agent" });
});
