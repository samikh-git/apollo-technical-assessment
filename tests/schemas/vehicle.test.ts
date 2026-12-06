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

  it("accepts prices with up to 2 decimal places", () => {
    for (const purchasePrice of [0, 1, 24999.9, 24999.99, 999_999_999.99]) {
      const result = VehicleInputSchema.safeParse({ ...sampleVehicleInput(), purchasePrice });
      expect(result.success, String(purchasePrice)).toBe(true);
    }
  });

  it("rejects prices with more than 2 decimal places or above the cap", () => {
    for (const purchasePrice of [0.001, 24999.999, 0.1234567890123456789, 1_000_000_000]) {
      const result = VehicleInputSchema.safeParse({ ...sampleVehicleInput(), purchasePrice });
      expect(result.success, String(purchasePrice)).toBe(false);
    }
  });

  it("accepts a 17-character VIN in any case", () => {
    const result = VehicleInputSchema.safeParse(sampleVehicleInput({ vin: "1hgbh41jxmn109186" }));
    expect(result.success).toBe(true);
  });

  it("rejects malformed VINs", () => {
    const invalid = [
      "ABC", // too short
      "1HGBH41JXMN1091867", // 18 characters
      "1HGBH41JXMN10918I", // contains I
      "1HGBH41JXMN10918O", // contains O
      "1HGBH41JXMN10918Q", // contains Q
      "1HGBH41JXMN10918-", // punctuation
    ];
    for (const vin of invalid) {
      const result = VehicleInputSchema.safeParse(sampleVehicleInput({ vin }));
      expect(result.success, vin).toBe(false);
    }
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
