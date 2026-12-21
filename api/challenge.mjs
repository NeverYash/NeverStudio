// Launch video challenge: page state (GET) and registration (POST).
// Registrations go to a Google Sheet through an Apps Script web app. Links are private settings, never in this file.
import { clientIp, send } from './_store.mjs';

const REG_CLOSE = () => Date.parse(process.env.CHALLENGE_REG_CLOSE || '2026-12-21T23:59:59+05:30');
const FOOTAGE_OPEN = Date.parse('2026-12-22T00:00:00+05:30');

// ?now=2026-12-22 shows a later date on local and preview builds only.
function clock(req) {
  if (process.env.VERCEL_ENV !== 'production') {
    const t = Date.parse(new URL(req.url, 'http://x').searchParams.get('now') || '');
    if (t) return t;
  }
  return Date.now();
}

const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 600000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 40;
}

const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const handle = v => String(v ?? '').trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, '').replace(/[/?#].*$/, '').replace(/^@/, '');
const HANDLE = /^[a-z0-9._]{1,30}$/;

export default async function handler(req, res) {
  const now = clock(req);
  const open = now <= REG_CLOSE();
  if (req.method === 'GET') {
    const url = process.env.CHALLENGE_FOOTAGE_URL, brief = process.env.CHALLENGE_BRIEF_URL;
    if (now < FOOTAGE_OPEN) return send(res, 200, { open, footage: 'locked' });
    return send(res, 200, { open, footage: url ? 'ready' : 'soon', url, brief });
  }
  if (req.method !== 'POST') return send(res, 405);
  try {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (tooMany(clientIp(req))) return send(res, 429, { error: 'busy' });
    if (!open) return send(res, 410, { error: 'closed' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > 3000) return send(res, 413, { error: 'size' });
    let b;
    try { b = JSON.parse(raw); } catch { return send(res, 400, { error: 'json' }); }
    if (!b || typeof b !== 'object') return send(res, 400, { error: 'json' });
    if (b.website) return send(res, 200, { ok: true }); // hidden field only bots fill

    const row = {
      name: text(b.name, 80), handle: handle(b.handle),
      phone: String(b.phone ?? '').replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''),
      email: String(b.email ?? '').trim().toLowerCase().slice(0, 120),
      district: text(b.district, 60), option: String(b.option ?? ''), rules: b.rules === true,
      ref: HANDLE.test(handle(b.ref)) ? handle(b.ref) : '',
    };
    const bad = [];
    if (row.name.length < 2) bad.push('name');
    if (!HANDLE.test(row.handle)) bad.push('handle');
    if (!/^[6-9]\d{9}$/.test(row.phone)) bad.push('phone');
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(row.email)) bad.push('email');
    if (row.district.length < 2) bad.push('district');
    if (!['1', '2'].includes(row.option)) bad.push('option');
    if (!row.rules) bad.push('rules');
    if (bad.length) return send(res, 400, { error: 'fields', fields: bad });

    const sheet = process.env.CHALLENGE_SHEET_URL;
    if (!sheet) return send(res, 503, { error: 'setup' });
    const r = await fetch(sheet, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row), signal: AbortSignal.timeout(25000),
    });
    const out = JSON.parse(await r.text()); // a Google error page is HTML, so this throws
    const group = process.env.CHALLENGE_GROUP_URL; // shown only to people who are registered
    if (out.ok === true) return send(res, 200, { ok: true, group });
    if (out.error === 'duplicate') return send(res, 409, { error: 'duplicate', group });
    throw new Error('sheet said ' + String(out.error).slice(0, 80));
  } catch (e) {
    console.error('challenge failed', e.name, e.message.slice(0, 120)); // never log the person's details
    send(res, 502, { error: 'sheet' });
  }
}
