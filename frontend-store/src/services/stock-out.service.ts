import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateStockOutInput,
  StockOut,
  UpdateStockOutInput,
} from "@/features/stock-out/types/stock-out.types";

export const stockOutService = {
  list: (params?: ListParams) =>
    getList<StockOut>(API_ENDPOINTS.stockOut.list, params),

  get: (id: string) => getOne<StockOut>(API_ENDPOINTS.stockOut.detail(id)),

  create: (payload: CreateStockOutInput) =>
    postOne<StockOut, CreateStockOutInput>(API_ENDPOINTS.stockOut.list, payload),

  update: (id: string, payload: UpdateStockOutInput) =>
    putOne<StockOut, UpdateStockOutInput>(API_ENDPOINTS.stockOut.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.stockOut.detail(id)),

  createCustomer: (payload: import("@/features/stock-out/types/stock-out.types").StockOutPayload) =>
    postOne<StockOut, import("@/features/stock-out/types/stock-out.types").StockOutPayload>(
      API_ENDPOINTS.stockOut.customer,
      payload,
    ),

  createCashCustomer: (payload: import("@/features/stock-out/types/stock-out.types").StockOutPayload) =>
    postOne<StockOut, import("@/features/stock-out/types/stock-out.types").StockOutPayload>(
      API_ENDPOINTS.stockOut.cashCustomer,
      payload,
    ),

  createSample: (payload: import("@/features/stock-out/types/stock-out.types").StockOutPayload) =>
    postOne<StockOut, import("@/features/stock-out/types/stock-out.types").StockOutPayload>(
      API_ENDPOINTS.stockOut.sample,
      payload,
    ),

  createTransferOut: (payload: import("@/features/stock-out/types/stock-out.types").StockOutPayload) =>
    postOne<StockOut, import("@/features/stock-out/types/stock-out.types").StockOutPayload>(
      API_ENDPOINTS.stockOut.transferOut,
      payload,
    ),
};
