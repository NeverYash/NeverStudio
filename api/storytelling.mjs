// Storytelling workshop page (/storytelling). Saves workshop registrations to a Google Sheet through an Apps Script web app.
// Private setting, never in this file: WORKSHOP_SHEET_URL. WORKSHOP_GROUP_URL can replace the group below.
// Only people whose registration is saved get the group link; it is never in the page itself.
const GROUP = 'https://chat.whatsapp.com/FWIz7kk5wWK2bNib3OJYq0';
import { clientIp, send } from './_store.mjs';

const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 600000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 40;
}
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const GOALS = { reels: 'Reels and YouTube', business: 'My business or brand', clients: 'Client work', starting: 'Just starting out' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    let host = '';
    try { host = new URL(req.headers.origin).host; } catch {}
    if (!host || host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (tooMany(clientIp(req))) return send(res, 429, { error: 'busy' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > 3000) return send(res, 413, { error: 'size' });
    let b;
    try { b = JSON.parse(raw); } catch { return send(res, 400, { error: 'json' }); }
    if (!b || typeof b !== 'object') return send(res, 400, { error: 'json' });
    if (b.website) return send(res, 200, { ok: true }); // hidden field only bots fill

    const row = {
      name: text(b.name, 80),
      phone: String(b.phone ?? '').replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''),
      email: String(b.email ?? '').trim().toLowerCase().slice(0, 120),
      goal: Object.hasOwn(GOALS, b.goal) ? GOALS[b.goal] : '',
    };
    const bad = [];
    if (row.name.length < 2) bad.push('name');
    if (!/^[6-9]\d{9}$/.test(row.phone)) bad.push('phone');
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(row.email)) bad.push('email');
    if (!row.goal) bad.push('goal');
    if (bad.length) return send(res, 400, { error: 'fields', fields: bad });

    const sheet = process.env.WORKSHOP_SHEET_URL;
    if (!sheet) return send(res, 503, { error: 'setup' });
    const r = await fetch(sheet, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row), signal: AbortSignal.timeout(25000),
    });
    const out = JSON.parse(await r.text()); // a Google error page is HTML, so this throws
    const group = process.env.WORKSHOP_GROUP_URL || GROUP;
    if (out.ok === true) return send(res, 200, { ok: true, group });
    if (out.error === 'duplicate') return send(res, 409, { error: 'duplicate', group });
    throw new Error('sheet refused');
  } catch (e) {
    console.error('storytelling failed', e.name); // never log the person's details
    send(res, 502, { error: 'sheet' });
  }
}
