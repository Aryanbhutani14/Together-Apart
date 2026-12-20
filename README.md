# Together Apart

Different places. Same frame.

## Run locally

Use Node 22.17+ with npm. The frontend and API share a root lockfile. Run `npm ci`, then `npm run api` and `npm run dev` in separate terminals. Visit http://localhost:5173. The dev server proxies /api to port 3001. Solo also works without the API.

Run `npm run lint`, `npm run build`, then `npm test`. Playwright serves the production build on port 4173 and uses a separate ephemeral API on 3101. Tests use Edge locally or Playwright Chromium with CI=true. Browser tests use synthetic camera streams.

## Solo

Enable the camera and start the countdown. Each of four exposures has a three-second timer. Select any thumbnail for a retake. The editor renders the exact canvas used for PNG download, 1320 × 3840 or 1320 × 4000 with text. Solo photos remain in browser memory.

## Duo configuration

Local development uses process memory by default. Restarting the API clears sessions. Production requires Supabase. Apply [the migration](backend/migrations/001_duo.sql) in a dedicated Supabase project. Keep the duo-private bucket private. Do not add anonymous policies. The API stores hashed bearer tokens in Postgres and re-encoded JPEG sets in Storage. It uses short-lived signed links internally. Access ends at expiry and the running API checks for expired records every minute. Keep the API running for cleanup. Monitor cleanup failures and check for orphaned objects after interrupted writes.

For Render use the repository root, build with `npm ci --include=dev`, start with `npm run api`, set NODE_ENV=production, WEB_ORIGIN to the exact HTTPS frontend origin, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and optionally RETENTION_HOURS (default 24, maximum 168). Set variables in the service environment. For local configuration use `node --env-file=.env --import tsx backend/src/server.ts`. Never prefix server secrets with VITE_.

For Vercel use the repository root, build with `npm run build`, publish frontend/dist and set VITE_API_URL to the HTTPS API origin without a trailing slash. Localhost links cannot connect different devices. HTTPS is required outside localhost.

See [context.md](context.md) for the roadmap.