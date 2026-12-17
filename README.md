# Plates

Gamified workout tracker (iOS PWA): week calendar, routines and weekly schedule, day streak with rest days, plan builder, XP and levels. See `CLAUDE.md` and `docs/design.md`.

## Develop
`npm ci`, then `npm run dev`. Checks: `npm run typecheck`, `npm test`, `npm run e2e`.

## Deploy (Cloudflare)
`npm run build`, then `npx wrangler deploy` (serves `dist/` per `wrangler.jsonc`), or connect the repo to Cloudflare Pages with build command `npm run build` and output `dist`.
No backend or environment variables are needed.

## Install on iPhone
Open the site in Safari, tap Share, then Add to Home Screen.
