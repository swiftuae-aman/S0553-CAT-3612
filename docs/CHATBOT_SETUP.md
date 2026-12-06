# Project assistant (chatbot) setup

The 3D page already has an assistant bubble. It works **without any key**: it answers from the numbers, sources and open questions inside the page (offline mode).

To let it use an AI model through OpenRouter, the key must **not** be written in `index.html` or anywhere in this repository (the repository is public, so anyone could copy it).

## Recommended: a small server that holds the key
1. Create a free Cloudflare account and a Worker. Paste `worker/openrouter-proxy.js` into it.
2. In the Worker settings add:
   - Secret `OPENROUTER_API_KEY` = your OpenRouter key (stored only in Cloudflare)
   - Variable `ALLOWED_ORIGINS` = the address of the page (for example `https://swiftuae-aman.github.io`)
   - Variable `MODEL` = for example `anthropic/claude-3.5-haiku`
3. In OpenRouter, give that key a small credit limit (for example 5 USD) so the worst case is capped.
4. Copy the Worker address into `const CHAT_PROXY=''` near the top of the assistant code in `index.html`, then publish.

The page then sends the question to the Worker, the Worker adds the key and calls OpenRouter. The key is never in the browser or on GitHub.

## Quick test only (no server)
Open the assistant, press the gear, paste a key. It is saved only in that browser (localStorage). Anyone using that browser can read it, so use a low-limit key and remove it afterwards.

## Notes
- A key placed in the page is public, even if it is hidden or split in pieces.
- The page must be allowed to call the Worker address. Hosting the page on GitHub Pages is the simplest way to know the page address for `ALLOWED_ORIGINS`.
