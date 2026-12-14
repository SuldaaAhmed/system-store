
import { dashboardService } from "./dashboard.service";

export const dashboardController = {
  overview: () => dashboardService.overview(),
};
