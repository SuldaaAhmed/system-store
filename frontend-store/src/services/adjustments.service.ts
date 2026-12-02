import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateAdjustmentInput,
  Adjustment,
  UpdateAdjustmentInput,
} from "@/features/adjustments/types/adjustment.types";

export const adjustmentsService = {
  list: (params?: ListParams) =>
    getList<Adjustment>(API_ENDPOINTS.adjustments.list, params),

  get: (id: string) => getOne<Adjustment>(API_ENDPOINTS.adjustments.detail(id)),

  create: (payload: CreateAdjustmentInput) =>
    postOne<Adjustment, CreateAdjustmentInput>(API_ENDPOINTS.adjustments.list, payload),

  update: (id: string, payload: UpdateAdjustmentInput) =>
    putOne<Adjustment, UpdateAdjustmentInput>(API_ENDPOINTS.adjustments.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.adjustments.detail(id)),

  approve: (
    id: string,
    payload: import("@/features/adjustments/types/adjustment.types").AdjustmentApprovePayload,
  ) =>
    postOne<Adjustment, import("@/features/adjustments/types/adjustment.types").AdjustmentApprovePayload>(
      API_ENDPOINTS.adjustments.approve(id),
      payload,
    ),
};
