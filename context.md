# Together Apart — Codex project context

## Mission
Build a polished, responsive browser photobooth for people to create memories alone or together across distances. Brand: **Together Apart**. Tagline: **Different places. Same frame.**

## Workspace and Git
- Remote: https://github.com/Aryanbhutani14/Together-Apart.git
- Local workspace: Windows Desktop/photobooth (resolve actual path, including OneDrive if applicable).
- Inspect existing files, git status, remote and branch before initializing. Clone into the folder only if empty; preserve existing work. Default branch expected: main.
- User explicitly wants frequent professional commits and pushes to GitHub after each small, coherent, tested increment. Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`, `ci:`). Never fabricate history, force push, overwrite unrelated changes or commit secrets. Check push results. If blocked by authentication, report it.
- Start implementation immediately; do not merely return a plan. Work incrementally and verify each milestone.

## Visual identity
Warm, light, nostalgic, editorial scrapbook / vintage photobooth. Avoid generic SaaS styling, neon, excessive gradients and animation. Use generous whitespace, subtle paper texture, restrained film grain, soft shadows, vintage strips, elegant serif headlines and handwritten accents.

| Token | Hex |
|---|---|
| Cream background | #FAF7F0 |
| Soft beige | #EFE5D5 |
| Sand borders | #D8C3A5 |
| Coffee buttons | #654E42 |
| Espresso text | #382C26 |
| Dusty rose accent | #D5A6A0 |
| Ivory photo frame | #FFFDF8 |

Typography: Cormorant Garamond for headings, DM Sans for body, Caveat for captions. Ensure contrast, keyboard accessibility, reduced motion and responsive mobile layouts. Use original decorative CSS/photo placeholders rather than unlicensed images. Landing page: brand, tagline, short introduction, Solo Booth and Duo Booth calls to action, decorative photo-strip previews, privacy note.

## Product requirements
### Solo booth
- Request camera only on explicit action; handle permission denial, missing camera and insecure context.
- Mirrored selfie preview, camera selection where supported, three-second countdown before each of four captures, visible progress, shutter feedback, retake and restart.
- Final layout: four rows × one column. Preview and download high-resolution PNG using Canvas. Match crop, mirroring and filters between preview and export. Stop camera tracks when leaving or finishing.
- Filters: original, monochrome, sepia, vintage; frame colors, optional caption/date. Solo photos stay in browser, no upload.

### Duo: Finish My Frame (asynchronous)
- Person A captures four shots and explicitly consents to temporary upload; creates a private invitation link for person B.
- Person B opens link later, captures four shots and completes the strip. Both can retrieve the completed result with appropriate authorization.
- Final layout is four rows × two columns, A on left, B on right, matching capture indices by row (eight images total).
- Use unguessable scoped tokens, private storage, expiring signed URLs, server-side validation, upload size/type limits, deletion and expiration. Separate participant and owner permissions. Prevent duplicate completion and unauthorized access. Show pending, completed, expired and error states. Suggested retention 24 hours, configurable and clearly disclosed.

### Duo: Live booth
- Create private room, copy invite, join from another device/network. Maximum two participants. Camera previews via WebRTC; Socket.IO for signaling, room state, readiness and countdown synchronization.
- Both explicitly ready before capture. Server coordinates future capture timestamps, account for clock offsets and network latency. Four captures per participant. Combine locally captured stills rather than relying on remote video quality. Handle disconnect/rejoin, failed captures and room expiry; never silently capture before consent.
- Both receive identical final 4×2 strip. No audio or recording by default. STUN and authenticated TURN fallback for reliable connectivity. Explain that exact simultaneous capture cannot be guaranteed across networks.

## Proposed stack
React + Vite + TypeScript, Tailwind CSS, Lucide React, optional Framer Motion. Node.js + Express + TypeScript, Socket.IO, WebRTC, MediaDevices and Canvas APIs. Supabase PostgreSQL and private Storage for asynchronous sessions. Vercel frontend, Render backend, HTTPS, environment variables and GitHub CI. No login required for initial version. Use current compatible package versions and lockfiles. Prefer minimal dependencies.

Suggested structure: `frontend/src/{components,pages,hooks,services,lib,assets}` and `backend/src/{routes,sockets,services,middleware}`. Keep root README, .gitignore, .env.example and this context file. Document exact commands and deployment configuration. If a simpler initial structure is chosen, explain it and keep migration straightforward.

## Implementation sequence
1. Inspect repo and workspace; scaffold frontend, tooling, README and ignore rules.
2. Implement design tokens, responsive navigation, landing hero and mode selection.
3. Implement solo camera lifecycle, capture countdown, four-shot flow and retakes.
4. Implement Canvas composition, customization and PNG download.
5. Add backend, database migrations, private storage and room authorization.
6. Implement asynchronous duo end-to-end.
7. Implement live signaling, WebRTC, readiness, synchronized capture and final composition.
8. Add accessibility, security, error states, tests and deployment documentation; deploy when credentials/configuration are available.

## Example commit sequence
- `chore: scaffold React TypeScript frontend`
- `chore: configure styling and development tooling`
- `feat: establish warm vintage design system`
- `feat: build responsive landing page`
- `feat: add solo and duo mode navigation`
- `feat: integrate browser camera access`
- `feat: implement timed four-shot capture`
- `feat: generate downloadable solo photo strips`
- `feat: add frame and filter customization`
- `feat: initialize private duo session API`
- `feat: implement asynchronous duo invitations`
- `feat: add live room signaling and camera previews`
- `feat: synchronize duo capture sequence`
- `test: cover capture and session lifecycle`
- `docs: document deployment and privacy configuration`

## Quality and delivery
Run lint, type checks, tests and production builds as applicable before commits. Test camera permissions, mobile layout, cancellation, retakes, image export dimensions, and two-device sessions over different networks. Use mocks for automated camera tests and disclose any real-device tests not performed. Do not claim deployment or pushes succeeded without verification. Never store credentials in source; provide .env.example placeholders. No public photo buckets. Do not claim features are functional if only placeholders exist.

## Decisions and current status
User explicitly requested warm cream/beige UI, solo and remote duo modes, 4×2 duo layout, eventual public hosting, local Desktop/photobooth workspace and frequent GitHub commits. Both asynchronous and live modes, 4×1 solo layout, three-second timer, PNG, stack and retention are proposed implementation defaults. Repository was observed empty when connected; a README creation was attempted but its result was not confirmed. Inspect actual repository before proceeding. No verified implementation or deployment has occurred in this chat. Codex should report blockers, assumptions, completed tests and commit hashes as work progresses.
