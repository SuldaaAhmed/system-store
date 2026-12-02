import { deleteOne, getList, getOne, postOne, putOne, patchOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateDeliveryInput,
  Delivery,
  UpdateDeliveryInput,
} from "@/features/deliveries/types/delivery.types";

export const deliveriesService = {
  list: (params?: ListParams) =>
    getList<Delivery>(API_ENDPOINTS.deliveries.list, params),

  get: (id: string) => getOne<Delivery>(API_ENDPOINTS.deliveries.detail(id)),

  create: (payload: CreateDeliveryInput) =>
    postOne<Delivery, CreateDeliveryInput>(API_ENDPOINTS.deliveries.list, payload),

  update: (id: string, payload: UpdateDeliveryInput) =>
    putOne<Delivery, UpdateDeliveryInput>(API_ENDPOINTS.deliveries.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.deliveries.detail(id)),

  updateStatus: (id: string, payload: import("@/features/deliveries/types/delivery.types").DeliveryStatusPayload) =>
    patchOne<Delivery, import("@/features/deliveries/types/delivery.types").DeliveryStatusPayload>(
      API_ENDPOINTS.deliveries.status(id),
      payload,
    ),

  staff: (params?: ListParams) =>
    getList<import("@/features/deliveries/types/delivery.types").DeliveryStaff>(
      API_ENDPOINTS.deliveries.staff,
      params,
    ),

  staffMember: (id: string) =>
    getOne<import("@/features/deliveries/types/delivery.types").DeliveryStaff>(
      API_ENDPOINTS.deliveries.staffDetail(id),
    ),

  createStaff: (payload: Partial<import("@/features/deliveries/types/delivery.types").DeliveryStaff>) =>
    postOne<
      import("@/features/deliveries/types/delivery.types").DeliveryStaff,
      Partial<import("@/features/deliveries/types/delivery.types").DeliveryStaff>
    >(API_ENDPOINTS.deliveries.staff, payload),

  updateStaff: (
    id: string,
    payload: Partial<import("@/features/deliveries/types/delivery.types").DeliveryStaff>,
  ) =>
    putOne<
      import("@/features/deliveries/types/delivery.types").DeliveryStaff,
      Partial<import("@/features/deliveries/types/delivery.types").DeliveryStaff>
    >(API_ENDPOINTS.deliveries.staffDetail(id), payload),

  removeStaff: (id: string) => deleteOne(API_ENDPOINTS.deliveries.staffDetail(id)),
};
