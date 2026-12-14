BEGIN;

CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");
DROP INDEX "customers_phone_idx";

-- Match the case-insensitive email lookup, including legacy mixed-case values.
CREATE UNIQUE INDEX "customers_email_lower_key" ON "customers"(LOWER("email"));

COMMIT;
