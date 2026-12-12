import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bot, ChevronRight, ExternalLink, MessageCircle, RotateCcw, Send, X } from 'lucide-react';
import { buildOfflineFallback, sendChatMessage } from '../../services/chatbotApi';

const DEFAULT_SUGGESTIONS = ['Daftar Menu', 'Cek Harga', 'Level Pedas', 'Jam Buka', 'Cara Pesan'];

let messageSequence = 0;
function nextMessageId(prefix) {
  messageSequence += 1;
  return `${prefix}-${messageSequence}`;
}

const formatPrice = (price) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(Number(price) || 0);

function createWelcomeMessage() {
  return {
    id: 'welcome',
    sender: 'bot',
    text: 'Halo! 👋 Saya asisten virtual **Geprek Mahasiswa**.\nMau cek daftar menu, harga, level pedas, jam operasional, atau cara pesan? Pilih topik cepat di bawah atau ketik langsung!',
    suggestions: DEFAULT_SUGGESTIONS,
    menus: [],
  };
}

function renderFormattedText(text) {
  return String(text || '').split('\n').map((line, lineIdx, lines) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={partIdx}>{part.slice(2, -2)}</strong>;
          }
          return <span key={partIdx}>{part}</span>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </span>
    );
  });
}

export default function ChatbotWidget() {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState({});
  const [messages, setMessages] = useState(() => [createWelcomeMessage()]);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);

  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    if (!isOpen || isAdminRoute) return;
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen, isAdminRoute]);

  useEffect(() => {
    if (isOpen && !isAdminRoute) {
      inputRef.current?.focus();
    }
  }, [isOpen, isAdminRoute]);

  if (isAdminRoute) {
    return null;
  }

  function handleReset() {
    setMessages([createWelcomeMessage()]);
    setContext({});
    setInput('');
    setLoading(false);
  }

  async function submitText(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || loading) return;

    const userMsg = {
      id: nextMessageId('user'),
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const data = await sendChatMessage(trimmed, context);
      setContext(data.context || {});
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('bot'),
          sender: 'bot',
          text: data.reply,
          suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
          menus: Array.isArray(data.menus) ? data.menus : [],
          whatsappUrl: data.whatsappUrl || '',
        },
      ]);
    } catch (error) {
      const fallback = error.isNetworkError
        ? buildOfflineFallback(trimmed)
        : {
            reply: error.message || 'Maaf, terjadi kendala saat memproses pesanmu.',
            suggestions: DEFAULT_SUGGESTIONS,
            menus: [],
            context: {},
          };

      setContext(fallback.context || {});
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId('bot'),
          sender: 'bot',
          text: fallback.reply,
          suggestions: fallback.suggestions || DEFAULT_SUGGESTIONS,
          menus: fallback.menus || [],
          whatsappUrl: fallback.whatsappUrl || '',
          isOffline: Boolean(fallback.offline),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    submitText(input);
  }

  return (
    <div className="chatbot-root" aria-live="polite">
      {isOpen && (
        <section className="chatbot-panel" role="dialog" aria-label="Chatbot Geprek Mahasiswa">
          <header className="chatbot-header">
            <div className="chatbot-header-info">
              <div className="chatbot-avatar" aria-hidden="true">
                <Bot size={20} />
              </div>
              <div>
                <h2>Asisten Geprek</h2>
                <span>Tanya menu, harga, pedas & jam buka</span>
              </div>
            </div>
            <div className="chatbot-header-actions">
              <button
                type="button"
                className="chatbot-icon-btn"
                onClick={handleReset}
                aria-label="Reset percakapan"
                title="Reset percakapan"
              >
                <RotateCcw size={17} />
              </button>
              <button
                type="button"
                className="chatbot-icon-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup chatbot"
                title="Tutup"
              >
                <X size={19} />
              </button>
            </div>
          </header>

          <div className="chatbot-messages" ref={bodyRef}>
            {messages.map((msg, index) => {
              const isLatestBot = msg.sender === 'bot' && index === messages.length - 1 && !loading;
              return (
                <div key={msg.id} className={`chatbot-msg chatbot-msg--${msg.sender}`}>
                  <div className={`chatbot-bubble chatbot-bubble--${msg.sender}`}>
                    {renderFormattedText(msg.text)}
                  </div>

                  {msg.sender === 'bot' && Array.isArray(msg.menus) && msg.menus.length > 0 && (
                    <div className="chatbot-menu-list">
                      {msg.menus.map((item) => (
                        <Link
                          key={item.id}
                          to={`/menu/${item.id}`}
                          className="chatbot-menu-card"
                          onClick={() => setIsOpen(false)}
                        >
                          <div className="chatbot-menu-thumb" aria-hidden="true">
                            {item.image && /^https?:\/\//.test(item.image) ? (
                              <img src={item.image} alt={item.name} />
                            ) : (
                              <span>{item.image || '🍗'}</span>
                            )}
                          </div>
                          <div className="chatbot-menu-meta">
                            <strong>{item.name}</strong>
                            <span>{formatPrice(item.price)}</span>
                          </div>
                          <ChevronRight size={16} className="chatbot-menu-arrow" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.sender === 'bot' && msg.whatsappUrl && (
                    <a
                      href={msg.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chatbot-wa-link"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      Chat Tim via WhatsApp
                    </a>
                  )}

                  {isLatestBot && Array.isArray(msg.suggestions) && msg.suggestions.length > 0 && (
                    <div className="chatbot-chips" role="group" aria-label="Pertanyaan cepat">
                      {msg.suggestions.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          className="chatbot-chip"
                          onClick={() => submitText(chip)}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="chatbot-msg chatbot-msg--bot">
                <div className="chatbot-bubble chatbot-bubble--bot chatbot-typing" aria-label="Bot sedang mengetik">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          <form className="chatbot-form" onSubmit={handleFormSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Tulis pertanyaanmu di sini..."
              aria-label="Ketik pesan untuk chatbot"
              maxLength={300}
              disabled={loading}
            />
            <button
              type="submit"
              className="chatbot-send-btn"
              disabled={loading || !input.trim()}
              aria-label="Kirim pesan"
            >
              <Send size={17} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`chatbot-fab${isOpen ? ' is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Tutup asisten chatbot' : 'Buka asisten chatbot'}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
        {!isOpen && <span className="chatbot-fab-label">Tanya Bot</span>}
      </button>
    </div>
  );
}
