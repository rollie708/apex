import { priceAtProgress } from "@/lib/market/curve";

const P0 = priceAtProgress(0);
const P1 = priceAtProgress(1);

/** Height of the curve at a given progress, 0 (launch price) to 1 (graduation price). */
export function curveHeight(progress: number) {
  return (priceAtProgress(Math.min(1, Math.max(0, progress))) - P0) / (P1 - P0);
}

/**
 * SVG path for the curve inside a box. `x0`/`x1` and `yBottom`/`yTop` are in
 * the SVG's own units; progress runs from `from` to `to`.
 */
export function curvePath(opts: {
  x0: number;
  x1: number;
  yBottom: number;
  yTop: number;
  from?: number;
  to?: number;
  samples?: number;
}) {
  const { x0, x1, yBottom, yTop, from = 0, to = 1, samples = 64 } = opts;
  const parts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = from + ((to - from) * i) / samples;
    const x = x0 + (x1 - x0) * p;
    const y = yBottom - (yBottom - yTop) * curveHeight(p);
    parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return parts.join(" ");
}
