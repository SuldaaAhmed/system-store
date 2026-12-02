import { getList } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type { Permission } from "@/features/permissions/types/permission.types";

export const permissionsService = {
  list: (params?: ListParams) => getList<Permission>(API_ENDPOINTS.permissions.list, params),
};