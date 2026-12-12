const STORE_INFO = {
  name: 'Geprek Mahasiswa',
  hours: 'Senin – Sabtu: 08.30 – 17.00 WIB',
  closedDay: 'Minggu: Tutup',
  address: 'Jl. Pembangunan No.117, Padang Bulan, Kec. Medan Baru, Kota Medan, Sumatera Utara 20155',
  phone: '0895-1044-6329',
  whatsappUrl: 'https://wa.me/6289510446329',
};

const SPICE_LEVELS = [
  {
    level: 1,
    label: 'Level 1 (Sedikit)',
    description: 'Takaran sambal sedikit, pedas ringan dan cocok untuk yang tidak terlalu suka pedas.',
    tier: 'mild',
  },
  {
    level: 2,
    label: 'Level 2 (Sedang)',
    description: 'Takaran sambal sedang, pedas pas dan nikmat favorit mahasiswa.',
    tier: 'medium',
  },
  {
    level: 3,
    label: 'Level 3 (Banyak)',
    description: 'Takaran sambal banyak, pedas nendang untuk pencinta pedas.',
    tier: 'hot',
  },
];

const ORDER_GUIDE = [
  '1. Buka halaman Menu lalu pilih paket atau tambahan yang kamu mau.',
  '2. Klik "+ Keranjang" pada menu pilihanmu.',
  '3. Buka halaman Keranjang — untuk menu Paket Geprek, kamu bisa langsung memilih atau mengubah level pedas (Level 1 (Sedikit), Level 2 (Sedang), atau Level 3 (Banyak)).',
  '4. Klik "Lanjut Checkout", isi nama lengkap, nomor WhatsApp, metode ambil/antar, serta pilih pembayaran (Bayar di tempat, QRIS, atau Transfer bank). Untuk QRIS/Transfer, kirim bukti pembayaran ke WhatsApp 0895-1044-6329.',
];

const DEFAULT_SUGGESTIONS = [
  'Daftar Menu',
  'Cek Harga',
  'Level Pedas',
  'Jam Buka',
  'Cara Pesan',
];

module.exports = {
  STORE_INFO,
  SPICE_LEVELS,
  ORDER_GUIDE,
  DEFAULT_SUGGESTIONS,
};
