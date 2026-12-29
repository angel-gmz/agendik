"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Search,
  XCircle,
} from "lucide-react";

export const btnPrimary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-app-ink px-5 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-app-inkHover disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#11161c]";

export const btnSecondary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-app-input bg-app-card px-4 text-[14px] font-medium text-app-ink transition-colors duration-150 hover:bg-app-raised disabled:cursor-not-allowed disabled:opacity-50";

export const btnSoft =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-50 px-4 text-[14px] font-medium text-brand-700 transition-colors duration-150 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50";

export const btnDanger =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50";

export const btnDangerGhost =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-red-700 transition-colors duration-150 hover:bg-red-50 disabled:opacity-50";

export const inputClass =
  "h-10 w-full rounded-xl border border-app-input bg-app-card px-3.5 text-[14px] text-app-ink placeholder:text-app-muted transition-colors duration-150 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none disabled:bg-app-raised disabled:text-app-muted dark:bg-[#131920]";

export const textareaClass =
  "w-full rounded-xl border border-app-input bg-app-card px-3.5 py-2.5 text-[14px] text-app-ink placeholder:text-app-muted transition-colors duration-150 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none disabled:bg-app-raised dark:bg-[#131920]";

export const labelClass = "mb-1.5 block text-[13px] font-medium text-app-ink";

export function PageHeader({
  title,
  subtitle,
  badge,
  action,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-app-ink">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="mt-1.5 text-[14px] leading-relaxed text-app-secondary">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export function UnderlineTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  className = "",
}: {
  tabs: ReadonlyArray<TabItem<T>>;
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`no-scrollbar flex items-center gap-5 overflow-x-auto overflow-y-hidden border-b border-app-divider sm:gap-7 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative shrink-0 whitespace-nowrap pb-3 pt-2 text-[14px] sm:pt-0 transition-colors duration-150 ${
              active
                ? "font-semibold text-brand-700"
                : "font-medium text-app-secondary hover:text-app-ink"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  active ? "bg-brand-100 text-brand-700" : "bg-app-raised text-app-muted"
                }`}
              >
                {tab.count}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-brand-600"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

type BannerTone = "info" | "success" | "warning" | "danger";

const BANNER_STYLES: Record<
  BannerTone,
  { wrapper: string; iconBg: string; title: string; body: string }
> = {
  info: {
    wrapper: "bg-brand-50",
    iconBg: "bg-brand-600 text-white",
    title: "text-app-ink",
    body: "text-app-secondary",
  },
  success: {
    wrapper: "bg-[#edf8f2]",
    iconBg: "bg-brand-600 text-white",
    title: "text-app-ink",
    body: "text-app-secondary",
  },
  warning: {
    wrapper: "bg-[#fef7ec]",
    iconBg: "bg-amber-600 text-white",
    title: "text-amber-950",
    body: "text-amber-900/90",
  },
  danger: {
    wrapper: "bg-[#fef2f2]",
    iconBg: "bg-red-600 text-white",
    title: "text-red-950",
    body: "text-red-900/90",
  },
};

export function CalloutBanner({
  tone = "info",
  title,
  children,
  action,
  className = "",
}: {
  tone?: BannerTone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const s = BANNER_STYLES[tone];
  const Icon =
    tone === "success"
      ? Check
      : tone === "warning"
      ? AlertTriangle
      : tone === "danger"
      ? XCircle
      : Info;

  return (
    <div
      className={`flex flex-col items-start justify-between gap-4 rounded-xl px-4 py-4 sm:flex-row sm:px-5 ${s.wrapper} ${className}`}
    >
      <div className="flex w-full min-w-0 items-start gap-3.5 sm:w-auto sm:flex-1">
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.iconBg}`}
        >
          <Icon strokeWidth={2} className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 text-[14px] leading-relaxed [overflow-wrap:anywhere]">
          {title && <div className={`font-semibold ${s.title}`}>{title}</div>}
          {children && <div className={`${title ? "mt-0.5" : ""} ${s.body}`}>{children}</div>}
        </div>
      </div>
      {action && <div className="shrink-0 sm:self-center">{action}</div>}
    </div>
  );
}

type BadgeTone = "active" | "neutral" | "warning" | "danger";

const BADGE_STYLES: Record<BadgeTone, string> = {
  active: "bg-brand-100 text-brand-700",
  neutral: "bg-app-raised text-app-secondary",
  warning: "bg-amber-100/80 text-amber-900",
  danger: "bg-red-100/80 text-red-800",
};

export function StatusBadge({
  tone = "neutral",
  dot = false,
  children,
  className = "",
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const dotColor =
    tone === "active"
      ? "bg-brand-600"
      : tone === "warning"
      ? "bg-amber-600"
      : tone === "danger"
      ? "bg-red-600"
      : "bg-app-muted";

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${BADGE_STYLES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}

export function SearchPillInput({
  value,
  onChange,
  placeholder = "Buscar...",
  className = "",
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        strokeWidth={1.75}
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="h-10 w-full rounded-full border border-app-input bg-app-card pl-10 pr-4 text-[14px] text-app-ink placeholder:text-app-muted transition-colors duration-150 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none dark:bg-[#131920]"
      />
    </div>
  );
}

export function TableShell({
  children,
  footer,
  className = "",
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-app-border bg-app-card ${className}`}>
      <div className="overflow-x-auto">{children}</div>
      {footer && <div className="border-t border-app-divider bg-app-card px-4 py-3 sm:px-5">{footer}</div>}
    </div>
  );
}

export function TablePagination({
  totalItems,
  page,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
}: {
  totalItems: number;
  page: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 text-[13px] sm:justify-end text-app-secondary">
      <div className="flex items-center gap-2">
        <select
          aria-label="Filas por página"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-8 rounded-lg border border-app-input bg-app-card pl-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
        >
          {pageSizeOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span>Por página</span>
      </div>

      <span className="tabular-nums text-app-ink">
        {start}–{end} de {totalItems}
      </span>

      <div className="flex w-full items-center gap-1.5 sm:w-auto">
        <select
          aria-label="Página actual"
          value={safePage}
          onChange={(e) => onPageChange(Number(e.target.value))}
          className="h-8 rounded-lg border border-app-input bg-app-card pl-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
        >
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <span className="whitespace-nowrap">de {totalPages}</span>

        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Página anterior"
          className="ml-auto inline-flex h-8 sm:ml-1 items-center gap-1 rounded-full border border-app-input bg-app-card px-2.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft strokeWidth={1.75} className="h-3.5 w-3.5" />
          <span className="max-[359px]:hidden">Anterior</span>
        </button>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Página siguiente"
          className="inline-flex h-8 items-center gap-1 rounded-full border border-app-input bg-app-card px-2.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="max-[359px]:hidden">Siguiente</span>
          <ChevronRight strokeWidth={1.75} className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function KeyValueList({
  items,
  className = "",
}: {
  items: ReadonlyArray<{ label: string; value: React.ReactNode }>;
  className?: string;
}) {
  return (
    <dl className={`space-y-2.5 text-[14px] ${className}`}>
      {items.map((item) => (
        <div
          key={item.label}
          className="grid grid-cols-1 gap-1 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4"
        >
          <dt className="text-app-secondary">{item.label}</dt>
          <dd className="min-w-0 font-medium text-app-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
