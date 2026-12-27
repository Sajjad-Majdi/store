// How often an app was downloaded by people: all its versions together, from the counter of the older mirror (/dl, database site-stats,
// only read here) and from the files this Worker streams itself (table downloads). Both count the same way.
// Kept: day, file and kind of client, and how often. No address, no country, no name.
import { names } from './files.json';

const BOT = /bot|crawl|spider|slurp|scan|preview|monitor|headless|python|curl|wget|go-http|java\/|node|axios|okhttp|libwww|facebookexternal/i;

/** A person's browser, one of our apps that brings its own update, or a robot. */
export const clientOf = (agent, search = '') => (/^SmUpdate\//.test(agent ?? '') || new URLSearchParams(search).has('update') ? 'update' : !agent || BOT.test(agent) ? 'bot' : 'browser');

/** One download = one GET that starts at byte 0: a broken one that goes on, or the many parts of a download manager, count once. */
export function counts(request, status) {
  const range = request.headers.get('range')?.trim();
  return request.method === 'GET' && (status === 200 || status === 206) && (!range || /^bytes=0-/.test(range));
}

/** The app of a file of any version: RDM-Setup-1.0.0.exe and RDM-Setup-1.2.0.exe are the same app. */
export const appOf = (file) => { const k = file.replace(/\d+(?:\.\d+)+/, '#').toLowerCase(); return Object.hasOwn(names, k) ? names[k] : null; };

export function count(request, env, ctx, file, status) {
  if (!env.VOTES || !counts(request, status)) return;
  const day = new Date(Date.now() + 210 * 60_000).toISOString().slice(0, 10);    // Tehran
  ctx.waitUntil(env.VOTES.prepare('INSERT INTO downloads (day, file, client, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, file, client) DO UPDATE SET n = n + 1')
    .bind(day, file, clientOf(request.headers.get('user-agent'), new URL(request.url).search)).run().catch(() => {}));
}

/** { app: number }. A database that does not answer only leaves its part out. */
export async function downloads(env) {
  const ask = (db, table) => db?.prepare(`SELECT file, SUM(n) AS n FROM ${table} WHERE client = 'browser' GROUP BY file`).all().then((r) => r.results, () => []) ?? [];
  const sum = {};
  for (const { file, n } of (await Promise.all([ask(env.STATS, 'hits'), ask(env.VOTES, 'downloads')])).flat()) {
    const app = appOf(file);
    if (app && n > 0) sum[app] = (sum[app] ?? 0) + n;
  }
  return sum;
}
