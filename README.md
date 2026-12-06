# S0553 · CAT 3612 replaces Ruston RK270

Interactive 3D plan of the engine room for **job S0553** (SWIFT for Energy and Transportation).
A new **CAT 3612** engine (serial 9RC00564) replaces the **Ruston RK270** engine that drives the fire water pump.

**Live page:** https://s0553-cat-3612.vercel.app

This is a planning model for meetings, not a final drawing. Every value shows a tag with where it comes from.
Values tagged **ASSUMED** or **ESTIMATED** are not confirmed yet.

## Using the page

| What | How |
|---|---|
| Move around | Drag to turn, scroll to zoom, right-drag to move |
| Steps | The bar at the bottom walks through 7 build steps (existing room, skid and engine, transmission, air intake, exhaust, electrical, complete). Arrow keys or Play |
| Views | Overview, Side, Top, Flywheel end, Next room, Turbos, Electrical, Control box, Shaft, Basement |
| Pins | Numbered pins explain each part and its source |
| Dims | Dimension lines. Click a number to see its value, status and source document |
| Walls | Cut away, glass, solid or hidden |
| Quick bubble | Fast access to the main toggles |
| Project assistant | Chat bubble that answers questions about sizes and positions (see below) |

Keyboard: `←` `→` steps, `Space` play, `F` full screen, `D` dimensions, `Q` quick bubble, `M` menu, `Esc` close.

## Repository

| Path | Content |
|---|---|
| `index.html` | The whole 3D page in one file (three.js, the CAT CAD model and photos are embedded). Works offline |
| `api/ask.js` | Vercel function for the AI assistant. Holds the OpenRouter key on the server |
| `vercel.json` | Function time limit |
| `docs/` | Source documents behind the numbers (CAT drawings, skid drawing, sketches, meeting notes). See `docs/README.md` |
| `reports/` | PDF list of all dimensions (number, value, status, source) and PDF of the open questions |

## Project assistant (AI)

The assistant works in two ways:

1. **Offline (default).** It answers from the values, sources and open questions inside the page. No key needed.
2. **AI mode.** On Vercel, the function `api/ask.js` sends the question to OpenRouter and the answer comes back to the chat. The header then shows "AI connected · via Vercel".

The OpenRouter key must never be in this repository (it is public). Set it in Vercel:

1. Vercel project, **Settings, Environment Variables**: add `OPENROUTER_API_KEY` (Production).
2. Optional: `MODEL` with a model name (a comma list is allowed). It is tried first.
3. Redeploy once so the variable is read.
4. In OpenRouter, put a small credit limit on that key.

By default the function tries these models in order and uses the first that answers. `deepseek/deepseek-v4-flash` is paid (needs credit in OpenRouter); the rest are free backups:
`deepseek/deepseek-v4-flash`, `google/gemma-4-31b-it:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, `nvidia/nemotron-3.5-super-vl:free`,
`recursive/flint-v1.1:free`, `baidu/ernie-5.5-flash-preview:free`.
Free models are sometimes busy. If none answers, the chat shows the reason and falls back to offline answers.

Limits in the function: only the page's own address may call it, 20 questions per minute per visitor, and the page cannot choose the model.
The gear button in the chat can hold a key in one browser only (localStorage). It is for quick tests, not for shared use.

The AI mode needs Vercel. On a copy of the file opened from disk or inside another viewer, only offline answers work.

## Deploying

Vercel deploys the `main` branch automatically. There is no build step: `index.html` is served as is and `api/ask.js` runs as a Node function.
To run locally, open `index.html` in a browser (offline answers only).

## Status

Working copy. The final copy will be issued after the open questions in `reports/` are answered.
Not included in this repository: the CAT SIS 3D engine model (large zip). Its simplified mesh is embedded in `index.html`.
