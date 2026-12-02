import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateCustomerInput,
  Customer,
  UpdateCustomerInput,
} from "@/features/customers/types/customer.types";

export const customersService = {
  list: (params?: ListParams) =>
    getList<Customer>(API_ENDPOINTS.customers.list, params),

  get: (id: string) => getOne<Customer>(API_ENDPOINTS.customers.detail(id)),

  create: (payload: CreateCustomerInput) =>
    postOne<Customer, CreateCustomerInput>(API_ENDPOINTS.customers.list, payload),

  update: (id: string, payload: UpdateCustomerInput) =>
    putOne<Customer, UpdateCustomerInput>(API_ENDPOINTS.customers.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.customers.detail(id)),

  history: (id: string, params?: ListParams) =>
    getList<import("@/features/customers/types/customer.types").CustomerHistoryEntry>(
      API_ENDPOINTS.customers.history(id),
      params,
    ),
};
