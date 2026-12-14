
import { activitylogService } from "./activity-log.service";
import type { ActivityLogListQuery } from "./activity-log.types";

export const activitylogController = {
  list: (query: ActivityLogListQuery = {}) => activitylogService.list(query),
  get: (id: string) => activitylogService.get(id),
  create: (input: unknown, actorId?: string) => ( activitylogService as any).create(input, actorId),
  update: (id: string, input: unknown) => ( activitylogService as any).update(id, input),
  remove: (id: string) => ( activitylogService as any).remove(id),
};