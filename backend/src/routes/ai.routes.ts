import { Hono } from "hono";
import { z } from "zod";
import type { Query } from "../lib/edge-database.js";
import type { AppEnvironment } from "../types/app.js";

const fishRowSchema = z.object({
  nama_ikan: z.string().trim().min(1),
  spesies: z.string().trim().optional(),
  harga: z.number().min(0),
  umur_bulan: z.number().int().min(0).optional(),
});

const customerRowSchema = z.object({
  nama: z.string().trim().min(1),
  email: z.string().email().optional(),
  level_member: z.enum(["Silver", "Gold", "Platinum"]).optional(),
  poin: z.number().int().min(0).optional(),
});

const chatSchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong").max(5000),
  history: z
    .array(
      z.object({
        sender: z.enum(["user", "assistant", "ai"]),
        text: z.string().max(5000),
      }),
    )
    .max(20)
    .optional()
    .default([]),
  currentTable: z.string().optional(),
});

const toolCallsSchema = z.array(
  z.object({
    id: z.string(),
    type: z.literal("function"),
    function: z.object({
      name: z.string(),
      arguments: z.string(),
    }),
  }),
);

const completionSchema = z.object({
  choices: z.array(
    z.object({
      message: z.object({
        content: z.string().nullable().optional(),
        tool_calls: toolCallsSchema.optional(),
      }),
    }),
  ),
});

type ToolCall = z.infer<typeof toolCallsSchema>[number];

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
};

const tools = [
  {
    type: "function",
    function: {
      name: "get_store_summary",
      description: "Ambil ringkasan data toko AquaFlow dari PostgreSQL.",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_fish",
      description: "Tambahkan data ikan ke katalog.",
      parameters: {
        type: "object",
        properties: {
          rows: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            items: {
              type: "object",
              properties: {
                nama_ikan: { type: "string" },
                spesies: { type: "string" },
                harga: { type: "number" },
                umur_bulan: { type: "integer" },
              },
              required: ["nama_ikan", "harga"],
              additionalProperties: false,
            },
          },
        },
        required: ["rows"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_customers",
      description: "Tambahkan data pelanggan.",
      parameters: {
        type: "object",
        properties: {
          rows: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            items: {
              type: "object",
              properties: {
                nama: { type: "string" },
                email: { type: "string" },
                level_member: {
                  type: "string",
                  enum: ["Silver", "Gold", "Platinum"],
                },
                poin: { type: "integer" },
              },
              required: ["nama"],
              additionalProperties: false,
            },
          },
        },
        required: ["rows"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_fish_catalog",
      description:
        'Hapus seluruh katalog ikan hanya setelah pesan user persis "konfirmasi hapus katalog ikan".',
      parameters: {
        type: "object",
        properties: {
          confirmation: { type: "string" },
        },
        required: ["confirmation"],
        additionalProperties: false,
      },
    },
  },
];

function quoteIdentifier(value: string) {
  if (!/^[_a-zA-Z][_a-zA-Z0-9]*$/.test(value)) {
    throw new Error("Nama kolom tidak valid");
  }
  return `"${value}"`;
}

async function insertRows(
  query: Query,
  workspaceId: number,
  table: "ikan" | "pelanggan",
  rows: Record<string, unknown>[],
) {
  const scopedRows: Record<string, unknown>[] = rows.map((row) => ({
    ...row,
    id_workspace: workspaceId,
  }));
  const keys = [...new Set(scopedRows.flatMap((row) => Object.keys(row)))];
  if (keys.length === 0) throw new Error("Tidak ada data untuk disimpan");

  const columns = keys.map(quoteIdentifier);
  const values: unknown[] = [];
  const tuples = scopedRows.map((row) => {
    const placeholders = keys.map((key) => {
      values.push(row[key] ?? null);
      return `$${values.length}`;
    });
    return `(${placeholders.join(", ")})`;
  });

  return query(
    `INSERT INTO ${quoteIdentifier(table)} (${columns.join(
      ", ",
    )}) VALUES ${tuples.join(", ")} RETURNING *`,
    values,
  );
}

async function getStoreSummary(query: Query, workspaceId: number) {
  const [
    fish,
    customers,
    fishCount,
    customerCount,
    stock,
    transactions,
    reviews,
  ] = await Promise.all([
    query<{ id_ikan: number; nama_ikan: string; spesies: string | null }>(
      "SELECT id_ikan, nama_ikan, spesies FROM ikan WHERE id_workspace = $1 LIMIT 20",
      [workspaceId],
    ),
    query<{ id_pelanggan: number; nama: string; email: string | null }>(
      "SELECT id_pelanggan, nama, email FROM pelanggan WHERE id_workspace = $1 LIMIT 20",
      [workspaceId],
    ),
    query<{ count: number | string }>(
      "SELECT COUNT(*) AS count FROM ikan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<{ count: number | string }>(
      "SELECT COUNT(*) AS count FROM pelanggan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<{ jumlah: number | string }>(
      "SELECT jumlah FROM stok_ikan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<{ total: number | string }>(
      "SELECT total FROM transaksi WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<{ rating: number | string }>(
      "SELECT rating FROM review_pelanggan WHERE id_workspace = $1",
      [workspaceId],
    ),
  ]);
  const totalOmset = transactions.reduce(
    (sum, row) => sum + Number(row.total || 0),
    0,
  );
  const totalStok = stock.reduce(
    (sum, row) => sum + Number(row.jumlah || 0),
    0,
  );
  const rataRataRating = reviews.length
    ? (
        reviews.reduce((sum, row) => sum + Number(row.rating || 0), 0) /
        reviews.length
      ).toFixed(1)
    : "0.0";

  return {
    total_ikan: Number(fishCount[0]?.count || 0),
    total_pelanggan: Number(customerCount[0]?.count || 0),
    total_stok: totalStok,
    total_omset: totalOmset,
    rata_rata_rating: rataRataRating,
    sample_ikan: fish,
    sample_pelanggan: customers,
  };
}

async function executeTool(
  query: Query,
  workspaceId: number,
  call: ToolCall,
  userMessage: string,
): Promise<unknown> {
  let input: unknown;
  try {
    input = JSON.parse(call.function.arguments);
  } catch {
    throw new Error("Parameter tool AI tidak valid");
  }

  if (call.function.name === "get_store_summary") {
    return getStoreSummary(query, workspaceId);
  }

  if (call.function.name === "create_fish") {
    const parsed = z.object({ rows: z.array(fishRowSchema).min(1).max(20) }).parse(input);
    const inserted = await insertRows(query, workspaceId, "ikan", parsed.rows);
    return {
      success: true,
      table: "ikan",
      total_inserted: inserted.length,
      inserted,
      shouldRefresh: true,
    };
  }

  if (call.function.name === "create_customers") {
    const parsed = z
      .object({ rows: z.array(customerRowSchema).min(1).max(20) })
      .parse(input);
    const rows = parsed.rows.map((row, index) => ({
      nama: row.nama,
      email:
        row.email ||
        `${row.nama.toLowerCase().replace(/\s+/g, ".")}${Date.now()}${index}@mail.com`,
      level_member: row.level_member || "Silver",
      poin: row.poin ?? 0,
    }));
    const inserted = await insertRows(query, workspaceId, "pelanggan", rows);
    return {
      success: true,
      table: "pelanggan",
      total_inserted: inserted.length,
      inserted,
      shouldRefresh: true,
    };
  }

  if (call.function.name === "delete_fish_catalog") {
    const parsed = z
      .object({
        confirmation: z.literal("konfirmasi hapus katalog ikan"),
      })
      .safeParse(input);
    if (
      !parsed.success ||
      userMessage.trim().toLowerCase() !== "konfirmasi hapus katalog ikan"
    ) {
      return {
        success: false,
        message: 'Aksi ini hanya bisa dilakukan setelah mengetik persis "konfirmasi hapus katalog ikan".',
      };
    }

    for (const table of [
      "stok_ikan",
      "kualitas_air",
      "perawatan_aquarium",
      "riwayat_kesehatan",
      "review_pelanggan",
      "ikan_supplier",
      "detail_transaksi",
      "ikan",
    ]) {
      await query(
        `DELETE FROM ${quoteIdentifier(table)} WHERE id_workspace = $1`,
        [workspaceId],
      );
    }
    return {
      success: true,
      table: "ikan",
      deleted: "all",
      shouldRefresh: true,
    };
  }

  throw new Error("Tool AI tidak dikenal");
}

export const aiRoutes = new Hono<AppEnvironment>().post("/", async (c) => {
  const parsed = chatSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(
      { success: false, reply: parsed.error.issues[0]?.message },
      400,
    );
  }

  const apiKey = c.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return c.json(
      { success: false, reply: "OpenRouter belum dikonfigurasi" },
      503,
    );
  }

  const query = c.get("query");
  const { message, history, currentTable } = parsed.data;
  let updatedTable: string | undefined;
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `Lu adalah AquaBot untuk workspace AquaFlow pengguna ini. Jawab dalam bahasa Indonesia santai, gunakan gua/lu, maksimal 3 kalimat untuk chat biasa. Tabel aktif: ${currentTable || "tidak ada"}. Gunakan get_store_summary untuk ringkasan toko. Untuk permintaan tambah data ikan/pelanggan, buat data realistis dan maksimal 20 baris. Jangan mengarang ID foreign key. Hapus katalog ikan hanya jika pesan user saat ini persis "konfirmasi hapus katalog ikan". Jangan berikan SQL mentah.`,
    },
    ...history.slice(-8).map((item) => ({
      role: item.sender === "user" ? ("user" as const) : ("assistant" as const),
      content: item.text,
    })),
    { role: "user", content: message },
  ];

  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: c.env.OPENROUTER_MODEL || "z-ai/glm-4.5-air:free",
        messages,
        tools,
        tool_choice: "auto",
      }),
    });

    if (!response.ok) {
      return c.json(
        { success: false, reply: "AquaBot gagal menghubungi provider AI." },
        502,
      );
    }

    const completion = completionSchema.safeParse(await response.json());
    if (!completion.success || completion.data.choices.length === 0) {
      return c.json(
        { success: false, reply: "Provider AI mengirim respons yang tidak valid." },
        502,
      );
    }

    const assistant = completion.data.choices[0].message;
    if (!assistant.tool_calls?.length) {
      return c.json({
        success: true,
        reply: assistant.content || "Request sudah diproses.",
        mode: "openrouter",
        ...(updatedTable ? { shouldRefresh: true, table: updatedTable } : {}),
      });
    }

    messages.push({
      role: "assistant",
      content: assistant.content ?? null,
      tool_calls: assistant.tool_calls,
    });

    for (const call of assistant.tool_calls) {
      const result = await executeTool(
        query,
        c.get("session").id_workspace,
        call,
        message,
      );
      if (
        typeof result === "object" &&
        result !== null &&
        "shouldRefresh" in result &&
        result.shouldRefresh === true &&
        "table" in result &&
        typeof result.table === "string"
      ) {
        updatedTable = result.table;
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  return c.json(
    { success: false, reply: "AquaBot melewati batas pemanggilan tool." },
    502,
  );
});
