import Link from "next/link";
import { Logo } from "@/components/brand";

export const metadata = { title: "Privacy Policy - Aoun" };

const SECTIONS: Array<{ h: string; p: string[] }> = [
  {
    h: "1. What we collect",
    p: [
      "Account data: your email, name, approximate location (if you share it), and your WhatsApp number, stored with our database provider (Supabase).",
      "Call data: the number you asked us to call, your objective, the call transcript and its AI-generated analysis (summary, outcome, details, references), and the call recording, processed by our voice partner (ElevenLabs) and telephony partner (Twilio).",
      "Device data: if you enable notifications, a push subscription for this device.",
    ],
  },
  {
    h: "2. How we use it",
    p: [
      "To place the calls you request, show you the results, and send you the summary on WhatsApp via Meta's WhatsApp Cloud API. We also use aggregate, de-identified usage data (such as calls per day and success rates) to improve the service.",
      "We do not sell your personal data, and we do not use your call content for advertising.",
    ],
  },
  {
    h: "3. Calls involve another person",
    p: [
      "The person who answers your call is spoken to by an AI agent that introduces itself as an assistant calling on your behalf and confirms it is an AI if asked. Calls may be recorded and transcribed to produce your result. You must only request calls where such recording and processing is lawful.",
    ],
  },
  {
    h: "4. Where your data lives",
    p: [
      "Data is processed by our infrastructure partners (Supabase, ElevenLabs, Twilio, Meta, and our hosting provider), which may store it outside the UAE. We choose partners with strong security practices and share only what each needs to deliver the service. We aim to align our practices with the UAE Personal Data Protection Law (Federal Decree-Law No. 45 of 2021).",
    ],
  },
  {
    h: "5. Retention and deletion",
    p: [
      "Your call history is kept so you can revisit results. You can request deletion of your account and its data at any time through the app, and we will remove it from our systems and instruct our processors to do the same.",
    ],
  },
  {
    h: "6. Your choices",
    p: [
      "You can edit your profile in Settings, disable notifications per device, and choose not to provide a WhatsApp number (results then appear only in the app).",
    ],
  },
  {
    h: "7. Contact",
    p: [
      "Questions or requests about your data: contact the team through the app. Material changes to this policy will be announced in the app.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pb-16">
      <header
        className="flex items-center justify-between"
        style={{ paddingTop: "calc(1.75rem + env(safe-area-inset-top))" }}
      >
        <Link href="/" className="inline-flex">
          <Logo markSize={28} />
        </Link>
        <Link
          href="/"
          className="text-sm font-medium text-muted transition-colors hover:text-cream"
        >
          Home
        </Link>
      </header>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight text-cream">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-faint">Last updated: June 2026</p>

      <div className="mt-8 space-y-7">
        {SECTIONS.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-semibold text-cream">{s.h}</h2>
            {s.p.map((para, i) => (
              <p key={i} className="mt-2 leading-relaxed text-muted">
                {para}
              </p>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
