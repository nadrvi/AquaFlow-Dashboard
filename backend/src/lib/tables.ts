export const TABLE_CONFIG = {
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
} as const;

export type TableName = keyof typeof TABLE_CONFIG;

export function isTableName(value: string): value is TableName {
  return Object.prototype.hasOwnProperty.call(TABLE_CONFIG, value);
}
