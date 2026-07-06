import Link from "next/link";
import { Logo } from "@/components/brand";

export const metadata = { title: "Terms of Service - Aoun" };

const SECTIONS: Array<{ h: string; p: string[] }> = [
  {
    h: "1. What Aoun does",
    p: [
      "Aoun places phone calls on your behalf using an AI voice agent. You describe a task, Aoun calls the number you provide, pursues that task, and reports the result back to you in the app and, if configured, on WhatsApp.",
    ],
  },
  {
    h: "2. Your responsibilities",
    p: [
      "You must only request calls that are lawful, made in good faith, and that you are entitled to make. Do not use Aoun for harassment, spam, marketing calls, impersonation of another real person, emergencies, or any call that would be unlawful for you to make yourself.",
      "You are responsible for the accuracy of the numbers you provide and for the content of the objectives you submit. The AI agent identifies itself as an assistant calling on your behalf and will confirm it is an AI if asked.",
    ],
  },
  {
    h: "3. Calls and recordings",
    p: [
      "Calls are processed by our voice infrastructure partners and may be recorded, transcribed, and analysed to produce your result. By requesting a call you consent to this processing of your request and instruct us to place the call.",
    ],
  },
  {
    h: "4. Credits and payment",
    p: [
      "Calls consume credits. Credits are consumed when a call is successfully started; if a call fails to start, the credit is returned. Credits are not redeemable for cash. Purchased credits are non-refundable except where required by law.",
    ],
  },
  {
    h: "5. No guarantee of outcome",
    p: [
      "Aoun makes a best effort to complete your task, but we cannot guarantee that the other party will answer, agree, or provide accurate information. The result screen reports what actually happened on the call, including failures.",
    ],
  },
  {
    h: "6. Acceptable use and suspension",
    p: [
      "We apply usage limits to keep the service safe and may suspend accounts that abuse the service, attempt to defraud others, or violate these terms.",
    ],
  },
  {
    h: "7. Liability",
    p: [
      "Aoun is provided as is. To the maximum extent permitted by law, our liability is limited to the amount you paid for unused credits. Nothing in these terms excludes liability that cannot be excluded under UAE law.",
    ],
  },
  {
    h: "8. Changes and contact",
    p: [
      "We may update these terms as the service evolves; material changes will be announced in the app. Questions: contact the team through the app.",
    ],
  },
];

export default function TermsPage() {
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
        Terms of Service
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
