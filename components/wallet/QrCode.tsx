"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/primitives";

/** WalletConnect QR code, drawn locally (the URI never leaves the page). */
export function QrCode({ value, size = 236, icon }: { value?: string; size?: number; icon?: string }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!value) {
      setSvg(null);
      return;
    }
    let alive = true;
    QRCode.toString(value, {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "H",
      color: { dark: "#16181d", light: "#ffffff" },
    })
      .then((out) => alive && setSvg(out))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [value]);

  return (
    <div className="relative rounded-3xl border border-line bg-white p-4" style={{ width: size + 32, height: size + 32 }}>
      {svg ? (
        <div className="size-full *:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <Skeleton className="size-full rounded-xl" />
      )}
      {svg && icon && (
        <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-white p-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={icon} alt="" className="size-full rounded-xl" />
        </span>
      )}
    </div>
  );
}
