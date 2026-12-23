const placeholderIdentityKeys = new Set([
  "test",
  "self test",
  "selftest",
  "tester",
  "qa",
  "operator",
  "reviewer",
  "owner",
  "user",
  "admin",
  "anonymous",
  "anon",
  "none",
  "n a",
  "na",
  "sample",
  "placeholder",
]);

const placeholderIdentityPattern = /(?:^|\s)(?:self test|selftest|placeholder|sample|anonymous|anon|test|tester)(?:\s|$)/u;

export function identityKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

export function accountableIdentity(value) {
  const text = String(value ?? "").trim();
  const key = identityKey(text);
  return text.length >= 3 && /[\p{L}]{2,}/u.test(text) && !placeholderIdentityKeys.has(key) && !placeholderIdentityPattern.test(key);
}
