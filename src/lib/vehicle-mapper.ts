import { normalizeVin } from "./vin";

export type VehicleRow = {
  id: number;
  vin: string;
  manufacturer_name: string;
  description: string;
  horse_power: number;
  model_name: string;
  model_year: number;
  purchase_price_cents: number;
  fuel_type: string;
};

export type Vehicle = {
  id: number;
  vin: string;
  manufacturerName: string;
  description: string;
  horsePower: number;
  modelName: string;
  modelYear: number;
  purchasePrice: number;
  fuelType: string;
};

export type VehicleInput = Omit<Vehicle, "id">;

export function rowToVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    vin: normalizeVin(row.vin),
    manufacturerName: row.manufacturer_name,
    description: row.description,
    horsePower: row.horse_power,
    modelName: row.model_name,
    modelYear: row.model_year,
    purchasePrice: row.purchase_price_cents / 100,
    fuelType: row.fuel_type,
  };
}

export function inputToRowFields(input: VehicleInput) {
  return {
    vin: normalizeVin(input.vin),
    manufacturer_name: input.manufacturerName,
    description: input.description,
    horse_power: input.horsePower,
    model_name: input.modelName,
    model_year: input.modelYear,
    purchase_price_cents: Math.round(input.purchasePrice * 100),
    fuel_type: input.fuelType,
  };
}
