# MARS Admin Portal

The MARS admin **website** for **Mars Cosmos** (React + Vite, in `web/`): MARS staff sign in, onboard shops, send activation keys, and look after licences, devices, plans, payments, the team and the audit log.

- **API:** the separate **mars-admin-backend** project (Fastify + MongoDB Atlas). Until 30 Nov 2026 it was the `server/` folder here; its code, history, `.env` and licence key now live there.
- **Desktop app:** the separate `mars-pos-desktop` project.

Design: the earlier 13-page version is in [docs/design/admin-portal-design.html](docs/design/admin-portal-design.html); the web app now follows the newer "MARS Admin Portal" prototype.

## Run it

The website uses the deployed backend at **https://sea-turtle-app-z96ci.ondigitalocean.app** (DigitalOcean). The address is `VITE_API_URL` in `web/.env` (copy `web/.env.example`). To use a local backend instead (in `E:\Projects\mars-admin-backend`: `npm run dev`, port 4100), set `VITE_API_URL=http://127.0.0.1:4100` and restart `npm run dev`.

```
npm install
npm run dev                   website on http://localhost:5173
npm run typecheck
npm run build                 builds web/dist
```

`web/vite.config.ts` reads `VITE_API_URL`. In development the browser calls `/api/...` and Vite forwards it to the backend, so there are no CORS issues. `npm run build` puts the backend URL into `web/dist`, so the built site calls the backend directly: the backend's `CORS_ORIGIN` must allow the address that serves `web/dist`, and its `WEB_URL` should be that address too.

**Pages** (`web/src/pages/`): sign-in (staff password, roles Admin / Support / Sales), Dashboard, Shops, Shop detail, Onboard a shop (with the Application mode: Online or Offline), Plans & add-ons, Payments, Team, Audit log, and the public owner PIN-reset page. They read and write live data through the backend.

The public owner PIN-reset page (`/reset-pin?token=...`) is part of this website; the backend's `WEB_URL` must point here so the emailed link opens it.
