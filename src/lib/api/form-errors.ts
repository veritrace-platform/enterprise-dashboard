import type { ApiProblem } from "./errors";

const KNOWN_FIELD_CODES = new Set([
  "REQUIRED",
  "INVALID_FORMAT",
  "INVALID_TYPE",
  "INVALID_VALUE",
  "TOO_SHORT",
  "TOO_LONG",
  "OUT_OF_RANGE",
  "UNKNOWN_FIELD",
  "ALREADY_REGISTERED",
  "INCORRECT",
  "LENGTH",
  "NON_NUMERIC",
  "CHECK_DIGIT",
  "PREFIX_MISMATCH",
]);

export function mapProblemFieldErrors(
  problem: ApiProblem | null | undefined,
  translateFieldCode: (code: string) => string,
): Record<string, string> {
  const mapped: Record<string, string> = {};
  if (!problem?.errors) {
    return mapped;
  }

  for (const err of problem.errors) {
    if (!err.field) {
      continue;
    }
    if (KNOWN_FIELD_CODES.has(err.code)) {
      mapped[err.field] = translateFieldCode(`field.${err.code}`);
    } else {
      mapped[err.field] = err.message;
    }
  }
  return mapped;
}
