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

This service is also hosted on Cloudflare at https://apollo-vehicle-api.sami-houssaini.workers.dev.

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

The cache only saves database reads inside the Worker. Clients always receive `Cache-Control: no-store`, so browsers and proxies never keep a copy, and the `CACHE_TTL_SECONDS` TTL applies only to the Worker's cached copy.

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
