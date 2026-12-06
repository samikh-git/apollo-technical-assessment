import type { Context, MiddlewareHandler } from "hono";
import { normalizeVin } from "../lib/vin";

type AppContext = Context<{ Bindings: Cloudflare.Env }>;

const LIST_PATH = "/vehicle";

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
    response.headers.set("X-Cache", "HIT");
    return response;
  }

  await next();

  if (c.res.status === 200) {
    c.res.headers.set("Cache-Control", `public, max-age=${cacheTtlSeconds(c)}`);
    c.res.headers.set("X-Cache", "MISS");
    c.executionCtx.waitUntil(caches.default.put(key, c.res.clone()));
  }
};

/** Drop the cached list and, when given, the cached item for `vin`. Call after every write. */
export async function invalidateVehicleCaches(c: AppContext, vin?: string): Promise<void> {
  await caches.default.delete(cacheKey(c, LIST_PATH));
  if (vin !== undefined) {
    await caches.default.delete(cacheKey(c, itemPath(vin)));
  }
}
