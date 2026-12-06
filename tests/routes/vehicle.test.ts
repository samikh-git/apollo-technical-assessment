import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { jsonRequest, postVehicle, putVehicle } from "../helpers/http";
import {
  SAMPLE_VIN,
  SAMPLE_VIN_LOWER,
  sampleVehicleInput,
  type VehiclePayload,
} from "../helpers/vehicles";

describe("vehicle routes", () => {
  const app = createApp();

  it("POST then GET by vin (including different case)", async () => {
    const createRes = await postVehicle(app, env, sampleVehicleInput());
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as VehiclePayload;
    expect(created.id).toBeTypeOf("number");
    expect(created.vin).toBe(SAMPLE_VIN);
    expect(createRes.headers.get("Location")).toBe(`/vehicle/${SAMPLE_VIN}`);

    const getRes = await jsonRequest(app, `/vehicle/${SAMPLE_VIN_LOWER}`, {}, env);
    expect(getRes.status).toBe(200);
    const fetched = (await getRes.json()) as VehiclePayload;
    expect(fetched.id).toBe(created.id);
    expect(fetched.manufacturerName).toBe("Honda");
  });

  it("PUT updates fields and GET reflects changes", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const putRes = await putVehicle(
      app,
      env,
      SAMPLE_VIN,
      sampleVehicleInput({
        description: "Sport trim",
        horsePower: 180,
        purchasePrice: 26500,
      }),
    );
    expect(putRes.status).toBe(200);
    const updated = (await putRes.json()) as VehiclePayload;
    expect(updated.description).toBe("Sport trim");
    expect(updated.horsePower).toBe(180);

    const getRes = await jsonRequest(app, `/vehicle/${SAMPLE_VIN}`, {}, env);
    const fetched = (await getRes.json()) as VehiclePayload;
    expect(fetched).toEqual(updated);
  });

  it("DELETE returns 204 and subsequent GET is 404", async () => {
    await postVehicle(app, env, sampleVehicleInput());

    const deleteRes = await jsonRequest(app, `/vehicle/${SAMPLE_VIN}`, { method: "DELETE" }, env);
    expect(deleteRes.status).toBe(204);
    expect(await deleteRes.text()).toBe("");

    const getRes = await jsonRequest(app, `/vehicle/${SAMPLE_VIN}`, {}, env);
    expect(getRes.status).toBe(404);
  });

  it("GET /vehicle lists all records after multiple POSTs", async () => {
    await postVehicle(app, env, sampleVehicleInput());
    await postVehicle(
      app,
      env,
      sampleVehicleInput({
        vin: "2C3CDXHG9EH248281",
        modelName: "Charger",
        manufacturerName: "Dodge",
      }),
    );

    const listRes = await jsonRequest(app, "/vehicle", {}, env);
    expect(listRes.status).toBe(200);
    const vehicles = (await listRes.json()) as VehiclePayload[];
    expect(vehicles).toHaveLength(2);
    expect(vehicles.map((v) => v.vin).sort()).toEqual(["1HGBH41JXMN109186", "2C3CDXHG9EH248281"]);
  });
});
