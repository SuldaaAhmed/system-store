import { prisma } from "@/lib/prisma";

/** Shared Prisma delegate adapter. Model-specific validation stays in each module. */
export type PageQuery = { page?: number; limit?: number; search?: string; status?: string };
export type PageResult<T> = { data: T[]; pagination: { page: number; limit: number; total: number; pages: number } };
export type PlainRecord = Record<string, unknown>;

const db = prisma as unknown as Record<string, any>;

export function delegate(name: string): any {
  const value = db[name];
  if (!value) throw new Error(`Unknown Prisma delegate: ${name}`);
  return value;
}

export function asRecord(value: unknown): PlainRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Request body must be a JSON object.");
  return value as PlainRecord;
}

export function cleanString(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required.`);
  const result = value.trim();
  if (result.length > max) throw new Error(`${field} must not exceed ${max} characters.`);
  return result;
}

export function optionalString(value: unknown, field: string, max = 2000): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.length > max) throw new Error(`${field} is invalid.`);
  return value.trim();
}

export function positiveInt(value: unknown, field: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`${field} must be a positive whole number.`);
  return n;
}

export function nonNegativeInt(value: unknown, field: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${field} must be zero or a positive whole number.`);
  return n;
}

export function enumValue<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new Error(`${field} has an invalid value.`);
  return value as T;
}

export function dateValue(value: unknown, field: string): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new Error(`${field} must be a valid date.`);
  return d;
}

export function pageArgs(query: PageQuery) {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(query.limit) || 20)));
  return { page, limit, skip: (page - 1) * limit };
}

export async function listRecords<T = any>(model: string, query: PageQuery, options: { where?: PlainRecord; include?: PlainRecord; searchFields?: string[]; orderBy?: PlainRecord } = {}): Promise<PageResult<T>> {
  const { page, limit, skip } = pageArgs(query);
  const where: PlainRecord = { ...(options.where ?? {}) };
  if (query.status) where.status = query.status;
  if (query.search && options.searchFields?.length) where.OR = options.searchFields.map((field) => ({ [field]: { contains: query.search, mode: "insensitive" } }));
  const d = delegate(model);
  const [data, total] = await prisma.$transaction([
    d.findMany({ where, include: options.include, orderBy: options.orderBy ?? { createdAt: "desc" }, skip, take: limit }),
    d.count({ where }),
  ]);
  return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getRecord<T = any>(model: string, id: string, include?: PlainRecord): Promise<T> {
  const record = await delegate(model).findUnique({ where: { id }, include });
  if (!record) throw new Error("Record not found.");
  return record as T;
}

export async function createRecord<T = any>(model: string, data: PlainRecord, include?: PlainRecord): Promise<T> {
  return delegate(model).create({ data, include }) as Promise<T>;
}

export async function updateRecord<T = any>(model: string, id: string, data: PlainRecord, include?: PlainRecord): Promise<T> {
  await getRecord(model, id);
  return delegate(model).update({ where: { id }, data, include }) as Promise<T>;
}

/** Soft-deactivate status-bearing records; hard-delete only models explicitly allowed by caller. */
export async function deactivateRecord(model: string, id: string): Promise<any> {
  const d = delegate(model);
  const current = await d.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!current) throw new Error("Record not found.");
  if ("status" in current) return d.update({ where: { id }, data: { status: "INACTIVE" } });
  throw new Error("This record is immutable or cannot be deleted through this module.");
}

export function pick(input: PlainRecord, allowed: readonly string[]): PlainRecord {
  const result: PlainRecord = {};
  for (const key of allowed) if (input[key] !== undefined) result[key] = input[key];
  return result;
}

export function safeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}