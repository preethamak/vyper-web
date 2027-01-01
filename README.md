# Vyper Guard Website
[![PyPI Downloads](https://static.pepy.tech/personalized-badge/vyper-guard?period=total&units=INTERNATIONAL_SYSTEM&left_color=GREY&right_color=ORANGE&left_text=downloads)](https://pepy.tech/projects/vyper-guard)

Custom Next.js website for **Vyper Guard** with:

- Non-generic visual design (glassmorphism + multi-tone gradients)
- Multi-page documentation and detector catalog
- Animated command-focused hero experience
- Recharts analytics from real detector/scoring data
- Live telemetry from PyPI + GitHub APIs

## Tech Stack

- Next.js 16 (App Router, TypeScript)
- Tailwind CSS v4
- Framer Motion (animations)
- Recharts (data visualization)
- Lucide icons
- Google Fonts: Sora + Space Grotesk + JetBrains Mono

## Pages

- `/` Experience page with animated sections and analytics
- `/docs` Documentation-centric page built from Vyper Guard references
- `/detectors` Full detector catalog with severity taxonomy
- `/dashboard` Live metrics + analysis dashboards
- `/api/project-intel` API route exposing normalized project telemetry

## Data Sources

- Static project data: `src/lib/vyper-data.ts`
- Live telemetry: `src/lib/live-intel.ts`
	- PyPI metadata API
	- PyPIStats downloads API
	- GitHub repository API

## Run Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Production Validation

```bash
npm run build
npm run start
```

## Environment Variables

Keep local development values in `.env.local`.

For deployed environments, set the same variables in your hosting provider's project or service settings instead of committing them to the repo.

Server-side variables used by this app:

- `SARVAM_API_KEY`
- `SARVAM_CHAT_MODEL` (optional)
- `SARVAM_TTS_MODEL` (optional)
- `PEPY_API_KEY` (optional)

## Workbench deployment

Hosted execution returns HTTP 503 for both buffered and streaming APIs. No environment setting activates public execution.
Users can still install and run the public CLI locally:

```sh
pip install vyper-guard==0.7.0
vyper-guard analyze contract.vy
```

The hosted runner never installs packages or searches for an executable during a request.
A future separately reviewed private deployment must preinstall the exact CLI version 0.7.0,
provide its absolute executable path, and ensure its own process/container filesystem,
network, CPU/memory and identity isolation, authenticated access, and account-level quotas.
The bounded execution helper is exercised solely in offline fixtures; it verifies the version before execution. Public activation requires a separately reviewed code change after authentication, durable quotas and sandboxing are independently demonstrated.
The app's in-process limit and timeout are not a distributed quota or sandbox.
Network and AI presets are not executed by the hosted runner. The read-only status endpoint reports disabled, not a verified live CLI health check.

Local verification (Node 22.18+): `npm ci`, `npm run lint`, `npm run typecheck`,
`npm test`, `npm run build`. The route tests use only a synthetic executable, no external
AI calls or package installation. A production-like smoke test against the pinned
CLI image is still required before hosted activation.

## Notes

- The visual language intentionally avoids generic purple/black styling.
- Chart data for detector/severity/scoring is based on Vyper Guard references.
- Live telemetry gracefully falls back if external APIs are unavailable.

Good. Atleast now its looking better. Now the changes. The main part. Listen properly:
--> So, We nned to keep this open soruce? But how much. In this codebase if we implement the billing or api keys system then anyone can clone and bypass right??
--> And in premium, They should get much more access.. Without that basics should be free.. Like not allowed scan or analyse entire repo.. But single file should be allowed.. Like that something. And Commands to show the status and other things. Not like messing up things badly
