import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { demoMenu } from '../data/menu';
import { fetchMenu } from '../services/api';

const formatPrice = (price) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(price);

const FALLBACK_BEST_SELLERS = demoMenu.slice(0, 3);

export default function HomePage() {
  const [bestSellers, setBestSellers] = useState(FALLBACK_BEST_SELLERS);

  useEffect(() => {
    let active = true;
    fetchMenu()
      .then((products) => {
        if (!active || !products.length) return;
        const paketUtama = products.filter((item) => item.category === 'Paket Geprek');
        const featured = (paketUtama.length >= 3 ? paketUtama : products)
          .slice(0, 3)
          .map((item) => ({ ...item, tag: item.tag || 'Terlaris' }));
        setBestSellers(featured);
      })
      .catch(() => {
        // Fallback ke data menu demo jika backend belum aktif
      });
    return () => { active = false; };
  }, []);

  const heroImage = bestSellers[0]?.image;

  return (
    <div>
      {/* HERO SECTION */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <h1 className="hero-title">
              Kriuknya Bikin Nagih, <span>Pedasnya</span> Bikin Melek!
            </h1>
            <p className="hero-desc">
              Ayam goreng tepung yang digeprek dengan cabai pilihan. Harga mahasiswa, porsi juara!
            </p>
            <div className="hero-buttons">
              <Link to="/menu" className="btn btn-primary">
                Pesan Sekarang →
              </Link>
              <Link to="/about" className="btn btn-outline">
                Tentang Kami
              </Link>
            </div>
          </div>

          <div>
            <div className={`hero-image-box${heroImage && /^https?:\/\//.test(heroImage) ? ' hero-image-box--photo' : ''}`}>
              {heroImage && /^https?:\/\//.test(heroImage) ? (
                <img src={heroImage} alt={bestSellers[0]?.name || 'Ayam Geprek Mahasiswa'} />
              ) : (
                <>
                  <span style={{ fontSize: '3.5rem', marginBottom: '0.75rem' }}>🍗🌶️</span>
                  <strong>Foto Utama Ayam Geprek</strong>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* KEUNGGULAN */}
      <section className="section-white">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Kenapa Harus Geprek Mahasiswa?</h2>
            <p className="section-subtitle">
              Kami menjaga kualitas rasa dan porsi yang pas untuk kantong mahasiswa.
            </p>
          </div>

          <div className="grid-3">
            <div className="feature-card">
              <div className="feature-icon">🍗</div>
              <h3>Ayam Segar Setiap Hari</h3>
              <p>Dimarinasi bumbu rempah pilihan sehingga daging tetap juicy di dalam dan renyah di luar.</p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ backgroundColor: '#fef3c7' }}>🌶️</div>
              <h3>Sambal Ulek Dadakan</h3>
              <p>Cabai diulek langsung saat pesanan masuk. Bebas tentukan level pedas sesuai seleramu.</p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ backgroundColor: '#dcfce7' }}>⚡</div>
              <h3>Higienis & Cepat</h3>
              <p>Pemesanan praktis lewat website tanpa antre lama di lokasi.</p>
            </div>
          </div>
        </div>
      </section>

      {/* MENU*/}
      <section className="menu-section">
        <div className="container">
          <div className="section-row-header">
            <div>
              <h2 className="section-title">Menu</h2>
              <p className="section-subtitle">Pilihan yang wajib kamu coba.</p>
            </div>
            <Link to="/menu" className="link-red">
              Lihat Semua Menu →
            </Link>
          </div>

          <div className="grid-3">
            {bestSellers.map((item) => (
              <div key={item.id} className="menu-card">
                <Link to={`/menu/${item.id}`} className="menu-card-thumb" aria-label={`Lihat ${item.name}`}>
                  {item.image && /^https?:\/\//.test(item.image) ? (
                    <img src={item.image} alt={item.name} />
                  ) : (
                    <span aria-hidden="true">{item.image || '🍗'}</span>
                  )}
                  {item.tag && <span className="menu-tag">{item.tag}</span>}
                </Link>
                <div className="menu-card-body">
                  <div>
                    <h3>
                      <Link to={`/menu/${item.id}`}>{item.name}</Link>
                    </h3>
                    <p>{item.description || item.desc}</p>
                  </div>
                  <div className="menu-card-footer">
                    <span className="price-text">{formatPrice(Number(item.price) || 0)}</span>
                    <Link to={`/menu/${item.id}`} className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                      Pesan
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}