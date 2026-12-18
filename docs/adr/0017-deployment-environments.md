# 0017. Deployment and environments

- Status: Proposed
- Date: 2026-12-17

## Context

Same shape as 80 Points: an Expo app (Expo Go first, a web export as fallback) and a Cloudflare Worker with Durable Objects.

## Decision

- One Worker serves the API and WebSockets (`/api/*`), the invite page (`/t/CODE`) and the web build of the app, from `apps/server/wrangler.jsonc`.
- GitHub Actions runs type check and tests on every pull request.
- `pnpm release` builds the web app and deploys the Worker, as in 80 Points; the phone app ships through EAS Update from the same commit so protocol versions match.
- Friends play through Expo Go first, free; App Store builds and push notifications need the paid Apple membership later.

## Consequences

- A separate Worker name and subdomain from 80 Points (for example `shanghai.<subdomain>.workers.dev`).
- A Cloudflare account and an Expo organization are needed before the first deploy; both can be the ones 80 Points uses.

## Implementation (Dec 2026)

`pnpm release` and `.github/workflows/deploy.yml` (deploys on each merge to main once a `CLOUDFLARE_API_TOKEN` secret exists) are in place; see README, Deploying. `wrangler.jsonc` names the 80 Points Cloudflare account. Wei Ru chose to set up Cloudflare first and leave the App Store and Google Play builds for later.
