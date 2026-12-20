/** The Worker: HTTP routes in front of one TableRoom per table. See docs/design/server.md. */
import { THEME_CHOICES, WORLD_IDS } from '@shanghai/protocol';
import { CODE_PATTERN, newCode } from './codes.js';
import { invitePage } from './invite.js';
import { TableRoom, type Env } from './table-room.js';

export { TableRoom };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);

    // GET /t/:code  the invite page.
    if (parts[0] === 't' && parts.length === 2 && request.method === 'GET') {
      const code = parts[1]!.toUpperCase();
      const preview = CODE_PATTERN.test(code) ? await env.TABLES.get(env.TABLES.idFromName(code)).preview() : null;
      return new Response(invitePage(code, preview, env.APP_URL), {
        status: preview ? 200 : 404,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    }

    if (parts[0] !== 'api' || parts[1] !== 'tables') return json({ error: 'Not found' }, 404);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    // POST /api/tables  { name, token, look? }
    if (parts.length === 2 && request.method === 'POST') {
      const body = (await request.json().catch(() => null)) as { name?: unknown; token?: unknown; look?: { world?: unknown; theme?: unknown } } | null;
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const token = typeof body?.token === 'string' ? body.token : '';
      const world = WORLD_IDS.find((w) => w === body?.look?.world);
      const theme = THEME_CHOICES.find((t) => t === body?.look?.theme);
      const look = world && theme ? { world, theme } : undefined;
      if (name.length > 24 || token.length < 16 || token.length > 128) return json({ error: 'Token required' }, 400);
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = newCode();
        if (await env.TABLES.get(env.TABLES.idFromName(code)).init(code, name, token, look)) return json({ code, seat: 0 }, 201);
      }
      return json({ error: 'Try again' }, 503);
    }

    const code = parts[2]?.toUpperCase();
    if (!code || !CODE_PATTERN.test(code)) return json({ error: 'Not found' }, 404);
    const stub = env.TABLES.get(env.TABLES.idFromName(code));

    // GET /api/tables/:code
    if (parts.length === 3 && request.method === 'GET') {
      const preview = await stub.preview();
      return preview ? json(preview) : json({ error: 'Not found' }, 404);
    }

    // DELETE /api/tables/:code  with "Authorization: Bearer <token>": only the table's creator may delete it.
    if (parts.length === 3 && request.method === 'DELETE') {
      const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
      const result = token ? await stub.remove(token) : 'missing';
      if (result === 'deleted') return new Response(null, { status: 204, headers: CORS });
      return result === 'forbidden' ? json({ error: 'Only the creator can delete this table.' }, 403) : json({ error: 'Not found' }, 404);
    }

    // GET /api/tables/:code/history  with "Authorization: Bearer <token>" (kept out of the URL and logs).
    if (parts.length === 4 && parts[3] === 'history' && request.method === 'GET') {
      const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
      const history = token ? await stub.history(token) : null;
      return history ? new Response(JSON.stringify(history), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } })
        : json({ error: 'Not found' }, 404);
    }

    // GET /api/tables/:code/ws
    if (parts.length === 4 && parts[3] === 'ws') return stub.fetch(request);

    return json({ error: 'Not found' }, 404);
  },
} satisfies ExportedHandler<Env>;
