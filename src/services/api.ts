export const API_BASE = import.meta.env.VITE_API_BASE || (
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.startsWith('192.168.') 
    ? `http://${window.location.hostname}:8080` 
    : ''
);

export const getAuthHeaders = (token?: string | null) => {
  const activeToken = token || localStorage.getItem('token') || '';
  return {
    'Content-Type': 'application/json',
    ...(activeToken ? { 'Authorization': `Bearer ${activeToken}` } : {}),
  };
};

export const apiFetch = async (
  endpoint: string,
  options: RequestInit & { timeoutMs?: number } = {},
  token?: string | null
) => {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const { timeoutMs = 20000, signal: externalSignal, ...fetchOptions } = options;

  const headers = {
    ...(fetchOptions.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token || localStorage.getItem('token') ? { 'Authorization': `Bearer ${token || localStorage.getItem('token')}` } : {}),
    ...(fetchOptions.headers || {}),
  };

  let controller: AbortController | null = null;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  if (!externalSignal && typeof AbortController !== 'undefined' && timeoutMs > 0) {
    controller = new AbortController();
    timerId = setTimeout(() => controller?.abort(), timeoutMs);
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: externalSignal || controller?.signal,
    });
    return response;
  } finally {
    if (timerId) clearTimeout(timerId);
  }
};
