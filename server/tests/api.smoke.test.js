const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const db = require('../config/database');
const app = require('../server');

function invokeExpress(expressApp, { method = 'GET', url = '/', body = null, headers = {} }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { ...headers };

    let payloadBuffer = null;
    if (body !== null) {
      const jsonText = JSON.stringify(body);
      payloadBuffer = Buffer.from(jsonText, 'utf8');
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(payloadBuffer.length);
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return originalWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const raw = Buffer.concat(chunks).toString('utf8');
      let parsed = null;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch {
        parsed = raw;
      }
      resolve({ status: res.statusCode, body: parsed });
      return originalEnd(chunk, encoding, cb);
    };

    expressApp.handle(req, res, (err) => {
      if (err) reject(err);
    });

    if (payloadBuffer) {
      req.push(payloadBuffer);
    }
    req.push(null);
  });
}

describe('API Endpoints Smoke Tests', () => {
  const originalQuery = db.query.bind(db);

  afterEach(() => {
    db.query = originalQuery;
  });

  it('GET / responds with API status message', async () => {
    const response = await invokeExpress(app, { method: 'GET', url: '/' });

    assert.equal(response.status, 200);
    assert.match(response.body.message, /API Geprek Mahasiswa/);
  });

  it('GET /api/menu returns menu rows from database', async () => {
    db.query = async () => ({
      rows: [
        {
          id_menu: 1,
          nama_menu: 'Ayam Geprek Cabe Merah + Nasi + Mie',
          deskripsi: 'Ayam krispi sambal merah pedas dengan nasi',
          harga: '11000.00',
          kategori: 'Paket Geprek',
          gambar: 'https://example.com/geprek.jpeg',
          tersedia: true,
        },
      ],
    });

    const response = await invokeExpress(app, { method: 'GET', url: '/api/menu' });

    assert.equal(response.status, 200);
    assert.equal(Array.isArray(response.body), true);
    assert.equal(response.body[0].nama_menu, 'Ayam Geprek Cabe Merah + Nasi + Mie');
  });

  it('POST /api/chatbot responds to valid store hours question and rejects empty message', async () => {
    db.query = async () => ({ rows: [] });

    const okRes = await invokeExpress(app, {
      method: 'POST',
      url: '/api/chatbot',
      body: { message: 'Jam buka?' },
    });

    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.intent, 'store_info');
    assert.match(okRes.body.reply, /08\.30 – 17\.00 WIB/);

    const badRes = await invokeExpress(app, {
      method: 'POST',
      url: '/api/chatbot',
      body: { message: '' },
    });
    assert.equal(badRes.status, 400);
  });

  it('POST /api/pesanan validates required customer name and items', async () => {
    const originalConnect = db.connect.bind(db);
    db.connect = async () => ({
      async query() { return { rows: [] }; },
      release() {},
    });

    try {
      const response = await invokeExpress(app, {
        method: 'POST',
        url: '/api/pesanan',
        body: { nama_pelanggan: '', items: [] },
      });

      assert.equal(response.status, 400);
    } finally {
      db.connect = originalConnect;
    }
  });

  it('GET /api/admin/menu rejects unauthenticated requests with 401', async () => {
    const response = await invokeExpress(app, { method: 'GET', url: '/api/admin/menu' });
    assert.equal(response.status, 401);
  });
});
