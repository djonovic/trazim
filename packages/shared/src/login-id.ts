/** Synthetic mailbox for username accounts. Never shown and never mailed. */
export const USERNAME_EMAIL_DOMAIN = "korisnik.trazim.me";

/** 3–32 chars, slug-shaped. Matches profiles.username. */
export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

export function isUsernameEmail(email: string | null | undefined) {
  if (!email) return false;
  const at = email.lastIndexOf("@");
  return (
    at > 0 && email.slice(at + 1).toLowerCase() === USERNAME_EMAIL_DOMAIN
  );
}

/** What to show instead of the synthetic address. */
export function accountLabel(email: string | null | undefined) {
  if (!email) return "";
  if (!isUsernameEmail(email)) return email;
  return email.slice(0, email.lastIndexOf("@"));
}

/**
 * Address for signInWithPassword. A value without @ is a username and maps
 * to the synthetic mailbox. Returns null when the value isn't either.
 */
export function passwordLoginEmail(identifier: string) {
  const value = identifier.trim().toLowerCase();
  if (!value) return null;
  if (!value.includes("@")) {
    return USERNAME_RE.test(value)
      ? `${value}@${USERNAME_EMAIL_DOMAIN}`
      : null;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
}
