import type { TableHistory, TableLook } from '@shanghai/protocol';
import { SERVER_URL } from './config';

export async function createTable(name: string, token: string, look?: TableLook): Promise<{ code: string; seat: 0 }> {
  const r = await fetch(`${SERVER_URL}/api/tables`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, token, ...(look ? { look } : {}) }),
  });
  if (!r.ok) throw new Error('Could not create a table. Check your connection and try again.');
  return (await r.json()) as { code: string; seat: 0 };
}

export type TablePreview = { code: string; status: string; names: (string | null)[]; open: boolean };

export async function previewTable(code: string): Promise<TablePreview | null> {
  const r = await fetch(`${SERVER_URL}/api/tables/${encodeURIComponent(code)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Could not reach the server.');
  return (await r.json()) as TablePreview;
}

/** The table's finished hands, for a player seated there; null if this phone isn't seated or the table is gone. */
export async function fetchHistory(code: string, token: string): Promise<TableHistory | null> {
  const r = await fetch(`${SERVER_URL}/api/tables/${encodeURIComponent(code)}/history`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Could not reach the server.');
  return (await r.json()) as TableHistory;
}

/** Delete a table (its creator only). 'deleted', 'forbidden' when this phone isn't the creator, or 'missing'. */
export async function deleteTable(code: string, token: string): Promise<'deleted' | 'forbidden' | 'missing'> {
  const r = await fetch(`${SERVER_URL}/api/tables/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}` },
  });
  if (r.status === 204) return 'deleted';
  if (r.status === 403) return 'forbidden';
  if (r.status === 404) return 'missing';
  throw new Error('Could not reach the server.');
}

/** Codes are shown as "K7Q XRM"; accept any spacing or case. */
export const normalizeCode = (input: string) => input.replace(/[\s-]/g, '').toUpperCase();
