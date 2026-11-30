"use client";

import { Check, Copy, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { copyPaymentLink } from "@/app/actions/admin";
import { SPONSOR_PRICES, SPONSOR_YEAR_MONTHS } from "@/lib/site";
import type { PaymentScope } from "@/lib/payments/payment-link";
import type { SponsorTerm } from "@/lib/sponsorship-pricing";

const ERRORS: Record<string, string> = {
  auth: "Nemaš admin pristup.",
  not_active: "Profil nije aktivan.",
  service: "Biznis nema uslugu za ovu poziciju.",
  invalid: "Izaberi poziciju.",
};

const field =
  "h-10 rounded-xl border bg-white px-3 text-sm outline-none focus:border-primary";

export function PaymentLinkControls({ businessId }: { businessId: string }) {
  const [scope, setScope] = useState<PaymentScope>("service");
  const [term, setTerm] = useState<SponsorTerm>("month");
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const monthly = scope === "home" ? SPONSOR_PRICES.home : SPONSOR_PRICES.other;
  const price = term === "year" ? monthly * SPONSOR_YEAR_MONTHS : monthly;

  function copy(value: string) {
    navigator.clipboard.writeText(value).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => setCopied(false),
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={field}
          value={scope}
          onChange={(e) => {
            setScope(e.target.value as PaymentScope);
            setUrl(null);
          }}
          aria-label="Pozicija"
        >
          <option value="service">Usluga, {SPONSOR_PRICES.other}€</option>
          <option value="city">Grad, {SPONSOR_PRICES.other}€</option>
          <option value="home">Naslovna, {SPONSOR_PRICES.home}€</option>
        </select>
        <select
          className={field}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value as SponsorTerm);
            setUrl(null);
          }}
          aria-label="Trajanje"
        >
          <option value="month">Mjesečno</option>
          <option value="year">
            Godišnje ({SPONSOR_YEAR_MONTHS} mjeseci cijene)
          </option>
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              setCopied(false);
              const res = await copyPaymentLink({ businessId, scope, term });
              if (!res.ok) {
                setUrl(null);
                setError(ERRORS[res.error] ?? "Link nije napravljen.");
                return;
              }
              setUrl(res.url);
              copy(res.url);
            })
          }
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : copied ? (
            <Check className="size-3.5" />
          ) : (
            <Copy className="size-3.5" />
          )}
          Kopiraj link za plaćanje
        </button>
        <span className="text-sm text-muted-foreground">{price}€</span>
      </div>
      {url && (
        <input
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 w-full rounded-xl border bg-muted/40 px-3 text-sm"
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
