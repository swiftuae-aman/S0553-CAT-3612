// Cloudflare Worker: keeps the OpenRouter key on the server, not in the page or on GitHub.
// Secrets / variables (set in the Cloudflare dashboard, never in this file):
//   OPENROUTER_API_KEY  (secret)  your OpenRouter key
//   ALLOWED_ORIGINS     (variable) comma list, e.g. https://swiftuae-aman.github.io
//   MODEL               (variable) e.g. google/gemma-4-31b-it:free
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return new Response('POST only', { status: 405, headers: cors });
    if (!allowed.includes(origin)) return new Response('Origin not allowed', { status: 403, headers: cors });

    let body;
    try { body = await req.json(); } catch (e) { return new Response('Bad JSON', { status: 400, headers: cors }); }
    const msgs = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const size = msgs.reduce((n, m) => n + String(m.content || '').length, 0);
    if (!msgs.length || size > 40000) return new Response('Request too large', { status: 413, headers: cors });

    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + env.OPENROUTER_API_KEY,
        'HTTP-Referer': origin,
        'X-Title': 'S0553 3D plan assistant'
      },
      body: JSON.stringify({
        model: env.MODEL || 'google/gemma-4-31b-it:free',   // fixed here, the page cannot choose a dearer model
        messages: msgs.map(m => ({ role: ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user', content: String(m.content || '') })),
        max_tokens: 500,
        temperature: 0.2
      })
    });
    return new Response(await r.text(), { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
};
