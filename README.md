# Apollo Vehicle API

A small CRUD web service for vehicle records, built for the Apollo engineering exercise.

- **Runtime:** [Hono](https://hono.dev) on Cloudflare Workers (runs locally with `wrangler dev`, no Cloudflare account needed)
- **Database:** Cloudflare D1 (SQLite); locally it is a SQLite file under `.wrangler/`
- **Validation and API docs:** Zod schemas via `@hono/zod-openapi`, which also generate the OpenAPI 3.1 spec
- **Tests:** Vitest with `@cloudflare/vitest-pool-workers`, which runs the tests inside the real Workers runtime against a real D1 instance

## Prerequisites

- Node.js 22.12 or later (`brew install node`)
- pnpm 11 (`brew install pnpm`, or `corepack enable`)

## Getting started

```bash
pnpm install
pnpm run db:migrate:local   # create the vehicles table in the local D1 database
pnpm run dev                # serve on http://localhost:8787
```

Then open http://localhost:8787/docs for Swagger UI, or use curl:

```bash
curl -i -X POST http://localhost:8787/vehicle \
  -H 'Content-Type: application/json' \
  -d '{
    "vin": "1HGBH41JXMN109186",
    "manufacturerName": "Honda",
    "description": "Reliable commuter sedan",
    "horsePower": 158,
    "modelName": "Civic",
    "modelYear": 2021,
    "purchasePrice": 24999.99,
    "fuelType": "gasoline"
  }'

curl -i http://localhost:8787/vehicle
curl -i http://localhost:8787/vehicle/1hgbh41jxmn109186   # VIN lookup is case-insensitive
curl -i -X DELETE http://localhost:8787/vehicle/1HGBH41JXMN109186
```

## Commands

| Command                               | What it does                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm test`                           | Run the test suite (unit and HTTP-level component tests)                            |
| `pnpm run typecheck`                  | Regenerate binding types and run `tsc --noEmit`                                     |
| `pnpm run fmt` / `pnpm run fmt:check` | Format, or check formatting, with oxfmt                                             |
| `pnpm run dev`                        | Local server via `wrangler dev`                                                     |
| `pnpm run db:migrate:local`           | Apply migrations in `migrations/` to the local D1 database                          |
| `pnpm run openapi`                    | Regenerate the committed spec at `openapi/openapi.json`                             |
| `pnpm run deploy`                     | Check, migrate and deploy to Cloudflare (see [Deploying](#deploying-to-cloudflare)) |
| `pnpm run db:migrate:remote`          | Apply migrations to the remote (Cloudflare) D1 database                             |
| `pnpm run deploy:worker`              | Deploy the Worker only, skipping checks and migrations                              |

## Deploying to Cloudflare

Deploying is optional; everything above runs locally. To deploy:

```bash
pnpm exec wrangler login   # once; opens a browser
pnpm run deploy
```

[`scripts/deploy.sh`](scripts/deploy.sh) does the following, stopping at the first failure:

1. Checks that you are authenticated with Cloudflare.
2. Runs `fmt:check`, `typecheck` and the tests. Set `SKIP_CHECKS=1` to skip them.
3. Finds the D1 database `apollo-vehicles`, creating it on the first deploy, and writes its ID into `wrangler.jsonc`. The committed ID is a placeholder, so commit the updated file after the first deploy. A D1 database ID is not a secret.
4. Applies any pending migrations to the remote database. Wrangler asks for confirmation when run interactively.
5. Runs `wrangler deploy --minify` and prints the Worker's URL.

For CI, set `CLOUDFLARE_API_TOKEN` to a token with the Workers Scripts and D1 edit permissions instead of logging in. If your login can access several Cloudflare accounts, set `CLOUDFLARE_ACCOUNT_ID` as well.

Note: the Workers Cache API has no effect on `*.workers.dev` URLs, so responses there always show `X-Cache: MISS`. Caching only takes effect once the Worker is served from a custom domain.

## API

| Method   | Path             | Success                                                                             | Errors              |
| -------- | ---------------- | ----------------------------------------------------------------------------------- | ------------------- |
| `GET`    | `/vehicle`       | `200` array of vehicles                                                             |                     |
| `POST`   | `/vehicle`       | `201` the created vehicle, including `id`, with a `Location: /vehicle/{vin}` header | `400`, `422`        |
| `GET`    | `/vehicle/{vin}` | `200` the vehicle                                                                   | `404`               |
| `PUT`    | `/vehicle/{vin}` | `200` the updated vehicle                                                           | `400`, `404`, `422` |
| `DELETE` | `/vehicle/{vin}` | `204` no body                                                                       | `404`               |

The full contract is in the OpenAPI spec: `GET /doc` (or `/openapi.json`) on a running server, Swagger UI at `GET /docs`, and a committed copy at [`openapi/openapi.json`](openapi/openapi.json).

### Vehicle representation

```json
{
  "id": 1,
  "vin": "1HGBH41JXMN109186",
  "manufacturerName": "Honda",
  "description": "Reliable commuter sedan",
  "horsePower": 158,
  "modelName": "Civic",
  "modelYear": 2021,
  "purchasePrice": 24999.99,
  "fuelType": "gasoline"
}
```

Request bodies for `POST` and `PUT` are the same object without `id`. All fields are required and non-null:

| Field                                                      | Type    | Rule                                                                             |
| ---------------------------------------------------------- | ------- | -------------------------------------------------------------------------------- |
| `vin`                                                      | string  | 17 characters, digits and letters except I, O and Q (any case); stored uppercase |
| `manufacturerName`, `description`, `modelName`, `fuelType` | string  | non-empty after trimming                                                         |
| `horsePower`                                               | integer | greater than 0                                                                   |
| `modelYear`                                                | integer | 1886 or later                                                                    |
| `purchasePrice`                                            | number  | 0 to 999,999,999.99, at most 2 decimal places                                    |

Unknown fields are ignored rather than rejected. This lets a client `GET` a vehicle, change a field and `PUT` the whole object back, including its `id`, without stripping fields first. The response always shows exactly what was stored.

### Errors

Every error response has a JSON body.

**`400 Bad Request`**: the request entity is not a JSON representation of a vehicle at all. The `error` message says which case it is:

| Cause                                                               | `error`                                                     |
| ------------------------------------------------------------------- | ----------------------------------------------------------- |
| Body is not valid JSON (including an empty body)                    | `Invalid JSON body`                                         |
| Body is valid JSON but not an object (`[]`, `null`, `"text"`, `42`) | `Request body must be a JSON object representing a vehicle` |
| `Content-Type` is not `application/json`                            | `Content-Type must be application/json`                     |

```json
{ "error": "Invalid JSON body" }
```

**`422 Unprocessable Entity`**: the body is a JSON object but not a valid vehicle (missing, null or wrongly typed fields, a malformed VIN, values out of range, a duplicate VIN, or a `PUT` body VIN that differs from the path VIN). This is Zod's flattened error format:

```json
{
  "errors": {
    "formErrors": [],
    "fieldErrors": { "horsePower": ["Number must be greater than 0"] }
  }
}
```

**`404 Not Found`**: no vehicle has that VIN. Lookups by a malformed VIN (for example `GET /vehicle/ABC`) also return `404`, since no such vehicle can exist. Unknown routes return `{ "error": "Not found" }`.

```json
{ "error": "Vehicle not found" }
```

## Design decisions

- **VIN uniqueness is case-insensitive in two places.** The API trims and uppercases every VIN before it reaches the database, and the column is also declared `COLLATE NOCASE UNIQUE`, so the constraint holds even for rows written outside the API.
- **`id` vs `vin`.** The table has a surrogate integer `id` (the "unique identifier" the brief asks the system to assign), while the URL uses the VIN, since that is the natural key callers know.
- **`PUT` cannot change a VIN.** The body VIN must match the path VIN (case-insensitively), otherwise the response is `422`. Changing a VIN means deleting and recreating the record.
- **Where the 400/422 line is.** The brief asks for `400` when the body "cannot be parsed as a JSON representation of a Vehicle" and `422` when it can but is invalid. A vehicle is represented as a JSON object, so `400` covers anything that is not a JSON object (unparseable JSON, `[]`, `null`, scalars, or a non-JSON `Content-Type`). Once the body is an object, every problem with its contents is a `422` with per-field errors. This check is a middleware in `src/routes/vehicle.ts` that runs before Zod validation.
- **`purchasePrice` is money, so it is stored as integer cents** (`purchase_price_cents INTEGER`). The API still accepts and returns a JSON number in dollars (`24999.99`), but rejects more than 2 decimal places with a `422` instead of silently rounding. The cap of 999,999,999.99 keeps the cents value far inside JavaScript's safe-integer range. Supporting currencies with other minor units would need a currency column and a per-currency scale.
- **VIN format follows the post-1981 standard (ISO 3779):** 17 characters, with I, O and Q excluded because they look like 1 and 0. The check digit (position 9) is not verified, because it is only mandatory for North American vehicles and would reject valid VINs from elsewhere. Pre-1981 vehicles, which have shorter VINs, are not supported; relax `VIN_PATTERN` in `src/schemas/vehicle.ts` if that changes.
- **Caching.** `GET /vehicle` and `GET /vehicle/{vin}` are cached with the Workers Cache API for `CACHE_TTL_SECONDS` (default 60; set in `wrangler.jsonc`). Responses carry `X-Cache: MISS` or `HIT`. Every successful write deletes the list key and the affected item key. `404`s are never cached. The cache is a middleware (`vehicleGetCache`), so route handlers stay unaware of it. Trade-off: in a multi-region deployment, Cache API deletes only apply to the data center that handled the write, so other regions can serve stale data for up to the TTL. Set the TTL low, or remove the cache, if that matters.

## Project layout

```
migrations/              SQL migrations for D1 (applied by wrangler and by the tests)
src/
  index.ts               Worker entry point
  app.ts                 App factory: error handling, routes, OpenAPI and Swagger UI
  routes/vehicle.ts      HTTP handlers for /vehicle
  schemas/vehicle.ts     Zod schemas and OpenAPI route definitions (the API contract)
  db/vehicles.ts         D1 queries
  lib/vehicle-mapper.ts  Converts between DB rows (snake_case) and API objects (camelCase)
  lib/vin.ts             VIN normalization
  cache/vehicle-cache.ts GET caching middleware and write invalidation (Cache API)
tests/                   Vitest suites, mirroring src/
scripts/generate-openapi.ts  Writes openapi/openapi.json
```

## Extending the service

To add a field to Vehicle:

1. Add a new migration in `migrations/` (for example `0003_add_color.sql` with `ALTER TABLE vehicles ADD COLUMN ...`). Never edit an applied migration; `0002_purchase_price_cents.sql` shows how to change a column type by rebuilding the table.
2. Add the field to `VehicleInputSchema` in `src/schemas/vehicle.ts`.
3. Map it in `src/lib/vehicle-mapper.ts` and add it to the `INSERT` and `UPDATE` in `src/db/vehicles.ts`.
4. Update `tests/helpers/vehicles.ts` and add validation tests in `tests/schemas/vehicle.test.ts`.
5. Run `pnpm run openapi`, `pnpm test` and `pnpm run typecheck`.

To add a route, define it in `src/schemas/vehicle.ts` with `createRoute`-compatible options, so that it shows up in the spec, and register a handler in `src/routes/vehicle.ts`. If it writes data, call `invalidateVehicleCaches`.
