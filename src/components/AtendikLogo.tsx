import React from "react";

export function AtendikMark({
  className = "h-6 w-6",
  variant = "default",
  shape = "rounded",
}: {
  className?: string;
  variant?: "default" | "warm-green";
  shape?: "rounded" | "circle";
}) {
  const fill = variant === "warm-green" ? "#1d734c" : "#0f766e";
  const dotFill = variant === "warm-green" ? "#a7e3c5" : "#99f6e4";
  const rx = shape === "circle" ? 12 : 6;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="24" height="24" rx={rx} fill={fill} />
      <path
        d="M6.5 16.5C6.5 11.8 9.2 8 12 8C14.8 8 17.5 11.8 17.5 16.5"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="14.5" r="1.85" fill={dotFill} />
    </svg>
  );
}

export function AtendikLogo({
  subtitle,
  tone = "default",
  variant = "default",
}: {
  subtitle?: string;
  tone?: "default" | "warm";
  variant?: "default" | "warm-green";
}) {
  const titleClass = tone === "warm" ? "text-warm-ink" : "text-app-ink";
  const subClass = tone === "warm" ? "text-warm-muted" : "text-app-muted";

  return (
    <span className="inline-flex items-center gap-2.5">
      <AtendikMark className="h-7 w-7 shrink-0" variant={variant} />
      <span className="min-w-0 leading-none">
        <span className={`block text-[17px] font-semibold tracking-[-0.01em] ${titleClass}`}>
          Atendik
        </span>
        {subtitle && (
          <span className={`mt-1 block truncate text-[12px] font-normal ${subClass}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
