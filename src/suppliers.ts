import { Router } from 'express';

// Mode per supplier: ok | slow | timeout | empty | error | flaky | random
const calls = { A: 0, B: 0 };
const prices = { A: [120, 180], B: [135, 110] };

export const suppliers = Router();
for (const s of ['A', 'B'] as const) {
  suppliers.get(`/supplier${s}/hotels`, (_req, res) => {
    let mode = process.env[`SUPPLIER_${s}_MODE`] ?? 'ok';
    if (mode === 'random') {
      const all = ['ok', 'ok', 'slow', 'timeout', 'empty', 'error'];
      mode = all[Math.floor(Math.random() * all.length)];
    }
    calls[s]++;
    const send = () => res.json(prices[s].map((price, i) => ({ hotelId: `${s}${i + 1}`, name: `Hotel ${s}${i + 1}`, price })));
    if (mode === 'timeout') return; // never answers
    if (mode === 'error' || (mode === 'flaky' && calls[s] % 3 !== 0)) return void res.status(500).json({ error: 'Supplier error' });
    if (mode === 'empty') return void res.json([]);
    if (mode === 'slow') return void setTimeout(send, 3000);
    send();
  });
}
