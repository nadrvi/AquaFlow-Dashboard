export interface Ikan {
  id_ikan?: number;
  nama_ikan: string;
  spesies: string;
  harga: number;
  umur_bulan: number;
}

export interface Pelanggan {
  id_pelanggan?: number;
  nama: string;
  email: string;
  level_member: 'Silver' | 'Gold' | 'Platinum';
  poin: number;
}

export interface KualitasAir {
  id_kualitas?: number;
  id_ikan: number;
  ph: number;
  suhu: number;
  oksigen: number;
  tanggal_cek?: string;
}

export interface User {
  id_user: number;
  email: string;
  role: 'admin' | 'staff' | 'customer';
}