import type { CatalogService } from "./catalog-pricing";
import type { QuoteLineItem } from "./gemini-quote";

function money(n: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}

const RATE_UNITS: Record<string, string> = {
  "m²": "per square metre",
  "linear m": "per linear metre",
  hr: "per hour",
  day: "per day",
  unit: "each",
};

/**
 * How one line was priced, for when the caller asks for the rate. On two test calls
 * the agent refused ("I can only provide the fixed price for the full job") or said a
 * per-m² job was a fixed price, because nothing told it the rate.
 */
export function rateSentence(line: QuoteLineItem, service: CatalogService | undefined): string {
  const name = line.catalog_name || line.description;
  const per = RATE_UNITS[line.unit];
  if (!per) {
    return line.quantity > 1
      ? `${name} is a fixed price of ${money(line.unit_price_gbp)} plus VAT each (${money(line.unit_price_gbp * 1.2)} including VAT), not priced by size`
      : `${name} is a fixed price for the whole job, not priced by size`;
  }
  const rate = service?.unit_price ?? line.unit_price_gbp;
  const rated = `${name} is ${money(rate)} ${per} plus VAT (${money(rate * 1.2)} including VAT)`;
  const minimum = service?.minimum_charge;
  // The line was lifted to the minimum charge, so the rate alone doesn't explain it.
  if (minimum && line.total_gbp > line.quantity * rate + 0.005) {
    return `${rated}; this job comes under the minimum charge, so the minimum of ${money(minimum)} plus VAT applies`;
  }
  return rated;
}
