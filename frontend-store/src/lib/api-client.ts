import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL } from "./constants";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "./auth";
import type {
  ApiError,
  ApiResponse,
  ListParams,
  MessageResponse,
  PaginatedResponse,
} from "@/types/api.types";
import { toQueryString } from "./utils";

interface RetryableRequest extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export class ApiClientError extends Error {
  statusCode?: number;
  errors?: Record<string, string[]>;

  constructor(message: string, statusCode?: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 30_000,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await axios.post<ApiResponse<{ accessToken: string; refreshToken?: string }>>(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      { headers: { "Content-Type": "application/json" } },
    );
    const tokens = response.data?.data;
    if (!tokens?.accessToken) return null;
    setTokens(tokens.accessToken, tokens.refreshToken);
    return tokens.accessToken;
  } catch {
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as RetryableRequest | undefined;
    const status = error.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      refreshPromise =
        refreshPromise ??
        refreshAccessToken().finally(() => {
          refreshPromise = null;
        });

      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }

      clearTokens();
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      }
    }

    const payload = error.response?.data;
    const message =
      payload?.message ??
      (status === 403
        ? "You do not have permission to perform this action."
        : status === 404
          ? "The requested resource was not found."
          : status === 500
            ? "Something went wrong on the server."
            : error.message || "An unexpected error occurred.");

    return Promise.reject(new ApiClientError(message, status, payload?.errors));
  },
);

export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<T>(url, config);
  return response.data;
}

export async function post<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.post<T>(url, body, config);
  return response.data;
}

export async function put<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.put<T>(url, body, config);
  return response.data;
}

export async function patch<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.patch<T>(url, body, config);
  return response.data;
}

export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.delete<T>(url, config);
  return response.data;
}

export async function getList<T>(url: string, params?: ListParams): Promise<PaginatedResponse<T>> {
  return get<PaginatedResponse<T>>(`${url}${toQueryString(params)}`);
}

export async function getOne<T>(url: string): Promise<T> {
  const response = await get<ApiResponse<T>>(url);
  return response.data;
}

export async function postOne<T, B = unknown>(url: string, body?: B): Promise<T> {
  const response = await post<ApiResponse<T>, B>(url, body);
  return response.data;
}

export async function putOne<T, B = unknown>(url: string, body?: B): Promise<T> {
  const response = await put<ApiResponse<T>, B>(url, body);
  return response.data;
}

export async function patchOne<T, B = unknown>(url: string, body?: B): Promise<T> {
  const response = await patch<ApiResponse<T>, B>(url, body);
  return response.data;
}

export async function deleteOne<T = MessageResponse>(url: string): Promise<T> {
  const response = await del<ApiResponse<T>>(url);
  return response.data;
}

export default apiClient;