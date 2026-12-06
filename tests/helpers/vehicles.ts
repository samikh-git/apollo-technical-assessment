export const SAMPLE_VIN = "1HGBH41JXMN109186";
export const SAMPLE_VIN_LOWER = "1hgbh41jxmn109186";

export function sampleVehicleInput(
  overrides: Partial<VehicleInputPayload> = {},
): VehicleInputPayload {
  return {
    vin: SAMPLE_VIN,
    manufacturerName: "Honda",
    description: "Reliable commuter sedan",
    horsePower: 158,
    modelName: "Civic",
    modelYear: 2021,
    purchasePrice: 24999.99,
    fuelType: "gasoline",
    ...overrides,
  };
}

export type VehicleInputPayload = {
  vin: string;
  manufacturerName: string;
  description: string;
  horsePower: number;
  modelName: string;
  modelYear: number;
  purchasePrice: number;
  fuelType: string;
};

export type VehiclePayload = VehicleInputPayload & { id: number };
