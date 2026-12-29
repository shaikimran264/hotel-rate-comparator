import { Context } from '@temporalio/activity';
import type { Hotel, Query, Supplier } from './types';

export async function fetchHotels(supplier: Supplier, query: Query): Promise<Hotel[]> {
  const ctx = Context.current();
  const base = process.env.SUPPLIER_BASE_URL ?? 'http://localhost:4000';
  const url = `${base}/supplier${supplier}/hotels?${new URLSearchParams({ ...query })}`;
  // Heartbeats are how a running activity learns it has been cancelled.
  const beat = setInterval(() => ctx.heartbeat(), 500);
  try {
    const res = await fetch(url, { signal: ctx.cancellationSignal });
    if (!res.ok) throw new Error(`Supplier ${supplier} returned ${res.status}`);
    const body: unknown = await res.json();
    if (!Array.isArray(body)) throw new Error(`Supplier ${supplier} sent an invalid response`);
    return (body as Hotel[]).filter((h) => h && Number.isFinite(h.price) && h.price > 0);
  } finally {
    clearInterval(beat);
  }
}
