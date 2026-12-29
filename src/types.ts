export type Supplier = 'A' | 'B';
export interface Query { city: string; checkIn: string; checkOut: string }
export interface Hotel { hotelId: string; name: string; price: number }
export interface Offer extends Hotel { supplier: Supplier }
export type SearchResult =
  | { status: 'ok'; best: Offer; failedSuppliers: Supplier[] }
  | { status: 'no_hotels'; failedSuppliers: Supplier[] };
export const TASK_QUEUE = 'hotel-search';
