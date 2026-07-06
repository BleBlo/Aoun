# Aoun - Launch & Hub71 Readiness Checklist

> Companion to PROJECT.md. This is the founder's punch list from hackathon build
> to public product. Items marked [app] are done in code; items marked [ops]
> are dashboard/account actions only you can do.

## 1. The business layer (built)

- [app] Pay-per-call credits: 3 free starter calls, then bundles (Starter 5 /
  AED 49, Plus 15 / AED 129, Family 40 / AED 299). Balances live in Supabase
  auth app_metadata, writable only by the server.
- [app] Paywall enforced in POST /api/calls: 402 when out of credits, charge on
  call start, automatic refund if the call fails to start.
- [app] Abuse guard: per-user daily call cap (AOUN_DAILY_CALL_CAP, default 15).
- [app] Checkout seam at POST /api/credits/checkout: sandbox mode grants
  instantly for testing; drops in Stripe/Telr/Ziina by adding
  PAYMENT_PROVIDER_SECRET_KEY and the provider call.
- [app] Settings screen: balance, top-up, notifications, profile editing.
- [app] Web push end to end: subscribe/unsubscribe per device, notification on
  call completion, dead subscriptions pruned.
- [app] Call recording playback on the result screen (authenticated proxy).
- [app] Founder metrics: GET /api/metrics (real calls, users, success rate),
  gated to AOUN_ADMIN_EMAILS.
- [app] Legal: /terms and /privacy, linked from landing, login, and settings.
- [app] Forgot password + reset flow.
- [app] Production safety: webhook rejects unsigned posts in production, the
  WhatsApp env fallback is disabled in production (no cross-user leaks).

## 2. Ops to flip before public launch

- [ops] RESTORE SUPABASE if paused (free tier pauses after inactivity):
  dashboard -> project -> Restore. Consider Pro ($25/mo) so it never pauses.
- [ops] Deploy to Vercel (repo is ready): import repo, paste .env.local values,
  set PUBLIC_URL to the deployed URL, point the ElevenLabs post-call webhook at
  https://<domain>/api/elevenlabs/webhook, put the same URL in Supabase Auth
  redirect allowlist.
- [ops] WhatsApp production: permanent System User token (temporary tokens die
  in 24h), submit Meta app review with the live /privacy URL, register the
  business. Until then only the 5 test recipients receive messages.
- [ops] Payments: open a Stripe UAE / Telr / Ziina account, add the secret key,
  implement the provider call in /api/credits/checkout (the seam is marked),
  and verify the credit grant via the provider webhook.
- [ops] Twilio: upgraded account, UAE geo permissions verified, spending alerts.
- [ops] ElevenLabs: production tier, publish the agents (not Draft), rotate the
  API key (it lived in local files during development) and keep it only in env.
- [ops] Rotate the Supabase service-role key for the same reason.
- [ops] Delete or rotate the shared demo account (preview-demo@aoun.app) before
  real users arrive; it is documented in PROJECT.md.
- [ops] Custom domain (e.g. aoun.ae / getaoun.com) on Vercel; update manifest
  start_url, PUBLIC_URL, Supabase redirect URLs, and the Meta privacy URL.

## 3. App Store path (after PWA launch)

The PWA installs from the browser today (manifest, icons, service worker,
offline-safe shell, push). For the Apple App Store specifically:

1. Wrap with Capacitor (capacitor.config pointing at the deployed URL or a
   static export), add the iOS project, reuse the existing icons.
2. Apple Developer Program (USD 99/yr), App Store Connect listing, screenshots
   from the real app, the /privacy URL as the privacy policy link.
3. Review notes: declare that calls are AI-generated, recorded, and disclosed
   to recipients; provide the demo account for the reviewer.
4. In-app purchases: Apple requires IAP for digital credits sold inside the
   iOS app. Plan: sell credits on the web (Stripe/Telr), let the iOS app
   consume them (the Netflix/Spotify "reader" model), or adopt IAP later.

## 4. Unit economics (for the Hub71 conversation)

- Cost per 3-minute call: ~USD 0.75 all-in (ElevenLabs + Twilio + LLM).
- Price per call at bundle prices: AED 7.5-9.8 (~USD 2.0-2.7) -> ~65-70% gross
  margin per call at list.
- Free starter: 3 calls (~USD 2.25 CAC-equivalent), capped by the daily limit.
- Metrics to quote: GET /api/metrics returns real calls, distinct users, and
  success rate live; screenshot it for the application.

## 5. Known v1 trade-offs (say these out loud when asked)

- Credits use read-modify-write on app_metadata: the daily cap is enforced via
  reserved rows (race-hardened), but a parallel burst can still over-spend a
  balance by a few credits in a narrow window. The scale-up is a Postgres
  credit_ledger table with an atomic spend RPC.
- Call duration is not persisted per call yet (needs a schema column); revenue
  assurance currently assumes ~3-minute calls.
- Failed calls that never connected are auto-refunded (no transcript = no
  charge); failed calls where a conversation happened are charged.
- The webhook idempotency guard is at-most-once for notifications: a WhatsApp
  outage after finalize drops that one message (logged, visible in history).
- Realtime result delivery falls back to 2s polling when the webhook is not
  reachable (e.g. local dev without a tunnel).
- 17 findings from a 27-agent adversarial review (billing races, push leaks,
  open redirect, reset-link dead ends) were fixed pre-launch; see git history.
