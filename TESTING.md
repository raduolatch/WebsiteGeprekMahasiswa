# Testing & QA Checklist — Website Geprek Mahasiswa

Dokumen ini mencakup panduan pengujian otomatis dan checklist pengujian manual (E2E) untuk seluruh website serta fitur **Chatbot Customer Service**.

---

## 1. Automated Verification Commands

Jalankan perintah berikut dari root folder `WebsiteGeprekMahasiswa`:

```powershell
# 1. Unit & Smoke Test Backend (Node built-in test runner)
npm --prefix server test

# 2. Lint Frontend
npm --prefix client run lint

# 3. Production Build Frontend
npm --prefix client run build
```

---

## 2. Manual E2E QA Checklist

### A. Alur Pelanggan (Customer Flow)
- [ ] **Beranda (`/`)**: Hero menampilkan foto produk unggulan, 3 kartu menu `Paket Geprek` menampilkan foto dari Supabase dan nama terbaru (`Ayam Geprek Cabe Merah + Nasi + Mie`, `Ayam Saus Lava + Nasi + Mie`, `Ayam Geprek Daun Jeruk`), tombol **Pesan** mengarah ke `/menu/:id`.
- [ ] **Menu (`/menu`)**: Filter kategori (`Semua`, `Paket Geprek`, `Tambahan EXTRA`, `MINUMAN`) berfungsi dan menampilkan seluruh menu aktif dari `GET /api/menu` (atau `demoMenu` + warning banner saat backend mati).
- [ ] **Detail Produk (`/menu/:productId`)**: Foto, kategori, deskripsi, dan harga tampil sesuai; klik **+ Tambahkan ke Keranjang** memperbarui badge keranjang di Navbar.
- [ ] **Keranjang & Checkout (`/cart`)**:
  - Item `Paket Geprek` otomatis mendapatkan default `Level 1 (Sedikit)` saat masuk keranjang dan menampilkan pemilih pill (`Level 1 (Sedikit)`, `Level 2 (Sedang)`, `Level 3 (Banyak)`).
  - Item `MINUMAN` dan `Tambahan EXTRA` tidak menampilkan pemilih level pedas (`level_pedas: null`).
  - Item yang sama dengan level pedas berbeda dikelola terpisah di keranjang tanpa bug subtotal/total.
  - Tambah/kurang qty, hapus item, buka modal checkout, pilih metode **QRIS (Geprek Mahasiswa 01)** (menampilkan gambar QRIS dan tombol kirim bukti pembayaran ke WhatsApp `0895-1044-6329`), isi nama & submit mengirim `POST /api/pesanan` beserta `level_pedas`, lalu menampilkan pesan sukses, nomor pesanan, dan tombol kirim bukti ke WhatsApp.
- [ ] **Tentang Kami (`/about`) & Footer**: Jam operasional (`Senin – Sabtu: 08.30 – 17.00 WIB`, `Minggu: Tutup`), alamat (`Jl. Pembangunan No.117, Padang Bulan, Kec. Medan Baru, Kota Medan, Sumatera Utara 20155`), dan nomor WA (`0895-1044-6329`) konsisten di kedua tempat.

### B. Alur Autentikasi & Admin
- [ ] **Registrasi (`/register`)**: Membuat akun admin baru via `POST /api/auth/register` (password minimal 8 karakter, wajib `ADMIN_REGISTER_CODE`).
- [ ] **Login Admin (`/admin/login`)**: Login dengan akun ber-role `admin` via `POST /api/auth/login` dan redirect ke `/admin`.
- [ ] **Dashboard Admin (`/admin`)**:
  - [ ] Widget chatbot **tidak tampil** di `/admin` dan `/admin/login`.
  - [ ] Tambah, edit, dan hapus menu (`POST/PUT/DELETE /api/admin/menu`) langsung terefleksi di halaman `/menu` dan hasil query chatbot.
  - [ ] Daftar pesanan menampilkan kolom **Rincian Pesanan** lengkap dengan jumlah, nama menu, dan badge `level_pedas` untuk dapur.
  - [ ] Ubah status pesanan (`Menunggu`, `Diproses`, `Selesai`, `Dibatalkan`) via `PATCH /api/admin/pesanan/:id/status`.

### C. Alur Chatbot Customer Service (`POST /api/chatbot`)
- [ ] **UI & Navigasi**: Tombol floating muncul di pojok kanan bawah pada halaman pelanggan, responsif di layar mobile (`<= 540px`) dan desktop, tombol Reset mengembalikan pesan awal.
- [ ] **Tanya Daftar Menu & Kategori**:
  - Input `Daftar Menu` -> menampilkan daftar paket dari DB + kartu menu yang bisa diklik menuju `/menu/:id`.
  - Input `Menu Minuman` -> menampilkan `Es Teh` dan `NurDin (Nutrisari jeruk Dingin)`.
  - Input `Tambahan EXTRA` -> menampilkan `Bakso goreng`, `Nasi Tambah`, `Sambal`, `Mie Goreng`, `Ayam`.
  - Input `menu di bawah 10rb` / `menu hemat` -> memfilter menu sesuai budget.
- [ ] **Tanya Harga & Multi-Turn Follow-Up**:
  - Input `harga ayam daun jeruk` -> menjawab `Rp 14.000`.
  - Input `Cek Harga` -> bot meminta nama menu (`context.awaiting = 'price_item'`), lalu lanjut ketik `Es Teh` -> bot menjawab `Rp 3.000`.
- [ ] **Tanya Level Pedas & Multi-Turn Follow-Up**:
  - Input `Level Pedas` -> menjelaskan 3 opsi resmi (`Level 1 (Sedikit)`, `Level 2 (Sedang)`, `Level 3 (Banyak)`) dan mengarahkan bahwa level pedas dipilih/diubah di halaman Keranjang (`context.awaiting = 'spice_preference'`), lanjut klik/ketik `Level 3 (Banyak)` -> bot merekomendasikan Level 3 + menu terkait.
- [ ] **Tanya Jam Operasional & Lokasi**:
  - Input `Jam Buka` / `Minggu buka?` / `alamat` -> menjawab `Senin – Sabtu: 08.30 – 17.00 WIB (Minggu: Tutup)`, alamat lengkap Medan Baru, dan kontak WA `0895-1044-6329`.
- [ ] **Cara Pesan & Smart Fallback**:
  - Input `Cara Pesan` -> menjelaskan langkah Pilih Menu -> Keranjang -> Checkout.
  - Input menu tidak tersedia (mis. `ada nasi goreng?`) -> menampilkan pesan empati + chip `Usulkan Menu via WA` & link langsung ke WhatsApp.
- [ ] **Offline Fallback**: Matikan server backend lalu kirim pertanyaan di widget -> tampil pesan ramah beserta info toko offline / `demoMenu` tanpa crash.

---

## 3. Catatan Temuan Website (Pending / Di Luar Scope Chatbot)
1. **`client/src/pages/AdminDashboardPage.jsx` (Pre-existing Lint Error)**: Pemanggilan `load()` di dalam `useEffect` memicu rule ESLint `react-hooks/set-state-in-effect` serta `react-hooks/exhaustive-deps` (`navigate`, `user?.role`).
2. **`client/src/pages/CartPage.jsx` — Field Checkout**: Form checkout menyediakan input nomor WhatsApp, metode ambil/antar, alamat, pembayaran, dan catatan, namun `handleCheckout` hanya mengirim `{ nama_pelanggan, items }` ke `POST /api/pesanan` (sesuai kontrak backend saat ini di `pesananController.js`).
3. **`server/controllers/pesananController.js` & `client/src/pages/CartPage.jsx`**: Pesan konfirmasi checkout membaca `result?.orderNumber`, sedangkan backend mengembalikan `result.data.id_pesanan`.
