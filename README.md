# MARS Admin Portal

The MARS admin **website** for **Mars Cosmos** (React + Vite, in `web/`): MARS staff sign in, onboard shops, send activation keys, and look after licences, devices, plans, payments, the team and the audit log.

- **API:** the separate **mars-admin-backend** project (Fastify + MongoDB Atlas). Until 30 Nov 2026 it was the `server/` folder here; its code, history, `.env` and licence key now live there.
- **Desktop app:** the separate `mars-pos-desktop` project.

Design: the earlier 13-page version is in [docs/design/admin-portal-design.html](docs/design/admin-portal-design.html); the web app now follows the newer "MARS Admin Portal" prototype.

## Run it

Start the backend first (in `E:\Projects\mars-admin-backend`: `npm run dev`, API on port 4100), then here:

```
npm install
npm run dev                   website on http://localhost:5173
npm run typecheck
npm run build                 builds web/dist
```

In development the browser calls `/api/...` and Vite forwards it to `http://127.0.0.1:4100` (`web/vite.config.ts`), so there is no backend address in the code. In production serve `web/dist` and send `/api/` to the backend on the same address (or set the backend's `CORS_ORIGIN` to this site).

**Pages** (`web/src/pages/`): sign-in (staff password, roles Admin / Support / Sales), Dashboard, Shops, Shop detail, Onboard a shop (with the Application mode: Online or Offline), Plans & add-ons, Payments, Team, Audit log, and the public owner PIN-reset page. They read and write live data through the backend.

The public owner PIN-reset page (`/reset-pin?token=...`) is part of this website; the backend's `WEB_URL` must point here so the emailed link opens it.
