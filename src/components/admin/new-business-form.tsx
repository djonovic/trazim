"use client";

import { Copy, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import {
  createOwnedBusiness,
  type OwnedBusinessInput,
} from "@/app/actions/admin";
import { PaymentLinkControls } from "@/components/admin/payment-link-controls";
import { SPONSOR_PRICES, SPONSOR_YEAR_MONTHS } from "@/lib/site";
import type { PaymentScope } from "@/lib/payments/payment-link";
import type { SponsorTerm } from "@/lib/sponsorship-pricing";
import { suggestUsername } from "@/lib/suggest-username";

type Option = { id: number; name: string };

const ERRORS: Record<string, string> = {
  auth: "Nemaš admin pristup.",
  invalid: "Provjeri polja i pokušaj ponovo.",
  username: "Korisničko ime je zauzeto ili nije ispravno.",
  phone: "Unesi ispravan broj telefona.",
  city: "Izaberi grad.",
  service: "Izaberi uslugu.",
  generic: "Nije uspjelo. Pokušaj ponovo.",
};

const field =
  "h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-primary";

export function NewBusinessForm({
  services,
  cities,
}: {
  services: Option[];
  cities: Option[];
}) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? 0);
  const [cityId, setCityId] = useState(cities[0]?.id ?? 0);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<PaymentScope>("service");
  const [term, setTerm] = useState<SponsorTerm>("month");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Extract<
    Awaited<ReturnType<typeof createOwnedBusiness>>,
    { ok: true }
  > | null>(null);
  const [copied, setCopied] = useState<"sms" | "link" | null>(null);
  const [pending, startTransition] = useTransition();

  const monthly = scope === "home" ? SPONSOR_PRICES.home : SPONSOR_PRICES.other;
  const price = term === "year" ? monthly * SPONSOR_YEAR_MONTHS : monthly;

  function onName(value: string) {
    setName(value);
    if (!usernameTouched) setUsername(suggestUsername(value));
  }

  function copy(kind: "sms" | "link", value: string) {
    navigator.clipboard.writeText(value).then(
      () => {
        setCopied(kind);
        setTimeout(() => setCopied(null), 2000);
      },
      () => setCopied(null),
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input: OwnedBusinessInput = {
      name,
      serviceId,
      cityId,
      address,
      phone,
      description,
      username: username || suggestUsername(name),
      keepUsername: usernameTouched,
      scope,
      term,
    };
    startTransition(async () => {
      setError(null);
      const res = await createOwnedBusiness(input);
      if (!res.ok) {
        setError(ERRORS[res.error] ?? ERRORS.generic);
        return;
      }
      setCreated(res);
    });
  }

  if (created) {
    return (
      <section className="space-y-4 rounded-2xl border bg-white p-5">
        <header className="space-y-1">
          <h2 className="text-xl font-bold">Nalog je otvoren</h2>
          <p className="text-sm text-muted-foreground">
            Lozinka se prikazuje samo sada. Sačuvaj SMS prije nego što osvježiš
            stranicu.
          </p>
        </header>
        <dl className="grid gap-2 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
          <dt className="text-muted-foreground">Korisničko ime</dt>
          <dd className="font-semibold">{created.username}</dd>
          <dt className="text-muted-foreground">Lozinka</dt>
          <dd className="font-mono font-semibold">{created.password}</dd>
        </dl>
        <label className="block space-y-1.5 text-sm font-medium">
          SMS
          <textarea
            readOnly
            rows={8}
            value={created.sms}
            className="w-full rounded-xl border bg-muted/40 px-3 py-2 font-normal"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copy("sms", created.sms)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            <Copy className="size-3.5" />
            {copied === "sms" ? "Kopirano" : "Kopiraj SMS"}
          </button>
          {created.paymentUrl && (
            <button
              type="button"
              onClick={() => copy("link", created.paymentUrl!)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border bg-white px-4 text-sm font-semibold"
            >
              <Copy className="size-3.5" />
              {copied === "link" ? "Kopirano" : "Kopiraj link za plaćanje"}
            </button>
          )}
        </div>
        {created.paymentUrl && (
          <p className="text-sm break-all text-muted-foreground">
            {created.paymentUrl}
          </p>
        )}
        <PaymentLinkControls businessId={created.businessId} />
      </section>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-2xl border bg-white p-5"
    >
      <label className="block space-y-1.5 text-sm font-medium">
        Naziv biznisa
        <input
          required
          value={name}
          onChange={(e) => onName(e.target.value)}
          className={field}
          maxLength={80}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Usluga
        <select
          className={field}
          value={serviceId}
          onChange={(e) => setServiceId(Number(e.target.value))}
          required
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Grad
        <select
          className={field}
          value={cityId}
          onChange={(e) => setCityId(Number(e.target.value))}
          required
        >
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Adresa
        <input
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className={field}
          maxLength={200}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Telefon
        <input
          required
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="067 123 456"
          className={field}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Opis (opciono)
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={1500}
          className="w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        Korisničko ime
        <input
          required
          value={username}
          onChange={(e) => {
            setUsernameTouched(true);
            setUsername(e.target.value.toLowerCase());
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={field}
          pattern="[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])"
          title="Mala slova, brojevi i crtica, 3 do 32 znaka"
        />
        <span className="block font-normal text-muted-foreground">
          Predlog iz naziva. Prijava je ovim imenom i lozinkom, bez emaila.
        </span>
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Sponzorstvo za link</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["service", `Usluga, ${SPONSOR_PRICES.other}€`],
              ["city", `Grad, ${SPONSOR_PRICES.other}€`],
              ["home", `Naslovna, ${SPONSOR_PRICES.home}€`],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm"
            >
              <input
                type="radio"
                name="scope"
                value={value}
                checked={scope === value}
                onChange={() => setScope(value)}
              />
              {label}
            </label>
          ))}
        </div>
        <select
          className={field}
          value={term}
          onChange={(e) => setTerm(e.target.value as SponsorTerm)}
          aria-label="Trajanje"
        >
          <option value="month">Mjesečno · {monthly}€</option>
          <option value="year">
            Godišnje · {monthly * SPONSOR_YEAR_MONTHS}€ ({SPONSOR_YEAR_MONTHS}{" "}
            mjeseci cijene, 12 mjeseci trajanja)
          </option>
        </select>
        <p className="text-sm text-muted-foreground">Za platiti: {price}€</p>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !services.length || !cities.length}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Otvori biznis
      </button>
    </form>
  );
}
