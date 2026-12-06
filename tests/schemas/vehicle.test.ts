import { describe, expect, it } from "vitest";
import { VehicleInputSchema, VehicleSchema, VinParamSchema } from "../../src/schemas/vehicle";
import { sampleVehicleInput } from "../helpers/vehicles";

describe("VehicleInputSchema", () => {
  it("accepts a valid vehicle payload", () => {
    const result = VehicleInputSchema.safeParse(sampleVehicleInput());
    expect(result.success).toBe(true);
  });

  it("rejects null field values", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      manufacturerName: null,
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing required fields", () => {
    const { vin: _vin, ...rest } = sampleVehicleInput();
    const result = VehicleInputSchema.safeParse(rest);
    expect(result.success).toBe(false);
  });

  it("rejects wrong types", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      horsePower: "158",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer horse power", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      horsePower: 158.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-positive horse power", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      horsePower: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid model year", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      modelYear: -1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid purchase price", () => {
    const negative = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      purchasePrice: -1,
    });
    expect(negative.success).toBe(false);

    const nan = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      purchasePrice: Number.NaN,
    });
    expect(nan.success).toBe(false);
  });

  it("rejects empty strings for text fields", () => {
    const result = VehicleInputSchema.safeParse({
      ...sampleVehicleInput(),
      fuelType: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("VehicleSchema", () => {
  it("accepts a response object with id", () => {
    const result = VehicleSchema.safeParse({
      id: 1,
      ...sampleVehicleInput(),
    });
    expect(result.success).toBe(true);
  });

  it("rejects payloads without id", () => {
    const result = VehicleSchema.safeParse(sampleVehicleInput());
    expect(result.success).toBe(false);
  });
});

describe("VinParamSchema", () => {
  it("accepts a path vin parameter", () => {
    const result = VinParamSchema.safeParse({ vin: "1HGBH41JXMN109186" });
    expect(result.success).toBe(true);
  });

  it("rejects an empty vin", () => {
    const result = VinParamSchema.safeParse({ vin: "" });
    expect(result.success).toBe(false);
  });
});
