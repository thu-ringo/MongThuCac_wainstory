export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const response = await fetch('/api/v1/auth/csrf', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok)
      throw new ApiError(
        'SESSION_ERROR',
        'Không thể xác nhận phiên làm việc. Hãy thử lại.',
        response.status,
      );
    headers.set('X-XSRF-TOKEN', (await response.json()).token);
  }
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...options,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'Chưa kết nối được. Dữ liệu chưa gửi sẽ được giữ trên thiết bị.',
      0,
    );
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      body.code || 'REQUEST_FAILED',
      body.message || 'Chưa thể thực hiện. Hãy thử lại.',
      response.status,
    );
  return body as T;
}
export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const money = (value: number) => new Intl.NumberFormat('vi-VN').format(value);
