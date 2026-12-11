"use client";

import { useEffect, useRef, useState } from "react";

/** Tracks an element's width so SVG charts can draw at true pixel size. */
export function useElementWidth<T extends HTMLElement>(fallback = 600) {
  const [ref, size] = useElementSize<T>(fallback, 0);
  return [ref, size.width] as const;
}

export function useElementSize<T extends HTMLElement>(fallbackWidth = 600, fallbackHeight = 300) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: fallbackWidth, height: fallbackHeight });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSize({ width: rect.width || fallbackWidth, height: rect.height || fallbackHeight });
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box && box.width) setSize({ width: box.width, height: box.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fallbackWidth, fallbackHeight]);
  return [ref, size] as const;
}
