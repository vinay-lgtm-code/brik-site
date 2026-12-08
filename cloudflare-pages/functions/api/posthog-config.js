const VERCEL_POSTHOG_CONFIG_URL = 'https://brikai.vercel.app/api/posthog-config';

export async function onRequestGet() {
  const headers = {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  };

  try {
    const upstream = await fetch(VERCEL_POSTHOG_CONFIG_URL, {
      headers: { Accept: 'application/json' },
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        ...headers,
        'Content-Type': upstream.headers.get('Content-Type') || headers['Content-Type'],
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'PostHog configuration is unavailable' }), {
      status: 502,
      headers,
    });
  }
}
