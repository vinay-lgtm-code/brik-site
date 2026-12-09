const ALLOWED_POSTHOG_HOSTS = new Set([
  'https://us.i.posthog.com',
  'https://eu.i.posthog.com',
]);

const HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

const json = (body, status) => new Response(JSON.stringify(body), { status, headers: HEADERS });

export function onRequestGet({ env }) {
  const projectToken = typeof env.POSTHOG_PROJECT_TOKEN === 'string'
    ? env.POSTHOG_PROJECT_TOKEN.trim()
    : '';
  const apiHost = typeof env.POSTHOG_API_HOST === 'string'
    ? env.POSTHOG_API_HOST.trim().replace(/\/+$/, '')
    : '';
  const missingVariables = [];

  if (!projectToken) missingVariables.push('POSTHOG_PROJECT_TOKEN');
  if (!ALLOWED_POSTHOG_HOSTS.has(apiHost)) missingVariables.push('POSTHOG_API_HOST');

  if (missingVariables.length) {
    return json({ error: 'PostHog configuration is unavailable', missingVariables }, 503);
  }

  return json({ projectToken, apiHost }, 200);
}
