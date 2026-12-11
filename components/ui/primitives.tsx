import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-shimmer rounded-lg bg-wash", className)} />;
}

export function ProgressBar({
  value,
  graduated,
  className,
  label,
}: {
  value: number;
  graduated?: boolean;
  className?: string;
  label?: string;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label ?? "Curve progress"}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-wash", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-out", graduated ? "bg-ink" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  className,
  size = "md",
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[13px] text-graphite">{label}</div>
      <div
        className={cn(
          "wide mt-1.5 truncate font-semibold tabular-nums tracking-tight text-ink",
          size === "lg" && "text-figure",
          size === "md" && "text-2xl",
          size === "sm" && "text-lg",
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-[13px] text-mist tabular-nums">{hint}</div>}
    </div>
  );
}

export function Change({ value, className }: { value: number; className?: string }) {
  const up = value >= 0;
  return (
    <span className={cn("tabular-nums", up ? "text-up" : "text-down", className)}>
      {up ? "+" : "−"}
      {Math.abs(value * 100) >= 1000 ? `${Math.round(Math.abs(value * 100)).toLocaleString("en-US")}` : Math.abs(value * 100).toFixed(1)}%
    </span>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-panel border border-dashed border-line-strong px-6 py-16 text-center", className)}>
      <svg viewBox="0 0 48 32" className="mb-5 h-8 w-12 text-line-strong" fill="none" aria-hidden>
        <path d="M2 30 L18 8 L26 18 L32 11 L46 30" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <div className="mt-2 max-w-md text-[15px] leading-relaxed text-graphite">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  action,
  as: Tag = "h2",
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-2xl">
        <Tag className="wide text-headline font-semibold">{title}</Tag>
        {description && <p className="mt-3 text-[17px] leading-relaxed text-graphite">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-panel border border-line bg-surface", className)}>{children}</section>;
}
