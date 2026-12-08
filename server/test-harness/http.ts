import { createHash } from 'node:crypto';

export interface HttpTestRequestOptions {
  method?: string;
  headers?: HeadersInit;
  body?: unknown;
  origin?: string;
  referer?: string;
  fetchSite?: string;
  fetchMode?: string;
  fetchDest?: string;
}

const SAFE_REQUEST_HEADERS = [
  'accept', 'content-type', 'origin', 'referer', 'sec-fetch-site',
  'sec-fetch-mode', 'sec-fetch-dest', 'x-requested-with',
];
const SAFE_RESPONSE_HEADERS = ['content-type', 'x-request-id'];

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function selectedHeaders(headers: Headers, allowed: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of allowed) {
    const value = headers.get(name);
    if (value !== null) result[name] = value;
  }
  return result;
}

export function createHttpTestClient(baseUrl: string) {
  const base = new URL(baseUrl);
  if (base.protocol !== 'http:' && base.protocol !== 'https:') throw new Error('HTTP test client requires an HTTP(S) base URL');
  const cookies = new Map<string, string>();
  const records: Array<Record<string, unknown>> = [];

  async function request(route: string, options: HttpTestRequestOptions = {}) {
    const url = new URL(route, base);
    if (url.origin !== base.origin) throw new Error('HTTP test client cannot leave its configured origin');
    const headers = new Headers(options.headers);
    if (options.origin) headers.set('Origin', options.origin);
    if (options.referer) headers.set('Referer', options.referer);
    if (options.fetchSite) headers.set('Sec-Fetch-Site', options.fetchSite);
    if (options.fetchMode) headers.set('Sec-Fetch-Mode', options.fetchMode);
    if (options.fetchDest) headers.set('Sec-Fetch-Dest', options.fetchDest);
    if (!headers.has('cookie') && cookies.size > 0) {
      headers.set('Cookie', Array.from(cookies.entries()).map(([name, value]) => name + '=' + value).join('; '));
    }

    let body: string | undefined;
    if (options.body !== undefined) {
      body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      if (typeof options.body !== 'string' && !headers.has('content-type')) headers.set('Content-Type', 'application/json');
    }
    const method = options.method || 'GET';
    const response = await fetch(url, { method, headers, body });
    const responseText = await response.clone().text();
    const cookieHeaders = response.headers as Headers & { getSetCookie?: () => string[] };
    const setCookies = cookieHeaders.getSetCookie ? cookieHeaders.getSetCookie() : [response.headers.get('set-cookie') || ''];
    for (const setCookie of setCookies) {
      const pair = setCookie.split(';', 1)[0];
      const separator = pair.indexOf('=');
      if (separator > 0) cookies.set(pair.slice(0, separator).trim(), pair.slice(separator + 1).trim());
    }

    let parsedBody: unknown = responseText;
    if ((response.headers.get('content-type') || '').includes('application/json')) {
      try { parsedBody = JSON.parse(responseText); } catch { parsedBody = responseText; }
    }
    const responseBody = parsedBody && typeof parsedBody === 'object' ? parsedBody as Record<string, unknown> : {};
    const nestedError = responseBody.error && typeof responseBody.error === 'object'
      ? responseBody.error as Record<string, unknown>
      : {};
    const requestId = response.headers.get('x-request-id') || String(responseBody.requestId || nestedError.requestId || '') || null;
    const record: Record<string, unknown> = {
      method,
      path: url.pathname,
      queryKeys: Array.from(url.searchParams.keys()).sort(),
      requestHeaders: selectedHeaders(headers, SAFE_REQUEST_HEADERS),
      requestBodySha256: body === undefined ? null : hash(body),
      status: response.status,
      responseHeaders: selectedHeaders(response.headers, SAFE_RESPONSE_HEADERS),
      responseBodySha256: hash(responseText),
      requestId,
    };
    records.push(record);
    return { response, body: parsedBody, text: responseText, record };
  }

  return {
    request,
    getRecords: () => records.slice(),
    clearRecords: () => { records.length = 0; },
    clearCookies: () => cookies.clear(),
  };
}
