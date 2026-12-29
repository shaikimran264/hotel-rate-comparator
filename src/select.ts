import type { Hotel, Offer, Supplier } from './types';

/** Lowest price wins. On a tie the earlier entry wins, so pass A before B. */
export function pickCheapest(lists: { supplier: Supplier; hotels: Hotel[] }[]): Offer | undefined {
  let best: Offer | undefined;
  for (const { supplier, hotels } of lists)
    for (const h of hotels)
      if (!best || h.price < best.price) best = { ...h, supplier };
  return best;
}
