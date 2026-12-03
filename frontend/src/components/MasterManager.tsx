import React, { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../api";
import { Plus, Edit, Trash2, Save } from "lucide-react";

interface Column {
  key: string;
  label: string;
  type?: string;
}

interface Props {
  title: string;
  tableName: string;
  columns: Column[];
}

interface FormData {
  [key: string]: string | number | null | undefined;
}

const pkMap: Record<string, string> = {
  ikan: "id_ikan",
  pelanggan: "id_pelanggan",
  transaksi: "id_transaksi",
  detail_transaksi: "id_detail",
  pembayaran: "id_pembayaran",
  kualitas_air: "id_kualitas",
  perawatan_aquarium: "id_perawatan",
  review_pelanggan: "id_review",
  riwayat_kesehatan: "id_riwayat",
  saluran_pemesanan: "id_saluran",
  stok_ikan: "id_stok",
  supplier: "id_supplier",
  ikan_supplier: "id",
  users: "id_user",
};

export default function MasterManager({ title, tableName, columns }: Props) {
  const [data, setData] = useState<FormData[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({});
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const pk = pkMap[tableName] || "id";

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);

      const res = await fetch(`${API_BASE_URL}/api/crud/${tableName}`, {
        credentials: "include",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengambil data.");
      }

      setData(Array.isArray(json.data) ? json.data : []);
      setMessage("");
    } catch (err) {
      console.error("FETCH DATA ERROR:", err);
      setMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengambil data dari server.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [tableName]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();

    const handleDataUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ tableName?: string }>;
      const updatedTable = customEvent.detail?.tableName;

      if (!updatedTable || updatedTable === tableName) {
        fetchData();
      }
    };

    window.addEventListener("aquaflow:data-updated", handleDataUpdated);

    return () => {
      window.removeEventListener("aquaflow:data-updated", handleDataUpdated);
    };
  }, [fetchData, tableName]);

  const normalizePayload = () => {
    const payload: FormData = {};

    columns.forEach((col) => {
      const value = formData[col.key];

      if (value === undefined || value === null || value === "") {
        return;
      }

      if (col.type === "number") {
        const numericValue = Number(value);

        if (!Number.isFinite(numericValue)) {
          throw new Error(`${col.label} harus berupa angka.`);
        }

        payload[col.key] = numericValue;
      } else {
        payload[col.key] = value;
      }
    });

    return payload;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const payload = normalizePayload();

      const isUpdate = editingId !== "new";
      const method = isUpdate ? "PUT" : "POST";

      const url = isUpdate
        ? `${API_BASE_URL}/api/crud/${tableName}/${encodeURIComponent(
            editingId || "",
          )}`
        : `${API_BASE_URL}/api/crud/${tableName}`;

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menyimpan data.");
      }

      setEditingId(null);
      setFormData({});
      setMessage("Data berhasil disimpan.");

      await fetchData();

      window.dispatchEvent(
        new CustomEvent("aquaflow:data-updated", {
          detail: { tableName },
        }),
      );
    } catch (err) {
      console.error("SAVE DATA ERROR:", err);
      setMessage(err instanceof Error ? err.message : "Gagal menyimpan data.");
    }
  };

  const handleDelete = async (id: string | number | null | undefined) => {
    if (id === undefined || id === null || id === "") {
      setMessage("ID data tidak ditemukan.");
      return;
    }

    const yakin = confirm("Hapus data ini, bro?");
    if (!yakin) return;

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/crud/${tableName}/${encodeURIComponent(
          String(id),
        )}`,
        { method: "DELETE", credentials: "include" },
      );

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menghapus data.");
      }

      setMessage("Data berhasil dihapus.");

      await fetchData();

      window.dispatchEvent(
        new CustomEvent("aquaflow:data-updated", {
          detail: { tableName },
        }),
      );
    } catch (err) {
      console.error("DELETE DATA ERROR:", err);
      setMessage(err instanceof Error ? err.message : "Gagal menghapus data.");
    }
  };

  const startCreate = () => {
    setEditingId("new");
    setFormData({});
    setMessage("");
  };

  const startEdit = (item: FormData) => {
    const rowId = item[pk];

    if (rowId === undefined || rowId === null || rowId === "") {
      setMessage(`Primary key ${pk} tidak ditemukan di data ini.`);
      return;
    }

    setEditingId(String(rowId));
    setFormData(item);
    setMessage("");
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden font-sans">
      <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
          <h2 className="text-xl font-bold text-slate-800">{title}</h2>
          {message && (
            <p className="text-xs mt-1 font-semibold text-slate-500">
              {message}
            </p>
          )}
        </div>

        {!editingId && (
          <button
            onClick={startCreate}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl font-bold transition-all flex gap-2 items-center"
          >
            <Plus size={20} /> Tambah Data
          </button>
        )}
      </div>

      {editingId && (
        <form
          onSubmit={handleSave}
          className="p-6 bg-blue-50 grid grid-cols-1 md:grid-cols-2 gap-4 border-b border-blue-100"
        >
          {columns.map((col) => (
            <div key={col.key}>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                {col.label}
              </label>

              <input
                type={col.type || "text"}
                required
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                value={String(formData[col.key] ?? "")}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    [col.key]:
                      col.type === "number"
                        ? e.target.value === ""
                          ? ""
                          : Number(e.target.value)
                        : e.target.value,
                  })
                }
              />
            </div>
          ))}

          <div className="md:col-span-2 flex justify-end gap-3 mt-2">
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormData({});
                setMessage("");
              }}
              className="px-6 py-2 text-slate-600 font-bold"
            >
              Batal
            </button>

            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold flex gap-2 items-center"
            >
              <Save size={18} /> Simpan
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-white border-b border-slate-100 text-slate-400 text-xs uppercase font-bold tracking-wider">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="p-4">
                  {col.label}
                </th>
              ))}
              <th className="p-4 text-center">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-50">
            {isLoading && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="p-6 text-center text-sm text-slate-400 font-bold"
                >
                  Loading data...
                </td>
              </tr>
            )}

            {!isLoading && data.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="p-6 text-center text-sm text-slate-400 font-bold"
                >
                  Belum ada data.
                </td>
              </tr>
            )}

            {!isLoading &&
              data.map((item, idx) => (
                <tr
                  key={`${tableName}-${String(item[pk] ?? idx)}`}
                  className="hover:bg-slate-50 transition-colors"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="p-4 text-sm text-slate-700">
                      {item[col.key] === undefined ||
                      item[col.key] === null ||
                      item[col.key] === ""
                        ? "-"
                        : String(item[col.key])}
                    </td>
                  ))}

                  <td className="p-4 flex justify-center gap-2">
                    <button
                      onClick={() => startEdit(item)}
                      className="p-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
                    >
                      <Edit size={18} />
                    </button>

                    <button
                      onClick={() => handleDelete(item[pk])}
                      className="p-2 text-red-500 bg-red-50 rounded-lg hover:bg-red-100"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
