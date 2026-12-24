// Receives one event from the landing page. No names, no IP addresses are stored.
import { pipe, ready, PRE, day, clientIp, send } from './_store.mjs';

const EVENTS = new Set(['page_view', 'section_view', 'pricing_view', 'join_now_click', 'order_open', 'coupon_applied', 'begin_checkout', 'book_call_click', 'callback_request',
  'whatsapp_click', 'contact_click', 'video_play_tap', 'video_progress', 'video_complete', 'testimonial_play', 'syllabus_open', 'faq_open', 'resource_open',
  'challenge_view', 'challenge_register', 'challenge_footage', 'page_exit']);
const PEOPLE = new Set(['page_view', 'pricing_view', 'join_now_click', 'order_open', 'coupon_applied', 'begin_checkout', 'book_call_click', 'callback_request', 'whatsapp_click', 'video_play_tap', 'syllabus_open', 'resource_open',
  'challenge_view', 'challenge_register', 'challenge_footage']);
const SPLIT = new Set(['page_view', 'pricing_view', 'begin_checkout']);
const FEED = new Set(['join_now_click', 'order_open', 'coupon_applied', 'begin_checkout', 'book_call_click', 'callback_request', 'whatsapp_click', 'video_play_tap', 'syllabus_open', 'resource_open']);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp\/|curl|python/i;

const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip);
  if (!h || now - h.t > 60000) { hits.set(ip, { t: now, n: 1 }); return false; }
  return ++h.n > 120;
}
const clean = (v, n) => String(v ?? '').replace(/[|\u0000-\u001f<>]/g, ' ').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405);
  if (!ready()) return send(res, 204);
  try {
    const origin = req.headers.origin;
    if (!origin || new URL(origin).host !== req.headers.host) return send(res, 403);
    if (BOT.test(req.headers['user-agent'] || '') || tooMany(clientIp(req))) return send(res, 204);
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    if (raw.length > 2000) return send(res, 413);
    let b;
    try { b = JSON.parse(raw); } catch { return send(res, 400); }
    if (!b || !EVENTS.has(b.e) || !/^[a-z0-9-]{8,40}$/.test(b.v || '')) return send(res, 400);

    const ev = b.e, first = b.f === 1, d = day();
    // Leaving point: one per person per day, the latest one wins.
    if (ev === 'page_exit') {
      const at = /^[a-z-]{2,20}$/.test(b.l || '') ? b.l : 'top';
      await pipe([['HSET', PRE + 'x:' + d, b.v, at], ['EXPIRE', PRE + 'x:' + d, 34560000]]);
      return send(res, 204);
    }
    const src = String(b.s || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'direct';
    const dev = ['phone', 'tablet', 'computer'].includes(b.d) ? b.d : 'computer';
    const label = clean(b.l, 90);
    const key = PRE + 'c:' + d;
    const c = [['HINCRBY', key, 'e|' + ev, 1]];
    if (label) c.push(['HINCRBY', key, `l|${ev}|${label}`, 1]);
    if (first && SPLIT.has(ev)) c.push(['HINCRBY', key, 'v|' + ev, 1], ['HINCRBY', key, `s|${src}|${ev}`, 1], ['HINCRBY', key, `d|${dev}|${ev}`, 1]);
    if (PEOPLE.has(ev)) c.push(['PFADD', `${PRE}u:${d}:${ev}`, b.v]);
    if (FEED.has(ev)) c.push(['LPUSH', PRE + 'feed', JSON.stringify([Date.now(), ev, label, src, dev])], ['LTRIM', PRE + 'feed', 0, 99]);
    if (first && PEOPLE.has(ev)) c.push(['EXPIRE', `${PRE}u:${d}:${ev}`, 34560000]);
    if (first && (ev === 'page_view' || ev === 'challenge_view')) c.push(['EXPIRE', key, 34560000]);
    await pipe(c);
    send(res, 204);
  } catch (e) {
    console.error('track failed', e.message);
    send(res, 204);
  }
}
