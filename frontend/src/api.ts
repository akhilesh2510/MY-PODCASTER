export async function api<T>(path: string, options?: RequestInit, timeout = 20000): Promise<T> {
  const response = await fetch(path, { ...options, signal: AbortSignal.timeout(timeout) })
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'The request could not be completed.')
  return data as T
}
