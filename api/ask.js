// Vercel serverless function: POST /api/ask (GET reports whether the key is set)
// The OpenRouter key is read from the Vercel environment variable OPENROUTER_API_KEY (never from this repository).
// Optional variables: MODEL (optional; comma list tried first, then built-in free models), ALLOWED_ORIGINS (comma list, extra allowed page addresses).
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

  // Free models are often busy (429). Try them in order and use the first one that answers.
  // Set MODEL in Vercel to put your own choice first (comma list allowed).
  const MODELS = (process.env.MODEL ? process.env.MODEL.split(',').map(s => s.trim()).filter(Boolean) : [])
    .concat(['deepseek/deepseek-v4-flash', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'nvidia/nemotron-3.5-super-vl:free', 'recursive/flint-v1.1:free', 'baidu/ernie-5.5-flash-preview:free'])
    .filter((m, k, a) => a.indexOf(m) === k);
  let out = msgs.map(m => ({ role: ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user', content: String(m.content || '') }));
  { // some free providers reject a system message: fold it into the first user message
    const sys = out.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    out = out.filter(m => m.role !== 'system');
    if (sys) { const k = out.findIndex(m => m.role === 'user'); if (k >= 0) out[k] = { role: 'user', content: sys + '\n\nQuestion:\n' + out[k].content }; else out.unshift({ role: 'user', content: sys }); }
  }
  const started = Date.now();
  const notes = [];
  for (const model of MODELS) {
    if (Date.now() - started > 40000) break;
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 14000);
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: ctl.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + key,
          'HTTP-Referer': origin || ('https://' + host),
          'X-Title': 'S0553 3D plan assistant'
        },
        body: JSON.stringify({ model, messages: out, max_tokens: 1200, temperature: 0.2 }) // models are fixed on the server
      }).finally(() => clearTimeout(timer));
      const text = await r.text();
      let j = null; try { j = JSON.parse(text); } catch (e) {}
      const answer = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (r.ok && answer && String(answer).trim()) {
        console.log('ask: answered by', model);
        res.setHeader('Content-Type', 'application/json');
        return res.status(200).json({ choices: [{ message: { content: String(answer).trim() } }], model });
      }
      const why = (j && j.error && (j.error.message || j.error)) || (r.ok ? 'empty answer' : text.slice(0, 120));
      notes.push(model + ': ' + r.status + ' ' + (typeof why === 'string' ? why : JSON.stringify(why)));
      console.error('ask: model failed', notes[notes.length - 1]);
    } catch (e) {
      notes.push(model + ': ' + (e && e.name === 'AbortError' ? 'too slow' : (e && e.message || e)));
      console.error('ask: model error', notes[notes.length - 1]);
    }
  }
  return res.status(502).json({ error: 'All free models are busy right now. ' + notes.join(' | ') });
}
