/** Calls the admin server at __API_BASE__ (see vite.config.ts). Errors carry the server's message and per-field messages. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}) { super(message) }
}

export const post = <T>(path: string, body: unknown): Promise<T> => send<T>('POST', path, body)
export const put = <T>(path: string, body: unknown): Promise<T> => send<T>('PUT', path, body)
export const del = <T>(path: string): Promise<T> => send<T>('DELETE', path)

async function send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    // a DELETE has no body, so it must not claim to send JSON
    res = await fetch(__API_BASE__ + path, body === undefined
      ? { method, credentials: 'include' }
      : { method, credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new ApiError('Could not reach the server. Check that it is running.', 0)
  }
  const j = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> } & Record<string, unknown>
  if (!res.ok) throw new ApiError(j.error ?? 'The server did not accept this.', res.status, j.fields)
  return j as T
}

export async function get<T>(path: string): Promise<T> {
  let res: Response
  // credentials: the staff session cookie also goes to a backend on another address (the deployed site)
  try { res = await fetch(__API_BASE__ + path, { credentials: 'include' }) } catch { throw new ApiError('Could not reach the server. Check that it is running.', 0) }
  const j = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>
  if (!res.ok) throw new ApiError(j.error ?? 'The server did not accept this.', res.status)
  return j as T
}
