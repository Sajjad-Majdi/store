// Star ratings. GET /ratings gives { app: [votes, sum of stars, downloads] }, POST /rate { app, stars 0..5, device } sets, changes or (0) takes back one vote.
// Kept: one row per app and device (a hash, other for every app) and a counter per network, app and day under a hash whose random salt
// is thrown away with the day. No address, no name, no cookie.
import { downloads } from './downloads.js';
import { alias, newest } from './files.json';

const PAGES = 'https://sajjad-majdi.github.io';
const PER_DAY = 15;      // writes from one network for one app in one day
const BODY = 200;        // bytes
const FRESH = 60;        // seconds
let held = null;         // the last answer of /ratings in this instance

export async function ratings(request, env) {
  const { pathname, origin } = new URL(request.url), from = request.headers.get('origin');
  const cors = { vary: 'origin', ...(from === PAGES && { 'access-control-allow-origin': PAGES }) };
  const say = (status, body, more) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors, ...more } });
  try {
    if (pathname === '/ratings') {
      if (request.method !== 'GET') return say(405, { error: 'method' }, { allow: 'GET' });
      if (!held || Date.now() - held.at > FRESH * 1000) held = { at: Date.now(), all: await all(env) };
      return say(200, held.all, { 'cache-control': `public, max-age=${FRESH}` });
    }
    if (request.method !== 'POST') return say(405, { error: 'method' }, { allow: 'POST' });
    if (from !== PAGES && from !== origin) return say(403, { error: 'origin' });
    const text = await body(request);
    if (text === null) return say(413, { error: 'size' });
    let v;
    try { v = JSON.parse(text); } catch { return say(400, { error: 'body' }); }
    if (!v || typeof v.app !== 'string' || !Object.hasOwn(newest, v.app)) return say(400, { error: 'app' });
    if (!Number.isInteger(v.stars) || v.stars < 0 || v.stars > 5) return say(400, { error: 'stars' });
    if (typeof v.device !== 'string' || !/^[0-9a-f]{32}$/.test(v.device)) return say(400, { error: 'device' });
    v.app = alias[v.app] ?? v.app;    // votes come in under the old id too
    const r = await rate(env.VOTES, v, request.headers.get('cf-connecting-ip') ?? '');
    if (!r) return say(429, { error: 'limit' });
    held = null;
    return say(200, { app: v.app, rating: r });
  } catch (e) {
    console.error(e);
    return say(503, { error: 'later' });
  }
}

// Counted while it is read: a body with no stated length is cut off too.
async function body(request) {
  const decoder = new TextDecoder();
  let text = '', size = 0;
  for await (const part of request.body ?? []) {
    if ((size += part.byteLength) > BODY) return null;
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

async function all(env) {
  const [{ results }, loads] = await Promise.all([env.VOTES.prepare('SELECT app, COUNT(*) AS n, SUM(stars) AS s FROM votes GROUP BY app').all(), downloads(env)]);
  const out = Object.fromEntries(results.filter((r) => Object.hasOwn(newest, r.app)).map((r) => [r.app, [r.n, r.s, 0]]));
  for (const id in loads) if (Object.hasOwn(newest, id)) (out[id] ??= [0, 0, 0])[2] = loads[id];
  return out;
}

// The id an app started with: its votes are hashed with it, so that nobody can vote a second time under the new one.
const first = (app) => Object.keys(alias).find((old) => alias[old] === app) ?? app;

async function rate(db, { app, stars, device }, address, day = new Date().toISOString().slice(0, 10)) {
  const salted = await db.batch([
    db.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)').bind(day, hex(crypto.getRandomValues(new Uint8Array(32)))),
    db.prepare('SELECT salt FROM salts WHERE day = ?').bind(day)
  ]);
  const net = network(address);
  const who = await hash(`${salted[1].results[0].salt}|${net}|${app}`), key = await hash(`${first(app)}|${device}`);
  // One batch is one transaction: the counter and the vote that depends on it can not be torn apart.
  const open = '(SELECT n FROM writes WHERE day = ? AND who = ?) <= ?';
  const done = await db.batch([
    db.prepare('INSERT INTO writes (day, who, n) VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET n = min(n + 1, ?)').bind(day, who, PER_DAY + 1),
    stars
      ? db.prepare(`INSERT INTO votes (app, device, stars) SELECT ?, ?, ? WHERE ${open} ON CONFLICT (app, device) DO UPDATE SET stars = excluded.stars`).bind(app, key, stars, day, who, PER_DAY)
      : db.prepare(`DELETE FROM votes WHERE app = ? AND device = ? AND ${open}`).bind(app, key, day, who, PER_DAY),
    db.prepare('SELECT (SELECT n FROM writes WHERE day = ? AND who = ?) AS w, COUNT(*) AS n, COALESCE(SUM(stars), 0) AS s FROM votes WHERE app = ?').bind(day, who, app),
    db.prepare('DELETE FROM writes WHERE day < ?').bind(day),
    db.prepare('DELETE FROM salts WHERE day < ?').bind(day)
  ]);
  const { w, n, s } = done[2].results[0];
  return w > PER_DAY ? null : [n, s];
}

// An IPv6 line owns all addresses that share the first half. "::" is written out first, or it would let the second half in.
function network(address) {
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::').map((part) => (part ? part.split(':') : []));
  const full = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).join(':');
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))).slice(0, 40);
