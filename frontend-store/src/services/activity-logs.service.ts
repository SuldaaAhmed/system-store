import { getList, getOne } from "@/lib/api-client";
import { API_ENDPOINTS } from "@/lib/api-endpoints";
import type { ListParams } from "@/types/api.types";
import type { ActivityLog } from "@/features/activity-logs/types/activity-log.types";

export const activityLogsService = {
  list: (params?: ListParams) =>
    getList<ActivityLog>(API_ENDPOINTS.activityLogs.list, params),

  get: (id: string) => getOne<ActivityLog>(API_ENDPOINTS.activityLogs.detail(id)),
};