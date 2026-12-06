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

  it("returns 400 when the JSON body is not an object", async () => {
    for (const body of ["[]", "null", '"a string"', "42", "true"]) {
      const postRes = await postVehicle(app, env, body);
      expect(postRes.status, body).toBe(400);
      expect(await postRes.json()).toEqual({
        error: "Request body must be a JSON object representing a vehicle",
      });

      const putRes = await putVehicle(app, env, SAMPLE_VIN, body);
      expect(putRes.status, body).toBe(400);
    }
  });

  it("returns 400 for an empty body", async () => {
    const res = await postVehicle(app, env, "");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid JSON body" });
  });

  it("returns 422 with a field error for a malformed VIN", async () => {
    const res = await postVehicle(app, env, sampleVehicleInput({ vin: "ABC" }));
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: { fieldErrors: Record<string, string[]> } };
    expect(body.errors.fieldErrors.vin).toBeDefined();
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await jsonRequest(app, "/nope", {}, env);
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toMatch(/application\/json/);
    expect(await res.json()).toEqual({ error: "Not found" });
  });

  it("returns 404 (not 422) when looking up an impossible VIN", async () => {
    const res = await jsonRequest(app, "/vehicle/ABC", {}, env);
    expect(res.status).toBe(404);
  });

  it("reports unrelated internal errors as 500, even if they mention JSON", async () => {
    const errorApp = createApp();
    errorApp.get("/boom", () => {
      throw new Error("failed to serialize JSON config");
    });
    const res = await jsonRequest(errorApp, "/boom", {}, env);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal server error" });
  });

  it("returns 400 when POST or PUT Content-Type is not JSON", async () => {
    const body = JSON.stringify(sampleVehicleInput());

    for (const contentType of ["text/plain", "application/x-www-form-urlencoded"]) {
      const postRes = await jsonRequest(
        app,
        "/vehicle",
        { method: "POST", body, headers: { "Content-Type": contentType } },
        env,
      );
      expect(postRes.status).toBe(400);
      expect(await postRes.json()).toEqual({ error: "Content-Type must be application/json" });

      const putRes = await jsonRequest(
        app,
        `/vehicle/${SAMPLE_VIN}`,
        { method: "PUT", body, headers: { "Content-Type": contentType } },
        env,
      );
      expect(putRes.status).toBe(400);
    }
  });

  it("accepts JSON Content-Type with a charset parameter", async () => {
    const res = await jsonRequest(
      app,
      "/vehicle",
      {
        method: "POST",
        body: JSON.stringify(sampleVehicleInput()),
        headers: { "Content-Type": "application/json; charset=utf-8" },
      },
      env,
    );
    expect(res.status).toBe(201);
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
