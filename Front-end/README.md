# Bus Gate Tracker - Frontend (React + Vite)

```bash
npm install
npm run dev          # http://localhost:5173  (proxies /api and /uploads to http://localhost:5000)
npm run dev:https    # HTTPS for phone camera testing
npm run build
```
Change the backend URL in `vite.config.js` (proxy target). Auth: `Authorization: Bearer <JWT>` stored in localStorage.
See `API_CONTRACT.md` for every endpoint the UI calls and the response shapes it expects.
