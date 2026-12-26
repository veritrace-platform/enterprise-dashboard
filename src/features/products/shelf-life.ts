const MIN_Q10 = 1;
const MAX_Q10 = 10;

/** Reads a Q10 as the API accepts it: 1 to 10 with at most two decimals. A decimal comma is accepted too. */
export function parseShelfLifeQ10(input: string): number | null {
  const text = input.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= MIN_Q10 && value <= MAX_Q10 ? value : null;
}
