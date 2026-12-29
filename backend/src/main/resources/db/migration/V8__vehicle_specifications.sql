ALTER TABLE vehicles ADD COLUMN engine_capacity_cc INTEGER CHECK (engine_capacity_cc BETWEEN 1 AND 20000);
ALTER TABLE vehicles ADD COLUMN luggage_capacity_litres INTEGER CHECK (luggage_capacity_litres BETWEEN 0 AND 30000);
