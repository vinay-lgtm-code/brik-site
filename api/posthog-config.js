const ALLOWED_POSTHOG_HOSTS = new Set([
  'https://us.i.posthog.com',
  'https://eu.i.posthog.com',
]);

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const projectToken = typeof process.env.POSTHOG_PROJECT_TOKEN === 'string'
    ? process.env.POSTHOG_PROJECT_TOKEN.trim()
    : '';
  const apiHost = typeof process.env.POSTHOG_API_HOST === 'string'
    ? process.env.POSTHOG_API_HOST.trim().replace(/\/+$/, '')
    : '';
  const missingVariables = [];

  if (!projectToken) missingVariables.push('POSTHOG_PROJECT_TOKEN');
  if (!ALLOWED_POSTHOG_HOSTS.has(apiHost)) missingVariables.push('POSTHOG_API_HOST');

  if (missingVariables.length) {
    return res.status(503).json({ error: 'PostHog configuration is unavailable', missingVariables });
  }

  return res.status(200).json({ projectToken, apiHost });
}
