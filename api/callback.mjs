// "Call me back" requests from the price section. Kept in the private store for 90 days and shown on /stats.
// If CALLBACK_ALERT_URL is set, a private Google script also adds a Sheet row and emails us. That link is never in this file.
import { pipe, ready, PRE, clientIp, send } from './_store.mjs';

const KEEP = 7776000; // 90 days, in seconds
const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 600000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 20;
}

// One alert per number per hour. A failed alert never loses the request: it is already saved.
async function alertUs(name, phone) {
  const url = process.env.CALLBACK_ALERT_URL;
  if (!url) return;
  const key = PRE + 'alerted:' + phone;
  try {
    const [fresh] = await pipe([['SET', key, '1', 'EX', 3600, 'NX']]);
    if (!fresh) return;
    try {
      const r = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, test: process.env.VERCEL_ENV !== 'production' }), signal: AbortSignal.timeout(9000),
      });
      const out = JSON.parse(await r.text()); // a Google error page is HTML, so this throws
      if (out.ok !== true) throw new Error('script');
    } catch (e) {
      console.error('callback alert failed', e.name);
      await pipe([['DEL', key]]); // so asking again can alert again
    }
  } catch (e) { console.error('callback alert skipped', e.name); }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405);
  try {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (tooMany(clientIp(req))) return send(res, 429, { error: 'busy' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > 1000) return send(res, 413, { error: 'size' });
    let b;
    try { b = JSON.parse(raw); } catch { return send(res, 400, { error: 'json' }); }
    if (!b || typeof b !== 'object') return send(res, 400, { error: 'json' });
    if (b.website) return send(res, 200, { ok: true }); // hidden field only bots fill

    const name = String(b.name ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    const phone = String(b.phone ?? '').replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, '');
    const bad = [];
    if (name.length < 2) bad.push('name');
    if (!/^[6-9]\d{9}$/.test(phone)) bad.push('phone');
    if (bad.length) return send(res, 400, { error: 'fields', fields: bad });
    if (!ready()) return send(res, 503, { error: 'setup' });

    // One entry per number: asking again moves it to the top.
    const now = Date.now(), list = PRE + 'leads';
    await pipe([
      ['SET', PRE + 'lead:' + phone, JSON.stringify({ t: now, name, phone }), 'EX', KEEP],
      ['ZADD', list, now, phone],
      ['ZREMRANGEBYSCORE', list, 0, now - KEEP * 1000],
      ['EXPIRE', list, KEEP],
    ]);
    await alertUs(name, phone);
    send(res, 200, { ok: true });
  } catch (e) {
    console.error('callback failed', e.name); // never log the person's details
    send(res, 502, { error: 'store' });
  }
}
