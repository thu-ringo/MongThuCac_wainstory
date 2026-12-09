import 'server-only';
export async function publicApi<T>(path: string): Promise<T> {
  const response = await fetch(
    `${process.env.API_INTERNAL_URL || 'http://127.0.0.1:8090'}/api/v1${path}`,
    { cache: 'no-store', signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw new Error('Catalog temporarily unavailable');
  return response.json();
}
