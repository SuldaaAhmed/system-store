
import { dashboardRepository } from "./dashboard.repository";

export const dashboardService = {
  /**
   * Get complete dashboard overview.
   */
  async overview() {
    return dashboardRepository.overview();
  },
};
