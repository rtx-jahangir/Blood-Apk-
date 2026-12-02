import type { IncomingMessage, ServerResponse } from 'node:http';
import { createEmergencyApiApp } from '../server.ts';

process.env.BLOODSEARCH_SERVERLESS_MODE ||= 'true';
process.env.BLOODSEARCH_DISABLE_EMBEDDED_PG ||= 'true';

let cachedApp: ReturnType<typeof createEmergencyApiApp> | null = null;

function getApp() {
  if (!cachedApp) {
    cachedApp = createEmergencyApiApp();
  }
  return cachedApp;
}

const ALLOWED_HTTP_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

function buildFallbackAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(['capacitor://localhost', 'https://localhost']);
  const addSafe = (raw: string | undefined) => {
    if (!raw) return;
    try {
      allowed.add(new URL(raw.trim()).origin.toLowerCase());
    } catch {
      // Ignore invalid origin URI
    }
  };
  addSafe(process.env.APP_URL);
  addSafe(process.env.SHARED_APP_URL);
  for (const rawList of [process.env.CORS_ALLOWED_ORIGINS, process.env.ALLOWED_ORIGINS]) {
    for (const part of String(rawList || '').split(',')) {
      addSafe(part);
    }
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost');
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }
  return allowed;
}

function isAllowedFallbackOrigin(req: IncomingMessage, originHeader: string): string | null {
  const raw = originHeader.trim();
  if (!raw || raw.toLowerCase() === 'null') return null;
  const lower = raw.toLowerCase();
  if (lower === 'capacitor://localhost') return 'capacitor://localhost';
  try {
    const parsed = new URL(raw);
    const normalized = parsed.origin;
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      ?.trim()
      .toLowerCase();
    if (hostHeader && parsed.host.toLowerCase() === hostHeader) {
      return normalized;
    }
    if (buildFallbackAllowedOrigins().has(normalized.toLowerCase())) {
      return normalized;
    }
    if (process.env.NODE_ENV !== 'production') {
      const hostname = parsed.hostname.toLowerCase();
      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return normalized;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function applyFallbackSecurityHeaders(req: IncomingMessage, res: ServerResponse): boolean {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const origin = req.headers.origin;
  if (origin && typeof origin === 'string') {
    const allowedOrigin = isAllowedFallbackOrigin(req, origin);
    if (!allowedOrigin) {
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  return true;
}

function sendSafeJsonFallback(req: IncomingMessage, res: ServerResponse) {
  if (res.headersSent) return;
  const originAllowed = applyFallbackSecurityHeaders(req, res);

  if (!originAllowed) {
    res.statusCode = 403;
    res.end(
      JSON.stringify({
        ok: false,
        code: 'CORS_ORIGIN_DENIED',
        message: 'Origin is not permitted by the server CORS allowlist.',
      })
    );
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  // Fail closed: never mint fallback sessions or escalate privileges if the backend app fails to handle a request.
  res.statusCode = 503;
  res.end(
    JSON.stringify({
      ok: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'API service is temporarily unavailable.',
    })
  );
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const method = String(req.method || 'GET').toUpperCase();
  if (!ALLOWED_HTTP_METHODS.has(method)) {
    res.statusCode = 405;
    applyFallbackSecurityHeaders(req, res);
    res.end(JSON.stringify({ ok: false, code: 'METHOD_NOT_ALLOWED' }));
    return;
  }

  if (method === 'OPTIONS') {
    applyFallbackSecurityHeaders(req, res);
    res.statusCode = 204;
    res.end();
    return;
  }

  let rawUrl = String(req.url || '/');
  if (rawUrl.length > 2048 || rawUrl.includes('\u0000')) {
    res.statusCode = 414;
    applyFallbackSecurityHeaders(req, res);
    res.end(JSON.stringify({ ok: false, code: 'URI_TOO_LONG_OR_MALFORMED' }));
    return;
  }

  // Normalize path if Vercel serverless rewrite routed to /api/index
  const matchedPath = (
    req.headers['x-matched-path'] ||
    req.headers['x-vercel-matched-path'] ||
    req.headers['x-forwarded-url']
  ) as string | undefined;

  if (
    (rawUrl === '/api/index' || rawUrl.startsWith('/api/index?') || rawUrl.startsWith('/api/index/')) &&
    matchedPath &&
    !matchedPath.startsWith('/api/index')
  ) {
    const qIndex = rawUrl.indexOf('?');
    const qs = qIndex !== -1 ? rawUrl.slice(qIndex) : '';
    req.url = matchedPath + qs;
  }

  try {
    const app = getApp();
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      res.once('finish', done);
      res.once('close', done);
      res.once('error', done);
      try {
        (
          app as unknown as (
            req: IncomingMessage,
            res: ServerResponse,
            next: (err?: unknown) => void
          ) => void
        )(req, res, () => {
          if (!res.headersSent) {
            sendSafeJsonFallback(req, res);
          }
          done();
        });
      } catch {
        sendSafeJsonFallback(req, res);
        done();
      }
    });
  } catch {
    sendSafeJsonFallback(req, res);
  }
}
