# Autonomous improvement loop

Three roles work in cycles on branch `claude/auto-improve` (never `main`, no PRs, no pushes to main).
- Reviewer: tests the running app as a user, writes `review.md` (prioritised UX/UI/bug findings with evidence).
- Ideas: writes `ideas.md` (feature and improvement proposals, each with why, scope, effort). Proposals are NOT built until the owner approves them.
- Coder: implements fixes from `review.md` (P0/P1 first) and any idea the owner marked `APPROVED` in `ideas.md`; runs typecheck, lint, unit tests and E2E; commits on the branch; appends to `log.md`.
Owner rules: dark theme and palette stay; compact scale (15px text, 44px rows); Home design is approved and stays; ask-before-build for new features; do not push to `main`.
