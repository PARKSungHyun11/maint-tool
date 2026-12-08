const isCallback = url => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'com.parksunghyun.aircrafttimer:' && parsed.host === 'login-callback'
      && !parsed.username && !parsed.password && ['', '/'].includes(parsed.pathname);
  } catch { return false; }
};

export function parseNativeOAuthCallback(url) {
  if (!isCallback(url)) return null;
  const parsed = new URL(url);
  const hash = new URLSearchParams(parsed.hash.slice(1));
  const error = parsed.searchParams.get('error_description') || hash.get('error_description')
    || parsed.searchParams.get('error') || hash.get('error');
  if (error) throw new Error(error);
  const codes = parsed.searchParams.getAll('code');
  if (codes.length !== 1 || !codes[0].trim() || hash.has('access_token') || hash.has('refresh_token')) {
    throw new Error('The login callback did not include a valid authorization code. Please sign in again.');
  }
  return { code: codes[0] };
}

export function createOAuthCallbackHandler({ finish, onAccount, onError, close }) {
  let lastUrl;
  let pending;
  return url => {
    if (!isCallback(url)) return Promise.resolve();
    if (url === lastUrl) return pending;
    lastUrl = url;
    pending = (async () => {
      try {
        const outcome = await finish(url);
        if (outcome?.account) onAccount?.(outcome.account);
      } catch (error) { onError?.(error); }
      finally { await close(); }
    })();
    return pending;
  };
}
