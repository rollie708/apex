"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { TokenAvatar } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { SplitBar } from "@/components/ui/Charts";
import { useToast } from "@/components/ui/Toast";
import { NetworkGate } from "@/components/wallet/NetworkGate";
import { ETH_USD, IS_LIVE, PROTOCOL, explorerTxUrl } from "@/lib/config";
import { formatEth, formatPct, formatTokens, formatUsd } from "@/lib/format";
import { txErrorMessage, useApexTx } from "@/lib/hooks/useApexTx";
import { useWallet } from "@/lib/hooks/useWallet";
import { GRADUATION_ETH, marketCapUsd, quoteBuy, splitFromCreatorPct } from "@/lib/market/curve";
import { useMarket } from "@/lib/market/store";
import type { Address } from "@/lib/market/types";
import { cn } from "@/lib/utils";

type Form = {
  name: string;
  ticker: string;
  description: string;
  image?: string;
  website: string;
  x: string;
  telegram: string;
  creatorPct: number;
  initialBuy: string;
};

const INITIAL: Form = {
  name: "",
  ticker: "",
  description: "",
  website: "",
  x: "",
  telegram: "",
  creatorPct: PROTOCOL.defaultCreatorPct,
  initialBuy: "",
};

const STEPS = ["Details", "Fees", "Review"] as const;

type Launched = { id?: Address; name: string; ticker: string; image?: string; hue: number; creatorPct: number; hash: string };
const MAX_INITIAL_BUY = 0.1;

function isUrl(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** Crop to a square and downscale, so previews stay light and storage stays small. */
async function processImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("unreadable"));
      el.src = url;
    });
    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    const webp = canvas.toDataURL("image/webp", 0.86);
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CreateView() {
  const state = useMarket();
  const wallet = useWallet();
  const tx = useApexTx();
  const toast = useToast();
  const [form, setForm] = useState<Form>(INITIAL);
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Launched | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const errors = useMemo(() => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (!form.name.trim()) e.name = "Give your token a name.";
    else if (form.name.trim().length > 32) e.name = "Keep the name to 32 characters or fewer.";
    if (!form.ticker.trim()) e.ticker = "Add a ticker, like RIDGE.";
    else if (!/^[A-Z0-9]{2,8}$/.test(form.ticker)) e.ticker = "Use 2 to 8 letters or numbers.";
    if (form.description.length > 280) e.description = "Keep the description to 280 characters.";
    if (!isUrl(form.website)) e.website = "Enter a full link starting with https://";
    if (!isUrl(form.x)) e.x = "Enter a full link starting with https://";
    if (!isUrl(form.telegram)) e.telegram = "Enter a full link starting with https://";
    const buy = Number.parseFloat(form.initialBuy || "0");
    if (form.initialBuy && (!Number.isFinite(buy) || buy < 0)) e.initialBuy = "Enter an amount in ETH.";
    else if (buy > MAX_INITIAL_BUY) e.initialBuy = `The first buy is capped at ${MAX_INITIAL_BUY} ETH (about 8% of supply) to keep launches fair.`;
    return e;
  }, [form]);

  const tickerTaken = useMemo(
    () => Boolean(state && form.ticker && Object.values(state.tokens).some((t) => t.ticker === form.ticker)),
    [state, form.ticker],
  );

  const stepValid = [
    !errors.name && !errors.ticker && !errors.description && !errors.website && !errors.x && !errors.telegram,
    !errors.initialBuy,
    true,
  ];

  const split = splitFromCreatorPct(form.creatorPct);
  const initialBuy = Number.parseFloat(form.initialBuy || "0") || 0;
  const initialQuote = quoteBuy(0, initialBuy);

  const next = () => {
    setTouched(true);
    if (stepValid[step]) {
      setStep((s) => Math.min(STEPS.length - 1, s + 1));
      setTouched(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  async function onFile(file?: File) {
    setImageError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setImageError("Choose an image file (PNG, JPG, GIF or WebP).");
    if (file.size > 5 * 1024 * 1024) return setImageError("Images must be 5 MB or smaller.");
    try {
      set("image", await processImage(file));
    } catch {
      setImageError("That image couldn't be read. Try a different file.");
    }
  }

  async function launch() {
    if (!wallet.address) return;
    setSubmitting(true);
    const id = toast.push({
      tone: "pending",
      title: "Confirm in your wallet",
      description: `Deploying ${form.ticker} and its curve on Robinhood Chain.`,
    });
    try {
      const socials = {
        website: form.website || undefined,
        x: form.x || undefined,
        telegram: form.telegram || undefined,
      };
      const result = await tx.launch({
        name: form.name.trim(),
        symbol: form.ticker,
        metadata: { name: form.name.trim(), description: form.description.trim(), image: form.image, socials },
        creatorPct: split.creator,
        holderPct: split.holders,
        initialBuyEth: initialBuy,
      });
      setCreated({
        id: result.token,
        name: form.name.trim(),
        ticker: form.ticker,
        image: form.image,
        hue: 222,
        creatorPct: split.creator,
        hash: result.hash,
      });
      toast.update(id, {
        tone: "success",
        title: `Launched ${form.ticker}`,
        description:
          form.image && !result.imageSaved
            ? "Your token is live. The image wasn't saved because uploads aren't set up on this site."
            : "Your token is live on the curve.",
        href: explorerTxUrl(result.hash),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      toast.update(id, { tone: "error", title: "Launch failed", description: txErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <SuccessState
        token={created}
        onReset={() => {
          setCreated(null);
          setForm(INITIAL);
          setStep(0);
        }}
      />
    );
  }

  const preview = {
    name: form.name.trim() || "Your token",
    ticker: form.ticker || "TICKER",
    hue: 222,
    image: form.image,
  };

  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDragging(false);
    void onFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="container-page pt-14 sm:pt-20">
      <div className="max-w-2xl">
        <h1 className="wide text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-title">Launch a token</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-graphite">
          One transaction deploys your token and its bonding curve on Robinhood Chain. 1 billion supply, none reserved for
          you or a team.
        </p>
      </div>

      <ol className="mt-12 flex gap-2" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && setStep(i)}
              className="group w-full text-left disabled:cursor-default"
              aria-current={i === step ? "step" : undefined}
            >
              <span className={cn("block h-1 rounded-full transition-colors duration-300", i <= step ? "bg-ink" : "bg-line")} />
              <span className={cn("mt-3 flex items-center gap-2 text-[14px]", i === step ? "font-medium text-ink" : "text-graphite")}>
                <span className="tabular-nums text-mist">{i + 1}</span>
                {label}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
        <div className="min-w-0">
          {step === 0 && (
            <div className="space-y-10">
              <FieldGroup title="Name and ticker">
                <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
                  <Field label="Name" error={touched ? errors.name : undefined} count={`${form.name.length}/32`}>
                    <input
                      value={form.name}
                      maxLength={40}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder="Ridgeline"
                      className={inputClass(touched && errors.name)}
                    />
                  </Field>
                  <Field
                    label="Ticker"
                    error={touched ? errors.ticker : undefined}
                    hint={tickerTaken ? "Another token already uses this ticker." : undefined}
                  >
                    <input
                      value={form.ticker}
                      maxLength={8}
                      onChange={(e) => set("ticker", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      placeholder="RIDGE"
                      className={cn(inputClass(touched && errors.ticker), "uppercase tabular-nums")}
                    />
                  </Field>
                </div>
                <Field label="Description" optional error={errors.description} count={`${form.description.length}/280`}>
                  <textarea
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                    rows={4}
                    placeholder="What's the idea? Who is it for?"
                    className={cn(inputClass(errors.description), "h-auto resize-none py-3.5 leading-relaxed")}
                  />
                </Field>
              </FieldGroup>

              <FieldGroup title="Image" description="Square works best. It's cropped to a square and resized.">
                <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
                <div className="flex items-center gap-5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    className={cn(
                      "grid size-32 shrink-0 place-items-center overflow-hidden rounded-[30%] border-2 border-dashed transition-colors",
                      dragging ? "border-accent bg-accent-soft" : "border-line-strong bg-surface hover:border-graphite",
                    )}
                    aria-label="Upload an image"
                  >
                    {form.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.image} alt="" className="size-full object-cover" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="size-7 text-mist" fill="none" aria-hidden>
                        <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                  <div className="text-[14px] leading-relaxed text-graphite">
                    <p>Drop an image here or click to choose one.</p>
                    <p className="text-mist">PNG, JPG, GIF or WebP, up to 5 MB.</p>
                    {form.image && (
                      <button type="button" onClick={() => set("image", undefined)} className="mt-2 font-medium text-ink hover:underline">
                        Remove image
                      </button>
                    )}
                    {imageError && <p className="mt-2 text-down">{imageError}</p>}
                  </div>
                </div>
              </FieldGroup>

              <FieldGroup title="Links" description="Optional. Shown on your token's page.">
                <div className="grid gap-5 sm:grid-cols-3">
                  <Field label="Website" error={errors.website}>
                    <input value={form.website} onChange={(e) => set("website", e.target.value.trim())} placeholder="https://" className={inputClass(errors.website)} />
                  </Field>
                  <Field label="X" error={errors.x}>
                    <input value={form.x} onChange={(e) => set("x", e.target.value.trim())} placeholder="https://x.com/…" className={inputClass(errors.x)} />
                  </Field>
                  <Field label="Telegram" error={errors.telegram}>
                    <input value={form.telegram} onChange={(e) => set("telegram", e.target.value.trim())} placeholder="https://t.me/…" className={inputClass(errors.telegram)} />
                  </Field>
                </div>
              </FieldGroup>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-10">
              <FieldGroup
                title="Fee split"
                description={`Every buy and sell pays a 1% fee. The protocol keeps ${PROTOCOL.protocolSharePct}% of it. You choose how the rest is shared between you and your holders. This can't be changed after launch.`}
              >
                <div className="rounded-panel border border-line bg-surface p-6 sm:p-8">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <div className="text-[13px] text-graphite">Your share of the fee</div>
                      <div className="wide mt-1 text-figure font-semibold tabular-nums">{split.creator}%</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] text-graphite">Holders get</div>
                      <div className="wide mt-1 text-2xl font-semibold tabular-nums text-holders">{split.holders}%</div>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={PROTOCOL.maxCreatorPct}
                    step={5}
                    value={form.creatorPct}
                    onChange={(e) => set("creatorPct", Number(e.target.value))}
                    className="apex-range mt-6"
                    aria-label="Your share of the trading fee"
                  />
                  <div className="mt-1 flex justify-between text-[12px] text-mist">
                    <span>All to holders</span>
                    <span>{PROTOCOL.maxCreatorPct}% to you</span>
                  </div>
                  <div className="mt-8 border-t border-line pt-8">
                    <SplitBar split={split} />
                  </div>
                </div>
                <p className="mt-4 text-[14px] leading-relaxed text-graphite">
                  For every 10 ETH traded you&apos;d earn{" "}
                  <span className="font-medium text-ink tabular-nums">{formatEth(10 * 0.01 * (split.creator / 100))}</span> and your holders would
                  share <span className="font-medium text-ink tabular-nums">{formatEth(10 * 0.01 * (split.holders / 100))}</span>. A bigger holder
                  share gives people a reason to hold.
                </p>
              </FieldGroup>

              <FieldGroup
                title="First buy"
                description="Optional. Buy some of your own token in the launch transaction, at the curve's opening price."
              >
                <Field label="Amount" optional error={errors.initialBuy}>
                  <div className="relative">
                    <input
                      inputMode="decimal"
                      value={form.initialBuy}
                      onChange={(e) => {
                        const v = e.target.value.replace(",", ".");
                        if (/^\d*\.?\d*$/.test(v)) set("initialBuy", v);
                      }}
                      placeholder="0.0"
                      className={cn(inputClass(errors.initialBuy), "pr-14 tabular-nums")}
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-medium text-graphite">ETH</span>
                  </div>
                </Field>
                {initialBuy > 0 && !errors.initialBuy && (
                  <p className="mt-3 text-[14px] text-graphite tabular-nums">
                    You&apos;d receive about {formatTokens(initialQuote.tokensOut)} {form.ticker || "tokens"} (
                    {formatPct(initialQuote.tokensOut / PROTOCOL.totalSupply, { sign: false, digits: 2 })} of supply) for {formatUsd(initialBuy * ETH_USD)}.
                  </p>
                )}
              </FieldGroup>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <FieldGroup title="Review" description="Check the details. Name, ticker and fee split are permanent once launched.">
                <dl className="divide-y divide-line rounded-panel border border-line bg-surface px-6">
                  <ReviewRow label="Name">{form.name}</ReviewRow>
                  <ReviewRow label="Ticker">{form.ticker}</ReviewRow>
                  <ReviewRow label="Description">{form.description || <span className="text-mist">None</span>}</ReviewRow>
                  <ReviewRow label="Image">{form.image ? "Uploaded" : <span className="text-mist">Generated mark</span>}</ReviewRow>
                  <ReviewRow label="Fee split">
                    You {split.creator}%, holders {split.holders}%, protocol {split.protocol}%
                  </ReviewRow>
                  <ReviewRow label="First buy">
                    {initialBuy > 0 ? `${formatEth(initialBuy)} for about ${formatTokens(initialQuote.tokensOut)} ${form.ticker}` : <span className="text-mist">None</span>}
                  </ReviewRow>
                </dl>
              </FieldGroup>
              <div className="rounded-panel bg-ink p-6 text-white sm:p-8">
                <h3 className="text-lg font-semibold">{IS_LIVE ? "Ready to launch" : "Launching isn't open yet"}</h3>
                <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-white/70">
                  {IS_LIVE
                    ? `You'll confirm one transaction in your wallet${initialBuy > 0 ? `, sending ${formatEth(initialBuy)} plus gas` : " and pay gas in ETH"}.`
                    : "The Apex contracts aren't deployed on Robinhood Chain yet. Launching opens as soon as they are."}
                </p>
                <div className="mt-6 max-w-sm">
                  {IS_LIVE ? (
                    <NetworkGate connectLabel="Connect wallet to launch">
                      <Button size="lg" variant="secondary" className="w-full border-transparent" onClick={launch} loading={submitting}>
                        Launch {form.ticker}
                      </Button>
                    </NetworkGate>
                  ) : (
                    <Button size="lg" variant="secondary" className="w-full border-transparent" disabled>
                      Launch {form.ticker}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-12 flex items-center justify-between border-t border-line pt-8">
            {step > 0 ? (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < STEPS.length - 1 && (
              <Button variant="dark" size="lg" onClick={next}>
                Continue
              </Button>
            )}
          </div>
        </div>

        {/* Live preview */}
        <aside className="lg:sticky lg:top-24">
          <div className="text-[13px] text-graphite">Preview</div>
          <div className="mt-3 rounded-card border border-line bg-surface p-5">
            <div className="flex items-center gap-3">
              <TokenAvatar token={preview} size={48} />
              <div className="min-w-0">
                <div className={cn("truncate font-semibold", !form.name && "text-mist")}>{preview.name}</div>
                <div className="text-[13px] text-graphite">{preview.ticker}</div>
              </div>
            </div>
            <div className="mt-7 wide text-[26px] font-semibold leading-none tabular-nums">{formatUsd(marketCapUsd(initialQuote.newRealEth))}</div>
            <div className="mt-1.5 text-[13px] text-mist">Starting market cap</div>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-wash">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (initialQuote.newRealEth / GRADUATION_ETH) * 100)}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-[13px] text-graphite tabular-nums">
              <span>
                {initialQuote.newRealEth.toFixed(2)} of {GRADUATION_ETH.toFixed(2)} ETH
              </span>
              <span>{Math.round((initialQuote.newRealEth / GRADUATION_ETH) * 100)}%</span>
            </div>
            {form.description && <p className="mt-5 line-clamp-3 border-t border-line pt-4 text-[14px] leading-relaxed text-graphite">{form.description}</p>}
          </div>

          <dl className="mt-6 space-y-3 text-[14px]">
            <Fact label="Total supply">1,000,000,000</Fact>
            <Fact label="Sold on the curve">800,000,000</Fact>
            <Fact label="Paired on Uniswap, LP locked">200,000,000</Fact>
            <Fact label="Team allocation">None</Fact>
            <Fact label="Graduates at">{GRADUATION_ETH.toFixed(2)} ETH raised</Fact>
          </dl>
        </aside>
      </div>
    </div>
  );
}

function SuccessState({ token, onReset }: { token: Launched; onReset: () => void }) {
  return (
    <div className="container-page flex flex-col items-center pt-20 text-center sm:pt-28">
      <div className="animate-rise">
        <TokenAvatar token={token} size={112} />
      </div>
      <p className="mt-8 text-[15px] text-graphite">Launched on Robinhood Chain</p>
      <h1 className="wide mt-2 text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-title">{token.ticker} is live.</h1>
      <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-graphite">
        Your token is trading on its curve. Share the page; every trade earns you {token.creatorPct}% of the fee, claimable from
        your dashboard.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        {token.id ? (
          <Button href={`/token/${token.id}`} size="lg">
            View {token.ticker}
          </Button>
        ) : (
          <Button href="/launches" size="lg">
            Browse launches
          </Button>
        )}
        <Button href="/profile" variant="secondary" size="lg">
          Go to dashboard
        </Button>
      </div>
      <button type="button" onClick={onReset} className="mt-6 text-[14px] font-medium text-graphite hover:text-ink">
        Launch another token
      </button>
      <p className="mt-16 text-[13px] text-mist">
        {token.id ? (
          <>
            Token address{" "}
            <Link href={`/token/${token.id}`} className="tabular-nums text-graphite hover:text-ink">
              {token.id}
            </Link>
          </>
        ) : (
          <a href={explorerTxUrl(token.hash)} target="_blank" rel="noreferrer" className="text-graphite hover:text-ink">
            View the launch transaction
          </a>
        )}
      </p>
    </div>
  );
}

function inputClass(error?: string | false) {
  return cn(
    "h-12 w-full rounded-field border bg-surface px-4 text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-mist",
    error ? "border-down/60 focus:ring-2 focus:ring-down/15" : "border-line hover:border-line-strong focus:border-line-strong focus:ring-2 focus:ring-accent/20",
  );
}

function FieldGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-graphite">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  error,
  hint,
  optional,
  count,
}: {
  label: string;
  children: ReactNode;
  error?: string;
  hint?: string;
  optional?: boolean;
  count?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between text-[14px]">
        <span className="font-medium">
          {label}
          {optional && <span className="ml-1.5 font-normal text-mist">Optional</span>}
        </span>
        {count && <span className="text-[12px] tabular-nums text-mist">{count}</span>}
      </span>
      {children}
      {error ? <span className="mt-2 block text-[13px] text-down">{error}</span> : hint ? <span className="mt-2 block text-[13px] text-graphite">{hint}</span> : null}
    </label>
  );
}

function ReviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[160px_1fr] sm:gap-6">
      <dt className="text-[14px] text-graphite">{label}</dt>
      <dd className="text-[15px] font-medium">{children}</dd>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-3">
      <dt className="text-graphite">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}
