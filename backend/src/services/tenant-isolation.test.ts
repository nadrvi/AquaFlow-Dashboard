import assert from "node:assert/strict";
import { test } from "node:test";
import type { Query } from "../lib/edge-database.js";
import { signup } from "./auth.service.js";
import {
  createRow,
  deleteRow,
  listRows,
  updateRow,
} from "./crud.service.js";
import { getDashboard } from "./dashboard.service.js";

function createQueryRecorder() {
  const calls: Array<{ text: string; params: unknown[] }> = [];
  const query: Query = async <T = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ) => {
    calls.push({ text, params });
    return [] as T[];
  };
  return { calls, query };
}

test("CRUD operations are workspace-scoped and ignore client workspace IDs", async () => {
  const { calls, query } = createQueryRecorder();

  await listRows(query, "ikan", 41);
  await createRow(query, "ikan", 41, {
    id_workspace: 99,
    nama_ikan: "Tetra",
  });
  await updateRow(query, "ikan", 41, "7", {
    id_workspace: 99,
    nama_ikan: "Neon Tetra",
  });
  await deleteRow(query, "ikan", 41, "7");

  assert.match(calls[0].text, /WHERE id_workspace = \$1/);
  assert.deepEqual(calls[0].params, [41]);
  assert.match(calls[1].text, /"id_workspace", "nama_ikan"/);
  assert.deepEqual(calls[1].params, [41, "Tetra"]);
  assert.match(calls[2].text, /AND id_workspace = \$3/);
  assert.deepEqual(calls[2].params, ["Neon Tetra", "7", 41]);
  assert.match(calls[3].text, /AND id_workspace = \$2/);
  assert.deepEqual(calls[3].params, ["7", 41]);
});

test("dashboard queries only read the authenticated workspace", async () => {
  const { calls, query } = createQueryRecorder();

  await getDashboard(query, 23);

  assert.equal(calls.length, 5);
  for (const call of calls) {
    assert.match(call.text, /WHERE id_workspace = \$1/);
    assert.deepEqual(call.params, [23]);
  }
});

test("duplicate signup does not update an existing account", async () => {
  const { calls, query } = createQueryRecorder();

  const user = await signup(query, "existing@example.com", "a-very-long-password");

  assert.equal(user, null);
  assert.match(calls[0].text, /ON CONFLICT \(email\) DO NOTHING/);
  assert.doesNotMatch(calls[0].text, /DO UPDATE/);
});
