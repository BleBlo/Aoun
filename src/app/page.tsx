import Link from "next/link";
import { AounMark, Logo } from "@/components/brand";
import { BUNDLES, FREE_STARTER_CREDITS } from "@/lib/billing";

const steps = [
  {
    title: "Set the objective",
    body: "Type any task in plain language, the number to call, and the language and voice you want.",
  },
  {
    title: "Aoun makes the call",
    body: "A natural AI voice handles the whole conversation for you, in the language you chose.",
  },
  {
    title: "Get the result",
    body: "The outcome lands in the app and on WhatsApp with a location pin.",
  },
];

export default function Home() {
  return (
    <main className="relative flex min-h-dvh flex-col">
      <header
        className="aoun-wide flex items-center justify-between"
        style={{ paddingTop: "calc(1.75rem + env(safe-area-inset-top))" }}
      >
        <Logo />
        <Link
          href="/login"
          className="text-sm font-medium text-muted transition-colors hover:text-cream"
        >
          Sign in
        </Link>
      </header>

      <section className="aoun-wide flex flex-1 flex-col items-center justify-center py-16 text-center sm:py-24">
        <div className="animate-fade-up">
          <AounMark
            size={76}
            className="mx-auto drop-shadow-[0_12px_40px_rgba(47,224,166,0.25)] sm:hidden"
          />
          <AounMark
            size={96}
            className="mx-auto hidden drop-shadow-[0_12px_40px_rgba(47,224,166,0.25)] sm:block"
          />
        </div>

        <p
          className="eyebrow mt-8 animate-fade-up"
          style={{ animationDelay: "60ms" }}
        >
          AI voice calls into the UAE
        </p>

        <h1
          className="mt-4 animate-fade-up text-4xl font-semibold leading-[1.1] tracking-tight text-cream sm:text-6xl"
          style={{ animationDelay: "120ms" }}
        >
          Your support,
          <br />
          on the line.
        </h1>

        <p
          className="mt-5 max-w-sm animate-fade-up text-balance text-[1.05rem] leading-relaxed text-muted sm:mt-6 sm:max-w-xl sm:text-xl"
          style={{ animationDelay: "180ms" }}
        >
          Aoun places a real phone call for any task you give it, in the language
          and voice you choose, and brings the result back to you.
        </p>

        <div
          className="mt-9 flex w-full max-w-xs animate-fade-up justify-center sm:max-w-none"
          style={{ animationDelay: "240ms" }}
        >
          <Link href="/login" className="btn-primary w-full sm:w-auto sm:px-12">
            Get started
          </Link>
        </div>
      </section>

      <section className="aoun-wide pb-20">
        <ol className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {steps.map((step, i) => (
            <li key={step.title} className="card flex gap-4 p-5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-ink-soft text-sm font-semibold text-jade">
                {i + 1}
              </span>
              <div>
                <p className="font-medium text-cream">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="aoun-wide pb-20">
        <div className="text-center">
          <p className="eyebrow">Pricing</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-cream sm:text-3xl">
            Pay per call. No subscription.
          </h2>
          <p className="mt-2 text-muted">
            Your first {FREE_STARTER_CREDITS} calls are free.
          </p>
        </div>
        <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3 sm:gap-4">
          {BUNDLES.map((b, i) => (
            <div
              key={b.id}
              className={`card p-6 text-center ${
                i === 1 ? "border-jade/50" : ""
              }`}
            >
              {i === 1 && (
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-jade">
                  Most popular
                </p>
              )}
              <p className="text-lg font-semibold text-cream">{b.name}</p>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-cream">
                AED {b.priceAed}
              </p>
              <p className="mt-1 text-sm text-muted">{b.calls} calls</p>
              <p className="mt-3 text-xs leading-relaxed text-faint">
                {b.tagline}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="aoun-wide pb-10 text-center">
        <p className="text-xs text-faint">Aoun (عونك) means your support.</p>
        <p className="mt-2 text-xs text-faint">
          <Link href="/terms" className="transition-colors hover:text-muted">
            Terms of Service
          </Link>
          {"   ·   "}
          <Link href="/privacy" className="transition-colors hover:text-muted">
            Privacy Policy
          </Link>
        </p>
      </footer>
    </main>
  );
}
