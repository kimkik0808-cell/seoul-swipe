# 相遇 · SAI
An original, mobile-first fictional Seoul social simulation.

## V0.3
- Swipe, like or pass, mutual matching
- Independent fictional characters with hidden relationship rules
- Chinese-only mobile interface and conversation; shared Gemini is the default when its backend is ready, with an explicit local fallback
- Shared Gemini via the independent /api/sai-reply route, with a temporary owner-approved testing window until 2026-12-07 23:59 China time; after that, a durable D1 daily cap (at most 100 upstream requests per day) is required
- Optional user-configured OpenAI-compatible AI via the existing virtual-phone project's relay
- Optional explicit import of old project API settings from the same browser
- Dynamic social profile unlock after conversational progress and acceptance
- Photo-led, in-game IG-style social profile: photos, follow, posts, comments, bookmarks and story likes; no external Instagram connection
- Editable player profile and browser-only game saves
- Character photos in `photos/`; additional social-post photos in `photos/ig/`

The game never contains a bundled API key. Public Gemini requests contain recent chat text and fictional character identifiers only, not the player profile or credentials. Custom API requests use the player-provided configuration. Outside the temporary test window, the public route stays unavailable until the Cloudflare D1 binding is configured. Game character biographies, professions, accounts and conversations are fictional. No meeting/appointment system or additional messaging apps are included.

Open index.html or enable GitHub Pages on the main branch, root directory.
