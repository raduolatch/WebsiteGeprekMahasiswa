import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import qrisImage from '../assets/qris-geprek.jpg';
import {
  DEFAULT_SPICE_LEVEL,
  SPICE_LEVEL_OPTIONS,
  isSpiceSelectable,
  useCart,
} from '../context/useCart';
import { createOrder, fetchMenu } from '../services/api';

const OUTLET_WHATSAPP_NUMBER = '6289510446329';
const OUTLET_WHATSAPP_DISPLAY = '0895-1044-6329';

const formatPrice = (price) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(price);

function buildWhatsAppProofUrl({ orderId, customerName, items, total, paymentMethod }) {
  const methodLabel = paymentMethod === 'qris' ? 'QRIS (Geprek Mahasiswa 01)' : 'Transfer Bank';
  const itemLines = (items || []).map((item) => {
    const spiceNote = item.level_pedas ? ` [${item.level_pedas}]` : '';
    return `- ${item.quantity}x ${item.name}${spiceNote}`;
  });

  const lines = [
    'Halo Geprek Mahasiswa, saya ingin mengirimkan bukti pembayaran.',
    ...(orderId ? [`No. Pesanan: #${orderId}`] : []),
    `Nama: ${customerName || '-'}`,
    `Metode Pembayaran: ${methodLabel}`,
    `Total: ${formatPrice(total)}`,
    ...(itemLines.length ? ['Rincian Pesanan:', ...itemLines] : []),
    '',
    'Berikut saya lampirkan screenshot bukti pembayarannya.',
  ];

  return `https://wa.me/${OUTLET_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export default function CartPage() {
  const {
    items,
    subtotal,
    setQuantity,
    setSpiceLevel,
    removeFromCart,
    clearCart,
    syncCartProducts,
  } = useCart();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fulfillment, setFulfillment] = useState('pickup');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [customerName, setCustomerName] = useState('');
  const [lastOrder, setLastOrder] = useState(null);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    let active = true;
    fetchMenu()
      .then((products) => {
        if (active) syncCartProducts(products);
      })
      .catch(() => {
        // Tetap tampilkan item keranjang dari localStorage jika server belum aktif
      });
    return () => { active = false; };
  }, [syncCartProducts]);

  async function handleCheckout(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const trimmedName = customerName.trim();
    const orderSnapshot = {
      customerName: trimmedName,
      paymentMethod,
      total: subtotal,
      items: items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        level_pedas: isSpiceSelectable(item) ? (item.level_pedas || DEFAULT_SPICE_LEVEL) : null,
      })),
    };
    const order = {
      nama_pelanggan: trimmedName,
      items: items.map((item) => ({
        id_menu: item.id,
        jumlah: item.quantity,
        level_pedas: isSpiceSelectable(item) ? (item.level_pedas || DEFAULT_SPICE_LEVEL) : null,
      })),
    };

    try {
      const result = await createOrder(order);
      const orderId = result?.data?.id_pesanan || result?.orderNumber || '';
      clearCart();
      setCheckoutOpen(false);
      setLastOrder({ ...orderSnapshot, orderId });
      setConfirmation(`Pesanan berhasil dikirim${orderId ? ` dengan nomor #${orderId}` : ''}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="container order-page">
      <header className="order-page-header">
        <span className="badge-pill">Pesananmu</span>
        <h1 className="section-title">Keranjang Belanja</h1>
        <p className="section-subtitle">Periksa pesanan sebelum melanjutkan ke checkout.</p>
      </header>

      {confirmation && <p className="status-message status-success" role="status">{confirmation}</p>}
      {lastOrder && (lastOrder.paymentMethod === 'qris' || lastOrder.paymentMethod === 'transfer') && (
        <div className="payment-proof-card">
          <div>
            <h3>Konfirmasi Pembayaran ({lastOrder.paymentMethod === 'qris' ? 'QRIS' : 'Transfer Bank'})</h3>
            <p>
              Total tagihan: <strong>{formatPrice(lastOrder.total)}</strong>. Silakan kirimkan screenshot bukti pembayaran ke WhatsApp outlet ({OUTLET_WHATSAPP_DISPLAY}).
            </p>
            <a
              href={buildWhatsAppProofUrl(lastOrder)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-wa-proof"
            >
              Kirim Bukti Pembayaran ke WhatsApp ({OUTLET_WHATSAPP_DISPLAY})
            </a>
          </div>
          {lastOrder.paymentMethod === 'qris' && (
            <img src={qrisImage} alt="QRIS Geprek Mahasiswa 01" className="qris-image qris-image--compact" />
          )}
        </div>
      )}
      {error && !checkoutOpen && <p className="status-message status-error" role="alert">{error}</p>}

      {items.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true">🛒</span>
          <h2>Keranjangmu masih kosong</h2>
          <p>Yuk, pilih ayam geprek favoritmu dulu.</p>
          <Link to="/menu" className="btn btn-primary">Lihat Menu</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => (
              <article className="cart-item" key={item.cartKey || item.id}>
                <div className="cart-item-image">
                  {item.image && /^https?:\/\//.test(item.image) ? (
                    <img src={item.image} alt={item.name} />
                  ) : (
                    <span aria-hidden="true">{item.image || '🍗'}</span>
                  )}
                </div>
                <div className="cart-item-info">
                  <h2>{item.name}</h2>
                  <span>{formatPrice(item.price)} / item</span>
                  {isSpiceSelectable(item) && (
                    <div className="spice-selector" role="group" aria-label={`Level pedas ${item.name}`}>
                      <span className="spice-selector-label">🌶️ Takaran Sambal:</span>
                      <div className="spice-pills">
                        {SPICE_LEVEL_OPTIONS.map((level) => (
                          <button
                            key={level}
                            type="button"
                            className={`spice-pill${item.level_pedas === level ? ' is-active' : ''}`}
                            onClick={() => setSpiceLevel(item.cartKey || item.id, level)}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button className="remove-button" onClick={() => removeFromCart(item.cartKey || item.id)} type="button">
                    Hapus
                  </button>
                </div>
                <div className="quantity-control" aria-label={`Jumlah ${item.name}`}>
                  <button onClick={() => setQuantity(item.cartKey || item.id, item.quantity - 1)} type="button" aria-label="Kurangi jumlah">−</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => setQuantity(item.cartKey || item.id, item.quantity + 1)} type="button" aria-label="Tambah jumlah">+</button>
                </div>
                <strong className="cart-item-total">{formatPrice(item.price * item.quantity)}</strong>
              </article>
            ))}
            <Link to="/menu" className="back-link">← Tambah menu lainnya</Link>
          </div>

          <aside className="order-summary">
            <h2>Ringkasan Pesanan</h2>
            <div className="summary-row"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
            <div className="summary-row summary-total"><span>Total</span><strong>{formatPrice(subtotal)}</strong></div>
            <p className="summary-note">Biaya antar, jika ada, akan dikonfirmasi oleh pihak outlet.</p>
            <button className="btn btn-primary checkout-button" onClick={() => setCheckoutOpen(true)} type="button">
              Lanjut Checkout
            </button>
          </aside>
        </div>
      )}

      {checkoutOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !submitting) setCheckoutOpen(false);
        }}>
          <section className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
            <div className="modal-heading">
              <div>
                <span className="product-category">Satu langkah lagi</span>
                <h2 id="checkout-title">Informasi Checkout</h2>
              </div>
              <button className="modal-close" onClick={() => setCheckoutOpen(false)} type="button" aria-label="Tutup checkout">×</button>
            </div>
            {error && <p className="status-message status-error" role="alert">{error}</p>}
            <form className="checkout-form" onSubmit={handleCheckout}>
              <label>
                Nama lengkap
                <input
                  name="customerName"
                  autoComplete="name"
                  required
                  maxLength="100"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                />
              </label>
              <label>
                Nomor WhatsApp
                <input name="phone" type="tel" autoComplete="tel" required minLength="8" maxLength="20" />
              </label>
              <label>
                Pesanan
                <select name="fulfillment" value={fulfillment} onChange={(event) => setFulfillment(event.target.value)}>
                  <option value="pickup">Ambil di outlet</option>
                  <option value="delivery">Antar ke alamat</option>
                </select>
              </label>
              <label>
                  Alamat {fulfillment === 'delivery' ? '' : '(opsional)'}
                  <textarea name="address" rows="2" maxLength="300" required={fulfillment === 'delivery'} placeholder="Isi alamat jika perlu diantar" />
              </label>
              <label>
                Metode pembayaran
                <select
                  name="paymentMethod"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  <option value="cash">Bayar di tempat</option>
                  <option value="qris">QRIS (Geprek Mahasiswa 01)</option>
                  <option value="transfer">Transfer bank</option>
                </select>
              </label>

              {paymentMethod === 'qris' && (
                <div className="qris-payment-box">
                  <div className="qris-payment-header">
                    <strong>Pembayaran QRIS — GEPREK MAHASISWA 01</strong>
                    <span>Total bayar: <strong>{formatPrice(subtotal)}</strong></span>
                  </div>
                  <img src={qrisImage} alt="QRIS Geprek Mahasiswa 01" className="qris-image" />
                  <p className="qris-payment-note">
                    Scan kode QRIS di atas, lalu kirimkan bukti pembayaran ke WhatsApp outlet ({OUTLET_WHATSAPP_DISPLAY}).
                  </p>
                  <a
                    href={buildWhatsAppProofUrl({
                      customerName: customerName.trim(),
                      items: items.map((item) => ({
                        name: item.name,
                        quantity: item.quantity,
                        level_pedas: isSpiceSelectable(item) ? (item.level_pedas || DEFAULT_SPICE_LEVEL) : null,
                      })),
                      total: subtotal,
                      paymentMethod: 'qris',
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-wa-proof"
                  >
                    Kirim Bukti Pembayaran ke WhatsApp ({OUTLET_WHATSAPP_DISPLAY})
                  </a>
                </div>
              )}

              {paymentMethod === 'transfer' && (
                <div className="qris-payment-box">
                  <p className="qris-payment-note">
                    Setelah transfer sebesar <strong>{formatPrice(subtotal)}</strong>, kirimkan bukti pembayaran ke WhatsApp outlet ({OUTLET_WHATSAPP_DISPLAY}).
                  </p>
                  <a
                    href={buildWhatsAppProofUrl({
                      customerName: customerName.trim(),
                      items: items.map((item) => ({
                        name: item.name,
                        quantity: item.quantity,
                        level_pedas: isSpiceSelectable(item) ? (item.level_pedas || DEFAULT_SPICE_LEVEL) : null,
                      })),
                      total: subtotal,
                      paymentMethod: 'transfer',
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-wa-proof"
                  >
                    Kirim Bukti Pembayaran ke WhatsApp ({OUTLET_WHATSAPP_DISPLAY})
                  </a>
                </div>
              )}
              <label>
                Catatan untuk outlet (opsional)
                <textarea name="notes" rows="2" maxLength="500" placeholder="Contoh: sambal dipisah" />
              </label>
              <div className="summary-row summary-total"><span>Total pembayaran</span><strong>{formatPrice(subtotal)}</strong></div>
              <button className="btn btn-primary checkout-button" disabled={submitting} type="submit">
                {submitting ? 'Mengirim pesanan...' : 'Kirim Pesanan'}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
