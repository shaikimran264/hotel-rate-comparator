import { FormEvent, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { SearchResult } from '../src/types';

type State =
  | { kind: 'idle' | 'loading' | 'cancelled' }
  | { kind: 'done'; result: SearchResult }
  | { kind: 'error'; message: string };

function App() {
  const [q, setQ] = useState({ city: '', checkIn: '', checkOut: '' });
  const [state, setState] = useState<State>({ kind: 'idle' });
  const abort = useRef<AbortController>();

  async function search(e: FormEvent) {
    e.preventDefault();
    abort.current = new AbortController();
    setState({ kind: 'loading' });
    try {
      const res = await fetch('/api/search-hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(q),
        signal: abort.current.signal,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? 'Search failed. Please try again.');
      setState({ kind: 'done', result: body });
    } catch (err) {
      if ((err as Error).name === 'AbortError') setState({ kind: 'cancelled' });
      else setState({ kind: 'error', message: (err as Error).message });
    }
  }

  const field = (key: keyof typeof q, label: string, type = 'text') => (
    <label>{label}
      <input type={type} required value={q[key]} onChange={(e) => setQ({ ...q, [key]: e.target.value })} />
    </label>
  );
  const loading = state.kind === 'loading';

  return (
    <main>
      <h1>Find the best hotel rate</h1>
      <form onSubmit={search}>
        {field('city', 'City')}
        {field('checkIn', 'Check-in date', 'date')}
        {field('checkOut', 'Check-out date', 'date')}
        <button disabled={loading}>Search hotels</button>
        {loading && <button type="button" onClick={() => abort.current?.abort()}>Cancel search</button>}
      </form>
      <div aria-live="polite">
        {loading && <p>Searching suppliers…</p>}
        {state.kind === 'cancelled' && <p>Search cancelled.</p>}
        {state.kind === 'error' && <p role="alert">{state.message}</p>}
        {state.kind === 'done' && (state.result.status === 'ok' ? (
          <p><strong>{state.result.best.name}</strong><br />
            Price: {state.result.best.price}<br />Supplier {state.result.best.supplier}</p>
        ) : <p>No hotels found.</p>)}
        {state.kind === 'done' && state.result.failedSuppliers.length > 0 &&
          <p>Supplier {state.result.failedSuppliers.join(', ')} did not respond, so results may be incomplete.</p>}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
