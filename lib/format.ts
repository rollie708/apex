import { ETH_USD } from "@/lib/config";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const compact2 = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatUsd(value: number) {
  if (!Number.isFinite(value)) return "$0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 10_000) return `${sign}$${compact.format(abs)}`;
  if (abs >= 100) return `${sign}$${whole.format(abs)}`;
  if (abs >= 0.01) return `${sign}$${abs.toFixed(2)}`;
  if (abs === 0) return "$0";
  return `${sign}${formatTinyUsd(abs)}`;
}

/**
 * Small prices with a subscript zero count, e.g. $0.0₅358 for 0.00000358.
 * Keeps very small token prices readable at a glance.
 */
const SUBSCRIPTS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
export function formatTinyUsd(value: number) {
  if (value >= 0.01) return `$${value.toFixed(4)}`;
  const str = value.toFixed(20);
  const match = str.match(/^0\.(0*)(\d{3})/);
  if (!match) return `$${value.toPrecision(3)}`;
  const zeros = match[1].length;
  const digits = match[2];
  if (zeros < 3) return `$0.${match[1]}${digits}`;
  const sub = String(zeros)
    .split("")
    .map((d) => SUBSCRIPTS[Number(d)])
    .join("");
  return `$0.0${sub}${digits}`;
}

export function formatEth(value: number, opts: { symbol?: boolean; digits?: number } = {}) {
  const { symbol = true, digits } = opts;
  const abs = Math.abs(value);
  let out: string;
  if (digits !== undefined) out = abs.toFixed(digits);
  else if (abs === 0) out = "0";
  else if (abs >= 1000) out = compact2.format(abs);
  else if (abs >= 100) out = abs.toFixed(1);
  else if (abs >= 1) out = abs.toFixed(2);
  else if (abs >= 0.01) out = abs.toFixed(3);
  else if (abs >= 0.0001) out = abs.toFixed(4);
  else out = "<0.0001";
  const sign = value < 0 ? "-" : "";
  return `${sign}${out}${symbol ? " ETH" : ""}`;
}

export function ethToUsd(eth: number) {
  return eth * ETH_USD;
}

export function formatTokens(value: number) {
  if (value >= 1000) return compact2.format(value);
  if (value >= 1) return value.toFixed(2);
  return value.toPrecision(3);
}

export function formatNumber(value: number) {
  return whole.format(value);
}

export function formatCompact(value: number) {
  return compact.format(value);
}

export function formatPct(value: number, opts: { sign?: boolean; digits?: number } = {}) {
  const { sign = true, digits = 1 } = opts;
  const pct = value * 100;
  const prefix = sign && pct > 0 ? "+" : "";
  return `${prefix}${pct.toFixed(digits)}%`;
}

export function shortAddress(address?: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function timeAgo(timestamp: number, now = Date.now()) {
  const s = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (s < 5) return "now";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  return `${Math.floor(d / 30)}mo`;
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return { d, h, m, s };
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
