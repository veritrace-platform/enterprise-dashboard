interface SearchableAlert {
  sscc: string;
  lot_number: string;
  product_name: string;
}

/** Matches the SSCC (spaces ignored), the lot number, or the product name. */
export function matchesAlertSearch(
  alert: SearchableAlert,
  search: string,
): boolean {
  const query = search.trim().toLowerCase();
  if (!query) {
    return true;
  }
  return (
    alert.sscc.includes(query.replace(/\s/g, "") || query) ||
    alert.lot_number.toLowerCase().includes(query) ||
    alert.product_name.toLowerCase().includes(query)
  );
}
