/**
 * Cloudflare Pages Function: /api/tiktok-events
 * Envía eventos server-side a TikTok Events API v1.3 usando el secreto
 * TIKTOK_ACCESS_TOKEN configurado en Cloudflare (nunca expuesto al cliente).
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  const accessToken = env.TIKTOK_ACCESS_TOKEN;
  const pixelCode = env.TIKTOK_PIXEL_ID || 'DCFGH4BC77U4IHGH9EL0';

  if (!accessToken) {
    return new Response(
      JSON.stringify({ ok: false, skipped: true, reason: 'TIKTOK_ACCESS_TOKEN not configured' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  const userAgent = request.headers.get('User-Agent') || '';

  const payload = {
    event_source: 'web',
    event_source_id: pixelCode,
    data: [
      {
        event: String(body.event || 'PageView'),
        event_time: Math.floor(Date.now() / 1000),
        event_id: String(body.event_id || ''),
        user: {
          ip: clientIp,
          user_agent: userAgent
        },
        page: {
          url: String(body.url || '')
        },
        properties: body.properties || {}
      }
    ]
  };

  try {
    const ttResponse = await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Access-Token': accessToken
      },
      body: JSON.stringify(payload)
    });

    const result = await ttResponse.json();
    return new Response(JSON.stringify({ ok: ttResponse.ok, tiktok: result }), {
      status: ttResponse.ok ? 200 : 502,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
