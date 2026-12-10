/** What Clerk's SDK throws: a response error carries `errors[].code`; a cancelled reverification is a runtime error. */
type ClerkLikeError = { code?: string; errors?: { code?: string; message?: string; longMessage?: string }[] };

export function clerkErrorCode(error: unknown): string {
  const e = error as ClerkLikeError | null;
  return e?.errors?.[0]?.code ?? e?.code ?? "";
}

/** The person closed Clerk's "confirm it is you" window: nothing went wrong, nothing to say. */
export function isCancelled(error: unknown): boolean {
  return clerkErrorCode(error) === "reverification_cancelled";
}

export type AccountErrorKey =
  | "errorEmailTaken"
  | "errorEmailInvalid"
  | "errorCodeWrong"
  | "errorCodeExpired"
  | "errorTooMany"
  | "errorLastMethod"
  | "errorGeneric";

/** The words for each thing Clerk can answer, so none of the copy comes from Clerk and all of it is translated. */
export function accountErrorKey(error: unknown): AccountErrorKey {
  const code = clerkErrorCode(error);
  if (code === "form_identifier_exists" || code === "external_account_exists") return "errorEmailTaken";
  if (code === "form_param_format_invalid" || code === "form_param_nil") return "errorEmailInvalid";
  if (code === "form_code_incorrect") return "errorCodeWrong";
  if (code === "verification_expired" || code === "verification_failed" || code === "form_code_expired") return "errorCodeExpired";
  if (code === "too_many_requests") return "errorTooMany";
  if (code.includes("last") || code === "form_identification_not_found" || code === "identification_deletion_failed") return "errorLastMethod";
  return "errorGeneric";
}
