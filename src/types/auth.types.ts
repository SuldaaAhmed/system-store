
export type AuthenticatedUser = {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  roleId: string | null;
  roleName?: string | null;
};

export type AuthenticatedRequestContext = {
  user: AuthenticatedUser;
  sessionToken: string;
};

export type PermissionCheck = {
  permissionKey: string;
  allowed: boolean;
};
