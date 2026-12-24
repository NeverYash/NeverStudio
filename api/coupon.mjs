// Checks a discount code from the order step and hands back the matching price and Razorpay link.
// The discounted Razorpay links live only in Vercel settings (COUPON_LINK_EARLY, COUPON_LINK_FULL): this repository is public.
import { clientIp, send } from './_store.mjs';

const CODES = { NEWYEAR: 1500 };                               // code: rupees off
const EARLY_ENDS = Date.parse('2026-12-24T23:59:59+05:30');    // same moment as TARA_FULL in index.html
const EARLY = 7999, FULL = 14999;

const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 600000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 40;
}
const link = v => (/^https:\/\/(rzp\.io|pages\.razorpay\.com|razorpay\.me)\/\S+$/.test(v || '') ? v : null);

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405);
  try {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (tooMany(clientIp(req))) return send(res, 429, { error: 'busy' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > 300) return send(res, 413, { error: 'size' });
    let b;
    try { b = JSON.parse(raw); } catch { return send(res, 400, { error: 'json' }); }
    // "New Year", "new-year" and "NEWYEAR" are the same code.
    const code = String(b?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!Object.hasOwn(CODES, code)) return send(res, 404, { error: 'code' });
    const full = Date.now() > EARLY_ENDS || b.full === true; // full can only ask for the higher price
    const price = full ? FULL : EARLY, off = CODES[code];
    send(res, 200, { code, price, off, total: price - off, url: link(full ? process.env.COUPON_LINK_FULL : process.env.COUPON_LINK_EARLY) });
  } catch (e) {
    console.error('coupon failed', e.name);
    send(res, 400, { error: 'request' });
  }
}
