# Hotel rate comparator

React UI → Express `/api/search-hotels` → Temporal workflow → two mock suppliers, called in parallel.

## Setup
Needs Node 20+ and the [Temporal CLI](https://docs.temporal.io/cli).

    npm install

Run each in its own terminal:

    temporal server start-dev
    npm run worker
    npm run api      # API and mock suppliers, :4000
    npm run web      # UI, http://localhost:5173

Tests: `npm test` (the first run downloads Temporal's test server). Types: `npm run typecheck`.

## Simulating supplier behaviour
Set `SUPPLIER_A_MODE` / `SUPPLIER_B_MODE` when starting the API: `ok`, `slow` (3s), `timeout`, `empty`, `error`, `flaky`, `random`.

    SUPPLIER_A_MODE=timeout npm run api

(macOS/Linux syntax.)

## Design decisions
- Each supplier gets 5s in total, retries included (max 3 attempts). Then its activity is cancelled.
- Ties go to Supplier A.
- "Cancel search" aborts the request; the API then cancels the workflow.
- If one supplier fails and the other is empty, the result is "No hotels found" with a warning.

## Scenario coverage
`test/workflow.test.ts` covers every basic and advanced scenario. `test/unit.test.ts` covers price selection and the supplier activity.

## Assumptions and limitations
- City and dates are validated and forwarded, but the mocks return fixed data.
- One currency; price is compared as given.
- No authentication, rate limiting, caching or persistence.
- No automated tests for the React UI or the HTTP endpoint.
- Local Temporal only.
- `flaky` fails two of every three calls, counted across all searches.
