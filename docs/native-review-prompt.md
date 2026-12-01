# Native App Store rating prompt (needs a new iOS build)

Branch: `native/in-app-review`. Not merged to main on purpose: adding a native plugin means a new iOS build and a new
App Store submission. Do that only after 1.0.2 is live and Luke says go.

## What is already live on main (web side, no-op until the new build)
- `src/lib/native.ts` `requestNativeReview()` calls plugin `InAppReview.requestReview` only when
  `window.Capacitor.isPluginAvailable("InAppReview")`. Old builds return false and nothing happens.
- `src/components/ReviewPrompt.tsx` (mounted in `LazyChrome`) decides when: a logged pick grades as a win (from the
  2nd visit on), or the 3rd visit (45 s after launch). At most one ask per 120 days. Logic and tests:
  `src/lib/reviewPromptCore.ts`, `scripts/test-referral.ts`.
- Apple 5.6.1: system prompt only. No custom "do you like us?" step before it. iOS itself shows it at most 3 times a year
  and may skip it; `requestReview()` resolves either way, so we record the ask, not a rating.

## What this branch adds
- `@capacitor-community/in-app-review@7.1.0` (Capacitor 7 compatible, `jsName = "InAppReview"`, uses
  `AppStore.requestReview(in:)` / `SKStoreReviewController`). `package.json` + `package-lock.json` only.

## To ship it
1. Merge `native/in-app-review` into main (web already handles the plugin being present).
2. The TestFlight workflow runs `npx cap sync ios`, which regenerates `ios/App/Podfile` and adds the pod
   `CapacitorCommunityInAppReview`. On a Mac, run `npx cap sync ios` and commit the Podfile / Podfile.lock if you do it by hand.
3. Run "iOS TestFlight" (bump the build number; the build number is the workflow run number). It uploads to TestFlight only.
   How the sheet behaves: Debug builds always show it, TestFlight builds never show it (the call is a silent no-op there),
   and App Store builds are throttled by iOS (at most 3 times per 365 days, and iOS may skip it). So check the plumbing in a
   Debug build from Xcode; a TestFlight build only proves the plugin is linked (window.Capacitor.isPluginAvailable("InAppReview")).
4. Submit the new build only with Luke's explicit "submit".
