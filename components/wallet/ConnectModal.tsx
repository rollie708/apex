"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { QrCode } from "@/components/wallet/QrCode";
import { closeConnectModal, useConnectModalOpen } from "@/lib/hooks/connectModal";
import { useWallet } from "@/lib/hooks/useWallet";
import { useWalletOptions } from "@/lib/hooks/useWalletOptions";
import { cn } from "@/lib/utils";
import type { WalletRow } from "@/lib/wallets";

/**
 * "Sign in to Apex". A centred dialog on desktop and a bottom sheet on phones.
 * Every option starts a real wallet connection; nothing connects on its own.
 */
export function ConnectModal() {
  const open = useConnectModalOpen();
  const wallet = useWallet();
  const api = useWalletOptions({ open, onConnected: closeConnectModal });
  const closeRef = useRef<HTMLButtonElement>(null);
  const { stage } = api;

  // Close if a wallet connects some other way while the list is showing.
  useEffect(() => {
    if (open && wallet.isConnected && !wallet.isWrongNetwork && stage.step === "list") closeConnectModal();
  }, [open, wallet.isConnected, wallet.isWrongNetwork, stage.step]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConnectModal();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const showBack = stage.step !== "list";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="absolute inset-0 animate-fade-in bg-ink/40 backdrop-blur-[2px]" onClick={closeConnectModal} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-title"
        className="relative max-h-[92dvh] w-full animate-sheet-in overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 shadow-pop sm:max-w-[420px] sm:animate-dialog-in sm:rounded-[28px] sm:px-7 sm:pb-7"
      >
        <div className="flex h-9 items-center justify-between">
          {showBack ? (
            <IconButton label="Back" onClick={api.back}>
              <path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </IconButton>
          ) : (
            <span />
          )}
          <IconButton label="Close" onClick={closeConnectModal} buttonRef={closeRef}>
            <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </IconButton>
        </div>

        {stage.step === "list" && (
          <div className="animate-fade-in">
            <div className="flex flex-col items-center text-center">
              <LogoMark className="size-[88px] drop-shadow-[0_8px_18px_rgb(22_24_29/0.18)]" />
              <h2 id="connect-title" className="mt-6 text-[24px] font-semibold tracking-tight">
                Sign in to Apex
              </h2>
              <p className="mt-2 text-[15px] text-graphite">Launch and trade tokens on Robinhood Chain.</p>
            </div>
            <ul className="mt-8 space-y-2.5">
              {api.wallets.map((w) => (
                <li key={w.id}>
                  <WalletOption wallet={w} onSelect={() => api.select(w)} />
                </li>
              ))}
              <li>
                <WalletOption wallet={api.other} onSelect={() => api.select(api.other)} />
              </li>
            </ul>
            <p className="mt-7 flex items-center justify-center gap-1.5 text-[13px] text-mist">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.4" />
                <path d="M5.5 7V5.2a2.5 2.5 0 015 0V7" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              Apex never sees your keys or recovery phrase.
            </p>
          </div>
        )}

        {stage.step === "connecting" && (
          <StageView
            icon={<WalletIcon wallet={stage.wallet} size={72} />}
            busy
            title={`Opening ${stage.wallet.name}`}
            body={`Approve the connection in ${stage.wallet.name}. Nothing is signed or sent yet.`}
          />
        )}

        {stage.step === "qr" && <QrView api={api} />}

        {stage.step === "network" && (
          <StageView
            icon={<LogoMark className="size-[72px]" />}
            title="Switch to Robinhood Chain"
            body={`You're connected. Apex runs on Robinhood Chain, so ${stage.wallet.name} needs to switch networks. If it doesn't have the network yet, it will ask to add it.`}
          >
            {stage.error && <p className="mt-4 text-[14px] text-down">{stage.error}</p>}
            <Button size="lg" className="mt-7 w-full" onClick={api.switchNetwork} loading={stage.switching}>
              Switch network
            </Button>
            <button type="button" onClick={closeConnectModal} className="mt-3 w-full py-2 text-[14px] font-medium text-graphite hover:text-ink">
              Not now
            </button>
          </StageView>
        )}

        {stage.step === "error" && (
          <StageView icon={<WalletIcon wallet={stage.wallet} size={72} />} title="Couldn't connect" body={stage.message}>
            <Button size="lg" variant="dark" className="mt-7 w-full" onClick={() => api.select(stage.wallet)}>
              Try again
            </Button>
            {stage.wallet.downloadUrl && !stage.wallet.installed && (
              <a
                href={stage.wallet.downloadUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block py-2 text-center text-[14px] font-medium text-graphite hover:text-ink"
              >
                Get {stage.wallet.name}
              </a>
            )}
          </StageView>
        )}
      </div>
    </div>
  );
}

function QrView({ api }: { api: ReturnType<typeof useWalletOptions> }) {
  const [copied, setCopied] = useState(false);
  if (api.stage.step !== "qr") return null;
  const { wallet, uri } = api.stage;
  const generic = wallet.id === "walletconnect";

  const copy = async () => {
    if (!uri) return;
    try {
      await navigator.clipboard.writeText(uri);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="flex animate-fade-in flex-col items-center pb-1 text-center">
      <h2 id="connect-title" className="text-[22px] font-semibold tracking-tight">
        {api.isMobile ? `Open ${generic ? "your wallet" : wallet.name}` : `Scan with ${generic ? "your wallet" : wallet.name}`}
      </h2>
      <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-graphite">
        {api.isMobile
          ? `Approve the connection in ${generic ? "your wallet app" : wallet.name}, then come back here.`
          : `Open ${generic ? "any WalletConnect wallet" : wallet.name} on your phone and scan this code.`}
      </p>
      <div className="mt-7">
        <QrCode value={uri} icon={wallet.icon} size={api.isMobile ? 200 : 236} />
      </div>
      <div className="mt-6 flex w-full flex-col gap-2.5">
        {api.isMobile && uri && (
          <Button size="lg" className="w-full" onClick={() => (window.location.href = uri)}>
            Open {generic ? "wallet app" : wallet.name}
          </Button>
        )}
        <Button size="lg" variant="secondary" className="w-full" onClick={copy} disabled={!uri}>
          {copied ? "Link copied" : "Copy link"}
        </Button>
      </div>
      {!generic && wallet.downloadUrl && (
        <p className="mt-5 text-[14px] text-graphite">
          Don&apos;t have {wallet.name}?{" "}
          <a href={wallet.downloadUrl} target="_blank" rel="noreferrer" className="font-medium text-ink hover:underline">
            Get it
          </a>
        </p>
      )}
    </div>
  );
}

function WalletOption({ wallet, onSelect }: { wallet: WalletRow; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex h-16 w-full items-center gap-4 rounded-2xl border border-line px-3.5 text-left transition-[border-color,background-color] duration-150 hover:border-line-strong hover:bg-paper active:bg-wash"
    >
      <WalletIcon wallet={wallet} size={40} />
      <span className="flex-1 text-[17px] font-medium">{wallet.name}</span>
      {wallet.installed && <span className="text-[13px] text-mist">Detected</span>}
    </button>
  );
}

function WalletIcon({ wallet, size }: { wallet: WalletRow; size: number }) {
  const radius = Math.round(size * 0.26);
  const dot = wallet.installed ? (
    <span
      className="absolute -right-0.5 -top-0.5 rounded-full border-2 border-surface bg-up"
      style={{ width: size * 0.28, height: size * 0.28 }}
      aria-hidden
    />
  ) : null;

  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={wallet.icon}
        alt=""
        width={size}
        height={size}
        className="size-full object-cover ring-1 ring-ink/[0.06]"
        style={{ borderRadius: radius }}
      />
      {dot}
    </span>
  );
}

function StageView({
  icon,
  title,
  body,
  busy,
  children,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex animate-fade-in flex-col items-center pb-1 pt-4 text-center">
      <div className="relative grid size-[104px] place-items-center">
        {busy && (
          <svg viewBox="0 0 104 104" className="absolute inset-0 size-full animate-spin-slow" aria-hidden>
            <circle cx="52" cy="52" r="49" fill="none" stroke="var(--color-line)" strokeWidth="3" />
            <path d="M52 3a49 49 0 0 1 49 49" fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
        {icon}
      </div>
      <h2 id="connect-title" className="mt-6 text-[22px] font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-graphite">{body}</p>
      <div className="w-full">{children}</div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  buttonRef,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn("grid size-9 place-items-center rounded-full bg-wash text-graphite transition-colors hover:bg-line hover:text-ink")}
    >
      <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
        {children}
      </svg>
    </button>
  );
}
