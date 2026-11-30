import React from "react";

export function AtendikMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="24" height="24" rx="6" fill="#0F766E" />
      <path
        d="M7.5 16.5L11.2 7.5H12.8L16.5 16.5"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.1 13.25H14.9"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="17.5" cy="6.5" r="1.5" fill="#99F6E4" />
    </svg>
  );
}

export function AtendikLogo({
  subtitle,
  tone = "default",
}: {
  subtitle?: string;
  tone?: "default" | "warm";
}) {
  const titleClass = tone === "warm" ? "text-warm-ink" : "text-app-ink";
  const subClass = tone === "warm" ? "text-warm-muted" : "text-app-muted";

  return (
    <span className="inline-flex items-center gap-2.5">
      <AtendikMark className="h-7 w-7 shrink-0" />
      <span className="min-w-0 leading-none">
        <span className={`block text-[17px] font-semibold tracking-[-0.01em] ${titleClass}`}>
          Atendik
        </span>
        {subtitle && (
          <span className={`mt-1 block truncate font-mono text-[11px] font-normal ${subClass}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
