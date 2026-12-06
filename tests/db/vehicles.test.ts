import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { deleteByVin, getByVin, insert, list, updateByVin } from "../../src/db/vehicles";
import { SAMPLE_VIN, SAMPLE_VIN_LOWER, sampleVehicleInput } from "../helpers/vehicles";

describe("vehicles repository", () => {
  it("stores purchase price as exact integer cents", async () => {
    const created = await insert(env.DB, sampleVehicleInput({ purchasePrice: 24999.99 }));
    expect(created.purchasePrice).toBe(24999.99);

    const row = await env.DB.prepare("SELECT purchase_price_cents FROM vehicles WHERE id = ?")
      .bind(created.id)
      .first<{ purchase_price_cents: number }>();
    expect(row?.purchase_price_cents).toBe(2499999);
  });

  it("inserts and lists vehicles", async () => {
    const created = await insert(env.DB, sampleVehicleInput());
    expect(created.id).toBeTypeOf("number");
    expect(created.vin).toBe(SAMPLE_VIN);

    const all = await list(env.DB);
    expect(all).toHaveLength(1);
    expect(all[0]?.id).toBe(created.id);
  });

  it("gets a vehicle by vin case-insensitively", async () => {
    await insert(env.DB, sampleVehicleInput());
    const found = await getByVin(env.DB, SAMPLE_VIN_LOWER);
    expect(found).not.toBeNull();
    expect(found?.vin).toBe(SAMPLE_VIN);
  });

  it("updates a vehicle by vin", async () => {
    await insert(env.DB, sampleVehicleInput());
    const updated = await updateByVin(env.DB, SAMPLE_VIN_LOWER, {
      ...sampleVehicleInput(),
      description: "Updated description",
      horsePower: 200,
    });
    expect(updated).not.toBeNull();
    expect(updated?.description).toBe("Updated description");
    expect(updated?.horsePower).toBe(200);
  });

  it("deletes a vehicle by vin", async () => {
    await insert(env.DB, sampleVehicleInput());
    const deleted = await deleteByVin(env.DB, SAMPLE_VIN_LOWER);
    expect(deleted).toBe(true);
    expect(await getByVin(env.DB, SAMPLE_VIN)).toBeNull();
  });

  it("returns null or false when the vin does not exist", async () => {
    expect(await getByVin(env.DB, "ZZZZZZZZZZZZZZZZZ")).toBeNull();
    expect(await updateByVin(env.DB, "ZZZZZZZZZZZZZZZZZ", sampleVehicleInput())).toBeNull();
    expect(await deleteByVin(env.DB, "ZZZZZZZZZZZZZZZZZ")).toBe(false);
  });

  it("rejects duplicate vins case-insensitively", async () => {
    await insert(env.DB, sampleVehicleInput());
    await expect(insert(env.DB, sampleVehicleInput({ vin: SAMPLE_VIN_LOWER }))).rejects.toThrow();
  });
});
