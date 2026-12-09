export interface Scorable {
  priceVnd: number;
  commissionRate: number;
  isXtra: boolean;
  rating: number | null;
  sales: number | null;
}

export interface Filters {
  minRating: number;
  minPriceVnd: number;
  maxPriceVnd: number;
}

export function passesFilters(p: Scorable, f: Filters): boolean {
  if (p.priceVnd < f.minPriceVnd || p.priceVnd > f.maxPriceVnd) return false;
  if (p.rating != null && p.rating < f.minRating) return false;
  return p.commissionRate > 0;
}

/**
 * Expected commission per order (VND) x demand signal (log of sales) x quality.
 * Xtra products get a 20% boost because Shopee also pushes them.
 */
export function score(p: Scorable): number {
  const perOrder = p.priceVnd * p.commissionRate;
  const demand = Math.log10((p.sales ?? 0) + 10);
  const quality = p.rating ? Math.max(0, (p.rating - 4) / 1) : 0.5;
  return Math.round(perOrder * demand * (0.5 + quality) * (p.isXtra ? 1.2 : 1));
}

/** subIds layout used everywhere: [campaign, platform, contentId, variant]. Shopee allows a-z0-9 only. */
export function buildSubIds(campaign: string, platform: string, contentId: string, variant = "a"): string[] {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 50) || "x";
  return [clean(campaign), clean(platform), clean(contentId), clean(variant)];
}

export function parseSubIds(utmContent: string): string[] {
  return (utmContent ?? "").split("-").filter(Boolean);
}
