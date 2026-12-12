import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminRequest, clearSession, getSessionUser } from '../services/adminApi';

const empty = { nama_menu:'', harga:'', deskripsi:'', kategori:'', gambar:'', tersedia:true };
const rupiah = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n)||0);

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [user] = useState(getSessionUser);
  const [menus,setMenus] = useState([]);
  const [orders,setOrders] = useState([]);
  const [form,setForm] = useState(empty);
  const [editing,setEditing] = useState(null);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [loading,setLoading] = useState(true);

  async function load() {
    setLoading(true); setError('');
    try {
      const [m,o] = await Promise.all([adminRequest('/admin/menu'),adminRequest('/admin/pesanan')]);
      setMenus(m); setOrders(o);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (!localStorage.getItem('geprek_token') || user?.role !== 'admin') {
      navigate('/admin/login'); return;
    }
    load();
  }, []);

  function logout() { clearSession(); navigate('/admin/login'); }
  function edit(menu) {
    setEditing(menu.id_menu);
    setForm({nama_menu:menu.nama_menu||'',harga:menu.harga??'',deskripsi:menu.deskripsi||'',kategori:menu.kategori||'',gambar:menu.gambar||'',tersedia:menu.tersedia !== false});
    window.scrollTo({top:0,behavior:'smooth'});
  }
  async function save(e) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const method = editing ? 'PUT' : 'POST';
      const path = editing ? `/admin/menu/${editing}` : '/admin/menu';
      await adminRequest(path,{method,body:JSON.stringify({...form,harga:Number(form.harga)})});
      setForm(empty); setEditing(null); setMessage('Menu berhasil disimpan.'); await load();
    } catch(e) { setError(e.message); }
  }
  async function remove(id) {
    if (!window.confirm('Yakin ingin menghapus menu ini?')) return;
    try { await adminRequest(`/admin/menu/${id}`,{method:'DELETE'}); setMessage('Menu dihapus.'); await load(); }
    catch(e) { setError(e.message); }
  }
  async function changeStatus(id,status) {
    try { await adminRequest(`/admin/pesanan/${id}/status`,{method:'PATCH',body:JSON.stringify({status})}); setMessage('Status pesanan diperbarui.'); await load(); }
    catch(e) { setError(e.message); }
  }

  return <main className="container order-page">
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
      <div><h1 className="section-title">Dashboard Admin</h1><p className="section-subtitle">Halo, {user?.nama || 'Admin'}.</p></div>
      <button className="btn" onClick={logout}>Keluar</button>
    </div>
    {error && <p className="status-message status-warning" role="alert">{error}</p>}
    {message && <p className="status-message status-success" role="status">{message}</p>}
    <section style={{marginTop:28}}>
      <h2>Kelola Menu</h2>
      <form onSubmit={save} className="admin-form" style={{maxWidth:650}}>
        <label>Nama menu</label><input value={form.nama_menu} onChange={e=>setForm({...form,nama_menu:e.target.value})} required />
        <label>Harga (Rp)</label><input type="number" min="0" value={form.harga} onChange={e=>setForm({...form,harga:e.target.value})} required />
        <label>Kategori</label><input value={form.kategori} onChange={e=>setForm({...form,kategori:e.target.value})} />
        <label>Deskripsi</label><textarea value={form.deskripsi} onChange={e=>setForm({...form,deskripsi:e.target.value})} rows="3" />
        <label>URL gambar (opsional)</label><input value={form.gambar} onChange={e=>setForm({...form,gambar:e.target.value})} />
        <label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={form.tersedia} onChange={e=>setForm({...form,tersedia:e.target.checked})} /> Tersedia</label>
        <div style={{display:'flex',gap:8}}><button className="btn btn-primary">{editing ? 'Simpan Perubahan' : 'Tambah Menu'}</button>{editing && <button type="button" className="btn" onClick={()=>{setEditing(null);setForm(empty)}}>Batal</button>}</div>
      </form>
      <div style={{overflowX:'auto',marginTop:20}}>
        <table style={{width:'100%',borderCollapse:'collapse'}}>
          <thead><tr><th align="left">Menu</th><th align="left">Harga</th><th align="left">Status</th><th>Aksi</th></tr></thead>
          <tbody>{menus.map(m=><tr key={m.id_menu} style={{borderTop:'1px solid #ddd'}}>
            <td style={{padding:'10px 4px'}}>{m.nama_menu}</td><td>{rupiah(m.harga)}</td><td>{m.tersedia ? 'Tersedia':'Tidak tersedia'}</td>
            <td style={{padding:8,display:'flex',gap:6}}><button className="btn" onClick={()=>edit(m)}>Edit</button><button className="btn" onClick={()=>remove(m.id_menu)}>Hapus</button></td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <section style={{marginTop:40}}>
      <h2>Kelola Pesanan</h2>
      {loading ? <p>Memuat data...</p> : orders.length===0 ? <p>Belum ada pesanan.</p> : <div style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse'}}>
          <thead><tr><th align="left">ID</th><th align="left">Pelanggan</th><th align="left">Rincian Pesanan</th><th align="left">Total</th><th align="left">Status</th><th align="left">Ubah status</th></tr></thead>
          <tbody>{orders.map(o=><tr key={o.id_pesanan} style={{borderTop:'1px solid #ddd',verticalAlign:'top'}}>
            <td style={{padding:'10px 6px'}}>{o.id_pesanan}</td>
            <td style={{padding:'10px 6px'}}>{o.nama_pelanggan}</td>
            <td style={{padding:'10px 6px'}}>
              {Array.isArray(o.items) && o.items.length > 0 ? (
                <ul className="admin-order-items">
                  {o.items.map((item, idx) => (
                    <li key={idx} className="admin-order-item">
                      <span>{item.jumlah}× {item.nama_menu}</span>
                      {item.level_pedas && <span className="admin-spice-badge">🌶️ {item.level_pedas}</span>}
                    </li>
                  ))}
                </ul>
              ) : '-'}
            </td>
            <td style={{padding:'10px 6px'}}>{rupiah(o.total_harga)}</td>
            <td style={{padding:'10px 6px'}}>{o.status || 'Menunggu'}</td>
            <td style={{padding:'10px 6px'}}><select value={o.status || 'Menunggu'} onChange={e=>changeStatus(o.id_pesanan,e.target.value)}>
              {['Menunggu','Diproses','Selesai','Dibatalkan'].map(s=><option key={s}>{s}</option>)}
            </select></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
  </main>;
}
