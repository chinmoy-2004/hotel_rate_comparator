# Staywise — Hotel Rate Comparator

A TypeScript React app and Express API that compare hotel prices from two mock suppliers. A Temporal workflow requests both suppliers concurrently, retries transient failures, gives each supplier five seconds to respond, and returns the cheapest available rate.

## Requirements

- Node.js 20+
- npm
- Temporal CLI, which provides the local Temporal development server

## Run locally

1. Install the project dependencies from the repository root:

```bash
npm install
```

2. Install the [Temporal CLI](https://docs.temporal.io/cli/setup-cli). On Windows, download and extract the Windows CLI archive. In PowerShell, change to the extracted folder containing `temporal.exe` and start the local Temporal server:

```bash
.\temporal.exe server start-dev
```

Keep this terminal open while using the app.

3. Open a second terminal, change to the repository root, and start the API and frontend:

```bash
npm run dev
```

4. Open a third terminal in the repository root and start the Temporal worker:

```bash
npm run worker
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server proxies API requests to the Express server at `http://localhost:3001`. Keep all three terminals running while using the app.

The worker and API expect Temporal at `127.0.0.1:7233`. Override `TEMPORAL_ADDRESS`, `TEMPORAL_NAMESPACE`, `TEMPORAL_TASK_QUEUE`, or the API `PORT` with environment variables as needed. Set `SUPPLIER_BASE_URL` if the mock supplier endpoints are hosted separately.

## Scripts

- `npm run dev` — start the API and frontend.
- `npm run worker` — start the Temporal worker.
- `npm run build` — type-check and build the API and frontend.
- `npm test` — run unit and Temporal workflow tests.

## API

`POST /api/search-hotels`

```json
{
  "city": "Toronto",
  "checkIn": "2026-12-10",
  "checkOut": "2026-12-12"
}
```

Returns the lowest-priced hotel as `{ "hotelId", "name", "price", "supplier" }`. Invalid searches return `400`; no rates return `404`; supplier failures return `502`.

Mock supplier endpoints are `GET /supplierA/hotels` and `GET /supplierB/hotels`. They accept `city`, `checkIn`, `checkOut`, and `searchId` query parameters. For local scenario testing, `mode` can be `normal`, `fail`, `empty`, `slow`, or `fail-twice`. The search API also accepts an optional `modes` object, for example:

```json
{
  "city": "Toronto",
  "checkIn": "2026-12-10",
  "checkOut": "2026-12-12",
  "modes": { "Supplier A": "fail-twice", "Supplier B": "normal" }
}
```

## Tests

The API tests cover cheapest-rate selection, deterministic ties, empty results, and Temporal workflows. Workflow tests use Temporal's in-process test environment and mock the supplier activity so they do not depend on external APIs.

## Assumptions and limitations

- Supplier responses are mock data and prices are sample nightly rates in USD.
- A supplier request is aborted after five seconds. Transient errors are retried up to three total attempts with backoff; supplier timeouts are not retried.
- The API cancels its workflow when the HTTP client disconnects before the response completes.
- The Temporal development server is started separately; no production deployment or authentication is configured.
