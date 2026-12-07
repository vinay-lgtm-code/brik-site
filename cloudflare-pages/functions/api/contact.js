export async function onRequestPost({ request }) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    return new Response(JSON.stringify({ error: 'Expected JSON' }), { status: 415, headers });
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > 65536) {
    return new Response(JSON.stringify({ error: 'Request too large' }), { status: 413, headers });
  }
  try {
    const payload = JSON.parse(body);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
  }
  try {
    const upstream = await fetch('https://brikai.vercel.app/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to send' }), { status: 502, headers });
  }
}
