import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  FileWarning,
  LayoutDashboard,
  Package,
  PackageMinus,
  PackagePlus,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Truck,
  UserCog,
  Users,
  Warehouse,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions";
import type { NavigationConfig } from "@/types/navigation.types";

export const navigationConfig: NavigationConfig = {
  groups: [
    {
      title: "Overview",
      items: [
        {
          title: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
          permission: PERMISSIONS.DASHBOARD_VIEW,
        },
      ],
    },
    {
      title: "Catalog",
      items: [
        {
          title: "Categories",
          href: "/categories",
          icon: Tags,
          permission: PERMISSIONS.CATEGORIES_VIEW,
        },
        {
          title: "Products",
          href: "/products",
          icon: Package,
          permission: PERMISSIONS.PRODUCTS_VIEW,
        },
        {
          title: "Customers",
          href: "/customers",
          icon: Users,
          permission: PERMISSIONS.CUSTOMERS_VIEW,
        },
      ],
    },
    {
      title: "Inventory",
      items: [
        {
          title: "Inventory",
          href: "/inventory",
          icon: Warehouse,
          permission: PERMISSIONS.INVENTORY_VIEW,
        },
        {
          title: "Stock In",
          href: "/stock-in",
          icon: PackagePlus,
          permission: PERMISSIONS.STOCK_IN_VIEW,
        },
        {
          title: "Stock Out",
          href: "/stock-out",
          icon: PackageMinus,
          permission: PERMISSIONS.STOCK_OUT_VIEW,
        },
        {
          title: "Reservations",
          href: "/reservations",
          icon: ShoppingCart,
          permission: PERMISSIONS.RESERVATIONS_VIEW,
        },
        {
          title: "Adjustments",
          href: "/adjustments",
          icon: ArrowLeftRight,
          permission: PERMISSIONS.ADJUSTMENTS_VIEW,
        },
        {
          title: "Damaged Products",
          href: "/damaged-products",
          icon: FileWarning,
          permission: PERMISSIONS.DAMAGED_PRODUCTS_VIEW,
        },
        {
          title: "Low Stock",
          href: "/inventory/low-stock",
          icon: AlertTriangle,
          permission: PERMISSIONS.INVENTORY_VIEW,
        },
        {
          title: "Out of Stock",
          href: "/inventory/out-of-stock",
          icon: Boxes,
          permission: PERMISSIONS.INVENTORY_VIEW,
        },
      ],
    },
    {
      title: "Operations",
      items: [
        {
          title: "Deliveries",
          href: "/deliveries",
          icon: Truck,
          permission: PERMISSIONS.DELIVERIES_VIEW,
        },
        {
          title: "Delivery Staff",
          href: "/deliveries/delivery-staff",
          icon: UserCog,
          permission: PERMISSIONS.DELIVERY_STAFF_MANAGE,
        },
        {
          title: "Verification",
          href: "/verification",
          icon: BadgeCheck,
          permission: PERMISSIONS.VERIFICATION_VIEW,
        },
      ],
    },
    {
      title: "Insights",
      items: [
        {
          title: "Reports",
          href: "/reports",
          icon: BarChart3,
          permission: PERMISSIONS.REPORTS_VIEW,
        },
        {
          title: "Activity Logs",
          href: "/activity-logs",
          icon: Activity,
          permission: PERMISSIONS.ACTIVITY_LOGS_VIEW,
        },
        {
          title: "Notifications",
          href: "/notifications",
          icon: Bell,
          permission: PERMISSIONS.NOTIFICATIONS_VIEW,
        },
      ],
    },
    {
      title: "Administration",
      items: [
        {
          title: "Users",
          href: "/users",
          icon: Users,
          permission: PERMISSIONS.USERS_VIEW,
        },
        {
          title: "Roles",
          href: "/roles",
          icon: ShieldCheck,
          permission: PERMISSIONS.ROLES_VIEW,
        },
        {
          title: "Permissions",
          href: "/permissions",
          icon: ClipboardList,
          permission: PERMISSIONS.PERMISSIONS_VIEW,
        },
        {
          title: "Settings",
          href: "/settings",
          icon: Settings,
          permission: PERMISSIONS.SETTINGS_VIEW,
        },
        {
          title: "Store",
          href: "/settings/profile",
          icon: Building2,
          permission: PERMISSIONS.SETTINGS_VIEW,
        },
      ],
    },
  ],
};