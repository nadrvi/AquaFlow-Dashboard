import type { Query } from "../lib/edge-database.js";

interface CountRow {
  jumlah: number | string;
}
interface SpeciesRow {
  spesies: string | null;
}
interface CustomerRow {
  level_member: string | null;
}
interface TransactionRow {
  tanggal: string | Date | null;
  total: number | string;
}

export async function getDashboard(query: Query, workspaceId: number) {
  const [fish, customers, transactions, stock, reviews] = await Promise.all([
    query<SpeciesRow>(
      "SELECT id_ikan, spesies FROM ikan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<CustomerRow>(
      "SELECT level_member FROM pelanggan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<TransactionRow>(
      "SELECT tanggal, total FROM transaksi WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<CountRow>(
      "SELECT jumlah FROM stok_ikan WHERE id_workspace = $1",
      [workspaceId],
    ),
    query<{ rating: number | string }>(
      "SELECT rating FROM review_pelanggan WHERE id_workspace = $1",
      [workspaceId],
    ),
  ]);

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agt",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const monthly = Object.fromEntries(
    monthNames.map((month) => [month, 0]),
  ) as Record<string, number>;
  let revenue = 0;

  for (const transaction of transactions) {
    const total = Number(transaction.total || 0);
    revenue += total;
    if (transaction.tanggal) {
      const month = monthNames[new Date(transaction.tanggal).getMonth()];
      if (month) monthly[month] += total;
    }
  }

  const memberCount: Record<string, number> = {
    Silver: 0,
    Gold: 0,
    Platinum: 0,
  };
  for (const customer of customers) {
    const level = String(customer.level_member || "Silver");
    if (level in memberCount) memberCount[level]++;
  }

  const speciesCount: Record<string, number> = {};
  for (const fishRow of fish) {
    const species = String(fishRow.spesies || "Lainnya");
    speciesCount[species] = (speciesCount[species] || 0) + 1;
  }

  const stockTotal = stock.reduce(
    (sum, row) => sum + Number(row.jumlah || 0),
    0,
  );
  const ratingAverage = reviews.length
    ? reviews.reduce((sum, row) => sum + Number(row.rating || 0), 0) /
      reviews.length
    : 0;

  return {
    totalIkan: fish.length,
    totalPelanggan: customers.length,
    totalPendapatan: revenue,
    totalStok: stockTotal,
    rataRataRating: ratingAverage.toFixed(1),
    grafikPenjualan: monthNames.map((bulan) => ({
      bulan,
      revenue: monthly[bulan],
    })),
    grafikLevel: Object.entries(memberCount).map(([name, value]) => ({
      name,
      value,
    })),
    grafikSpesies: Object.entries(speciesCount)
      .map(([spesies, jumlah]) => ({ spesies, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 5),
  };
}
