import { describe, expect, it } from "vitest";
import { normalizeVin } from "../../src/lib/vin";
import { SAMPLE_VIN, SAMPLE_VIN_LOWER } from "../helpers/vehicles";

describe("normalizeVin", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizeVin(`  ${SAMPLE_VIN}  `)).toBe(SAMPLE_VIN);
  });

  it("uppercases letters for canonical storage and lookups", () => {
    expect(normalizeVin(SAMPLE_VIN_LOWER)).toBe(SAMPLE_VIN);
  });

  it("maps case variants to the same canonical value", () => {
    expect(normalizeVin(SAMPLE_VIN)).toBe(normalizeVin(SAMPLE_VIN_LOWER));
  });
});
