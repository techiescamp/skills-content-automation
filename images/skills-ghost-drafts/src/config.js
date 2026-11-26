// Config from env only. The key is never logged.
export function loadConfig(env = process.env) {
  const key = (env.GHOST_ADMIN_API_KEY || '').trim();
  return {
    apiUrl: (env.GHOST_API_URL || '').replace(/\/+$/, ''),
    apiVersion: env.GHOST_API_VERSION || 'v5.0',
    adminKey: key || null,
    keyPageUrl: env.GHOST_KEY_PAGE_URL || '(ask a Ghost admin for the integration page)',
  };
}
