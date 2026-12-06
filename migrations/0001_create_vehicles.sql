CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vin TEXT NOT NULL COLLATE NOCASE UNIQUE,
  manufacturer_name TEXT NOT NULL,
  description TEXT NOT NULL,
  horse_power INTEGER NOT NULL,
  model_name TEXT NOT NULL,
  model_year INTEGER NOT NULL,
  purchase_price TEXT NOT NULL,
  fuel_type TEXT NOT NULL
);