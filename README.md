# Together Apart

Different places. Same frame.

[Open Together Apart](https://together-apart-blond.vercel.app) · [API health](https://together-apart-api.onrender.com/healthz)

Solo, Finish My Frame and Live Booth are implemented and tested locally. The screenshots use simulated cameras with generated portraits.

![Live Booth with two connected cameras](docs/live.png)

[Landing page](docs/home1440.png) · [Mobile countdown](docs/mobile-live.png) · [Completed strip](docs/result.png)

[Public deployment and verification guide](docs/launch.md)

## Run locally

Use Node 22.17+ with npm. The frontend and API share a root lockfile. Run `npm ci`, then `npm run api` and `npm run dev` in separate terminals. Visit http://localhost:5173. The dev server proxies /api to port 3001. Solo also works without the API.

Run `npm run lint`, `npm run build`, then `npm test`. Playwright serves the production build on port 4173 and uses a separate ephemeral API on 3101. Tests use Edge locally or Playwright Chromium with CI=true. Browser tests use synthetic camera streams.

Run `npx playwright test --config playwright.production.ts` manually to check the public deployment. This creates temporary test sessions with synthetic images, attempts owner deletion at the end of each invitation test, and uses generated portraits in the live test. The default suite stays local.

## Solo

Enable the camera and start the countdown. Each of four exposures has a three-second timer. Select any thumbnail for a retake. The editor renders the exact canvas used for PNG download, 1320 × 3840 or 1320 × 4000 with text. Solo photos remain in browser memory.

## Duo configuration

Local development uses process memory by default. Restarting the API clears sessions. Production requires Supabase. Apply [the migration](backend/migrations/001_duo.sql) in a dedicated Supabase project. Keep the duo-private bucket private. Do not add anonymous policies. The API stores hashed bearer tokens in Postgres and re-encoded JPEG sets in Storage. It uses short-lived signed links internally. Access ends at expiry and the running API checks for expired records every minute. Keep the API running for cleanup. Monitor cleanup failures and check for orphaned objects after interrupted writes.

For Render use the repository root, build with `npm ci --include=dev`, start with `npm run api`, set NODE_ENV=production, WEB_ORIGIN to the exact HTTPS frontend origin, SUPABASE_URL, SUPABASE_SECRET_KEY and optionally RETENTION_HOURS (default 24, maximum 168). Set variables in the service environment. For local configuration use `node --env-file=.env --import tsx backend/src/server.ts`. Never prefix server secrets with VITE_.

For Vercel use the repository root, build with `npm run build`, publish frontend/dist and set VITE_API_URL to the HTTPS API origin without a trailing slash. Localhost links cannot connect different devices. HTTPS is required outside localhost.


## Finish My Frame

Open Duo Booth and choose Start a strip. Capture four frames, review them, then consent to upload. Send only the invitation link to your friend. Save the owner link separately to retrieve or delete the strip. Anyone holding the invitation can complete it once and read the finished strip until deletion or expiry.

## Live Booth

1. Choose Duo Booth → Create live room. Send the invitation using Copy link. Keep the creator's address private.
2. Open the invitation in a separate browser profile or device. Each person selects Join with camera. Joining shares video with the other participant. There is no microphone stream.
3. Both people select Ready to capture and share. Cancelling clears readiness for both. After a disconnect, both people can rejoin using their original links and must opt in again.
4. Keep both tabs visible. Save the 2560 × 3840 PNG before leaving. The first participant appears on the left.

WebRTC carries the preview. Socket.IO exchanges signaling messages, estimates server time using round trips, and schedules four local captures four seconds apart. Network latency, camera buffering and browser scheduling can affect timing. The API validates and re-encodes the eight stills in memory, returns the same ordered frames to both browsers, then closes the room. Each browser encodes its own PNG. Live has no persistent photo storage. Unfinished rooms expire after 30 minutes or on API restart.

### Network setup

Use one API instance with WebSocket upgrades enabled. Set WEB_ORIGIN to match the page origin exactly, including the port for local development. Leave VITE_API_URL empty locally to use the proxy. For Cloudflare Realtime TURN, set TURN_KEY_ID and TURN_KEY_API_TOKEN in Render. For a shared-secret server instead, configure STUN_URL (for example `stun:stun.example.org:3478`), TURN_URL (for example `turns:turn.example.org:5349?transport=tcp`) and TURN_SECRET on the server. Use a TURN provider with time-limited shared-secret authentication. The server issues temporary credentials to admitted participants. Without these settings direct connections can work on the same network but restrictive networks may fail.

Before launch, run a session across Wi-Fi and mobile data. Verify the TURN relay path, cancellation, rejoin, permission denial, camera shutdown and both downloads on real hardware. Check the production Supabase migration, expiration, and deletion separately.

See [context.md](context.md) for the roadmap.