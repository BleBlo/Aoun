// Shared brand marks for Aoun. The logo is the Arabic letter Ain (the first
// letter of عونك) set in a jade app tile. Reused across every screen so the
// identity stays consistent.

export function AounMark({
  size = 44,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const gradId = "aoun-tile-grad";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2fe0a6" />
          <stop offset="1" stopColor="#11b083" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="13"
        fill={`url(#${gradId})`}
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1"
      />
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-ibm-arabic), 'Segoe UI', system-ui, sans-serif"
        fontWeight="700"
        fontSize="30"
        fill="#04241b"
      >
        ع
      </text>
    </svg>
  );
}

// Logo lockup: the mark next to the Latin name. Use in headers and nav.
export function Logo({
  className,
  markSize = 30,
}: {
  className?: string;
  markSize?: number;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <AounMark size={markSize} />
      <span className="text-lg font-semibold tracking-tight text-cream">
        Aoun
      </span>
    </span>
  );
}

// Bilingual wordmark for hero and footer contexts.
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-2 ${className ?? ""}`}>
      <span className="text-xl font-semibold tracking-tight text-cream">
        Aoun
      </span>
      <span dir="rtl" className="font-arabic text-lg text-gold/90">
        عونك
      </span>
    </span>
  );
}
