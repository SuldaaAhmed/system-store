
export type Id = string;

export type SortDirection = "asc" | "desc";

export type DateRange = {
  from?: Date;
  to?: Date;
};

export type SelectOption<T extends string = string> = {
  label: string;
  value: T;
  disabled?: boolean;
};

export type AuditMetadata = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type JsonPrimitive = string | number | boolean | null;

export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ServiceResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      message: string;
      code?: string;
    };
