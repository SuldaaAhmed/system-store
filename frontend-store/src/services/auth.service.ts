import { getOne, post, postOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginCredentials,
  LoginResponse,
} from "@/features/auth/types/auth.types";

export const authService = {
  login: (credentials: LoginCredentials) =>
    postOne<LoginResponse, LoginCredentials>(API_ENDPOINTS.auth.login, credentials),

  me: () => getOne<AuthUser>(API_ENDPOINTS.auth.me),

  logout: () => post<{ message: string }>(API_ENDPOINTS.auth.logout),

  changePassword: (payload: ChangePasswordPayload) =>
    postOne<{ message: string }, ChangePasswordPayload>(
      API_ENDPOINTS.auth.changePassword,
      payload,
    ),
};