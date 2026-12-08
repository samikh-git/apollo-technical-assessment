# Apollo Vehicle API — agent notes

Hono on Cloudflare Workers, D1, `@hono/zod-openapi`, Workers Cache API, Vitest. **Package manager: pnpm.**

## Hono CLI

Run `npx hono --help` first, and use the CLI instead of a dev server.

Examples:

```bash
pnpm exec hono routes
pnpm exec hono request GET /vehicle
pnpm exec hono request GET /doc
```

## Commands

```bash
pnpm install
pnpm run cf-typegen    # Cloudflare binding types
pnpm run typecheck
pnpm run db:migrate:local
pnpm test
pnpm run fmt           # format with oxfmt
pnpm run fmt:check     # CI formatting check
pnpm run dev           # wrangler dev (humans; prefer Hono CLI in automation)
pnpm run openapi       # regenerate openapi/openapi.json
```

## Caching

GET `/vehicle` and GET `/vehicle/:vin` use `caches.default`. Successful responses include `X-Cache: MISS` or `HIT`. POST/PUT/DELETE invalidate list and affected item keys. `404` responses are not cached. The TTL (`CACHE_TTL_SECONDS`) applies only to the Worker's stored copy; clients always get `Cache-Control: no-store`.

## OpenAPI

- **Swagger UI:** `GET /docs` (loads spec from `/openapi.json`)
- Raw spec: `GET /doc`, `GET /openapi.json`
- Committed copy: `openapi/openapi.json` (run `pnpm run openapi`)

## Git

Keep secrets out of commits (`.env`, `.dev.vars`). `node_modules/` and `.wrangler/` are ignored. Commit `pnpm-lock.yaml`; do not commit `package-lock.json`.
