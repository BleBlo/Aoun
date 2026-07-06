# Aoun (عونك)

Aoun means "your support." It is an installable web app (PWA) that places a real
AI voice call on your behalf in the UAE, holds the whole conversation with a real
person in a natural Emirati Arabic voice, completes a task you describe in plain
words, and brings the structured result back to your phone, your WhatsApp, and a
push notification.

## Highlights

- Chat or voice intake that turns a plain-language request into a call brief.
- Real outbound calls via ElevenLabs Conversational AI over an imported Twilio
  number, landing in the UAE as an ordinary phone call.
- Live result screen (Supabase Realtime), WhatsApp summary with a location pin,
  web push, and call-recording playback.
- Pay-per-call credits, settings, history, and an installable PWA shell.

## Tech stack

Next.js 16 (App Router) · TypeScript · React 19 · Tailwind CSS v4 · Supabase
(Auth, Postgres, Realtime) · ElevenLabs · Twilio · WhatsApp Cloud API · OpenAI.

See `PROJECT.md` for the full specification and architecture.

## Running locally

This app depends on several external services and will not start without their
credentials. Copy the template and fill in your own keys:

```bash
cp .env.example .env.local   # then fill in every value
npm install
npm run dev                  # http://localhost:3000
```

You will need your own Supabase project, ElevenLabs agents, a Twilio number
imported into ElevenLabs, a WhatsApp Cloud API app, and an OpenAI key. Without
these the app cannot place calls or sign users in.

## License

Proprietary. All rights reserved. See `LICENSE`. This repository is shared for
viewing only; no reuse or redistribution is permitted without written consent.
