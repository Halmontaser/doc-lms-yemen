import { APP_CONFIG, toApiUrl } from './config';

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  isOffline?: boolean;
}

let tokenProvider: (() => Promise<string | null>) | null = null;

export function setApiTokenProvider(provider: () => Promise<string | null>) {
  tokenProvider = provider;
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: any;
    token?: string | null;
    auth?: boolean;
    timeoutMs?: number;
  } = {}
): Promise<ApiResult<T>> {
  const { method = 'GET', body, auth = true, timeoutMs = APP_CONFIG.requestTimeoutMs } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Client-App': APP_CONFIG.packageId,
      'X-Client-Version': APP_CONFIG.version,
    };

    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const resolvedToken = options.token !== undefined ? options.token : auth && tokenProvider ? await tokenProvider() : null;
    if (resolvedToken) headers.Authorization = `Bearer ${resolvedToken}`;

    const url = path.startsWith('http') ? path : toApiUrl(path);
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let json: any = undefined;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = undefined;
    }

    if (!res.ok) {
      const msg =
        json?.error ||
        json?.message ||
        (res.status === 401
          ? 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً.'
          : res.status === 403
          ? 'هذه الميزة غير متاحة حالياً لحسابك.'
          : res.status >= 500
          ? 'الخادم مشغول حالياً، يرجى المحاولة لاحقاً.'
          : `تعذر إتمام الطلب (${res.status})`);
      return { ok: false, status: res.status, error: msg, data: json };
    }

    return { ok: true, status: res.status, data: json as T };
  } catch (err: any) {
    const aborted = err?.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      isOffline: true,
      error: aborted
        ? 'انتهت مهلة الاتصال بالخادم — تحقق من الإنترنت.'
        : 'لا يوجد اتصال بالإنترنت حالياً.',
    };
  } finally {
    clearTimeout(timer);
  }
}
