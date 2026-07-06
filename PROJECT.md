# Aoun (عونك) - Project Specification

> Last updated: 2026-07-02. This file is kept current as the project changes. It
> is the single source of truth for teammates and for the presentation.
> Business-launch status and the Hub71 checklist live in LAUNCH.md.

Aoun means "your support." It is an installable phone app (PWA) that places a
real AI voice call on your behalf in the UAE, talks to a real person in Emirati
Arabic (or another language you choose), accomplishes a task you describe in
plain words, and brings the structured result back to your phone, your WhatsApp,
and a push notification.

---

## 1. The one-line pitch

You tell Aoun what you need in a short chat (or by talking to a voice agent), it
phones a UAE number, an AI agent holds the whole conversation in a natural
Emirati Arabic voice, and you get back a clean result: success or not, a summary,
the specifics, any reference, the location pin, and the call recording.

## 2. Why this is hard and not a thin chatbot wrapper

- It produces data that does not exist anywhere until the call happens (a live
  phone conversation) and it takes a real action in the world.
- It works in the UAE, where consumer VoIP (WhatsApp/FaceTime calling) is
  blocked. Aoun never runs VoIP on a UAE network: your phone only sends an HTTPS
  request, the voice call is placed from the cloud (ElevenLabs + Twilio US
  infrastructure) and lands in the UAE as a normal phone call over licensed
  carrier interconnect. The blocked thing simply never happens.

## 3. What a user does

1. Sign in (email/password, or Google once enabled).
2. Finish a short onboarding once: name, WhatsApp number, optional location.
3. Open New Call and chat with Aoun, or talk to the voice intake agent: describe
   the task, the UAE number, and any context. Aoun asks only for what is missing.
4. Confirm the brief and place the call (spends one call credit).
5. Watch the live screen: an animated calling state, then the result animates in
   when the call ends, plus a WhatsApp summary with a location pin and a push
   notification. Play back the recording on the result screen.

## 4. Tech stack

| Layer | Choice |
|---|---|
| Frontend + API | Next.js 16 (App Router, Turbopack), TypeScript, React 19 |
| Styling | Tailwind CSS v4, custom design system (deep jade theme) |
| Auth + database + realtime | Supabase (Postgres, Auth, Realtime) |
| Voice agent | ElevenLabs Conversational AI (agent "Concierge", GPT-4o brain) |
| Voice intake | ElevenLabs Conversational AI (a second "intake" agent) |
| Telephony | Twilio US number, imported into ElevenLabs |
| Intake chat | OpenAI GPT-4o |
| Messaging | WhatsApp Cloud API (summary + location pin) |
| Notifications | Web Push (VAPID) |
| Payments | Pay-per-call credits; provider seam for Stripe/Telr/Ziina |
| Geocoding (optional) | Google Geocoding API |
| Hosting | Vercel |

## 5. Architecture and data flow

```
 Phone (installed PWA)
   |  1. chat or voice intake -> POST /api/calls
   v
 Next.js backend (API routes on Vercel)
   |  2. daily-cap check -> reserve call row -> debit one credit
   |  3. POST ElevenLabs outbound-call (agent + objective + name + context + language)
   v
 ElevenLabs Agents  --4. call via Twilio US number-->  +971 number (normal PSTN)
   |
   |  5. on call end, ElevenLabs produces transcript + Data Collection fields
   |     and POSTs a signed post-call webhook -> /api/elevenlabs/webhook
   v
 finalizeCallResult() writes the result to Supabase (idempotent). The live
 screen also polls GET /api/calls/[id], which finalizes the same way if the
 webhook has not arrived yet (belt and braces).
   |
   v
 6. Live screen updates (Supabase Realtime + 2s polling fallback).
    WhatsApp summary + location pin sent. Web push notification sent.
    A call that never connected auto-refunds its credit.
```

## 6. Data model (Supabase, already applied)

- **profiles**: id, email, created_at.
- **calls** (also the usage ledger): id, user_id, target_number, objective,
  place_name, place_address, place_lat, place_lng, status (pending | in-progress
  | ended | failed), external_id (ElevenLabs conversation id), success, outcome
  (completed | failed | follow_up), summary, result_details,
  confirmation_reference, follow_up_needed, recording_url, created_at.
  - `pending` rows are short-lived reservations created before the call is
    placed, so the daily cap and concurrency guards see the request immediately.
- **push_subscriptions**: id, user_id, subscription (jsonb), created_at.

RLS is enabled so each user sees only their own rows. Server-only writes use the
service-role admin client.

**Call credits** are stored in Supabase Auth `app_metadata` (server-writable
only, so a user cannot grant themselves calls), not in a table. The `calls`
ledger provides usage history and the daily-cap count. See `src/lib/billing.ts`.

## 7. Key flows and where they live

- **Auth**: Supabase email/password (working) and Google OAuth (coded; needs the
  Google provider enabled in Supabase). Forgot-password + reset flow included.
  Files: `src/app/login`, `src/app/app/reset`, `src/app/auth/callback`,
  `src/middleware.ts`, `src/lib/supabase/*`.
- **Onboarding + profile**: first run captures name, WhatsApp, optional location
  into `user_metadata`, used as persistent memory by the chat. Editable later in
  Settings. Files: `src/app/app/onboarding`, `src/app/app/settings`.
- **Chat intake**: GPT-4o gathers the task, number, and context, then produces a
  confirmable brief. Never asks the user for what the call will find out. Replies
  in the user's language. Files: `src/app/app/new/page.tsx`,
  `src/app/api/intake/route.ts`, `src/lib/calls.ts`. A direct form is kept at
  `src/app/app/new/form` as a fallback.
- **Voice intake**: talk to an ElevenLabs voice agent that interviews you and
  builds the same brief. Files: `src/components/voice-intake.tsx`,
  `src/app/api/intake/voice-token/route.ts`.
- **Place a call (paid)**: validates input, enforces the daily cap and a credit
  debit (with automatic refund on failure), optionally geocodes the place,
  reserves the row, triggers the ElevenLabs outbound call, then activates the
  row. Files: `src/app/api/calls/route.ts`, `src/lib/billing.ts`,
  `src/lib/elevenlabs.ts`, `src/lib/geocode.ts`.
- **Live call + result**: subscribes to the call row over Supabase Realtime and
  polls `GET /api/calls/[id]`, which detects completion and finalizes. Animated
  calling state, then an animated result (status badge, summary, details,
  confirmation reference, follow-up, location) plus recording playback via
  `GET /api/calls/[id]/audio` (authenticated proxy; the API key stays server
  side). Files: `src/app/app/call/[id]/page.tsx`, `src/components/live-call.tsx`.
- **Result delivery (idempotent)**: `finalizeCallResult` updates the row once,
  sends the WhatsApp summary + location pin, sends a web push notification, and
  refunds the credit if the call never connected. Called from both the webhook
  and the polling path. Files: `src/lib/finalize.ts`,
  `src/app/api/elevenlabs/webhook/route.ts`, `src/lib/whatsapp.ts`,
  `src/lib/push.ts`.
- **Billing + credits**: balance and bundles at `GET /api/credits`; purchase at
  `POST /api/credits/checkout` (sandbox grant for testing; provider seam for
  Stripe/Telr/Ziina, disabled in production until keys are set). Header shows the
  balance; Settings shows balance, top-up, and history. Files:
  `src/lib/billing.ts`, `src/app/api/credits/*`, `src/app/app/settings`.
- **Web push**: enable per device in Settings; subscribe/unsubscribe at
  `POST|DELETE /api/push/subscribe`; notification fired on call completion; dead
  subscriptions pruned; endpoint ownership follows the signed-in user (no
  cross-user leaks on a shared browser). Files: `src/components/push-toggle.tsx`,
  `src/app/api/push/subscribe/route.ts`, `src/lib/push.ts`,
  `src/components/sw-register.tsx`, `public/sw.js`.
- **Founder metrics**: `GET /api/metrics` returns real calls, distinct users, and
  success rate (simulated rows excluded), gated to `AOUN_ADMIN_EMAILS`. File:
  `src/app/api/metrics/route.ts`.
- **Legal**: `src/app/terms` and `src/app/privacy`, linked from the landing page,
  login, and Settings (required for Meta WhatsApp review and the app stores).
- **PWA**: installable with manifest, icons, service worker, safe-area insets for
  the iPhone status bar and home indicator. Files: `src/app/manifest.ts`,
  `public/sw.js`, `src/components/sw-register.tsx`, `src/app/icon.svg`,
  `src/app/apple-icon.png`, `public/icon-192.png`, `public/icon-512.png`.
- **Dev simulate tool**: inserts a finished call with sample data so the result
  UI can be polished without a real, paid call. Only touches simulated rows,
  never a real call. Enabled in local dev, or on a hosted build with
  `NEXT_PUBLIC_ALLOW_SIMULATE=1`. File: `src/app/api/dev/simulate/route.ts`.

## 8. ElevenLabs agent configuration (set in the ElevenLabs dashboard)

- **Agent**: "Concierge", LLM GPT-4o, primary voice "Khalifa Emirati", TTS model
  `eleven_flash_v2_5`. A second "intake" agent interviews the user by voice.
- **System prompt**: uses `{{user_name}}`, `{{objective}}`, `{{context}}`, and
  `{{language}}` so one prompt works in any language.
- **First message**: a short Emirati Arabic opener, with an English preset.
- **End Call tool**: enabled, so the agent can hang up when the task is done.
- **Data Collection (6 points)**: success, outcome, summary, result_details,
  confirmation_reference, follow_up_needed. Descriptions tuned so the
  confirmation reference is only a real code (not the caller's name) and details
  capture all specifics.
- **Analysis model**: GPT-4o (better Arabic extraction than Gemini).
- **Post-call webhook**: enabled, HMAC-signed, pointed at
  `<PUBLIC_URL>/api/elevenlabs/webhook`.
- **Overrides**: Language and Voice overrides enabled for per-call switching.

## 9. Environment variables

See `.env.local` (gitignored). Set the same values in Vercel:

- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`.
- ElevenLabs: `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`,
  `ELEVENLABS_AGENT_PHONE_NUMBER_ID`, `ELEVENLABS_INTAKE_AGENT_ID`,
  `ELEVENLABS_WEBHOOK_SECRET`.
- WhatsApp: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`,
  `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_RECIPIENT` (dev fallback only;
  ignored in production).
- Web Push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`,
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- Intake LLM: `OPENAI_API_KEY` (and optional `OPENAI_MODEL`).
- Optional: `GOOGLE_MAPS_API_KEY`.
- App: `PUBLIC_URL`, optional `NEXT_PUBLIC_ALLOW_SIMULATE`.
- Business controls: `AOUN_DAILY_CALL_CAP` (default 15), `AOUN_ADMIN_EMAILS`
  (comma-separated, for `/api/metrics`), `PAYMENT_PROVIDER_SECRET_KEY` (empty =
  sandbox checkout), `AOUN_SANDBOX_CHECKOUT` (set to `1` to allow sandbox grants
  in production).

## 10. Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

A test account can be provisioned for local sign-in; request the credentials
from the maintainer.

## 10b. Share a live link with the team (ngrok tunnel)

The dev server is exposed to teammates with an ngrok tunnel over port 443. (A
Cloudflare tunnel does not work here because the local UAE network blocks
cloudflared's port 7844, the same kind of restriction Aoun routes around.)

The dev server and tunnel must run as your own processes, not inside an editor
or AI session, or they stop when that session does. Easiest: double-click
`start-aoun.bat` in the project root. It opens two windows (dev server + tunnel)
that stay up as long as your machine is on. Or run them manually:

```bash
npm run dev
# in a second terminal:
C:\Users\BleBlo\ngrok\ngrok.exe http 3000
```

Notes:
- Free ngrok gives a new random URL each run. Claim one free static domain in the
  ngrok dashboard (Domains) and run `ngrok http 3000 --url=<your-domain>` for a
  permanent link.
- Teammates click through ngrok's one-time browser warning ("Visit Site").
- Because this is the dev server, edits appear live on reload, no deploy needed.
- The simulate tool is available, so teammates can explore the result screen
  without placing a real, paid call.

## 11. Status

| Area | Status |
|---|---|
| Scaffold, design system, typed Supabase clients | Done |
| Auth (email/password) + protected app shell + sign out | Done |
| Google OAuth | Coded, needs provider enabled in Supabase |
| Forgot password + reset flow | Done |
| Onboarding (name + WhatsApp + location) + persistent memory | Done |
| New Call (chat intake + quick form) | Done |
| Voice intake (talk to an ElevenLabs voice agent) | Done |
| Place call via ElevenLabs | Done |
| Live call screen + completion detection + result | Done |
| Call recording playback on the result screen | Done |
| Call language | Emirati Arabic by default, auto-switches to English |
| Dev simulate tool | Done |
| History screen | Done |
| Post-call webhook (signed) + fast completion detection | Done |
| WhatsApp summary + location pin on completion | Done (needs a valid WHATSAPP_TOKEN) |
| Web push notifications (subscribe + notify on completion) | Done |
| PWA install (manifest, icons, service worker, safe areas) | Done |
| Pay-per-call credits, paywall, refunds, daily cap | Done |
| Settings (balance, top-up, notifications, profile, password) | Done |
| Sandbox checkout + provider seam | Done |
| Card payments (Stripe/Telr/Ziina) | Seam ready, needs provider account |
| Terms of Service + Privacy Policy pages | Done |
| Founder metrics endpoint (/api/metrics, admin-gated) | Done |
| 27-agent adversarial review, 17 findings fixed | Done |

## 12. Suggested demo script (90 seconds)

1. Open the app, sign in. Note the call-credits chip in the header.
2. New Call: chat "Call this UAE number and ask the shop if they have the iPhone,
   the colors, and the price. My name is Saif." Confirm the brief.
3. Place the call. Judges hear the Emirati Arabic agent on speaker.
4. The live screen flips to the result: success, summary, the colors and price,
   confirmation reference if any, and the recording to play back. The phone also
   buzzes with a WhatsApp summary + location pin and a push notification.
5. Backup: the "Aoun in real life" photos and the dev simulate tool guarantee a
   clean result screen even if a live call lags.

## 13. Roadmap (next)

Feature build is complete through the paid-launch layer. What remains is
operational and scale work, tracked in detail in **LAUNCH.md**:

- Deploy to Vercel with a stable `PUBLIC_URL` and the ElevenLabs webhook pointed
  at it (today the live link is the dev server over an ngrok tunnel).
- WhatsApp production access: permanent System User token + Meta app review with
  the live privacy URL (currently limited to test recipients).
- Wire a real payment provider (Stripe UAE / Telr / Ziina) into the checkout
  seam and grant credits from its signed webhook.
- Rotate all keys that touched local files (ElevenLabs, Supabase service role)
  and remove the shared demo account.
- Scale-ups: a Postgres credit-ledger with an atomic spend RPC (replacing the
  app_metadata read-modify-write), per-call duration capture, and analytics
  instrumentation for Hub71 traction metrics.
- App Store path: wrap the PWA with Capacitor for an iOS build (see LAUNCH.md).
