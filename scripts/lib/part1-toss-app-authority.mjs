export const CANONICAL_TOSS_APP_NAME = "donggrolgamebook";

export function validateTossAppAuthority(input) {
  const failures = [];
  const names = [input.graniteAppName, input.aitEntryAppName, input.archiveBasename?.replace(/\.ait$/u, ""), input.consoleExpectedAppName];
  if (names.some((value) => value !== CANONICAL_TOSS_APP_NAME)) failures.push(`identity_mismatch:${JSON.stringify(names)}`);
  if (input.authorityPaths.length !== new Set(input.authorityPaths).size) failures.push("duplicate_authority_path");
  if (input.authorityPaths.some((path) => input.excludedLegacyAuthorities.includes(path))) failures.push("legacy_authority_reintroduced");
  if (input.auditSource.includes("apps/part1/granite.config.ts")) failures.push("legacy_audit_authority_reintroduced");
  if (!input.auditSource.includes("apps/toss/granite.config.ts")) failures.push("canonical_audit_authority_missing");
  return { pass: failures.length === 0, failures, names };
}
