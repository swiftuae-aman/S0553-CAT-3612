// Vercel serverless function: POST /api/ask (GET reports whether the key is set)
// The OpenRouter key is read from the Vercel environment variable OPENROUTER_API_KEY (never from this repository).
// Optional variables: MODEL (default google/gemma-4-31b-it:free), ALLOWED_ORIGINS (comma list, extra allowed page addresses).
const hits = new Map(); // best-effort rate limit per instance: 20 questions per minute per visitor

module.exports = async (req, res) => {
  try {
    await handle(req, res);
  } catch (e) {
    console.error('ask failed:', e && e.stack || e);
    if (!res.headersSent) res.status(500).json({ error: 'Server error: ' + (e && e.message || e) });
  }
};

async function handle(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.OPENROUTER_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured: !!key }); // lets the page check the assistant is available
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  console.log('ask: POST received');
  if (!key) return res.status(503).json({ error: 'AI is not configured' });

  const origin = req.headers.origin || '';
  const host = req.headers.host || '';
  const extra = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const sameSite = origin && new URL(origin).host === host;
  if (!(sameSite || extra.includes(origin))) { console.log('ask: origin refused', origin, host); return res.status(403).json({ error: 'Origin not allowed' }); }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 20) return res.status(429).json({ error: 'Too many questions, wait a minute' });
  list.push(now); hits.set(ip, list);

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const msgs = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const size = msgs.reduce((n, m) => n + String(m.content || '').length, 0);
  if (!msgs.length || size > 40000) return res.status(413).json({ error: 'Request too large' });

  const MODEL = process.env.MODEL || 'google/gemma-4-31b-it:free';
  let out = msgs.map(m => ({ role: ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user', content: String(m.content || '') }));
  if (/gemma/i.test(MODEL)) { // Gemma providers may reject a system message: fold it into the first user message
    const sys = out.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    out = out.filter(m => m.role !== 'system');
    if (sys) { const i = out.findIndex(m => m.role === 'user'); if (i >= 0) out[i].content = sys + '\n\nQuestion:\n' + out[i].content; else out.unshift({ role: 'user', content: sys }); }
  }
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + key,
      'HTTP-Referer': origin || ('https://' + host),
      'X-Title': 'S0553 3D plan assistant'
    },
    body: JSON.stringify({
      model: MODEL, // fixed on the server, the page cannot pick a dearer model
      messages: out,
      max_tokens: 500,
      temperature: 0.2
    })
  });
  const text = await r.text();
  console.log('ask: model answered with status', r.status, 'origin', origin);
  if (!r.ok) {
    let msg = text.slice(0, 200);
    try { const j = JSON.parse(text); msg = (j.error && (j.error.message || j.error)) || msg; } catch (e) {}
    console.error('ask: OpenRouter refused, status', r.status, msg);
    return res.status(502).json({ error: 'OpenRouter said ' + r.status + ': ' + (typeof msg === 'string' ? msg : JSON.stringify(msg)) });
  }
  res.setHeader('Content-Type', 'application/json');
  res.status(200).send(text);
}
