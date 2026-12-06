import {
  inputToRowFields,
  rowToVehicle,
  type Vehicle,
  type VehicleInput,
} from "../lib/vehicle-mapper";
import { normalizeVin } from "../lib/vin";

export async function list(db: D1Database): Promise<Vehicle[]> {
  const { results } = await db.prepare("SELECT * FROM vehicles ORDER BY id ASC").all<VehicleRow>();

  return (results ?? []).map(rowToVehicle);
}

export async function getByVin(db: D1Database, vin: string): Promise<Vehicle | null> {
  const normalized = normalizeVin(vin);
  const row = await db
    .prepare("SELECT * FROM vehicles WHERE vin = ?")
    .bind(normalized)
    .first<VehicleRow>();

  return row ? rowToVehicle(row) : null;
}

export async function insert(db: D1Database, input: VehicleInput): Promise<Vehicle> {
  const fields = inputToRowFields(input);
  const result = await db
    .prepare(
      `INSERT INTO vehicles (
        vin, manufacturer_name, description, horse_power,
        model_name, model_year, purchase_price, fuel_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      fields.vin,
      fields.manufacturer_name,
      fields.description,
      fields.horse_power,
      fields.model_name,
      fields.model_year,
      fields.purchase_price,
      fields.fuel_type,
    )
    .run();

  const id = Number(result.meta.last_row_id);
  const created = await db
    .prepare("SELECT * FROM vehicles WHERE id = ?")
    .bind(id)
    .first<VehicleRow>();

  if (!created) {
    throw new Error("Failed to read inserted vehicle");
  }

  return rowToVehicle(created);
}

export async function updateByVin(
  db: D1Database,
  vin: string,
  input: VehicleInput,
): Promise<Vehicle | null> {
  const existing = await getByVin(db, vin);
  if (!existing) {
    return null;
  }

  const fields = inputToRowFields(input);
  await db
    .prepare(
      `UPDATE vehicles SET
        vin = ?,
        manufacturer_name = ?,
        description = ?,
        horse_power = ?,
        model_name = ?,
        model_year = ?,
        purchase_price = ?,
        fuel_type = ?
      WHERE id = ?`,
    )
    .bind(
      fields.vin,
      fields.manufacturer_name,
      fields.description,
      fields.horse_power,
      fields.model_name,
      fields.model_year,
      fields.purchase_price,
      fields.fuel_type,
      existing.id,
    )
    .run();

  return getByVin(db, fields.vin);
}

export async function deleteByVin(db: D1Database, vin: string): Promise<boolean> {
  const existing = await getByVin(db, vin);
  if (!existing) {
    return false;
  }

  await db.prepare("DELETE FROM vehicles WHERE id = ?").bind(existing.id).run();
  return true;
}

type VehicleRow = {
  id: number;
  vin: string;
  manufacturer_name: string;
  description: string;
  horse_power: number;
  model_name: string;
  model_year: number;
  purchase_price: string;
  fuel_type: string;
};
