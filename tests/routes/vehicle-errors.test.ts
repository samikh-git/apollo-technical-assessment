import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { jsonRequest, postVehicle, putVehicle } from "../helpers/http";
import { SAMPLE_VIN, sampleVehicleInput } from "../helpers/vehicles";

describe("vehicle route errors", () => {
  const app = createApp();

  it("returns 400 for malformed JSON bodies", async () => {
    const res = await postVehicle(app, env, "{ not valid json");
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBeTypeOf("string");
    expect(body.error.length).toBeGreaterThan(0);
  });

  it("returns 422 for validation failures on POST", async () => {
    const res = await postVehicle(app, env, {
      ...sampleVehicleInput(),
      horsePower: -5,
    });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: unknown };
    expect(body.errors).toBeDefined();
  });

  it("returns 404 for unknown vins", async () => {
    const missing = "ZZZZZZZZZZZZZZZZZ";

    const getRes = await jsonRequest(app, `/vehicle/${missing}`, {}, env);
    expect(getRes.status).toBe(404);

    const putRes = await putVehicle(app, env, missing, sampleVehicleInput({ vin: missing }));
    expect(putRes.status).toBe(404);

    const deleteRes = await jsonRequest(app, `/vehicle/${missing}`, { method: "DELETE" }, env);
    expect(deleteRes.status).toBe(404);
  });

  it("resolves vehicles case-insensitively in the path", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const res = await jsonRequest(app, `/vehicle/${SAMPLE_VIN.toLowerCase()}`, {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { vin: string };
    expect(body.vin).toBe(SAMPLE_VIN);
  });

  it("returns 422 when POST duplicates an existing vin", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    const res = await postVehicle(app, env, sampleVehicleInput({ vin: SAMPLE_VIN.toLowerCase() }));
    expect(res.status).toBe(422);
  });

  it("returns 422 when PUT body vin does not match path vin", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const res = await putVehicle(
      app,
      env,
      SAMPLE_VIN,
      sampleVehicleInput({ vin: "2C3CDXHG9EH248281" }),
    );
    expect(res.status).toBe(422);
  });
});
