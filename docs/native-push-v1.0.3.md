# Native push for line moves (plan for iOS 1.0.3, not built yet)

Status: plan only. Nothing here changes the shipping build, and nothing is uploaded to App Store Connect.

The iOS app loads https://portaljuice.app, so share images, invite-code links and the daily streak already work in the app with no new build.
Line-move push is the one piece that needs native work.

## What exists
- Web push (VAPID) with the `linemove` alert kind: src/lib/push.ts `vipPush`, fired from /api/vip/run every 15 minutes. VIP-only and off by default.
- Line history: src/lib/lineTrackStore.ts, move test in `lineMoved`.

## Needed for native
1. `npm i @capacitor/push-notifications@^7`, `npx cap sync ios`.
2. Xcode: add the Push Notifications capability (aps-environment entitlement) to the App target.
3. AppDelegate: forward `didRegisterForRemoteNotificationsWithDeviceToken` and the failure callback to Capacitor.
4. Web side: after the user turns on "Line moved" in alerts, call `PushNotifications.requestPermissions()` then `register()`, and POST the token to a new `/api/push/native` (stored next to the web subscriptions, same follow list).
5. Server: send through APNs (HTTP/2, token auth). Needs an APNs auth key (.p8) created in the Apple Developer account by Luke, stored as Vercel env vars. Free, but it is a credential only Luke can create.
6. Reuse the existing 1-point threshold and per-game dedupe tag from /api/vip/run.

## Product decision for Luke
`linemove` is VIP-gated today. Opening it to everyone (for followed games only) is a one-line change in /api/vip/run (`isVipUid`) and the alerts list (`vip: true`).
