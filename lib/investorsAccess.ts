export interface InvestorEmailCandidate {
  emailAddress: string;
  verified: boolean;
}

export function parseAllowedInvestorEmails(
  raw: string | undefined,
): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0 && entry.includes("@")),
  );
}

export function isInvestorAuthorized(
  emails: readonly InvestorEmailCandidate[],
  envValue: string | undefined = process.env.INVESTORS_ALLOWED_EMAILS,
): boolean {
  const trimmedEnv = envValue?.trim();
  if (!trimmedEnv) return true;
  const allowed = parseAllowedInvestorEmails(trimmedEnv);
  if (allowed.size === 0) return false;
  return emails.some(
    (candidate) =>
      candidate.verified &&
      allowed.has(candidate.emailAddress.trim().toLowerCase()),
  );
}
