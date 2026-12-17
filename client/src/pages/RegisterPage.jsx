import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminRequest, saveSession } from '../services/adminApi';

export default function RegisterPage() {
  const [form, setForm] = useState({nama:'', email:'', password:'', kode_admin:''});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const change = e => setForm({...form, [e.target.name]:e.target.value});

  async function submit(e) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const data = await adminRequest('/auth/register', {method:'POST', body:JSON.stringify(form)});
      saveSession(data);
      navigate('/admin');
    } catch(err) { setError(err.message); }
    finally { setLoading(false); }
  }
  return <main className="container order-page" style={{maxWidth:480}}>
    <h1 className="section-title">Registrasi Admin</h1>
    <form onSubmit={submit} className="admin-form">
      <label>Nama</label><input name="nama" value={form.nama} onChange={change} required />
      <label>Email</label><input type="email" name="email" value={form.email} onChange={change} required />
      <label>Password (minimal 8 karakter)</label><input type="password" name="password" minLength="8" value={form.password} onChange={change} required />
      <label>Kode registrasi admin</label><input type="password" name="kode_admin" value={form.kode_admin} onChange={change} autoComplete="off" required />
      {error && <p role="alert" className="status-message status-warning">{error}</p>}
      <button className="btn btn-primary" disabled={loading}>{loading ? 'Memproses...' : 'Daftar'}</button>
    </form>
    <p style={{marginTop:16}}>Sudah punya akun? <Link to="/admin/login">Login admin</Link></p>
  </main>;
}
