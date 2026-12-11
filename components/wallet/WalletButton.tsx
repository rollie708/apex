"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AddressAvatar } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/primitives";
import { explorerAddressUrl } from "@/lib/config";
import { formatEth, shortAddress } from "@/lib/format";
import { useWallet } from "@/lib/hooks/useWallet";
import { cn } from "@/lib/utils";

export function WalletButton({ className }: { className?: string }) {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (wallet.isReconnecting) return <Skeleton className={cn("h-9 w-36 rounded-full", className)} />;

  if (!wallet.isConnected || !wallet.address) {
    return (
      <Button variant="dark" size="sm" onClick={wallet.connect} className={className}>
        Connect wallet
      </Button>
    );
  }

  if (wallet.isWrongNetwork) {
    return (
      <Button variant="secondary" size="sm" onClick={wallet.switchNetwork} loading={wallet.isSwitching} className={className}>
        {!wallet.isSwitching && <span className="size-2 rounded-full bg-down" aria-hidden />}
        Switch to Robinhood Chain
      </Button>
    );
  }

  const address = wallet.address;

  return (
    <div ref={menuRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3.5 text-sm font-medium transition-colors hover:border-line-strong"
      >
        <AddressAvatar address={address} size={24} />
        {wallet.balanceEth !== undefined && (
          <span className="hidden tabular-nums text-graphite sm:inline">{formatEth(wallet.balanceEth)}</span>
        )}
        <span className="tabular-nums">{shortAddress(address)}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 animate-rise rounded-2xl border border-line bg-surface p-2 shadow-pop"
        >
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <AddressAvatar address={address} size={36} />
            <div className="min-w-0">
              <div className="font-medium tabular-nums">{shortAddress(address)}</div>
              <div className="text-[13px] text-graphite tabular-nums">
                {wallet.balanceEth !== undefined ? `${formatEth(wallet.balanceEth)} on Robinhood Chain` : "Robinhood Chain"}
              </div>
            </div>
          </div>
          <div className="h-px bg-line" />
          <div className="py-1">
            <MenuLink href="/profile" onSelect={() => setOpen(false)}>
              Dashboard
            </MenuLink>
            <MenuButton
              onSelect={async () => {
                try {
                  await navigator.clipboard.writeText(address);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1400);
                } catch {
                  /* clipboard blocked */
                }
              }}
            >
              {copied ? "Copied" : "Copy address"}
            </MenuButton>
            <a
              role="menuitem"
              href={explorerAddressUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="block rounded-xl px-3 py-2.5 text-[15px] hover:bg-wash"
            >
              View on explorer
            </a>
          </div>
          <div className="h-px bg-line" />
          <div className="pt-1">
            <MenuButton
              onSelect={() => {
                setOpen(false);
                wallet.disconnect();
              }}
              className="text-down"
            >
              Disconnect
            </MenuButton>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, children, onSelect }: { href: string; children: ReactNode; onSelect: () => void }) {
  return (
    <Link role="menuitem" href={href} onClick={onSelect} className="block rounded-xl px-3 py-2.5 text-[15px] hover:bg-wash">
      {children}
    </Link>
  );
}

function MenuButton({ children, onSelect, className }: { children: ReactNode; onSelect: () => void; className?: string }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn("block w-full rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-wash", className)}
    >
      {children}
    </button>
  );
}
