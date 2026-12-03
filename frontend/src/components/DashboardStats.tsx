import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Legend,
} from "recharts";
// TAMBAHIN IKON Package (Stok) dan Star (Rating)
import { Fish, Wallet, Users, Package, Star } from "lucide-react";

interface DashboardData {
  totalIkan: number;
  totalPendapatan: number;
  totalPelanggan: number;
  totalStok: number; // Data Baru
  rataRataRating: string; // Data Baru
  grafikPenjualan: { bulan: string; revenue: number }[];
  grafikLevel: { name: string; value: number }[];
  grafikSpesies: { spesies: string; jumlah: number }[];
}

interface TooltipPayload {
  value: number;
  name?: string;
  dataKey?: string;
}
interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

const RevenueTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-800 text-white p-4 rounded-2xl shadow-xl border border-slate-700 font-sans select-none">
        <p className="text-xs text-slate-400 font-bold uppercase mb-1">
          {label}
        </p>
        <p className="text-xl font-black text-blue-400">
          Rp {payload[0].value.toLocaleString()}
        </p>
      </div>
    );
  }
  return null;
};

const PIE_COLORS = ["#94a3b8", "#fbbf24", "#8b5cf6"];

export default function DashboardStats() {
  const [stats, setStats] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiRequest<{ data: DashboardData }>("/api/dashboard")
      .then((json) => setStats(json.data))
      .catch((err) => console.error("Gagal load data:", err));
  }, []);

  if (!stats)
    return (
      <div className="p-10 text-center font-bold animate-pulse text-blue-600">
        Memuat Data Analyst...
      </div>
    );

  return (
    <div className="space-y-6 font-sans w-full select-none">
      {/* 1. KARTU STATISTIK (SEKARANG JADI 4 KOLOM BIAR PADAT) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3.5 bg-emerald-100 text-emerald-600 rounded-2xl">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400 font-bold uppercase truncate">
              Total Omset
            </p>
            <h3 className="text-xl font-black text-slate-800 truncate">
              Rp {stats.totalPendapatan.toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3.5 bg-orange-100 text-orange-600 rounded-2xl">
            <Package className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400 font-bold uppercase truncate">
              Inventaris Stok
            </p>
            <h3 className="text-xl font-black text-slate-800 truncate">
              {stats.totalStok}{" "}
              <span className="text-sm font-medium text-slate-400">Ekor</span>
            </h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3.5 bg-purple-100 text-purple-600 rounded-2xl">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400 font-bold uppercase truncate">
              Total Pelanggan
            </p>
            <h3 className="text-xl font-black text-slate-800 truncate">
              {stats.totalPelanggan}{" "}
              <span className="text-sm font-medium text-slate-400">Orang</span>
            </h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3.5 bg-yellow-100 text-yellow-600 rounded-2xl">
            <Star className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400 font-bold uppercase truncate">
              Rating Toko
            </p>
            <h3 className="text-xl font-black text-slate-800 truncate">
              {stats.rataRataRating}{" "}
              <span className="text-sm font-medium text-slate-400">/ 5.0</span>
            </h3>
          </div>
        </div>
      </div>

      {/* 2. AREA CHART: REVENUE BULANAN */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Wallet size={20} className="text-slate-400" /> Grafik Pendapatan
          Bulanan
        </h3>
        <div className="w-full overflow-x-auto pb-2">
          <div className="h-72 min-w-125">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.grafikPenjualan || []}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  dataKey="bulan"
                  stroke="#94a3b8"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeight: 600 }}
                  dy={10}
                />
                <YAxis
                  stroke="#94a3b8"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(val) => `Rp${val / 1000000}M`}
                />
                <RechartsTooltip
                  content={<RevenueTooltip />}
                  cursor={{ stroke: "#cbd5e1", strokeDasharray: "3 3" }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#10b981"
                  strokeWidth={4}
                  fillOpacity={1}
                  fill="url(#colorRev)"
                  activeDot={{ r: 6, fill: "#059669" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 3. GRID BAWAH: BAR CHART & PIE CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
            <Fish size={20} className="text-slate-400" /> Distribusi Spesies
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.grafikSpesies || []}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  dataKey="spesies"
                  stroke="#94a3b8"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  stroke="#94a3b8"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12 }}
                />
                <RechartsTooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{
                    borderRadius: "16px",
                    border: "none",
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Bar
                  dataKey="jumlah"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                  name="Macam Spesies"
                  barSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col">
          <h3 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2">
            <Users size={20} className="text-slate-400" /> Proporsi Member
          </h3>
          <div className="h-64 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(stats.grafikLevel || []).map((entry, index) => ({
                    ...entry,
                    fill: PIE_COLORS[index % PIE_COLORS.length],
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: "16px",
                    border: "none",
                    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  iconType="circle"
                  wrapperStyle={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
