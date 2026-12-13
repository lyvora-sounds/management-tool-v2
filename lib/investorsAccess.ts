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
      .filter(Boolean),
  );
}

export function isInvestorAuthorized(
  emails: readonly InvestorEmailCandidate[],
  envValue: string | undefined = process.env.INVESTORS_ALLOWED_EMAILS,
): boolean {
  const allowed = parseAllowedInvestorEmails(envValue);
  if (allowed.size === 0) return true;
  return emails.some(
    (candidate) =>
      candidate.verified &&
      allowed.has(candidate.emailAddress.trim().toLowerCase()),
  );
}
