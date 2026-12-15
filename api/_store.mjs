// Upstash Redis over REST. Preview and live data are kept apart by prefix.
const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const ready = () => !!(URL_() && TOKEN());
export const PRE = `tara:${process.env.VERCEL_ENV || 'development'}:`;

export async function pipe(cmds) {
  const r = await fetch(URL_().replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN(), 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('store ' + r.status);
  const out = await r.json();
  const bad = out.find(x => x.error);
  if (bad) throw new Error('store: ' + bad.error);
  return out.map(x => x.result);
}

// Days run midnight to midnight, India time.
export const day = (back = 0) => new Date(Date.now() + 19800000 - back * 864e5).toISOString().slice(0, 10);

export const clientIp = req => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'none';

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  if (body === undefined) return res.end();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}
