export function contentSecurityPolicy(nonce, backendUrl) {
  if (!/^[a-f0-9]{32}$/.test(nonce)) throw new Error('Invalid CSP nonce');
  const backend = new URL(backendUrl).origin;
  return ["default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${backend}`, `media-src 'self' blob: ${backend}`,
    `connect-src 'self' ${backend} ${backend.replace('https:', 'wss:')}`,
    "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'", 'upgrade-insecure-requests'].join('; ');
}

export async function secureFetch(request, invoke, backendUrl) {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const policy = contentSecurityPolicy(nonce, backendUrl);
  const requestHeaders = new Headers(request.headers);
  // vinext derives trusted script nonces from the request CSP during rendering.
  requestHeaders.set('Content-Security-Policy', policy);
  requestHeaders.delete('Content-Security-Policy-Report-Only');
  const response = await invoke(new Request(request, { headers: requestHeaders }));
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', policy);
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (new URL(request.url).protocol === 'https:') headers.set('Strict-Transport-Security', 'max-age=31536000');
  if (/text\/html|text\/x-component/.test(headers.get('content-type') || '')) headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
