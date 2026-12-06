-- Store purchase price as an exact integer number of cents instead of TEXT.
-- SQLite cannot change a column's type in place, so rebuild the table.
CREATE TABLE vehicles_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vin TEXT NOT NULL COLLATE NOCASE UNIQUE,
  manufacturer_name TEXT NOT NULL,
  description TEXT NOT NULL,
  horse_power INTEGER NOT NULL,
  model_name TEXT NOT NULL,
  model_year INTEGER NOT NULL,
  purchase_price_cents INTEGER NOT NULL CHECK (purchase_price_cents >= 0),
  fuel_type TEXT NOT NULL
);

INSERT INTO vehicles_new (
  id, vin, manufacturer_name, description, horse_power,
  model_name, model_year, purchase_price_cents, fuel_type
)
SELECT
  id, vin, manufacturer_name, description, horse_power,
  model_name, model_year, CAST(ROUND(CAST(purchase_price AS REAL) * 100) AS INTEGER), fuel_type
FROM vehicles;

DROP TABLE vehicles;
ALTER TABLE vehicles_new RENAME TO vehicles;
