import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export function isStrongPassword(password: string): boolean {
  return password.length >= 8 &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password) &&
    new TextEncoder().encode(password).length <= 72;
}

export async function hashPassword(
  password: string
): Promise<string> {
  if (!password || password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }

  const passwordBytes = new TextEncoder().encode(password);

  if (passwordBytes.length > 72) {
    throw new Error("Password must not exceed 72 bytes.");
  }

  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  if (!password || !passwordHash) {
    return false;
  }

  const passwordBytes = new TextEncoder().encode(password);

  if (passwordBytes.length > 72) {
    return false;
  }

  return bcrypt.compare(password, passwordHash);
}