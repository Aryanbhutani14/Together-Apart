# Public launch

Use a dedicated project for each provider. Keep all keys out of Git, screenshots, chat, and Vercel. The frontend only needs the public API origin.

1. In [Supabase](https://supabase.com/dashboard/projects), create a project and run [001_duo.sql](../backend/migrations/001_duo.sql) once in SQL Editor. Check that duo-private is private and duo_sessions has RLS enabled. Use the project's HTTPS URL and a server secret key from Settings → API Keys in Render. See [Supabase key types](https://supabase.com/docs/guides/api/api-keys).
2. Optional relay setup. The default Blueprint uses direct WebRTC and STUN. Some networks require TURN. In [Cloudflare](https://dash.cloudflare.com/), create a dedicated Realtime TURN key. Check the billing terms before activation. Enter its key ID and TURN key secret in Render. The backend uses [Cloudflare's credentials endpoint](https://developers.cloudflare.com/realtime/turn/generate-credentials/) to issue credentials for 35 minutes. Never use a global account key. For an existing shared-secret TURN service, omit the two Cloudflare entries and use the alternative described in the README.
3. Open [Vercel New Project](https://vercel.com/new) and import the existing Aryanbhutani14/Together-Apart repository. Keep the repository root and use [vercel.json](../vercel.json). Record the stable production HTTPS origin. The initial frontend can run Solo, and Duo requires step 5.
4. In [Render](https://dashboard.render.com/), select New → Blueprint and connect the same repository on main. Review [render.yaml](../render.yaml) and set WEB_ORIGIN to the stable Vercel origin without a trailing slash. Enter SUPABASE_URL and SUPABASE_SECRET_KEY directly in Render. If using Cloudflare TURN, add TURN_KEY_ID and TURN_KEY_API_TOKEN in the service environment. Deploy a single API instance. Check that /healthz returns HTTP 200 and /config returns the configured retention.
5. Set VITE_API_URL in the Vercel production environment to the Render HTTPS origin without a trailing slash or /api. Redeploy. Always test from the production origin, since preview domains are excluded by the API.
6. Run the checks below before sharing the link.

## Acceptance checks

- In a fresh browser, verify that the site prompts for camera access only after an explicit click. Download a Solo PNG.
- With synthetic test photos, create a Finish My Frame invitation. Open just the invitation in another browser, complete it and download on both sides. Delete from the owner page. Reload the guest link and verify that it is unavailable. Check that both storage objects were removed.
- Test Live Booth with Wi-Fi and mobile data, verify relay connectivity, revoke readiness, disconnect, rejoin and compare both PNGs. No audio should be active.
- Check access after expiry and confirm physical cleanup. The API rejects expired access immediately. The minute-based deletion task runs only while the instance is awake. On a sleeping free service deletion may be delayed until the next wake. Use an always-on worker or scheduled cleanup before promising a hard deletion deadline.

## Operations

GitHub Actions verifies every push with isolated test data. Deployment secrets belong to Render only. Redeploy after environment changes. Live rooms use in-process memory and end on restart. If a key is disclosed, rotate it at its provider and replace it in Render.