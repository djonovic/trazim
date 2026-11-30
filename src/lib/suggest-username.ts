import { USERNAME_RE } from "../../packages/shared/src/login-id.ts";
import { slugify } from "./slug.ts";

/** Slug of the business name, or "biznis" when that slug is too short. */
export function suggestUsername(name: string) {
  const slug = slugify(name).slice(0, 32).replace(/-+$/, "");
  if (USERNAME_RE.test(slug)) return slug;
  const compact = slug.replace(/-/g, "").slice(0, 32);
  if (USERNAME_RE.test(compact)) return compact;
  return "biznis";
}
