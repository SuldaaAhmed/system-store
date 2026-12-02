import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateVerificationInput,
  Verification,
  UpdateVerificationInput,
} from "@/features/verification/types/verification.types";

export const verificationService = {
  list: (params?: ListParams) =>
    getList<Verification>(API_ENDPOINTS.verifications.list, params),

  get: (id: string) => getOne<Verification>(API_ENDPOINTS.verifications.detail(id)),

  create: (payload: CreateVerificationInput) =>
    postOne<Verification, CreateVerificationInput>(API_ENDPOINTS.verifications.list, payload),

  update: (id: string, payload: UpdateVerificationInput) =>
    putOne<Verification, UpdateVerificationInput>(API_ENDPOINTS.verifications.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.verifications.detail(id)),

  review: (
    id: string,
    payload: import("@/features/verification/types/verification.types").VerificationActionPayload,
  ) =>
    postOne<Verification, import("@/features/verification/types/verification.types").VerificationActionPayload>(
      API_ENDPOINTS.verifications.review(id),
      payload,
    ),

  approve: (
    id: string,
    payload: import("@/features/verification/types/verification.types").VerificationActionPayload,
  ) =>
    postOne<Verification, import("@/features/verification/types/verification.types").VerificationActionPayload>(
      API_ENDPOINTS.verifications.approve(id),
      payload,
    ),
};
