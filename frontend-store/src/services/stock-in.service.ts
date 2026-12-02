import { deleteOne, getList, getOne, postOne, putOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type {
  CreateStockInInput,
  StockIn,
  UpdateStockInInput,
} from "@/features/stock-in/types/stock-in.types";

export const stockInService = {
  list: (params?: ListParams) =>
    getList<StockIn>(API_ENDPOINTS.stockIn.list, params),

  get: (id: string) => getOne<StockIn>(API_ENDPOINTS.stockIn.detail(id)),

  create: (payload: CreateStockInInput) =>
    postOne<StockIn, CreateStockInInput>(API_ENDPOINTS.stockIn.list, payload),

  update: (id: string, payload: UpdateStockInInput) =>
    putOne<StockIn, UpdateStockInInput>(API_ENDPOINTS.stockIn.detail(id), payload),

  remove: (id: string) => deleteOne(API_ENDPOINTS.stockIn.detail(id)),

  createNewStock: (payload: import("@/features/stock-in/types/stock-in.types").StockInPayload) =>
    postOne<StockIn, import("@/features/stock-in/types/stock-in.types").StockInPayload>(
      API_ENDPOINTS.stockIn.newStock,
      payload,
    ),

  createCustomerReturn: (payload: import("@/features/stock-in/types/stock-in.types").StockInPayload) =>
    postOne<StockIn, import("@/features/stock-in/types/stock-in.types").StockInPayload>(
      API_ENDPOINTS.stockIn.customerReturn,
      payload,
    ),

  createTransferIn: (payload: import("@/features/stock-in/types/stock-in.types").StockInPayload) =>
    postOne<StockIn, import("@/features/stock-in/types/stock-in.types").StockInPayload>(
      API_ENDPOINTS.stockIn.transferIn,
      payload,
    ),
};
