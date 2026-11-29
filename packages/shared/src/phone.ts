/**
 * "067 123 456" → "+38267123456", "+381 64…" stays international.
 * Returns null when it doesn't look like a phone number.
 */
export function normalizePhone(input: string) {
  let digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("0")) digits = `+382${digits.slice(1)}`;
  else if (digits.startsWith("382")) digits = `+${digits}`;
  else if (!digits.startsWith("+")) digits = `+382${digits}`;
  const count = digits.replace(/\D/g, "").length;
  return count >= 9 && count <= 15 && !digits.slice(1).includes("+")
    ? digits
    : null;
}
