import express from 'express';
import { randomUUID } from 'crypto';
import { Client, Connection, WorkflowFailedError } from '@temporalio/client';
import { suppliers } from './suppliers';
import { TASK_QUEUE, Query } from './types';
import type { searchHotels } from './workflows';

const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

async function main() {
  const client = new Client({ connection: await Connection.connect() });
  const app = express();
  app.use(express.json(), suppliers);

  app.post('/api/search-hotels', async (req, res) => {
    const { city, checkIn, checkOut } = req.body ?? {};
    if (typeof city !== 'string' || !city.trim() || !isDate(checkIn) || !isDate(checkOut) || checkOut <= checkIn)
      return void res.status(400).json({ error: 'Enter a city and a check-out date after the check-in date.' });

    let gone = false;
    let cancel: (() => void) | undefined;
    res.on('close', () => {
      if (!res.writableEnded) { gone = true; cancel?.(); }
    });

    try {
      const query: Query = { city: city.trim(), checkIn, checkOut };
      const handle = await client.workflow.start<typeof searchHotels>('searchHotels', {
        args: [query],
        taskQueue: TASK_QUEUE,
        workflowId: `search-${randomUUID()}`,
        workflowExecutionTimeout: '30s',
      });
      cancel = () => void handle.cancel().catch(console.error);
      if (gone) cancel();
      const result = await handle.result();
      if (!gone) res.json(result);
    } catch (e) {
      if (gone) return;
      console.error(e);
      const failed = e instanceof WorkflowFailedError;
      res.status(failed ? 502 : 503).json({
        error: failed ? 'Suppliers are unavailable or the search timed out. Please try again.' : 'Search service is unavailable.',
      });
    }
  });

  app.listen(4000, () => console.log('API and mock suppliers on :4000'));
}

main().catch((e) => { console.error(e); process.exit(1); });
