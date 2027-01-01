# Cooked Chess Lab

HTML, CSS and JavaScript. No build step.

- index.html: page layout
- style.css: design
- app.js: game logic, pieces, settings, saving, sync
- chess.js: chess rules library (v0.10.3, see chess-js-LICENSE.txt)

Run: `python -m http.server` in this folder, then open http://localhost:8000

Notes: Roast and coach use Claude and only work inside the Claude artifact. Replace the `ready`/`ask` code in app.js with another AI API, and keep the API key on a server. The font loads from Google Fonts and falls back to the system font offline.
