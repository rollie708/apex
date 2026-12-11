"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChainStatus } from "@/components/layout/ChainStatus";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { WalletButton } from "@/components/wallet/WalletButton";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/launches", label: "Launches" },
  { href: "/arena", label: "Arena" },
  { href: "/profile", label: "Dashboard" },
];

export function Header() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`) || (href === "/launches" && pathname.startsWith("/token"));

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b bg-paper/85 backdrop-blur-xl transition-colors duration-300",
        scrolled || menuOpen ? "border-line" : "border-transparent",
      )}
    >
      <div className="container-page flex h-18 items-center gap-10">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-2 text-[15px] transition-colors",
                isActive(item.href) ? "bg-wash text-ink" : "text-graphite hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="mr-2 hidden xl:block">
            <ChainStatus />
          </div>
          <div className="hidden sm:block md:hidden lg:block">
            <Button href="/create" variant="secondary" size="sm">
              Launch a token
            </Button>
          </div>
          <WalletButton />
          <button
            type="button"
            className="-mr-2 grid size-10 place-items-center rounded-full text-ink hover:bg-wash md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" aria-hidden>
              {menuOpen ? (
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M3 7h14M3 13h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>
      {menuOpen && (
        <div className="container-page animate-rise pb-6 md:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn("border-b border-line py-4 text-lg", isActive(item.href) ? "text-ink" : "text-graphite")}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Button href="/create" className="mt-6 w-full" size="lg">
            Launch a token
          </Button>
          <ChainStatus className="mt-5" />
        </div>
      )}
    </header>
  );
}
