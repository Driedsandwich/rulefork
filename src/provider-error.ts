/** Deliberately retain only diagnostic fields, never request objects or headers. */
export type ProviderFailure = {
  providerStatus: number | null;
  errorBody: string;
  retryAfterMs: number | null;
};

export function sanitizeError(text: string): string {
  // Remove known credentials before truncation, including atypical key formats.
  const secrets = Object.entries(process.env)
    .filter(([key, value]) => /(?:KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|COOKIE)/i.test(key) && value)
    .map(([, value]) => value!).sort((a, b) => b.length - a.length);
  for (const secret of secrets) text = text.split(secret).join('[REDACTED]');
  return text
    .replace(/\b(?:set-cookie|cookie)\s*[:=][^\r\n]*/gi, '[COOKIE REDACTED]')
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[URL REDACTED]')
    .replace(/\b(?:Bearer|Basic)\s+[^\s,;"']+/gi, '[AUTH REDACTED]')
    .replace(/(?:["']?(?:api[-_ ]?key|x-api-key|authorization|proxy-authorization|access[-_ ]?token|refresh[-_ ]?token|token|password|secret|cookie|set-cookie)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;]+)/gi, '[CREDENTIAL REDACTED]')
    .replace(/\b(?:sk-[\w-]+|AIza[\w-]+|eyJ[\w.-]+)\b/g, '[KEY REDACTED]')
    .replace(/\b[A-Za-z0-9_+\/-]{32,}={0,2}/g, '[OPAQUE VALUE REDACTED]')
    .replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
}

export function retryAfter(value: string | null | undefined, now = Date.now()): number | null {
  if (!value?.trim()) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1000);
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return null;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

export function providerFailure(error: unknown): ProviderFailure {
  const e = error && typeof error === 'object' ? error as Record<string, any> : {};
  const status = e.status ?? e.code;
  const providerStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
  let body: unknown = e.errorBody ?? e.error ?? e.body;
  // Google's ApiError exposes its JSON body in message, not in an error field.
  if (body === undefined && providerStatus !== null) body = e.message;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { /* Plain-text provider response. */ }
  }
  if (body && typeof body === 'object') {
    const record = body as Record<string, any>;
    const detail = record.error && typeof record.error === 'object' ? record.error : record;
    body = JSON.stringify(Object.fromEntries(['type', 'code', 'status', 'message']
      .filter(key => ['string', 'number'].includes(typeof detail[key]))
      .map(key => [key, typeof detail[key] === 'string' ? sanitizeError(detail[key]) : detail[key]])));
  }
  const header = typeof e.headers?.get === 'function' ? e.headers.get('retry-after')
    : e.headers?.['retry-after'] ?? e.headers?.['Retry-After'];
  return {
    providerStatus,
    errorBody: typeof body === 'string' ? sanitizeError(body) : 'No provider error body available',
    retryAfterMs: typeof e.retryAfterMs === 'number' && Number.isFinite(e.retryAfterMs) && e.retryAfterMs >= 0
      ? e.retryAfterMs : retryAfter(header),
  };
}
