import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { BASE_URL, jsonRequest, postVehicle, putVehicle } from "../helpers/http";
import { SAMPLE_VIN, sampleVehicleInput, type VehiclePayload } from "../helpers/vehicles";

describe("vehicle GET caching", { sequential: true }, () => {
  const app = createApp();

  async function cacheStatus(path: string): Promise<string | null> {
    const res = await jsonRequest(app, path, {}, env);
    return res.headers.get("X-Cache");
  }

  it("returns X-Cache MISS then HIT for GET /vehicle", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    expect(await cacheStatus("/vehicle")).toBe("MISS");
    expect(await cacheStatus("/vehicle")).toBe("HIT");
  });

  it("returns X-Cache MISS then HIT for GET /vehicle/:vin", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const path = `/vehicle/${SAMPLE_VIN}`;
    expect(await cacheStatus(path)).toBe("MISS");
    expect(await cacheStatus(path)).toBe("HIT");
  });

  it("invalidates list cache after POST", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    expect(await cacheStatus("/vehicle")).toBe("MISS");
    expect(await cacheStatus("/vehicle")).toBe("HIT");

    await postVehicle(
      app,
      env,
      sampleVehicleInput({
        vin: "2C3CDXHG9EH248281",
        manufacturerName: "Dodge",
        modelName: "Charger",
      }),
    );

    expect(await cacheStatus("/vehicle")).toBe("MISS");
    const listRes = await jsonRequest(app, "/vehicle", {}, env);
    const vehicles = (await listRes.json()) as VehiclePayload[];
    expect(vehicles).toHaveLength(2);
  });

  it("invalidates list and item cache after PUT", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    await cacheStatus("/vehicle");
    await cacheStatus(`/vehicle/${SAMPLE_VIN}`);

    await putVehicle(
      app,
      env,
      SAMPLE_VIN,
      sampleVehicleInput({ description: "Cached invalidation check" }),
    );

    expect(await cacheStatus("/vehicle")).toBe("MISS");
    expect(await cacheStatus(`/vehicle/${SAMPLE_VIN}`)).toBe("MISS");
  });

  it("invalidates list and item cache after DELETE", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    await cacheStatus("/vehicle");
    await cacheStatus(`/vehicle/${SAMPLE_VIN}`);

    await jsonRequest(app, `/vehicle/${SAMPLE_VIN}`, { method: "DELETE" }, env);

    expect(await cacheStatus("/vehicle")).toBe("MISS");
    const itemRes = await jsonRequest(app, `/vehicle/${SAMPLE_VIN}`, {}, env);
    expect(itemRes.status).toBe(404);
    expect(itemRes.headers.get("X-Cache")).not.toBe("HIT");
  });

  it("does not cache 404 responses for missing vehicles", async () => {
    const path = "/vehicle/ZZZZZZZZZZZZZZZZZ";
    const first = await jsonRequest(app, path, {}, env);
    const second = await jsonRequest(app, path, {}, env);

    expect(first.status).toBe(404);
    expect(second.status).toBe(404);
    expect(first.headers.get("X-Cache")).not.toBe("HIT");
    expect(second.headers.get("X-Cache")).not.toBe("HIT");
  });

  it("tells clients not to cache, on both MISS and HIT", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const miss = await jsonRequest(app, "/vehicle", {}, env);
    const hit = await jsonRequest(app, "/vehicle", {}, env);

    expect(miss.headers.get("X-Cache")).toBe("MISS");
    expect(hit.headers.get("X-Cache")).toBe("HIT");
    expect(miss.headers.get("Cache-Control")).toBe("no-store");
    expect(hit.headers.get("Cache-Control")).toBe("no-store");
  });

  it("uses cache keys aligned with the request origin", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    await jsonRequest(app, "/vehicle", {}, env);

    const cached = await caches.default.match(`${BASE_URL}/vehicle`);
    expect(cached).not.toBeNull();
  });
});
