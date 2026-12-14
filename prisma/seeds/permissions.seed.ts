const requiredPermissions = [
  ["activity_logs.read", "activity_logs", "read"],
  ["dashboard.read", "dashboard", "read"],
  ["notifications.read", "notifications", "read"],
  ["notifications.manage", "notifications", "manage"],
  ["roles.read", "permissions", "read"],
  ["reports.read", "reports", "read"],
  ["pdf.export", "pdf", "export"],
  ["settings.read", "settings", "read"],
  ["settings.update", "settings", "update"],
] as const;