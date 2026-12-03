import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { env } from 'hono/adapter';
import { aquabotAgent } from './mastra/aquabot-agent.js';
import 'dotenv/config';
import OpenAI from 'openai';
import { number } from 'zod/v4'


config()

const app = new Hono()
app.use('/*', cors())

// Ambil dari .env file
const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_KEY
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('SUPABASE_URL dan SUPABASE_KEY harus diset di .env file')
}

export const supabase = createClient(supabaseUrl, supabaseKey)

// ==========================================
// 0. ROOT ENDPOINT
// ==========================================
app.get('/', (c) => {
  return c.json({
    message: 'AquaFlow Backend API',
    endpoints: {
      dashboard: '/api/dashboard',
      crud: '/api/crud/:table'
    }
  })
})

// ==========================================
// 1. ENDPOINT UNTUK DASHBOARD ANALYST
// ==========================================
app.get('/api/dashboard', async (c) => {
  // Kita tarik data dari tabel yang lebih banyak!
  const [ikan, pelanggan, transaksi, stok, review] = await Promise.all([
    supabase.from('ikan').select('*'),
    supabase.from('pelanggan').select('*'),
    supabase.from('transaksi').select('tanggal, total'),
    supabase.from('stok_ikan').select('jumlah'),
    supabase.from('review_pelanggan').select('rating')
  ]);

  // 1. OLAH PENDAPATAN
  let totalPendapatan = 0;
  const dataBulanan: Record<string, number> = {
    'Jan': 0, 'Feb': 0, 'Mar': 0, 'Apr': 0, 'Mei': 0, 'Jun': 0,
    'Jul': 0, 'Agt': 0, 'Sep': 0, 'Okt': 0, 'Nov': 0, 'Des': 0
  };

  if (transaksi.data) {
    transaksi.data.forEach((trx) => {
      totalPendapatan += (trx.total || 0);
      if (trx.tanggal && trx.total) {
        const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'][new Date(trx.tanggal).getMonth()];
        dataBulanan[bulan] += trx.total;
      }
    });
  }
  const grafikPenjualan = Object.keys(dataBulanan).map((key) => ({ bulan: key, revenue: dataBulanan[key] }));

  // 2. OLAH LEVEL PELANGGAN
  const levelCount: Record<string, number> = { 'Silver': 0, 'Gold': 0, 'Platinum': 0 };
  if (pelanggan.data) {
    pelanggan.data.forEach(p => {
      const level = p.level_member || 'Silver';
      if (levelCount[level] !== undefined) levelCount[level]++;
    });
  }
  const grafikLevel = Object.keys(levelCount).map(key => ({ name: key, value: levelCount[key] }));

  // 3. OLAH SPESIES IKAN
  const spesiesCount: Record<string, number> = {};
  if (ikan.data) {
    ikan.data.forEach(i => {
      const sp = i.spesies || 'Lainnya';
      spesiesCount[sp] = (spesiesCount[sp] || 0) + 1;
    });
  }
  const grafikSpesies = Object.keys(spesiesCount)
    .map(key => ({ spesies: key, jumlah: spesiesCount[key] }))
    .sort((a, b) => b.jumlah - a.jumlah).slice(0, 5);

  // 4. HITUNG TOTAL STOK (BARU)
  let totalStok = 0;
  if (stok.data) {
    stok.data.forEach(s => { totalStok += (s.jumlah || 0) });
  }

  // 5. HITUNG RATA-RATA RATING (BARU)
  let rataRataRating = 0;
  if (review.data && review.data.length > 0) {
    let totalBintang = 0;
    review.data.forEach(r => { totalBintang += (r.rating || 0) });
    rataRataRating = totalBintang / review.data.length;
  }

  return c.json({
    success: true,
    data: {
      totalIkan: ikan.data?.length || 0,
      totalPelanggan: pelanggan.data?.length || 0,
      totalPendapatan,
      totalStok, // Kirim ke frontend
      rataRataRating: rataRataRating.toFixed(1), // Dibulatkan 1 angka di belakang koma
      grafikPenjualan,
      grafikLevel,
      grafikSpesies
    }
  });
});
// ==========================================
// ENDPOINT LOGIN & SIGNUP (TANPA ROLE)
// ==========================================

// --- BAGIAN LOGIN ---
app.post('/api/login', async (c) => {
  const body = await c.req.json();
  const { data, error } = await supabase
    .from('users')
    // CUMA AMBIL ID, EMAIL, DAN NAMA
    .select('id_user, email, nama')
    .eq('email', body.email || '')
    .eq('password_hash', body.password || '')
    .single();

  if (error || !data) {
    return c.json({ success: false, message: 'Email atau password salah bos!' }, 401);
  }
  return c.json({ success: true, user: data });
});

// --- BAGIAN SIGN UP ---
app.post('/api/signup', async (c) => {
  const body = await c.req.json();
  if (!body.email || !body.password) {
    return c.json({ success: false, message: 'Email dan password wajib diisi!' }, 400);
  }

  const { data, error } = await supabase
    .from('users')
    .insert([{ email: body.email, password_hash: body.password, nama: body.nama || null }])
    // CUMA AMBIL ID, EMAIL, DAN NAMA
    .select('id_user, email, nama')
    .single();

  if (error) {
    console.error("ERROR SUPABASE:", error);
    return c.json({ success: false, message: `Gagal dari Supabase: ${error.message}` }, 400);
  }

  // LANGSUNG BALIKIN DATA MURNI, GAK PERLU DI-AKALIN LAGI!
  return c.json({ success: true, user: data });
});

// ==========================================
// ENDPOINT LUPA PASSWORD (RESET)
// ==========================================
app.post('/api/reset-password', async (c) => {
  interface ResetRequest {
    email?: string;
    newPassword?: string;
  }

  const body = await c.req.json<ResetRequest>();

  if (!body.email || !body.newPassword) {
    return c.json({ success: false, message: 'Email dan password baru wajib diisi bos!' }, 400);
  }

  // 1. Cek dulu apakah emailnya beneran ada di database
  const { data: userExist, error: checkError } = await supabase
    .from('users')
    .select('id_user')
    .eq('email', body.email)
    .single();

  if (checkError || !userExist) {
    return c.json({ success: false, message: 'Email tidak terdaftar di sistem!' }, 404);
  }

  // 2. Kalau ada, langsung timpa password lamanya
  const { error: updateError } = await supabase
    .from('users')
    .update({ password_hash: body.newPassword })
    .eq('email', body.email);

  if (updateError) {
    console.error("ERROR RESET:", updateError);
    return c.json({ success: false, message: `Gagal reset dari Supabase: ${updateError.message}` }, 400);
  }

  return c.json({ success: true, message: 'Password berhasil di-reset!' });
});
// ==========================================
// 3. DYNAMIC CRUD ENGINE (1 Endpoint buat 14 Tabel!)
// ==========================================

// Peta Primary Key sesuai SQL lu
const pkMap: Record<string, string> = {
  'ikan': 'id_ikan', 'pelanggan': 'id_pelanggan', 'transaksi': 'id_transaksi',
  'detail_transaksi': 'id_detail', 'pembayaran': 'id_pembayaran', 'kualitas_air': 'id_kualitas',
  'perawatan_aquarium': 'id_perawatan', 'review_pelanggan': 'id_review',
  'riwayat_kesehatan': 'id_riwayat', 'saluran_pemesanan': 'id_saluran',
  'stok_ikan': 'id_stok', 'supplier': 'id_supplier', 'users': 'id_user'
}

app.get('/api/crud/:table', async (c) => {
  const table = c.req.param('table')
  const { data, error } = await supabase.from(table).select('*').order(pkMap[table] || 'id', { ascending: false })
  return c.json({ success: !error, data })
})

app.post('/api/crud/:table', async (c) => {
  const table = c.req.param('table')
  const body = await c.req.json()
  const { data, error } = await supabase.from(table).insert([body]).select()
  return c.json({ success: !error, data, message: error?.message })
})

app.put('/api/crud/:table/:id', async (c) => {
  const table = c.req.param('table')
  const id = c.req.param('id')
  const body = await c.req.json()
  const pk = pkMap[table] || 'id'
  const { data, error } = await supabase.from(table).update(body).eq(pk, id).select()
  return c.json({ success: !error, data, message: error?.message })
})

app.delete('/api/crud/:table/:id', async (c) => {
  const table = c.req.param('table')
  const id = c.req.param('id')
  const pk = pkMap[table] || 'id'
  const { error } = await supabase.from(table).delete().eq(pk, id)
  return c.json({ success: !error, message: error?.message })
})

// ==========================================
// AI DATABASE ACTION CONFIG
// ==========================================
const aiTableConfig: Record<
  string,
  {
    columns: string[];
    required: string[];
    numberColumns?: string[];
  }
> = {
  ikan: {
    columns: ['nama_ikan', 'spesies', 'harga', 'umur_bulan'],
    required: ['nama_ikan', 'harga'],
    numberColumns: ['harga', 'umur_bulan'],
  },

  pelanggan: {
    columns: ['nama', 'email', 'level_member', 'poin'],
    required: ['nama'],
    numberColumns: ['poin'],
  },

  stok_ikan: {
    columns: ['id_ikan', 'jumlah', 'last_update'],
    required: ['id_ikan', 'jumlah'],
    numberColumns: ['id_ikan', 'jumlah'],
  },

  transaksi: {
    columns: ['id_pelanggan', 'tanggal', 'total', 'id_saluran'],
    required: ['id_pelanggan'],
    numberColumns: ['id_pelanggan', 'total', 'id_saluran'],
  },

  detail_transaksi: {
    columns: ['id_transaksi', 'id_ikan', 'jumlah', 'harga_saat_itu'],
    required: ['id_transaksi', 'id_ikan', 'jumlah', 'harga_saat_itu'],
    numberColumns: ['id_transaksi', 'id_ikan', 'jumlah', 'harga_saat_itu'],
  },

  pembayaran: {
    columns: ['id_transaksi', 'metode', 'status', 'tanggal_bayar', 'bukti_pembayaran'],
    required: ['id_transaksi'],
    numberColumns: ['id_transaksi'],
  },

  review_pelanggan: {
    columns: ['id_pelanggan', 'id_ikan', 'rating', 'komentar', 'id_transaksi'],
    required: ['id_pelanggan', 'id_ikan', 'rating'],
    numberColumns: ['id_pelanggan', 'id_ikan', 'rating', 'id_transaksi'],
  },

  kualitas_air: {
    columns: ['id_ikan', 'ph', 'suhu', 'oksigen', 'tanggal_cek'],
    required: ['id_ikan'],
    numberColumns: ['id_ikan', 'ph', 'suhu', 'oksigen'],
  },

  perawatan_aquarium: {
    columns: ['id_ikan', 'jenis_perawatan', 'keterangan', 'tanggal'],
    required: ['id_ikan'],
    numberColumns: ['id_ikan'],
  },

  riwayat_kesehatan: {
    columns: ['id_ikan', 'kondisi', 'tindakan', 'tanggal'],
    required: ['id_ikan'],
    numberColumns: ['id_ikan'],
  },

  saluran_pemesanan: {
    columns: ['nama_saluran', 'deskripsi'],
    required: ['nama_saluran'],
  },

  supplier: {
    columns: ['nama_supplier', 'rating', 'id_saluran'],
    required: ['nama_supplier'],
    numberColumns: ['rating', 'id_saluran'],
  },

  ikan_supplier: {
    columns: ['id_ikan', 'id_supplier', 'tanggal_supply'],
    required: ['id_ikan', 'id_supplier'],
    numberColumns: ['id_ikan', 'id_supplier'],
  },
};

function buildSchemaText() {
  return Object.entries(aiTableConfig)
    .map(([table, config]) => {
      const requiredText = config.required?.length ? `required: ${config.required.join(', ')}` : 'required: none';
      const numberText = config.numberColumns?.length ? `numberColumns: ${config.numberColumns.join(', ')}` : '';
      return `${table}: columns: ${config.columns.join(', ')}${numberText ? `; ${numberText}` : ''}; ${requiredText}`;
    })
    .join('\n');
}

// ==========================================
// HELPER JSON AI
// ==========================================
function extractJsonFromAI(text: string) {
  const cleaned = text
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('Response AI bukan JSON valid.');
  }

  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

// ==========================================
// HELPER VALIDASI INSERT
// ==========================================
function cleanInsertData(table: string, rawData: Record<string, any>) {
  const config = aiTableConfig[table];

  if (!config) {
    throw new Error(`Tabel ${table} tidak diizinkan untuk input via AI.`);
  }

  const cleaned: Record<string, any> = {};
  const numberColumns = config.numberColumns || [];

  for (const column of config.columns) {
    const value = rawData?.[column];

    if (value === undefined || value === null || value === '') {
      continue;
    }

    if (numberColumns.includes(column)) {
      const numericValue = Number(value);

      if (!Number.isFinite(numericValue)) {
        throw new Error(`Kolom ${column} harus berupa angka.`);
      }

      cleaned[column] = numericValue;
    } else {
      cleaned[column] = value;
    }
  }

  if (table === 'stok_ikan' && !cleaned.last_update) {
    cleaned.last_update = new Date().toISOString();
  }

  const missingRequired = config.required.filter(
    (column) =>
      cleaned[column] === undefined ||
      cleaned[column] === null ||
      cleaned[column] === ''
  );

  if (missingRequired.length > 0) {
    throw new Error(
      `Data kurang lengkap. Kolom wajib: ${missingRequired.join(', ')}`
    );
  }

  if (table === 'review_pelanggan') {
    if (cleaned.rating < 1 || cleaned.rating > 5) {
      throw new Error('Rating harus antara 1 sampai 5.');
    }
  }

  if (table === 'ikan') {
    if (cleaned.harga < 0) {
      throw new Error('Harga ikan tidak boleh minus.');
    }

    if (cleaned.umur_bulan !== undefined && cleaned.umur_bulan < 0) {
      throw new Error('Umur ikan tidak boleh minus.');
    }
  }

  if (table === 'stok_ikan') {
    if (cleaned.jumlah < 0) {
      throw new Error('Jumlah stok tidak boleh minus.');
    }
  }

  return cleaned;
}

// ==========================================
// HELPER BULK INSERT
// ==========================================
function cleanBulkInsertData(table: string, rawRows: any[]) {
  if (!Array.isArray(rawRows)) {
    throw new Error('Data bulk harus berupa array.');
  }

  if (rawRows.length === 0) {
    throw new Error('Data bulk kosong.');
  }

  if (rawRows.length > 20) {
    throw new Error('Maksimal input via AI adalah 20 data sekali jalan.');
  }

  return rawRows.map((row) => cleanInsertData(table, row));
}

// ==========================================
// HELPER JUMLAH DATA DARI PROMPT
// ==========================================
function getRequestedCount(text: string, defaultCount = 10) {
  const match = text.match(/\b(\d{1,2})\b/);
  const count = match ? Number(match[1]) : defaultCount;

  if (!Number.isFinite(count) || count <= 0) {
    return defaultCount;
  }

  return Math.min(count, 20);
}

// ==========================================
// DATA IKAN AUTO GENERATE TANPA AI
// ==========================================
const fishSeedData = [
  { nama_ikan: 'Koi Kohaku', spesies: 'Cyprinus rubrofuscus', harga: 75000, umur_bulan: 8 },
  { nama_ikan: 'Cupang Halfmoon', spesies: 'Betta splendens', harga: 35000, umur_bulan: 5 },
  { nama_ikan: 'Guppy Moscow Blue', spesies: 'Poecilia reticulata', harga: 25000, umur_bulan: 4 },
  { nama_ikan: 'Molly Black', spesies: 'Poecilia sphenops', harga: 18000, umur_bulan: 3 },
  { nama_ikan: 'Platy Mickey Mouse', spesies: 'Xiphophorus maculatus', harga: 15000, umur_bulan: 3 },
  { nama_ikan: 'Neon Tetra', spesies: 'Paracheirodon innesi', harga: 12000, umur_bulan: 4 },
  { nama_ikan: 'Discus Blue Diamond', spesies: 'Symphysodon aequifasciatus', harga: 220000, umur_bulan: 10 },
  { nama_ikan: 'Arwana Silver', spesies: 'Osteoglossum bicirrhosum', harga: 350000, umur_bulan: 12 },
  { nama_ikan: 'Oscar Tiger', spesies: 'Astronotus ocellatus', harga: 65000, umur_bulan: 7 },
  { nama_ikan: 'Louhan Kamfa', spesies: 'Flowerhorn cichlid', harga: 180000, umur_bulan: 9 },
  { nama_ikan: 'Corydoras Panda', spesies: 'Corydoras panda', harga: 30000, umur_bulan: 5 },
  { nama_ikan: 'Manfish Marble', spesies: 'Pterophyllum scalare', harga: 45000, umur_bulan: 6 },
  { nama_ikan: 'Goldfish Oranda', spesies: 'Carassius auratus', harga: 55000, umur_bulan: 7 },
  { nama_ikan: 'Rainbowfish Boesemani', spesies: 'Melanotaenia boesemani', harga: 60000, umur_bulan: 6 },
  { nama_ikan: 'Zebra Danio', spesies: 'Danio rerio', harga: 10000, umur_bulan: 3 },
  { nama_ikan: 'Red Tail Shark', spesies: 'Epalzeorhynchos bicolor', harga: 40000, umur_bulan: 6 },
  { nama_ikan: 'Bala Shark', spesies: 'Balantiocheilos melanopterus', harga: 50000, umur_bulan: 8 },
  { nama_ikan: 'Pleco Albino', spesies: 'Hypostomus plecostomus', harga: 70000, umur_bulan: 9 },
  { nama_ikan: 'Gurame Padang', spesies: 'Osphronemus goramy', harga: 30000, umur_bulan: 5 },
  { nama_ikan: 'Channa Barca', spesies: 'Channa barca', harga: 500000, umur_bulan: 14 },
];

function generateFishRows(count: number) {
  return fishSeedData
    .slice(0, count)
    .map((fish) => cleanInsertData('ikan', fish));
}



// ==========================================
// ENDPOINT AI CHAT - MASTRA AGENT MODE B
// ==========================================
app.post('/api/ai-chat', async (c) => {
  try {
    const body = await c.req.json();

    const message =
      typeof body.message === 'string'
        ? body.message.trim()
        : '';

    const history = Array.isArray(body.history) ? body.history : [];

    const userName =
      typeof body.user?.nama === 'string' && body.user.nama.trim()
        ? body.user.nama.trim()
        : typeof body.user?.email === 'string' && body.user.email.trim()
          ? body.user.email.trim()
          : 'bos';

    const currentTable =
      typeof body.currentTable === 'string'
        ? body.currentTable.trim()
        : '';

    if (!message) {
      return c.json({
        success: false,
        reply: 'Pesan tidak boleh kosong, bro.',
      });
    }

    const AI_DEMO_MODE = process.env.AI_DEMO_MODE === 'true';
    const lowerMessage = message.toLowerCase();

    const actionWords =
      lowerMessage.includes('input') ||
      lowerMessage.includes('masukin') ||
      lowerMessage.includes('tambah') ||
      lowerMessage.includes('buatkan') ||
      lowerMessage.includes('generate') ||
      lowerMessage.includes('isi');

    const summaryWords =
      lowerMessage.includes('cek data') ||
      lowerMessage.includes('data toko') ||
      lowerMessage.includes('data gua') ||
      lowerMessage.includes('omset') ||
      lowerMessage.includes('stok') ||
      lowerMessage.includes('rating') ||
      lowerMessage.includes('jumlah pelanggan') ||
      lowerMessage.includes('jumlah ikan') ||
      lowerMessage.includes('cek katalog');

    const tableKeywordMap: Record<string, string> = {
      'katalog ikan': 'ikan',
      'data ikan': 'ikan',
      'ikan': 'ikan',

      'data pelanggan': 'pelanggan',
      'pelanggan': 'pelanggan',
      'customer': 'pelanggan',
      'pembeli': 'pelanggan',

      'supplier': 'supplier',
      'saluran': 'saluran_pemesanan',
      'saluran pemesanan': 'saluran_pemesanan',

      'stok ikan': 'stok_ikan',
      'stok': 'stok_ikan',

      'kualitas air': 'kualitas_air',
      'perawatan aquarium': 'perawatan_aquarium',
      'perawatan': 'perawatan_aquarium',
      'riwayat kesehatan': 'riwayat_kesehatan',
      'kesehatan': 'riwayat_kesehatan',

      'transaksi': 'transaksi',
      'detail transaksi': 'detail_transaksi',
      'pembayaran': 'pembayaran',
      'review': 'review_pelanggan',
      'review pelanggan': 'review_pelanggan',
    };

    const allowedTables = [
      'ikan',
      'pelanggan',
      'supplier',
      'saluran_pemesanan',
      'stok_ikan',
      'kualitas_air',
      'perawatan_aquarium',
      'riwayat_kesehatan',
      'transaksi',
      'detail_transaksi',
      'pembayaran',
      'review_pelanggan',
      'ikan_supplier',
    ];

    const resolveTargetTable = () => {
      for (const keyword of Object.keys(tableKeywordMap)) {
        if (lowerMessage.includes(keyword)) {
          return tableKeywordMap[keyword];
        }
      }

      if (allowedTables.includes(currentTable)) {
        return currentTable;
      }

      return '';
    };

    const getRequestedCount = (text: string, defaultCount = 10) => {
      const match = text.match(/\b(\d{1,2})\b/);
      const count = match ? Number(match[1]) : defaultCount;

      if (!Number.isFinite(count) || count <= 0) return defaultCount;
      return Math.min(count, 20);
    };

    const getToday = () => new Date().toISOString().slice(0, 10);

    const targetTable = resolveTargetTable();

    const wantsInsert = actionWords && !!targetTable;

    const wantsUserIdentity =
      lowerMessage.includes('siapa gua') ||
      lowerMessage.includes('gua siapa') ||
      lowerMessage.includes('nama gua siapa') ||
      lowerMessage.includes('siapa nama gua') ||
      lowerMessage.includes('nama aku siapa') ||
      lowerMessage.includes('siapa aku');

    const wantsDeleteFishCatalog =
      (
        lowerMessage.includes('hapus') ||
        lowerMessage.includes('delete') ||
        lowerMessage.includes('kosongkan') ||
        lowerMessage.includes('bersihin') ||
        lowerMessage.includes('clear')
      ) &&
      (
        lowerMessage.includes('katalog ikan') ||
        lowerMessage.includes('data ikan') ||
        lowerMessage.includes('ikan')
      );

    const isDeleteFishConfirmed =
      lowerMessage.includes('konfirmasi hapus katalog ikan') ||
      lowerMessage.includes('ya hapus katalog ikan') ||
      lowerMessage.includes('hapus permanen katalog ikan');

    const isDemoCommand =
      wantsInsert ||
      summaryWords ||
      wantsUserIdentity ||
      wantsDeleteFishCatalog;

    const getFirstId = async (table: string, idColumn: string) => {
      const { data, error } = await supabase
        .from(table)
        .select(idColumn)
        .limit(1);

      if (error) throw new Error(error.message);

      const firstRow = data?.[0] as Record<string, any> | undefined;

      return firstRow?.[idColumn] ?? null;
    };

    const makeRowsForTable = async (table: string, count: number) => {
      const today = getToday();
      const stamp = Date.now();

      const idIkan = await getFirstId('ikan', 'id_ikan');
      const idPelanggan = await getFirstId('pelanggan', 'id_pelanggan');
      const idTransaksi = await getFirstId('transaksi', 'id_transaksi');
      const idSaluran = await getFirstId('saluran_pemesanan', 'id_saluran');
      const idSupplier = await getFirstId('supplier', 'id_supplier');

      const rowsMap: Record<string, any[]> = {
        ikan: [
          { nama_ikan: 'Koi Kohaku', spesies: 'Cyprinus rubrofuscus', harga: 75000, umur_bulan: 8 },
          { nama_ikan: 'Cupang Halfmoon', spesies: 'Betta splendens', harga: 35000, umur_bulan: 5 },
          { nama_ikan: 'Guppy Moscow Blue', spesies: 'Poecilia reticulata', harga: 25000, umur_bulan: 4 },
          { nama_ikan: 'Molly Black', spesies: 'Poecilia sphenops', harga: 18000, umur_bulan: 3 },
          { nama_ikan: 'Neon Tetra', spesies: 'Paracheirodon innesi', harga: 12000, umur_bulan: 4 },
          { nama_ikan: 'Discus Blue Diamond', spesies: 'Symphysodon aequifasciatus', harga: 220000, umur_bulan: 10 },
          { nama_ikan: 'Arwana Silver', spesies: 'Osteoglossum bicirrhosum', harga: 350000, umur_bulan: 12 },
          { nama_ikan: 'Oscar Tiger', spesies: 'Astronotus ocellatus', harga: 65000, umur_bulan: 7 },
          { nama_ikan: 'Louhan Kamfa', spesies: 'Flowerhorn cichlid', harga: 180000, umur_bulan: 9 },
          { nama_ikan: 'Goldfish Oranda', spesies: 'Carassius auratus', harga: 55000, umur_bulan: 7 },
        ],

        pelanggan: [
          { nama: 'Budi Santoso', email: `budi.santoso.${stamp}.1@mail.com`, level_member: 'Silver', poin: 10 },
          { nama: 'Siti Aisyah', email: `siti.aisyah.${stamp}.2@mail.com`, level_member: 'Gold', poin: 50 },
          { nama: 'Andi Pratama', email: `andi.pratama.${stamp}.3@mail.com`, level_member: 'Platinum', poin: 100 },
          { nama: 'Rina Lestari', email: `rina.lestari.${stamp}.4@mail.com`, level_member: 'Silver', poin: 15 },
          { nama: 'Dewi Anggraini', email: `dewi.anggraini.${stamp}.5@mail.com`, level_member: 'Gold', poin: 60 },
          { nama: 'Fajar Nugroho', email: `fajar.nugroho.${stamp}.6@mail.com`, level_member: 'Silver', poin: 20 },
          { nama: 'Nabila Putri', email: `nabila.putri.${stamp}.7@mail.com`, level_member: 'Platinum', poin: 120 },
          { nama: 'Rizky Ramadhan', email: `rizky.ramadhan.${stamp}.8@mail.com`, level_member: 'Gold', poin: 75 },
          { nama: 'Maya Sari', email: `maya.sari.${stamp}.9@mail.com`, level_member: 'Silver', poin: 25 },
          { nama: 'Dimas Wijaya', email: `dimas.wijaya.${stamp}.10@mail.com`, level_member: 'Gold', poin: 80 },
        ],

        saluran_pemesanan: [
          { nama_saluran: 'Website AquaFlow', deskripsi: 'Pemesanan melalui website resmi' },
          { nama_saluran: 'WhatsApp Admin', deskripsi: 'Pemesanan melalui chat WhatsApp' },
          { nama_saluran: 'Marketplace', deskripsi: 'Pemesanan melalui marketplace online' },
          { nama_saluran: 'Offline Store', deskripsi: 'Pemesanan langsung di toko' },
        ],

        supplier: [
          { nama_supplier: 'CV Mina Jaya', rating: 4, id_saluran: idSaluran || null },
          { nama_supplier: 'Tirta Fish Farm', rating: 5, id_saluran: idSaluran || null },
          { nama_supplier: 'Nusantara Aquarium', rating: 4, id_saluran: idSaluran || null },
          { nama_supplier: 'Aqua Mandiri', rating: 3, id_saluran: idSaluran || null },
        ],

        stok_ikan: idIkan
          ? [
            { id_ikan: idIkan, jumlah: 20, last_update: new Date().toISOString() },
            { id_ikan: idIkan, jumlah: 15, last_update: new Date().toISOString() },
            { id_ikan: idIkan, jumlah: 30, last_update: new Date().toISOString() },
          ]
          : [],

        kualitas_air: idIkan
          ? [
            { id_ikan: idIkan, ph: 7.2, suhu: 27, oksigen: 6.5, tanggal_cek: today },
            { id_ikan: idIkan, ph: 7.0, suhu: 28, oksigen: 6.8, tanggal_cek: today },
            { id_ikan: idIkan, ph: 6.9, suhu: 26, oksigen: 6.2, tanggal_cek: today },
          ]
          : [],

        perawatan_aquarium: idIkan
          ? [
            { id_ikan: idIkan, jenis_perawatan: 'Ganti Air', keterangan: 'Mengganti 30% air aquarium', tanggal: today },
            { id_ikan: idIkan, jenis_perawatan: 'Bersihkan Filter', keterangan: 'Membersihkan filter aquarium', tanggal: today },
            { id_ikan: idIkan, jenis_perawatan: 'Cek pH', keterangan: 'Pengecekan pH air rutin', tanggal: today },
          ]
          : [],

        riwayat_kesehatan: idIkan
          ? [
            { id_ikan: idIkan, kondisi: 'Sehat', tindakan: 'Monitoring rutin', tanggal: today },
            { id_ikan: idIkan, kondisi: 'Perlu Observasi', tindakan: 'Pisahkan sementara', tanggal: today },
            { id_ikan: idIkan, kondisi: 'Sehat', tindakan: 'Pemberian vitamin', tanggal: today },
          ]
          : [],

        transaksi: idPelanggan
          ? [
            { id_pelanggan: idPelanggan, tanggal: today, total: 150000, id_saluran: idSaluran || null },
            { id_pelanggan: idPelanggan, tanggal: today, total: 225000, id_saluran: idSaluran || null },
            { id_pelanggan: idPelanggan, tanggal: today, total: 90000, id_saluran: idSaluran || null },
          ]
          : [],

        detail_transaksi: idTransaksi && idIkan
          ? [
            { id_transaksi: idTransaksi, id_ikan: idIkan, jumlah: 2, harga_saat_itu: 75000 },
            { id_transaksi: idTransaksi, id_ikan: idIkan, jumlah: 1, harga_saat_itu: 35000 },
          ]
          : [],

        pembayaran: idTransaksi
          ? [
            { id_transaksi: idTransaksi, metode: 'Transfer Bank', status: 'Lunas', tanggal_bayar: today, bukti_pembayaran: 'bukti-transfer-demo.jpg' },
            { id_transaksi: idTransaksi, metode: 'QRIS', status: 'Lunas', tanggal_bayar: today, bukti_pembayaran: 'bukti-qris-demo.jpg' },
          ]
          : [],

        review_pelanggan: idPelanggan && idIkan
          ? [
            { id_pelanggan: idPelanggan, id_ikan: idIkan, rating: 5, komentar: 'Ikannya sehat dan bagus.', id_transaksi: idTransaksi || null },
            { id_pelanggan: idPelanggan, id_ikan: idIkan, rating: 4, komentar: 'Pelayanan cepat dan ramah.', id_transaksi: idTransaksi || null },
          ]
          : [],

        ikan_supplier: idIkan && idSupplier
          ? [
            { id_ikan: idIkan, id_supplier: idSupplier, tanggal_supply: today },
          ]
          : [],
      };

      return rowsMap[table] || [];
    };

    if (AI_DEMO_MODE && isDemoCommand) {
      if (wantsUserIdentity) {
        return c.json({
          success: true,
          reply: `Lu ${userName}, bro. Gua ambil dari akun yang lagi login.`,
          mode: 'demo-user-name',
        });
      }

      if (wantsDeleteFishCatalog) {
        if (!isDeleteFishConfirmed) {
          return c.json({
            success: true,
            reply: 'Waduh bro, hapus semua katalog ikan itu aksi besar. Kalau yakin, ketik: "konfirmasi hapus katalog ikan".',
            mode: 'demo-delete-confirmation-needed',
          });
        }

        const { error } = await supabase
          .from('ikan')
          .delete()
          .neq('id_ikan', 0);

        if (error) {
          return c.json({
            success: false,
            reply: `Gagal hapus katalog ikan, bro. Error: ${error.message}`,
            mode: 'demo-delete-fish-error',
          });
        }

        return c.json({
          success: true,
          reply: 'Siap bro, katalog ikan berhasil gua hapus.',
          mode: 'demo-delete-fish-success',
          table: 'ikan',
          shouldRefresh: true,
        });
      }

      if (wantsInsert) {
        const count = getRequestedCount(message, 10);
        const rows = await makeRowsForTable(targetTable, count);

        if (rows.length === 0) {
          return c.json({
            success: false,
            reply: `Belum bisa input ke tabel ${targetTable}, bro. Kemungkinan tabel ini butuh data relasi dulu, misalnya data ikan, pelanggan, transaksi, supplier, atau saluran pemesanan.`,
            mode: 'demo-insert-missing-relation',
          });
        }

        const { data, error } = await supabase
          .from(targetTable)
          .insert(rows.slice(0, count))
          .select();

        if (error) {
          return c.json({
            success: false,
            reply: `Gagal input data ke tabel ${targetTable}, bro. Error: ${error.message}`,
            mode: 'demo-generic-insert-error',
          });
        }

        return c.json({
          success: true,
          reply: `Siap bro, ${data?.length || rows.length} data berhasil gua masukin ke tabel ${targetTable}.`,
          mode: 'demo-generic-insert-success',
          table: targetTable,
          shouldRefresh: true,
        });
      }

      if (summaryWords) {
        const [ikanRes, pelangganRes, stokRes, transaksiRes, reviewRes] =
          await Promise.all([
            supabase.from('ikan').select('id_ikan'),
            supabase.from('pelanggan').select('id_pelanggan'),
            supabase.from('stok_ikan').select('jumlah'),
            supabase.from('transaksi').select('total'),
            supabase.from('review_pelanggan').select('rating'),
          ]);

        const totalIkan = ikanRes.data?.length ?? 0;
        const totalPelanggan = pelangganRes.data?.length ?? 0;

        const totalStok =
          stokRes.data?.reduce((acc, row) => acc + Number(row.jumlah || 0), 0) ?? 0;

        const totalOmset =
          transaksiRes.data?.reduce((acc, row) => acc + Number(row.total || 0), 0) ?? 0;

        const rating =
          reviewRes.data && reviewRes.data.length > 0
            ? (
              reviewRes.data.reduce((acc, row) => acc + Number(row.rating || 0), 0) /
              reviewRes.data.length
            ).toFixed(1)
            : '0.0';

        return c.json({
          success: true,
          reply: `Data toko lu sekarang: katalog ikan ${totalIkan} data, pelanggan ${totalPelanggan} orang, stok ${totalStok} ekor, omset Rp ${totalOmset.toLocaleString('id-ID')}, rating ${rating}/5.0.`,
          mode: 'demo-store-summary',
        });
      }
    }

    const messages = [
      {
        role: 'system',
        content: `
Nama user login: ${userName}.
Kalau user tanya identitas dirinya, jawab berdasarkan nama user login ini.
`,
      },
      ...history
        .filter((h: any) => h && typeof h.text === 'string')
        .slice(-8)
        .map((h: any) => ({
          role: h.sender === 'user' ? 'user' : 'assistant',
          content: h.text,
        })),
      {
        role: 'user',
        content: message,
      },
    ] as any;

    const result = await aquabotAgent.generate(messages);

    const text =
      typeof result?.text === 'string'
        ? result.text
        : 'Siap bro, request lu sudah gua proses.';

    // Mastra/tool result shape bisa beda tergantung versi,
    // jadi frontend refresh sementara pakai deteksi teks/action keyword ringan.
    const lowerText = text.toLowerCase();
    const shouldRefresh =
      lowerText.includes('berhasil') &&
      (
        lowerText.includes('masukin') ||
        lowerText.includes('input') ||
        lowerText.includes('hapus') ||
        lowerText.includes('katalog') ||
        lowerText.includes('pelanggan')
      );

    return c.json({
      success: true,
      reply: text,
      mode: 'mastra-agent',
      shouldRefresh,
    });
  } catch (err: any) {
    console.error('MASTRA AQUABOT ERROR:', err?.message || err);

    return c.json({
      success: false,
      reply: `Aduh bro, Mastra Agent lagi error. Detail: ${err?.message || 'Unknown error'}`,
    });
  }
});
serve({ fetch: app.fetch, port: 8787 })
console.log('Backend AquaFlow nyala di http://localhost:8787')