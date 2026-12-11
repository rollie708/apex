import Link from "next/link";
import { shortAddress } from "@/lib/format";
import { hashString } from "@/lib/random";
import { cn } from "@/lib/utils";

type AvatarToken = { ticker: string; hue: number; image?: string; name: string };

/**
 * Token mark. Uses the uploaded image when there is one; otherwise draws the
 * ticker over a small ridge line generated from it, so every token has a
 * distinct, quiet mark.
 */
export function TokenAvatar({ token, size = 44, className }: { token: AvatarToken; size?: number; className?: string }) {
  const radius = Math.round(size * 0.3);
  if (token.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={token.image}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 bg-wash object-cover", className)}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  const h = hashString(token.ticker);
  const peaks = [0, 1, 2, 3, 4].map((i) => 58 + ((h >> (i * 4)) & 15) * 1.6);
  const ridge = `M0 100 L0 ${peaks[0] + 10} L22 ${peaks[1]} L44 ${peaks[2] + 8} L64 ${peaks[3] - 4} L84 ${peaks[4] + 6} L100 ${peaks[0]} L100 100 Z`;
  return (
    <div
      aria-hidden
      className={cn("relative grid shrink-0 place-items-center overflow-hidden", className)}
      style={{ width: size, height: size, borderRadius: radius, background: `hsl(${token.hue} 48% 93%)` }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={ridge} fill={`hsl(${token.hue} 40% 84%)`} />
      </svg>
      <span
        className="wider relative font-semibold tracking-tight"
        style={{ color: `hsl(${token.hue} 42% 28%)`, fontSize: Math.max(10, size * 0.34) }}
      >
        {token.ticker.slice(0, 2)}
      </span>
    </div>
  );
}

export function AddressAvatar({ address, size = 20, className }: { address: string; size?: number; className?: string }) {
  const h = hashString(address.toLowerCase());
  const a = h % 360;
  const b = (a + 40 + ((h >> 9) % 80)) % 360;
  return (
    <span
      aria-hidden
      className={cn("inline-block shrink-0 rounded-full", className)}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, hsl(${a} 55% 72%), hsl(${b} 50% 52%))`,
      }}
    />
  );
}

export function Identity({
  address,
  handle,
  size = 20,
  link = true,
  isYou,
  className,
}: {
  address: string;
  handle?: string;
  size?: number;
  link?: boolean;
  isYou?: boolean;
  className?: string;
}) {
  const content = (
    <>
      <AddressAvatar address={address} size={size} />
      <span className="truncate">{handle ?? shortAddress(address)}</span>
      {isYou && <span className="rounded-full bg-accent-soft px-1.5 py-px text-[11px] font-medium text-accent">You</span>}
    </>
  );
  const classes = cn("inline-flex min-w-0 items-center gap-2", className);
  if (!link) return <span className={classes}>{content}</span>;
  return (
    <Link href={`/profile/${address}`} className={cn(classes, "hover:text-ink")}>
      {content}
    </Link>
  );
}
