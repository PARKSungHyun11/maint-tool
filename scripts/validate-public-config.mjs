export function validatePublicConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid public config');
  for (const name of Object.keys(config)) {
    if (/secret|private|service.?role/i.test(name)) throw new Error('Private config must not be published');
  }
  const key = config.supabaseAnonKey || '';
  if (typeof key !== 'string' || key.startsWith('sb_secret_')) throw new Error('Private API key must not be published');
  if (key.includes('.')) {
    let role;
    try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role; } catch { throw new Error('Invalid public API key'); }
    if (role !== 'anon') throw new Error('Only anonymous public API keys may be published');
  }
  if (Boolean(config.supabaseUrl) !== Boolean(key)) throw new Error('Public account config is incomplete');
  if (config.supabaseUrl) {
    const url = new URL(config.supabaseUrl);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.port || (url.pathname !== '/' && url.pathname !== '')) {
      throw new Error('Account service requires a public HTTPS URL without credentials');
    }
  }
}


export function publicReleaseConfig(config) {
  validatePublicConfig(config);
  const feedbackEmail = typeof config.feedbackEmail === 'string' ? config.feedbackEmail.trim() : '';
  if (feedbackEmail && !/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(feedbackEmail)) {
    throw new Error('Feedback address must be a plain email address');
  }
  return { feedbackEmail };
}
