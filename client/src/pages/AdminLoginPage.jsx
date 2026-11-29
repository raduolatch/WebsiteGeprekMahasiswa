import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminRequest, saveSession } from '../services/adminApi';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const data = await adminRequest('/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
      });
      if (data.user.role !== 'admin') throw new Error('Akun ini bukan admin.');
      saveSession(data);
      navigate('/admin');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return <main className="container order-page" style={{maxWidth: 480}}>
    <h1 className="section-title">Login Admin</h1>
    <p className="section-subtitle">Masuk untuk mengelola menu dan pesanan.</p>
    <form onSubmit={handleSubmit} className="admin-form">
      <label>Email</label>
      <input type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
      <label>Password</label>
      <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
      {error && <p role="alert" className="status-message status-warning">{error}</p>}
      <button className="btn btn-primary" disabled={loading}>{loading ? 'Memproses...' : 'Login'}</button>
    </form>
    <p style={{marginTop:16}}>Belum punya akun? <Link to="/register">Registrasi</Link></p>
  </main>;
}
