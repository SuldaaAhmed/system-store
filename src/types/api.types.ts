
import type { PaginatedResult } from "./pagination.types";

export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
};

export type ApiListSuccess<T> = {
  success: true;
  message: string;
} & PaginatedResult<T>;

export type ApiError = {
  success: false;
  message: string;
  code?: string;
  details?: unknown;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export function apiSuccess<T>(
  data: T,
  message = "Request completed successfully.",
): ApiSuccess<T> {
  return {
    success: true,
    message,
    data,
  };
}

export function apiListSuccess<T>(
  data: T[],
  pagination: PaginatedResult<T>["pagination"],
  message = "Records retrieved successfully.",
): ApiListSuccess<T> {
  return {
    success: true,
    message,
    data,
    pagination,
  };
}

export function apiError(
  message: string,
  code?: string,
  details?: unknown,
): ApiError {
  return {
    success: false,
    message,
    ...(code ? { code } : {}),
    ...(details !== undefined ? { details } : {}),
  };
}
