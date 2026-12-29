import { MockActivityEnvironment } from '@temporalio/testing';
import { fetchHotels } from '../src/activities';
import { pickCheapest } from '../src/select';

const h = (price: number) => [{ hotelId: 'x', name: 'X', price }];
const query = { city: 'Pune', checkIn: '2027-01-10', checkOut: '2027-01-12' };

test.each([
  ['A cheaper', 90, 100, 'A'],
  ['B cheaper', 100, 90, 'B'],
  ['tie goes to A', 100, 100, 'A'],
])('%s', (_n, a, b, winner) => {
  expect(pickCheapest([{ supplier: 'A', hotels: h(a) }, { supplier: 'B', hotels: h(b) }])?.supplier).toBe(winner);
});

test('activity returns hotels, and throws on a server error', async () => {
  const spy = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(new Response(JSON.stringify(h(5))))
    .mockResolvedValueOnce(new Response('', { status: 500 }));
  const env = new MockActivityEnvironment();
  await expect(env.run(fetchHotels, 'A', query)).resolves.toEqual(h(5));
  await expect(env.run(fetchHotels, 'A', query)).rejects.toThrow('500');
  spy.mockRestore();
});
