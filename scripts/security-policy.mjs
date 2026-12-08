export function htmlSecurityPolicy(connectOrigins = []) {
  const validOrigins = (Array.isArray(connectOrigins) ? connectOrigins : [])
    .map((origin) => String(origin || '').trim())
    .filter((origin) => /^https:\/\/[^\s;'"]+$/.test(origin));
  const connectSrc = ["'self'", ...new Set(validOrigins)].join(' ');
  return `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src ${connectSrc}; frame-src 'none'; child-src 'none'; media-src 'none'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'`;
}
