import { ApplicationFailure, CancellationScope, CancelledFailure, proxyActivities } from '@temporalio/workflow';
import type * as activities from './activities';
import { pickCheapest } from './select';
import type { Query, SearchResult, Supplier } from './types';

const { fetchHotels } = proxyActivities<typeof activities>({
  startToCloseTimeout: '6s',
  heartbeatTimeout: '2s',
  retry: { initialInterval: '200ms', backoffCoefficient: 2, maximumAttempts: 3 },
});

export async function searchHotels(query: Query): Promise<SearchResult> {
  const ask = async (supplier: Supplier) => {
    try {
      // 5s budget per supplier, retries included. Expiry cancels the activity.
      const hotels = await CancellationScope.withTimeout('5s', () => fetchHotels(supplier, query));
      return { supplier, ok: true, hotels };
    } catch {
      return { supplier, ok: false, hotels: [] };
    }
  };

  const results = await Promise.all([ask('A'), ask('B')]);
  // ask() swallows errors, so re-check whether the whole search was cancelled.
  if (CancellationScope.current().consideredCancelled) throw new CancelledFailure('Search cancelled');

  const failedSuppliers = results.filter((r) => !r.ok).map((r) => r.supplier);
  if (failedSuppliers.length === results.length)
    throw ApplicationFailure.nonRetryable('Both suppliers failed. Please try again.', 'AllSuppliersFailed');

  const best = pickCheapest(results);
  return best ? { status: 'ok', best, failedSuppliers } : { status: 'no_hotels', failedSuppliers };
}
