function readOptional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readRequired(name: string): string {
  const value = readOptional(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Read environment variables lazily when accessed.
 * This avoids throwing during build-time module import for optional settings.
 */
export const env = {
  get nodeEnv(): string {
    return readOptional("NODE_ENV") ?? "development";
  },

  get isProduction(): boolean {
    return this.nodeEnv === "production";
  },

  get databaseUrl(): string {
    return readRequired("DATABASE_URL");
  },

  get appUrl(): string {
    return readOptional("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000";
  },

  get appName(): string {
    return readOptional("NEXT_PUBLIC_APP_NAME") ?? "Store Management System";
  },

  get sessionCookieName(): string {
    return readOptional("SESSION_COOKIE_NAME") ?? "store_session";
  },

  get sessionSecret(): string | undefined {
    return readOptional("SESSION_SECRET");
  },
} as const;