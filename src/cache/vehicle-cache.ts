import type { Context } from "hono";
import { normalizeVin } from "../lib/vin";

function listCacheKey(origin: string): Request {
  return new Request(`${origin}/vehicle`, { method: "GET" });
}

function itemCacheKey(origin: string, vin: string): Request {
  return new Request(`${origin}/vehicle/${encodeURIComponent(normalizeVin(vin))}`, {
    method: "GET",
  });
}

function cacheTtlSeconds(c: Context<{ Bindings: Cloudflare.Env }>): number {
  const parsed = Number.parseInt(c.env.CACHE_TTL_SECONDS, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export async function readCachedGetResponse(
  c: Context<{ Bindings: Cloudflare.Env }>,
  pathname: string,
): Promise<Response | null> {
  const origin = new URL(c.req.url).origin;
  const key = new Request(`${origin}${pathname}`, { method: "GET" });
  const hit = await caches.default.match(key);
  if (!hit) {
    return null;
  }

  const response = new Response(hit.body, hit);
  response.headers.set("X-Cache", "HIT");
  return response;
}

export function storeCachedGetResponse(
  c: Context<{ Bindings: Cloudflare.Env }>,
  pathname: string,
  response: Response,
): Response {
  const origin = new URL(c.req.url).origin;
  const key = new Request(`${origin}${pathname}`, { method: "GET" });
  const ttl = cacheTtlSeconds(c);

  response.headers.set("Cache-Control", `public, max-age=${ttl}`);
  response.headers.set("X-Cache", "MISS");
  c.executionCtx.waitUntil(caches.default.put(key, response.clone()));
  return response;
}

export async function invalidateVehicleCaches(
  c: Context<{ Bindings: Cloudflare.Env }>,
  vin?: string,
): Promise<void> {
  const origin = new URL(c.req.url).origin;
  await caches.default.delete(listCacheKey(origin));
  if (vin !== undefined) {
    await caches.default.delete(itemCacheKey(origin, vin));
  }
}

export function vehicleItemPath(vin: string): string {
  return `/vehicle/${encodeURIComponent(normalizeVin(vin))}`;
}
