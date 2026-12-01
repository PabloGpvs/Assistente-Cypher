-- Modelo vendido oficialmente no Brasil (false = só referência)
ALTER TABLE "VehicleModel" ADD COLUMN "soldInBrazil" BOOLEAN NOT NULL DEFAULT true;
