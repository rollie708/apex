"use client";

import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
  label,
  stretch,
}: {
  options: ReadonlyArray<Option<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
  label?: string;
  /** Fill the container width, with equal-width options. */
  stretch?: boolean;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("rounded-full bg-wash p-1", stretch ? "flex w-full" : "inline-flex", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "whitespace-nowrap rounded-full font-medium transition-[background-color,color,box-shadow] duration-200",
              stretch && "flex-1",
              size === "md" ? "h-9 px-4 text-sm" : "h-7 px-3 text-[13px]",
              active ? "bg-surface text-ink shadow-[0_1px_2px_rgb(22_24_29/0.08)]" : "text-graphite hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
