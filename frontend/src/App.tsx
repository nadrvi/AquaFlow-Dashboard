import React, { useEffect, useState } from 'react';
import AiAssistant from './components/AiAssistant';
import {
  Fish, Users, Droplets, LogOut, ArrowLeft, BarChart3, Database,
  Truck, Package, HeartPulse, ShoppingCart, Receipt, CreditCard, Star, Share2, Wrench
} from 'lucide-react';
import DashboardStats from './components/DashboardStats';
import MasterManager from './components/MasterManager';
import Login, { type User } from './components/Login';
import { apiRequest } from './api';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [pov, setPov] = useState<'select' | 'crud' | 'analyst'>('select');
  const [activeAdminTab, setActiveAdminTab] = useState<string>('ikan');
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    apiRequest<{ success: boolean; user: User }>('/api/session')
      .then(({ user }) => setCurrentUser(user))
      .catch(() => undefined)
      .finally(() => setIsCheckingSession(false));
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/logout', { method: 'POST' });
      setCurrentUser(null);
      setPov('select');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Gagal keluar dari akun.');
    }
  };

  if (!currentUser) {
    if (isCheckingSession) {
      return <div className="min-h-screen bg-slate-50" aria-label="Memeriksa sesi" />;
    }
    return <Login onLoginSuccess={(user) => { setCurrentUser(user); setPov('select'); }} />;
  }

  if (pov === 'select') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 font-sans select-none">
        <h1 className="text-4xl font-black text-slate-800 mb-2 italic flex items-center gap-3">
          <Fish className="text-blue-600" size={40}/> AquaFlow.
        </h1>
        <p className="text-slate-500 font-medium mb-12 text-center">
          Selamat datang, <span className="text-blue-600 font-bold">{currentUser.nama || currentUser.email}</span>. Mau masuk ke portal mana?
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl w-full">
          <button onClick={() => setPov('crud')} className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 hover:shadow-xl hover:border-blue-400 transition-all text-left">
            <div className="bg-blue-100 text-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
              <Database size={32} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Portal Admin (CRUD)</h2>
            <p className="text-slate-500 text-sm">Kelola data ikan, pelanggan, dan kualitas air ke dalam database.</p>
          </button>

          <button onClick={() => setPov('analyst')} className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 hover:shadow-xl hover:border-emerald-400 transition-all text-left">
            <div className="bg-emerald-100 text-emerald-600 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
              <BarChart3 size={32} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Portal Analyst</h2>
            <p className="text-slate-500 text-sm">Lihat statistik, grafik, dan performa bisnis secara visual.</p>
          </button>
        </div>

        <button onClick={handleLogout} className="mt-12 text-slate-400 hover:text-red-500 font-bold flex items-center gap-2 transition-colors px-6 py-2 rounded-full hover:bg-red-50">
          <LogOut size={18} /> Keluar Akun
        </button>
      </div>
    );
  }

  if (pov === 'analyst') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200 p-4 px-8 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button onClick={() => setPov('select')} className="text-slate-400 hover:text-blue-600 transition-colors" title="Kembali ke Pilihan">
              <ArrowLeft size={24} />
            </button>
            <Fish className="text-blue-600" size={24} />
            <h1 className="text-xl font-black text-slate-800 tracking-tight italic">AquaFlow Analyst</h1>
          </div>
          <button onClick={handleLogout} className="text-sm font-bold text-red-500 flex items-center gap-2 bg-red-50 px-4 py-2 rounded-lg hover:bg-red-100">
            <LogOut size={16} /> Keluar
          </button>
        </header>

        <main className="flex-1 p-4 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
          <DashboardStats />
        </main>

        <AiAssistant user={currentUser} />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
      <aside className="w-72 bg-slate-900 text-white flex flex-col p-4 relative">
        <div className="mb-6 px-2">
          <button onClick={() => setPov('select')} className="text-slate-400 hover:text-white flex items-center gap-2 text-sm font-bold mb-6 transition-colors">
            <ArrowLeft size={16} /> Kembali ke Pilihan
          </button>
          <h1 className="text-2xl font-black text-blue-400 italic flex items-center gap-2"><Fish/> AquaFlow.</h1>
          <p className="text-xs text-slate-400 mt-1 uppercase font-bold tracking-widest">Portal Admin</p>
        </div>

        <nav className="flex flex-col flex-1 overflow-y-auto pr-2 space-y-6 custom-scrollbar">
          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-2 px-3">Master Data</p>
            <div className="space-y-1">
              <MenuBtn icon={<Fish/>} label="Katalog Ikan" active={activeAdminTab==='ikan'} onClick={()=>setActiveAdminTab('ikan')}/>
              <MenuBtn icon={<Users/>} label="Data Pelanggan" active={activeAdminTab==='pelanggan'} onClick={()=>setActiveAdminTab('pelanggan')}/>
              <MenuBtn icon={<Truck/>} label="Supplier" active={activeAdminTab==='supplier'} onClick={()=>setActiveAdminTab('supplier')}/>
              <MenuBtn icon={<Share2/>} label="Saluran Pemesanan" active={activeAdminTab==='saluran_pemesanan'} onClick={()=>setActiveAdminTab('saluran_pemesanan')}/>
            </div>
          </div>

          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-2 px-3">Inventaris & Perawatan</p>
            <div className="space-y-1">
              <MenuBtn icon={<Package/>} label="Stok Ikan" active={activeAdminTab==='stok_ikan'} onClick={()=>setActiveAdminTab('stok_ikan')}/>
              <MenuBtn icon={<Droplets/>} label="Kualitas Air" active={activeAdminTab==='kualitas_air'} onClick={()=>setActiveAdminTab('kualitas_air')}/>
              <MenuBtn icon={<Wrench/>} label="Perawatan Aquarium" active={activeAdminTab==='perawatan_aquarium'} onClick={()=>setActiveAdminTab('perawatan_aquarium')}/>
              <MenuBtn icon={<HeartPulse/>} label="Riwayat Kesehatan" active={activeAdminTab==='riwayat_kesehatan'} onClick={()=>setActiveAdminTab('riwayat_kesehatan')}/>
            </div>
          </div>

          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-2 px-3">Transaksi & Sales</p>
            <div className="space-y-1">
              <MenuBtn icon={<ShoppingCart/>} label="Data Transaksi" active={activeAdminTab==='transaksi'} onClick={()=>setActiveAdminTab('transaksi')}/>
              <MenuBtn icon={<Receipt/>} label="Detail Transaksi" active={activeAdminTab==='detail_transaksi'} onClick={()=>setActiveAdminTab('detail_transaksi')}/>
              <MenuBtn icon={<CreditCard/>} label="Data Pembayaran" active={activeAdminTab==='pembayaran'} onClick={()=>setActiveAdminTab('pembayaran')}/>
              <MenuBtn icon={<Star/>} label="Review Pelanggan" active={activeAdminTab==='review_pelanggan'} onClick={()=>setActiveAdminTab('review_pelanggan')}/>
            </div>
          </div>
        </nav>

        <div className="pt-4 mt-4 border-t border-slate-800">
          <button onClick={handleLogout} className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl font-bold text-red-400 hover:bg-red-500/10 transition-all">
            <LogOut size={18} /> Keluar Akun
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {activeAdminTab === 'ikan' && (
            <MasterManager
              title="Katalog Ikan"
              tableName="ikan"
              columns={[
                { key: 'nama_ikan', label: 'Nama Ikan' },
                { key: 'spesies', label: 'Spesies' },
                { key: 'harga', label: 'Harga (Rp)', type: 'number' },
                { key: 'umur_bulan', label: 'Umur (Bulan)', type: 'number' },
              ]}
            />
          )}

          {activeAdminTab === 'pelanggan' && (
            <MasterManager
              title="Data Pelanggan"
              tableName="pelanggan"
              columns={[
                { key: 'nama', label: 'Nama Lengkap' },
                { key: 'email', label: 'Email' },
                { key: 'level_member', label: 'Level Member' },
                { key: 'poin', label: 'Poin', type: 'number' },
              ]}
            />
          )}

          {activeAdminTab === 'supplier' && (
            <MasterManager
              title="Supplier"
              tableName="supplier"
              columns={[
                { key: 'nama_supplier', label: 'Nama Supplier' },
                { key: 'rating', label: 'Rating', type: 'number' },
                { key: 'id_saluran', label: 'ID Saluran', type: 'number' },
              ]}
            />
          )}

          {activeAdminTab === 'saluran_pemesanan' && (
            <MasterManager
              title="Saluran Pemesanan"
              tableName="saluran_pemesanan"
              columns={[
                { key: 'nama_saluran', label: 'Nama Saluran' },
                { key: 'deskripsi', label: 'Deskripsi' },
              ]}
            />
          )}

          {activeAdminTab === 'stok_ikan' && (
            <MasterManager
              title="Stok Ikan"
              tableName="stok_ikan"
              columns={[
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'jumlah', label: 'Jumlah', type: 'number' },
                { key: 'last_update', label: 'Last Update' },
              ]}
            />
          )}

          {activeAdminTab === 'kualitas_air' && (
            <MasterManager
              title="Kualitas Air"
              tableName="kualitas_air"
              columns={[
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'ph', label: 'pH Air', type: 'number' },
                { key: 'suhu', label: 'Suhu (°C)', type: 'number' },
                { key: 'oksigen', label: 'Oksigen', type: 'number' },
                { key: 'tanggal_cek', label: 'Tanggal Cek' },
              ]}
            />
          )}

          {activeAdminTab === 'perawatan_aquarium' && (
            <MasterManager
              title="Perawatan Aquarium"
              tableName="perawatan_aquarium"
              columns={[
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'jenis_perawatan', label: 'Jenis Perawatan' },
                { key: 'keterangan', label: 'Keterangan' },
                { key: 'tanggal', label: 'Tanggal' },
              ]}
            />
          )}

          {activeAdminTab === 'riwayat_kesehatan' && (
            <MasterManager
              title="Riwayat Kesehatan"
              tableName="riwayat_kesehatan"
              columns={[
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'kondisi', label: 'Kondisi' },
                { key: 'tindakan', label: 'Tindakan' },
                { key: 'tanggal', label: 'Tanggal' },
              ]}
            />
          )}

          {activeAdminTab === 'transaksi' && (
            <MasterManager
              title="Data Transaksi"
              tableName="transaksi"
              columns={[
                { key: 'id_pelanggan', label: 'ID Pelanggan', type: 'number' },
                { key: 'tanggal', label: 'Tanggal' },
                { key: 'total', label: 'Total Belanja', type: 'number' },
                { key: 'id_saluran', label: 'ID Saluran', type: 'number' },
              ]}
            />
          )}

          {activeAdminTab === 'detail_transaksi' && (
            <MasterManager
              title="Detail Transaksi"
              tableName="detail_transaksi"
              columns={[
                { key: 'id_transaksi', label: 'ID Transaksi', type: 'number' },
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'jumlah', label: 'Qty', type: 'number' },
                { key: 'harga_saat_itu', label: 'Harga Saat Itu', type: 'number' },
              ]}
            />
          )}

          {activeAdminTab === 'pembayaran' && (
            <MasterManager
              title="Data Pembayaran"
              tableName="pembayaran"
              columns={[
                { key: 'id_transaksi', label: 'ID Transaksi', type: 'number' },
                { key: 'metode', label: 'Metode' },
                { key: 'status', label: 'Status Pembayaran' },
                { key: 'tanggal_bayar', label: 'Tanggal Bayar' },
                { key: 'bukti_pembayaran', label: 'Bukti Pembayaran' },
              ]}
            />
          )}

          {activeAdminTab === 'review_pelanggan' && (
            <MasterManager
              title="Review Pelanggan"
              tableName="review_pelanggan"
              columns={[
                { key: 'id_pelanggan', label: 'ID Pelanggan', type: 'number' },
                { key: 'id_ikan', label: 'ID Ikan', type: 'number' },
                { key: 'rating', label: 'Rating (1-5)', type: 'number' },
                { key: 'komentar', label: 'Komentar' },
                { key: 'id_transaksi', label: 'ID Transaksi', type: 'number' },
              ]}
            />
          )}
        </div>
      </main>

      <AiAssistant user={currentUser} currentTable={activeAdminTab} />
    </div>
  );
}

interface MenuBtnProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

const MenuBtn = ({ icon, label, active, onClick }: MenuBtnProps) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-all ${
      active
        ? 'bg-blue-600 text-white shadow-md shadow-blue-900/30'
        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    {icon} <span className="truncate">{label}</span>
  </button>
);