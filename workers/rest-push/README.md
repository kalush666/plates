# Plates rest-push Worker (optional)

A tiny Cloudflare Worker that sends your phone a **Web Push** when a rest timer ends, so the lock screen shows "Rest over". An installed iPhone web app is frozen when the phone locks, so a local timer cannot do this; a push from a server can.

You do not need this. Plates works fully without it, and it makes **no network calls** until you turn the feature on in You > Settings and enter your Worker URL.

## Deploy from the Cloudflare website (no terminal, no keys to paste)
You need a free Cloudflare account and the Plates repository on GitHub. About 5 minutes.

1. Sign in at <https://dash.cloudflare.com>.
2. Go to **Workers & Pages** and press **Create** (or **Create application**), then choose **Import a repository** (Connect to Git).
3. Connect your GitHub account if asked and pick the Plates repository. Press **Next**.
4. Fill in the form:
   - **Project name** / Worker name: `plates-rest-push` (it must match the `name` in `workers/rest-push/wrangler.toml`).
   - **Production branch**: the branch you deploy from (for example `main`).
   - **Root directory** (under Advanced settings or Path): `workers/rest-push`
   - **Build command**: leave empty, or `npm install`.
   - **Deploy command**: `npx wrangler deploy -c wrangler.toml`
   - Leave environment variables empty. Everything the Worker needs (name, entry file, Durable Objects and their SQLite migration) is already in `wrangler.toml`; there are no secrets to paste and no bindings to add.
5. Press **Save and Deploy** and wait for the build to finish (1 to 2 minutes). If it fails, open the build log: the usual cause is a wrong Root directory.
6. Find the Worker URL: open the Worker (Workers & Pages > `plates-rest-push`), then **Settings > Domains & Routes** (or the top of the **Overview** page). It looks like `https://plates-rest-push.<your-name>.workers.dev`. If `workers.dev` is switched off there, enable it.
7. Check it: open `<Worker URL>/health` in a browser. You should see `{"ok":true}`.
8. On the iPhone (iOS 16.4 or newer): open Plates in Safari, Share > **Add to Home Screen**, then open Plates **from the new icon**.
9. In the app go to You > Settings > "Rest alert on lock screen (push)". Paste the Worker URL, then turn the switch on and tap **Allow** when iOS asks.
10. Tap **Send test**, lock the phone, and a notification "Rest over" should arrive in about 5 seconds.

Later pushes to `main` redeploy the Worker automatically (the dashboard rebuilds when files under `workers/rest-push` change).

### How the keys work
The Worker makes its own VAPID key pair the first time it is asked, keeps it in its own storage and never shows the private half. The app asks the Worker for the public half (`GET /vapid-public-key`) when you turn the switch on. Nothing to generate or paste. If you delete the Worker's storage (or the Worker), turn the switch off and on again in Plates so the phone subscribes with the new key.

### Optional settings
Add them under `[vars]` in `wrangler.toml` (see the commented lines in the file) and redeploy:
- `ALLOWED_ORIGIN`: only this exact origin (for example `https://plates.pages.dev`) may call the Worker. Default: any origin. The Worker only ever pushes to subscriptions created with its own key, and push services must be on the list below, so the default is safe, but setting it is tidier.
- `VAPID_SUBJECT`: a contact for the push services (`mailto:` your address, or an https URL). Default: the Worker's own URL.

## What it knows and stores
- Receives: a random timer id, your browser's push subscription (an endpoint URL and two keys) and a delay in seconds (1 to 900). **No workout data, no exercise names, no weights.**
- Stores: one Durable Object per timer id holding the subscription until the alarm fires, then deletes it. A cancelled timer is deleted at once. One more object holds the VAPID key pair.
- Sends: an **empty** push (no payload) signed with the Worker's VAPID key. The app's service worker shows the notification text itself.
- Limits: push endpoints must be https on `web.push.apple.com`, `fcm.googleapis.com`, `updates.push.services.mozilla.com` or `*.notify.windows.com`; bodies over 2 KB are refused; 30 requests per minute per IP (per Worker instance, a brake against bursts, not an exact quota). Push services also accept pushes only for subscriptions made with this Worker's public key, so it cannot be used to reach other people's devices.

## Command line alternative
With Node 20+: `cd workers/rest-push && npm i && npx wrangler login && npx wrangler deploy -c wrangler.toml`.

## Develop
- `npm test`: unit tests in Node (validation, JWT signing, scheduling, HTTP layer).
- `npm run typecheck`: TypeScript against the Workers types.
- `npm run dev`: local Worker (`wrangler dev -c wrangler.toml`).
- Run wrangler with `-c wrangler.toml` from this folder; without it, wrangler picks the `wrangler.jsonc` at the repository root (the Plates site) instead.

## Layout
- `src/validate.ts`, `src/vapid.ts`, `src/schedule.ts`, `src/push.ts`, `src/handler.ts`: pure logic, unit-tested.
- `src/index.ts`: thin Cloudflare glue (Worker entry, the `RestTimer` object with one alarm, the `VapidKeys` object).

## Honest limits
Real delivery on an iPhone cannot be tested without a deployed Worker and a phone. iOS can drop pushes in some power modes or when the app was removed from the Home Screen; Plates still beeps and flashes inside the app as before.
