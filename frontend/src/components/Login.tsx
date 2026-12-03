import React, { useState } from "react";
import {
  Fish,
  Lock,
  Mail,
  Loader2,
  User as UserIcon,
  ArrowLeft,
} from "lucide-react";
import { API_BASE_URL } from "../api";

export interface User {
  id_user: number;
  email: string;
  nama?: string;
}

interface LoginProps {
  onLoginSuccess: (user: User) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [view, setView] = useState<"login" | "signup" | "forgot">("login");

  // TIGA STATE BARU BUAT NGITUNG GAGAL LOGIN
  const [loginAttempts, setLoginAttempts] = useState<number>(0);

  const [nama, setNama] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");

  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const resetForm = () => {
    setErrorMsg("");
    setSuccessMsg("");
    setPassword("");
    setConfirmPassword("");
    setNama("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (view === "signup" || view === "forgot") {
      if (password !== confirmPassword) {
        setErrorMsg("Password dan Konfirmasi Password tidak cocok bos!");
        return;
      }
      if (password.length < 6) {
        setErrorMsg("Password minimal harus 6 karakter!");
        return;
      }
    }

    setIsLoading(true);

    // FIX 1: Hapus nilai awal string kosong ('') biar linter nggak ngomel
    let endpoint: string;
    let bodyData: Record<string, string>;

    if (view === "login") {
      endpoint = "/api/login";
      bodyData = { email, password };
    } else if (view === "signup") {
      endpoint = "/api/signup";
      bodyData = { email, password, nama };
    } else {
      endpoint = "/api/reset-password";
      bodyData = { email, newPassword: password };
    }

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData),
      });

      const data = (await res.json()) as {
        success: boolean;
        message?: string;
        user?: User;
      };

      if (data.success) {
        if (view === "login" && data.user) {
          setLoginAttempts(0); // Reset hitungan kalau berhasil
          onLoginSuccess(data.user);
        } else if (view === "signup") {
          setSuccessMsg("Akun berhasil dibuat bos! Silakan Login.");
          setView("login");
          resetForm();
        } else if (view === "forgot") {
          setSuccessMsg(
            "Password berhasil direset! Silakan Login dengan password baru.",
          );
          setLoginAttempts(0); // Reset hitungan setelah reset pw
          setView("login");
          resetForm();
        }
      } else {
        // KALAU GAGAL LOGIN, TAMBAH COUNTERNYA
        setErrorMsg(data.message || "Terjadi kesalahan.");
        if (view === "login") {
          setLoginAttempts((prev) => prev + 1);
        }
      }
    } catch (err) {
      console.error("Koneksi ke server putus bos.", err);
      setErrorMsg("Koneksi ke server putus bos.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans p-4 select-none">
      <div className="bg-white max-w-md w-full rounded-3xl shadow-xl border border-slate-100 p-8 animate-in fade-in zoom-in duration-300">
        {/* Tombol Back kalau lagi di Lupa Password */}
        {view === "forgot" && (
          <button
            onClick={() => {
              setView("login");
              resetForm();
            }}
            className="mb-4 text-slate-400 hover:text-blue-600 flex items-center gap-2 font-bold text-sm transition-colors"
          >
            <ArrowLeft size={16} /> Kembali
          </button>
        )}

        <div className="flex flex-col items-center mb-8">
          <div className="bg-blue-600 text-white p-4 rounded-2xl mb-4 shadow-lg shadow-blue-200">
            <Fish size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight italic">
            AquaFlow.
          </h1>
          <p className="text-slate-400 text-sm font-medium mt-1 text-center">
            {view === "login" && "Portal Manajemen Internal"}
            {view === "signup" && "Pendaftaran Akun Karyawan"}
            {view === "forgot" && "Reset Password Akun"}
          </p>
        </div>

        {/* Notifikasi */}
        {errorMsg && (
          <div className="bg-red-50 text-red-600 border border-red-100 p-3 rounded-xl text-sm font-bold text-center mb-6 animate-in slide-in-from-top-2">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="bg-emerald-50 text-emerald-600 border border-emerald-100 p-3 rounded-xl text-sm font-bold text-center mb-6 animate-in slide-in-from-top-2">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* FIELD NAMA: Hanya Sign Up */}
          {view === "signup" && (
            <div className="animate-in slide-in-from-top-2 fade-in duration-300">
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
                Nama Lengkap
              </label>
              <div className="relative">
                <UserIcon
                  className="absolute left-3 top-3.5 text-slate-400"
                  size={18}
                />
                <input
                  type="text"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700 font-medium"
                  placeholder="Nama Lengkap Anda"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* FIELD EMAIL: Semua View */}
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
              Email Terdaftar
            </label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-3.5 text-slate-400"
                size={18}
              />
              <input
                type="email"
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700 font-medium"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {/* FIELD PASSWORD: Semua View */}
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
              {view === "forgot" ? "Password Baru" : "Password"}
            </label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-3.5 text-slate-400"
                size={18}
              />
              <input
                type="password"
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700 font-medium"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {/* FIELD KONFIRMASI PASSWORD: Hanya Sign Up & Forgot */}
          {(view === "signup" || view === "forgot") && (
            <div className="animate-in slide-in-from-top-2 fade-in duration-300">
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
                Konfirmasi Password
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-3 top-3.5 text-slate-400"
                  size={18}
                />
                <input
                  type="password"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700 font-medium"
                  placeholder="Ulangi password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* FIX 2: Lupa Password Link - Muncul kalau view login DAN gagal >= 3 kali */}
          {view === "login" && loginAttempts >= 3 && (
            <div className="text-right mt-1 animate-in slide-in-from-top-2 fade-in duration-500">
              <button
                type="button"
                onClick={() => {
                  setView("forgot");
                  resetForm();
                }}
                className="text-sm font-bold text-blue-500 hover:text-blue-700 hover:underline focus:outline-none flex items-center justify-end gap-1 w-full"
              >
                Lupa Password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-blue-200 transition-all flex justify-center items-center gap-2 mt-6"
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={20} />
            ) : view === "login" ? (
              "Masuk Portal"
            ) : view === "signup" ? (
              "Buat Akun"
            ) : (
              "Reset Password"
            )}
          </button>
        </form>

        {/* Footer Toggle Login/Signup */}
        {(view === "login" || view === "signup") && (
          <div className="mt-8 text-center">
            <p className="text-sm text-slate-500">
              {view === "login" ? "Pegawai baru?" : "Sudah punya akun?"}
              <button
                type="button"
                onClick={() => {
                  setView(view === "login" ? "signup" : "login");
                  resetForm();
                }}
                className="ml-2 font-bold text-blue-600 hover:underline focus:outline-none"
              >
                {view === "login" ? "Daftar di sini" : "Login di sini"}
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
