// Serves the big installers that do not fit into the site's own files (25 MB limit per file).
// Only the names in files.json exist, each with its fixed release address. Nothing from the request goes into an address.
// /get/<app id> always leads to the newest file of an app, so a shared link never gets old.
import { files, newest } from './files.json';
import { count } from './downloads.js';
import { ratings } from './ratings.js';

const TYPE = { zip: 'application/zip', apk: 'application/vnd.android.package-archive', exe: 'application/vnd.microsoft.portable-executable' };

export default {
  async fetch(request, env, ctx) {
    const { pathname, search } = new URL(request.url);
    if (pathname === '/ratings' || pathname === '/rate') return ratings(request, env);
    if (!pathname.startsWith('/get/')) return env.ASSETS.fetch(request);
    const name = pathname.slice(5);
    const app = Object.hasOwn(newest, name);
    if (!app && !Object.hasOwn(files, name)) return text('Not found', 404);
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405, { allow: 'GET, HEAD' });

    if (app) return new Response(null, { status: 302, headers: { location: newest[name] + (search === '?update' ? search : ''), 'cache-control': 'no-cache' } });

    const file = files[name];
    const headers = new Headers({
      'content-type': TYPE[name.split('.').pop()] ?? 'application/octet-stream',
      'content-disposition': `attachment; filename="${name}"`,
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=3600, no-transform',
      etag: `"${file.sha256}"`,
      'x-content-type-options': 'nosniff'
    });
    if (request.method === 'HEAD') {
      headers.set('content-length', file.bytes);
      return new Response(null, { headers });
    }

    // A broken download goes on where it stopped, but only when it is still the same file.
    const range = request.headers.get('range'), same = request.headers.get('if-range');
    const ask = range && /^bytes=(\d+-\d*|-\d+)$/.test(range) && (!same || same === headers.get('etag')) ? { range } : {};
    let from;
    try {
      from = await fetch(file.from, { headers: ask, redirect: 'follow' });
    } catch {
      return text('The file is not reachable now. Try again.', 502);
    }
    if (from.status === 416) return text('Range not satisfiable', 416, { 'content-range': `bytes */${file.bytes}` });
    if (from.status !== 200 && from.status !== 206) {
      from.body?.cancel();
      return text('The file is not reachable now. Try again.', 502);
    }
    for (const h of ['content-length', 'content-range']) if (from.headers.has(h)) headers.set(h, from.headers.get(h));
    count(request, env, ctx, name, from.status);
    return new Response(from.body, { status: from.status, headers });
  }
};

const text = (body, status, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...headers } });
