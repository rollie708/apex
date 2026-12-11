import Link from "next/link";
import { ChainStatus } from "@/components/layout/ChainStatus";
import { Logo } from "@/components/layout/Logo";
import { CHAIN, SITE } from "@/lib/config";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Launches", href: "/launches" },
      { label: "Launch a token", href: "/create" },
      { label: "Arena", href: "/arena" },
      { label: "Dashboard", href: "/profile" },
    ],
  },
  {
    title: "Protocol",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Explorer", href: SITE.links.explorer, external: true },
      { label: "Uniswap", href: SITE.links.uniswap, external: true },
      { label: "Docs", href: SITE.links.docs, external: true },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "X", href: SITE.links.x, external: true },
      { label: "Telegram", href: SITE.links.telegram, external: true },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-32 border-t border-line">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-[15px] leading-relaxed text-graphite">
            Fair token launches on Robinhood Chain, with fees shared between creators and holders.
          </p>
          <ChainStatus className="mt-6" />
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="text-[13px] text-mist">{col.title}</h3>
            <ul className="mt-4 space-y-3">
              {col.links.map((link) => (
                <li key={link.label}>
                  {"external" in link && link.external ? (
                    <a href={link.href} target="_blank" rel="noreferrer" className="text-[15px] text-graphite hover:text-ink">
                      {link.label}
                    </a>
                  ) : (
                    <Link href={link.href} className="text-[15px] text-graphite hover:text-ink">
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-page">
      <div className="flex flex-col gap-4 border-t border-line py-8 text-[13px] leading-relaxed text-mist md:flex-row md:justify-between md:gap-16">
        <p className="shrink-0">
          © 2026 Apex. {CHAIN.name}, chain {CHAIN.id}.
        </p>
        <p className="max-w-3xl">
          Apex is a noncustodial interface for smart contracts. It is not a broker, exchange or adviser, and is not
          affiliated with Robinhood Markets, Inc. Tokens launched here are created by users, are highly volatile and
          may lose all of their value.
        </p>
      </div>
      </div>
    </footer>
  );
}
