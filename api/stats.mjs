// Dashboard data. Needs the STATS_PASSWORD environment variable.
import { createHash, timingSafeEqual } from 'node:crypto';
import { pipe, ready, PRE, day, clientIp, send } from './_store.mjs';

const sha = s => createHash('sha256').update(s).digest();
const PEOPLE = ['page_view', 'pricing_view', 'begin_checkout', 'join_now_click', 'book_call_click', 'whatsapp_click', 'video_play_tap', 'syllabus_open', 'resource_open',
  'challenge_view', 'challenge_register', 'challenge_footage'];

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405);
  const pass = process.env.STATS_PASSWORD;
  if (!pass || !ready()) return send(res, 503, { error: 'setup' });
  try {
    const failKey = PRE + 'fail:' + sha(clientIp(req)).toString('hex').slice(0, 24);
    const [fails] = await pipe([['GET', failKey]]);
    if (Number(fails) >= 10) return send(res, 429, { error: 'locked' });
    let given = '';
    try { given = decodeURIComponent(String(req.headers.authorization || '').replace(/^Bearer /, '')); } catch {}
    if (!timingSafeEqual(sha(given), sha(pass))) {
      if (given) await pipe([['INCR', failKey], ['EXPIRE', failKey, 900]]);
      return send(res, 401, { error: 'password' });
    }
    const want = Number(new URL(req.url, 'http://x').searchParams.get('days'));
    const n = [1, 7, 30, 90].includes(want) ? want : 7;
    const days = Array.from({ length: n }, (_, i) => day(n - 1 - i));
    const out = await pipe([
      ...days.map(d => ['HGETALL', PRE + 'c:' + d]),
      ...PEOPLE.map(e => ['PFCOUNT', ...days.map(d => `${PRE}u:${d}:${e}`)]),
      ['LRANGE', PRE + 'feed', 0, 29],
      ...days.map(d => ['HVALS', PRE + 'x:' + d]),
    ]);
    const total = {}, daily = [];
    days.forEach((d, i) => {
      const a = out[i] || [], h = {};
      for (let k = 0; k < a.length; k += 2) { h[a[k]] = Number(a[k + 1]); total[a[k]] = (total[a[k]] || 0) + h[a[k]]; }
      daily.push({ day: d, visits: h['v|page_view'] || 0, pay: h['e|begin_checkout'] || 0 });
    });
    const people = Object.fromEntries(PEOPLE.map((e, i) => [e, Number(out[n + i]) || 0]));
    const feed = (out[n + PEOPLE.length] || []).map(x => JSON.parse(x));
    const exits = {};
    out.slice(n + PEOPLE.length + 1).forEach(a => (a || []).forEach(x => { exits[x] = (exits[x] || 0) + 1; }));
    send(res, 200, { env: process.env.VERCEL_ENV || 'development', days: n, total, people, daily, feed, exits });
  } catch (e) {
    console.error('stats failed', e.message);
    send(res, 500, { error: 'server' });
  }
}
