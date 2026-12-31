import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is not defined.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

type PermissionDefinition = {
    key: string;
    module: string;
    action: string;
    description: string;
};

// ==========================================
// 1. PERMISSION DEFINITIONS
// ==========================================

const permissions: PermissionDefinition[] = [
 { key: "pod.read", module: "pod", action: "read", description: "View assigned invoices" },
 { key: "pod.create", module: "pod", action: "create", description: "Submit proof of delivery" },
 { key: "pod.manage", module: "pod", action: "manage", description: "Manage invoice officers and template" },
    // Dashboard
    {
        key: "dashboard.read",
        module: "dashboard",
        action: "read",
        description: "View dashboard",
    },

    // Products
    { key: "products.create", module: "products", action: "create", description: "Create products" },
    { key: "products.read", module: "products", action: "read", description: "View products" },
    { key: "products.update", module: "products", action: "update", description: "Update products" },
    { key: "products.delete", module: "products", action: "delete", description: "Delete products" },

    // Categories
    { key: "categories.create", module: "categories", action: "create", description: "Create categories" },
    { key: "categories.read", module: "categories", action: "read", description: "View categories" },
    { key: "categories.update", module: "categories", action: "update", description: "Update categories" },
    { key: "categories.delete", module: "categories", action: "delete", description: "Delete categories" },

    // Inventory
    { key: "inventory.read", module: "inventory", action: "read", description: "View inventory" },
    { key: "inventory.history", module: "inventory", action: "history", description: "View stock history" },

    // Stock In
    { key: "stock_in.create", module: "stock_in", action: "create", description: "Record stock in" },
    { key: "stock_in.read", module: "stock_in", action: "read", description: "View stock in records" },
    { key: "stock_in.update", module: "stock_in", action: "update", description: "Update stock in records" },
    { key: "stock_in.delete", module: "stock_in", action: "delete", description: "Delete stock in records" },

    // Stock Out
    { key: "stock_out.create", module: "stock_out", action: "create", description: "Record stock out" },
    { key: "stock_out.read", module: "stock_out", action: "read", description: "View stock out records" },
    { key: "stock_out.update", module: "stock_out", action: "update", description: "Update stock out records" },
    { key: "stock_out.delete", module: "stock_out", action: "delete", description: "Delete stock out records" },

    // Stock Adjustments
    { key: "adjustments.create", module: "adjustments", action: "create", description: "Create stock adjustments" },
    { key: "adjustments.read", module: "adjustments", action: "read", description: "View stock adjustments" },
    { key: "adjustments.update", module: "adjustments", action: "update", description: "Update stock adjustments" },
    { key: "adjustments.approve", module: "adjustments", action: "approve", description: "Approve stock adjustments" },

    // Damaged Products
    { key: "damaged_products.create", module: "damaged_products", action: "create", description: "Record damaged products" },
    { key: "damaged_products.read", module: "damaged_products", action: "read", description: "View damaged products" },
    { key: "damaged_products.update", module: "damaged_products", action: "update", description: "Update damaged product records" },
    { key: "damaged_products.delete", module: "damaged_products", action: "delete", description: "Delete damaged product records" },

    // Stock Verification
    { key: "stock_verification.create", module: "stock_verification", action: "create", description: "Start stock verification" },
    { key: "stock_verification.read", module: "stock_verification", action: "read", description: "View stock verification" },
    { key: "stock_verification.update", module: "stock_verification", action: "update", description: "Update stock verification" },
    { key: "stock_verification.complete", module: "stock_verification", action: "complete", description: "Complete stock verification" },

    // Reservations
    { key: "reservations.create", module: "reservations", action: "create", description: "Create stock reservations" },
    { key: "reservations.read", module: "reservations", action: "read", description: "View reservations" },
    { key: "reservations.update", module: "reservations", action: "update", description: "Update reservations" },
    { key: "reservations.cancel", module: "reservations", action: "cancel", description: "Cancel reservations" },

    // Customers
    { key: "sales.read", module: "sales", action: "read", description: "View Sales" },
    { key: "sales.create", module: "sales", action: "create", description: "Register Sales" },
    { key: "sales.update", module: "sales", action: "update", description: "Edit and deactivate Sales" },
    { key: "customers.create", module: "customers", action: "create", description: "Create customers" },
    { key: "customers.read", module: "customers", action: "read", description: "View customers" },
    { key: "customers.update", module: "customers", action: "update", description: "Update customers" },
    { key: "customers.delete", module: "customers", action: "delete", description: "Delete customers" },

    // Delivery Staff
    { key: "delivery_staff.create", module: "delivery_staff", action: "create", description: "Register delivery staff" },
    { key: "delivery_staff.read", module: "delivery_staff", action: "read", description: "View delivery staff" },
    { key: "delivery_staff.update", module: "delivery_staff", action: "update", description: "Update delivery staff" },
    { key: "delivery_staff.delete", module: "delivery_staff", action: "delete", description: "Delete delivery staff" },

    // Deliveries
    { key: "deliveries.read", module: "deliveries", action: "read", description: "View deliveries" },
    { key: "deliveries.update_status", module: "deliveries", action: "update_status", description: "Update delivery status" },

    // Transfers
    { key: "transfers.read", module: "transfers", action: "read", description: "View stock transfers" },
    { key: "transfers.confirm_received", module: "transfers", action: "confirm_received", description: "Confirm transfer received" },

    // Users
    { key: "users.create", module: "users", action: "create", description: "Create users" },
    { key: "users.read", module: "users", action: "read", description: "View users" },
    { key: "users.update", module: "users", action: "update", description: "Update users" },
    { key: "users.delete", module: "users", action: "delete", description: "Delete users" },
    {
        key: "users.reset_password",
        module: "users",
        action: "reset_password",
        description: "Reset another user's password",
    },

    // Roles and Permissions
    { key: "roles.create", module: "roles", action: "create", description: "Create roles" },
    { key: "roles.read", module: "roles", action: "read", description: "View roles" },
    { key: "roles.update", module: "roles", action: "update", description: "Update roles" },
    { key: "roles.delete", module: "roles", action: "delete", description: "Delete roles" },
    { key: "roles.assign_permissions", module: "roles", action: "assign_permissions", description: "Assign permissions to roles" },

    // Reports
    { key: "reports.read", module: "reports", action: "read", description: "View reports" },
    { key: "reports.export", module: "reports", action: "export", description: "Export reports to PDF" },

    // Notifications
    { key: "notifications.read", module: "notifications", action: "read", description: "View notifications" },
    { key: "notifications.manage", module: "notifications", action: "manage", description: "Manage notifications" },

    // Activity Logs
    { key: "activity_logs.read", module: "activity_logs", action: "read", description: "View activity logs" },

    // Settings
    { key: "settings.read", module: "settings", action: "read", description: "View settings" },
    { key: "settings.update", module: "settings", action: "update", description: "Update store settings" },

    // PDF
    { key: "pdf.export", module: "pdf", action: "export", description: "Export documents to PDF" },
];

// ==========================================
// 2. ROLE DEFINITIONS
// ==========================================

const roles = [
    {
        name: "Super Admin",
        description: "Full system access and control.",
        isSystem: true,
    },
    {
        name: "Admin",
        description: "Manages users, inventory and store operations.",
        isSystem: true,
    },
    {
        name: "Manager",
        description: "Manages daily store operations and monitors activities.",
        isSystem: true,
    },
    {
        name: "Storekeeper",
        description: "Handles daily stock and inventory operations.",
        isSystem: true,
    },
];

// ==========================================
// 3. ROLE PERMISSION ASSIGNMENTS
// ==========================================

const managerPermissions = [
    "dashboard.read",
    "products.read",
    "products.create",
    "products.update",
    "categories.read",
    "inventory.read",
    "inventory.history",
    "stock_in.create",
    "stock_in.read",
    "stock_out.create",
    "stock_out.read",
    "adjustments.create",
    "adjustments.read",
    "damaged_products.create",
    "damaged_products.read",
    "stock_verification.create",
    "stock_verification.read",
    "stock_verification.update",
    "stock_verification.complete",
    "reservations.create",
    "reservations.read",
    "reservations.update",
    "reservations.cancel",
    "sales.read",
    "sales.create",
    "sales.update",
    "customers.create",
    "customers.read",
    "customers.update",
    "delivery_staff.read",
    "deliveries.read",
    "deliveries.update_status",
    "transfers.read",
    "transfers.confirm_received",
    "reports.read",
    "reports.export",
    "notifications.read",
    "activity_logs.read",
    "settings.read",
    "pdf.export",
];

const storekeeperPermissions = [
    "dashboard.read",
    "products.read",
    "categories.read",
    "inventory.read",
    "inventory.history",
    "stock_in.create",
    "stock_in.read",
    "stock_out.create",
    "stock_out.read",
    "damaged_products.create",
    "damaged_products.read",
    "stock_verification.create",
    "stock_verification.read",
    "stock_verification.update",
    "reservations.create",
    "reservations.read",
    "reservations.update",
    "customers.read",
    "delivery_staff.read",
    "deliveries.read",
    "deliveries.update_status",
    "transfers.read",
    "notifications.read",
    "reports.read",
    "pdf.export",
];

// ==========================================
// 4. SEED DATABASE
// ==========================================

async function main() {
    console.log("Starting database seed...");

    // Create or update roles
    const roleRecords = new Map<string, string>();

    for (const roleData of roles) {
        const role = await prisma.role.upsert({
            where: { name: roleData.name },
            update: {
                description: roleData.description,
                isSystem: roleData.isSystem,
            },
            create: roleData,
        });

        roleRecords.set(role.name, role.id);
    }

    console.log("Roles created/verified.");

    // Create or update permissions
    const permissionRecords = new Map<string, string>();

    for (const permissionData of permissions) {
        const permission = await prisma.permission.upsert({
            where: { key: permissionData.key },
            update: {
                module: permissionData.module,
                action: permissionData.action,
                description: permissionData.description,
            },
            create: permissionData,
        });

        permissionRecords.set(permission.key, permission.id);
    }

    console.log(`${permissionRecords.size} permissions created/verified.`);

    // Super Admin gets every permission.
    // Admin can view user and role records. Account and role administration is reserved for Super Admin.
    // Manager and Storekeeper receive their defined permissions.
    const adminPermissions = permissions
        .map((permission) => permission.key)
        .filter(
            (key) =>
                (!key.startsWith("users.") || key === "users.read") &&
                (!key.startsWith("roles.") || key === "roles.read")
        );

    const assignments: Record<string, string[]> = {
        "Super Admin": permissions.map((permission) => permission.key),
        Admin: adminPermissions,
        Manager: managerPermissions,
        Storekeeper: storekeeperPermissions,
    };

    // Reconcile built-in role grants with the defined assignments.
    for (const [roleName, permissionKeys] of Object.entries(assignments)) {
        const roleId = roleRecords.get(roleName);

        if (!roleId) {
            throw new Error(`Role not found: ${roleName}`);
        }

        const data = permissionKeys.map((key) => {
            const permissionId = permissionRecords.get(key);

            if (!permissionId) {
                throw new Error(`Permission not found: ${key}`);
            }

            return { roleId, permissionId };
        });

        await prisma.$transaction([
            prisma.rolePermission.deleteMany({
                where: { roleId, permissionId: { notIn: data.map((grant) => grant.permissionId) } },
            }),
            prisma.rolePermission.createMany({ data, skipDuplicates: true }),
        ]);

        console.log(`Permissions assigned to ${roleName}.`);
    }

    console.log("Database seed completed successfully.");
}

// ==========================================
// 5. RUN AND DISCONNECT
// ==========================================

main()
    .catch((error) => {
        console.error("Database seed failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });