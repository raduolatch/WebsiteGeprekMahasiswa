// Pemakaian (dari folder server): node scripts/cek-admin.js email@contoh.com
// Hanya membaca data, tidak mengubah apa pun.
const supabase = require('../config/database');

async function main() {
  const email = (process.argv[2] || '').trim();
  if (!email) return console.log('Pemakaian: node scripts/cek-admin.js <email>');
  const pattern = email.replace(/[\\%_]/g, '\\$&');
  for (const table of ['users', 'admin_geprek']) {
    const columns = table === 'users' ? 'role, password_hash' : 'password_hash';
    const { data, error } = await supabase.from(table).select(columns).ilike('email', pattern);
    if (error) console.log(`${table}: gagal dibaca (${error.message})`);
    else if (!data.length) console.log(`${table}: email tidak ditemukan (atau disembunyikan RLS)`);
    else {
      const bcryptOk = /^\$2[aby]\$/.test(data[0].password_hash || '');
      const role = table === 'users' ? `, role ${data[0].role}` : '';
      console.log(`${table}: akun ditemukan${role}, password ${bcryptOk ? 'bcrypt (OK)' : 'BUKAN bcrypt'}`);
    }
  }
}

main().catch((error) => console.log('Gagal:', error.message));
