import assert from "node:assert/strict";
import {
  accountLabel,
  isUsernameEmail,
  passwordLoginEmail,
  USERNAME_EMAIL_DOMAIN,
} from "../packages/shared/src/login-id.ts";
import {
  generatePassword,
  sponsorshipPayLabel,
  suggestUsername,
  welcomeSms,
} from "../src/lib/username-account.ts";

assert.equal(
  passwordLoginEmail("Ana-Vodo"),
  `ana-vodo@${USERNAME_EMAIL_DOMAIN}`,
);
assert.equal(passwordLoginEmail("ime@primjer.com"), "ime@primjer.com");
assert.equal(passwordLoginEmail("ab"), null);
assert.equal(passwordLoginEmail("not an email"), null);
assert.equal(isUsernameEmail(`ana@${USERNAME_EMAIL_DOMAIN}`), true);
assert.equal(isUsernameEmail("ana@primjer.com"), false);
assert.equal(accountLabel(`Ana@${USERNAME_EMAIL_DOMAIN}`), "Ana");
assert.equal(accountLabel("ime@primjer.com"), "ime@primjer.com");

assert.equal(suggestUsername("Vodoinstalater Ana"), "vodoinstalater-ana");
assert.equal(suggestUsername("A"), "biznis");

const password = generatePassword();
assert.match(password, /^[a-hj-km-np-z2-9]{10}$/);
assert.match(password, /[a-z]/);
assert.match(password, /[2-9]/);

const sms = welcomeSms({
  name: "Ana vodo",
  loginUrl: "https://trazim.me/prijava",
  username: "ana-vodo",
  password,
  payLabel: sponsorshipPayLabel("service", "month"),
  payUrl: "https://trazim.me/plati/tok",
});
assert.match(sms, /Korisničko ime: ana-vodo/);
assert.match(sms, new RegExp(`Lozinka: ${password}`));
assert.match(sms, /https:\/\/trazim\.me\/prijava/);
assert.match(sms, /https:\/\/trazim\.me\/plati\/tok/);
assert.match(sms, /9\s?€/);
assert.equal(sms.includes(USERNAME_EMAIL_DOMAIN), false);
assert.match(sponsorshipPayLabel("home", "year"), /190/);
assert.match(sponsorshipPayLabel("city", "year"), /90/);

console.log("username account checks passed");
