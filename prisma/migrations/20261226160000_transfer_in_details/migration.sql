BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE "stock_ins"
  ADD COLUMN "senderPosition" TEXT,
  ADD COLUMN "dispatchReference" TEXT,
  ADD COLUMN "driverName" TEXT,
  ADD COLUMN "driverPhone" TEXT,
  ADD COLUMN "vehicleRegistration" TEXT,
  ADD COLUMN "vehicleType" TEXT;
COMMIT;
