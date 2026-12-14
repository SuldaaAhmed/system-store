
import {
  asRecord,
  cleanString,
  enumValue,
  nonNegativeInt,
  optionalString,
  pick,
} from "@/modules/module-kit";

/**
 * Validate settings creation.
 */
export function validateCreate(value: unknown) {
  const body = asRecord(value);

  return {
    storeName: cleanString(
      body.storeName ?? "My Store",
      "storeName",
      160
    ),

    logoUrl: optionalString(
      body.logoUrl,
      "logoUrl",
      1000
    ),

    address: optionalString(
      body.address,
      "address"
    ),

    phone: optionalString(
      body.phone,
      "phone",
      40
    ),

    email: optionalString(
      body.email,
      "email",
      254
    ),

    defaultMinimumStock: nonNegativeInt(
      body.defaultMinimumStock ?? 5,
      "defaultMinimumStock"
    ),

    allowNegativeStock: body.allowNegativeStock === true,

    defaultUnit: cleanString(
      body.defaultUnit ?? "Piece",
      "defaultUnit",
      40
    ),

    dateFormat: cleanString(
      body.dateFormat ?? "dd/MM/yyyy",
      "dateFormat",
      40
    ),

    pdfHeader: optionalString(
      body.pdfHeader,
      "pdfHeader"
    ),

    pdfFooter: optionalString(
      body.pdfFooter,
      "pdfFooter"
    ),

    pdfPageSize: enumValue(
      body.pdfPageSize ?? "A4",
      ["A4", "LETTER"] as const,
      "pdfPageSize"
    ),
  };
}

/**
 * Validate settings update.
 */
export function validateUpdate(value: unknown) {
  const body = asRecord(value);

  const allowed = pick(body, [
    "storeName",
    "logoUrl",
    "address",
    "phone",
    "email",
    "defaultMinimumStock",
    "allowNegativeStock",
    "defaultUnit",
    "dateFormat",
    "pdfHeader",
    "pdfFooter",
    "pdfPageSize",
  ] as const);

  if ("storeName" in allowed) {
    allowed.storeName = cleanString(
      allowed.storeName,
      "storeName",
      160
    );
  }

  if ("logoUrl" in allowed) {
    allowed.logoUrl = optionalString(
      allowed.logoUrl,
      "logoUrl",
      1000
    );
  }

  if ("address" in allowed) {
    allowed.address = optionalString(
      allowed.address,
      "address"
    );
  }

  if ("phone" in allowed) {
    allowed.phone = optionalString(
      allowed.phone,
      "phone",
      40
    );
  }

  if ("email" in allowed) {
    allowed.email = optionalString(
      allowed.email,
      "email",
      254
    );
  }

  if ("defaultMinimumStock" in allowed) {
    allowed.defaultMinimumStock = nonNegativeInt(
      allowed.defaultMinimumStock,
      "defaultMinimumStock"
    );
  }

  if ("allowNegativeStock" in allowed) {
    if (typeof allowed.allowNegativeStock !== "boolean") {
      throw new Error(
        "allowNegativeStock must be true or false."
      );
    }
  }

  if ("defaultUnit" in allowed) {
    allowed.defaultUnit = cleanString(
      allowed.defaultUnit,
      "defaultUnit",
      40
    );
  }

  if ("dateFormat" in allowed) {
    allowed.dateFormat = cleanString(
      allowed.dateFormat,
      "dateFormat",
      40
    );
  }

  if ("pdfHeader" in allowed) {
    allowed.pdfHeader = optionalString(
      allowed.pdfHeader,
      "pdfHeader"
    );
  }

  if ("pdfFooter" in allowed) {
    allowed.pdfFooter = optionalString(
      allowed.pdfFooter,
      "pdfFooter"
    );
  }

  if ("pdfPageSize" in allowed) {
    allowed.pdfPageSize = enumValue(
      allowed.pdfPageSize,
      ["A4", "LETTER"] as const,
      "pdfPageSize"
    );
  }

  return allowed;
}
