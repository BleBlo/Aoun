import Link from "next/link";
import { AounMark } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <AounMark size={56} className="opacity-90" />
      <p className="eyebrow mt-7">Page not found</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-cream">
        This page is off the line.
      </h1>
      <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
        The page you were looking for does not exist or has moved.
      </p>
      <Link href="/" className="btn-ghost mt-7">
        Back to home
      </Link>
    </main>
  );
}
