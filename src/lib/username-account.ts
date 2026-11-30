import { randomInt } from "node:crypto";
import { formatEur } from "../../packages/shared/src/format.ts";
import {
  sponsorChargeCents,
  type SponsorScope,
  type SponsorTerm,
} from "./sponsorship-pricing.ts";

const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";

function pick(set: string) {
  return set[randomInt(set.length)]!;
}

/** About 10 characters, readable, no 0/O/1/l/I. Shown to the admin once. */
export function generatePassword() {
  return [
    pick(LETTERS),
    pick(LETTERS),
    pick(LETTERS),
    pick(LETTERS),
    pick(DIGITS),
    pick(LETTERS),
    pick(LETTERS),
    pick(DIGITS),
    pick(DIGITS),
    pick(LETTERS),
  ].join("");
}

export { suggestUsername } from "./suggest-username.ts";

const PLACEMENT: Record<"home" | "service" | "city", string> = {
  home: "naslovna",
  service: "usluga",
  city: "grad",
};

export function sponsorshipPayLabel(
  scope: "home" | "service" | "city",
  term: SponsorTerm,
) {
  const euros = sponsorChargeCents(scope as SponsorScope, term) / 100;
  const when = term === "year" ? "godišnje" : "mjesečno";
  return `${PLACEMENT[scope]}, ${formatEur(euros, "sr-Latn-ME")} ${when}`;
}

/** Ready-to-send SMS. The synthetic address is not included. */
export function welcomeSms(input: {
  name: string;
  loginUrl: string;
  username: string;
  password: string;
  payLabel: string;
  payUrl: string | null;
}) {
  const lines = [
    `Pozdrav! Otvorili smo profil „${input.name}“ na Tražim.`,
    `Prijava: ${input.loginUrl}`,
    `Korisničko ime: ${input.username}`,
    `Lozinka: ${input.password}`,
  ];
  if (input.payUrl) {
    lines.push(`Plaćanje sponzorstva (${input.payLabel}): ${input.payUrl}`);
  }
  lines.push("Lozinku promijeni poslije prijave.");
  return lines.join("\n");
}
