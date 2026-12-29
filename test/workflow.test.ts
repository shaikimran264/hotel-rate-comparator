import { Context } from '@temporalio/activity';
import { CancelledFailure } from '@temporalio/client';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { searchHotels } from '../src/workflows';
import type { Hotel, Supplier } from '../src/types';

let env: TestWorkflowEnvironment;
beforeAll(async () => { env = await TestWorkflowEnvironment.createTimeSkipping(); });
afterAll(async () => { await env?.teardown(); });

type Behaviour = () => Promise<Hotel[]>;
const price = (p: number): Behaviour => async () => [{ hotelId: `h${p}`, name: 'H', price: p }];
const empty: Behaviour = async () => [];
const fail: Behaviour = async () => { throw new Error('boom'); };
let cancelled = 0;
let started = 0;
const hang: Behaviour = async () => {
  started++;
  const ctx = Context.current();
  const beat = setInterval(() => ctx.heartbeat(), 200);
  try { return await ctx.cancelled; }
  catch (e) { cancelled++; throw e; }
  finally { clearInterval(beat); }
};
beforeEach(() => { cancelled = 0; started = 0; });

async function withWorker<T>(a: Behaviour, b: Behaviour, fn: (start: () => ReturnType<typeof begin>) => Promise<T>) {
  const taskQueue = `test-${Math.random()}`;
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue,
    workflowsPath: require.resolve('../src/workflows'),
    activities: { fetchHotels: (s: Supplier) => (s === 'A' ? a() : b()) },
  });
  return worker.runUntil(fn(() => begin(taskQueue)));
}
const begin = (taskQueue: string) =>
  env.client.workflow.start(searchHotels, {
    taskQueue,
    workflowId: `wf-${Math.random()}`,
    args: [{ city: 'Pune', checkIn: '2027-01-10', checkOut: '2027-01-12' }],
  });
const run = (a: Behaviour, b: Behaviour) => withWorker(a, b, async (start) => (await start()).result());

test.each<[string, Behaviour, Behaviour, Supplier]>([
  ['A cheaper', price(90), price(100), 'A'],
  ['B cheaper', price(100), price(90), 'B'],
  ['same rate', price(100), price(100), 'A'],
  ['A fails', fail, price(100), 'B'],
  ['A empty', empty, price(100), 'B'],
])('%s', async (_n, a, b, winner) => {
  await expect(run(a, b)).resolves.toMatchObject({ status: 'ok', best: { supplier: winner } });
});

test('both fail returns an error', async () => {
  await expect(run(fail, fail)).rejects.toMatchObject({ cause: { type: 'AllSuppliersFailed' } });
});

test('both empty returns no hotels', async () => {
  await expect(run(empty, empty)).resolves.toEqual({ status: 'no_hotels', failedSuppliers: [] });
});

test('slow supplier is cancelled after 5s', async () => {
  await expect(run(price(100), hang)).resolves.toMatchObject({ best: { supplier: 'A' }, failedSuppliers: ['B'] });
  expect(cancelled).toBe(1);
});

test('A fails twice, then succeeds within the retry policy', async () => {
  let attempts = 0;
  const flaky: Behaviour = async () => (++attempts < 3 ? fail() : price(80)());
  await expect(run(flaky, price(100))).resolves.toMatchObject({ best: { supplier: 'A' } });
  expect(attempts).toBe(3);
});

test('user cancellation stops the workflow and its activities', async () => {
  await withWorker(hang, hang, async (start) => {
    const handle = await start();
    while (started < 2) await new Promise((r) => setTimeout(r, 50));
    await handle.cancel();
    await expect(handle.result()).rejects.toMatchObject({ cause: expect.any(CancelledFailure) });
  });
  expect(cancelled).toBe(2);
});
