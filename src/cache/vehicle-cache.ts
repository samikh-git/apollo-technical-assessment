import type { Context, MiddlewareHandler } from "hono";
import { normalizeVin } from "../lib/vin";

type AppContext = Context<{ Bindings: Cloudflare.Env }>;

const LIST_PATH = "/vehicle";
const CLIENT_CACHE_CONTROL = "no-store";

function itemPath(vin: string): string {
  return `/vehicle/${encodeURIComponent(normalizeVin(vin))}`;
}

function cacheKey(c: AppContext, pathname: string): Request {
  return new Request(`${new URL(c.req.url).origin}${pathname}`, { method: "GET" });
}

function cacheTtlSeconds(c: AppContext): number {
  const parsed = Number.parseInt(c.env.CACHE_TTL_SECONDS, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

/**
 * Read-through cache for GET /vehicle and GET /vehicle/:vin, backed by the Workers Cache API.
 * Hits are served before the route handler runs; only 200 responses are stored, so 404s
 * are never cached. Responses carry `X-Cache: HIT` or `MISS`.
 *
 * The TTL lives only on the copy stored in the Worker cache (the Cache API needs a max-age to
 * keep an entry). Clients always get `Cache-Control: no-store`, so browsers and intermediaries
 * never hold a copy that a write could not invalidate.
 */
export const vehicleGetCache: MiddlewareHandler<{ Bindings: Cloudflare.Env }> = async (c, next) => {
  if (c.req.method !== "GET") {
    return next();
  }

  const vin = c.req.param("vin");
  const key = cacheKey(c, vin === undefined ? LIST_PATH : itemPath(vin));

  const hit = await caches.default.match(key);
  if (hit) {
    const response = new Response(hit.body, hit);
    response.headers.set("Cache-Control", CLIENT_CACHE_CONTROL);
    response.headers.set("X-Cache", "HIT");
    return response;
  }

  await next();

  if (c.res.status === 200) {
    const stored = new Response(c.res.clone().body, c.res);
    stored.headers.set("Cache-Control", `max-age=${cacheTtlSeconds(c)}`);
    c.executionCtx.waitUntil(caches.default.put(key, stored));

    c.res.headers.set("Cache-Control", CLIENT_CACHE_CONTROL);
    c.res.headers.set("X-Cache", "MISS");
  }
};

/** Drop the cached list and, when given, the cached item for `vin`. Call after every write. */
export async function invalidateVehicleCaches(c: AppContext, vin?: string): Promise<void> {
  await caches.default.delete(cacheKey(c, LIST_PATH));
  if (vin !== undefined) {
    await caches.default.delete(cacheKey(c, itemPath(vin)));
  }
}
