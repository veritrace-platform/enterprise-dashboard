import type { Shipment } from "./types";

/**
 * The short code that lists, headers, and documents show for a shipment: the year it was created and the last six
 * digits of the SSCC serial reference, without the check digit (SHP-2026-000018). The SSCC stays the identifier.
 */
export function formatShipmentCode(
  shipment: Pick<Shipment, "sscc" | "created_at">,
): string {
  const year = new Date(shipment.created_at).getUTCFullYear() || 2026;
  return `SHP-${year}-${shipment.sscc.slice(11, 17)}`;
}
