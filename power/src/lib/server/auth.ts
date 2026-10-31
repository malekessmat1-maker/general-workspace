import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { one, databaseAvailable } from "./db";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export type Role = "admin" | "pm" | "editor" | "client";
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const STAFF_ROLES: Role[] = ["admin", "pm", "editor"];
const COOKIE = "power_session";

export const ADMIN_CODE_USER_ID = "usr_admin_code";
const ADMIN_CODE_USER: SessionUser = { id: ADMIN_CODE_USER_ID, email: "admin-code@power.invalid", name: "POWER Admin", role: "admin" };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set in production");
    return new TextEncoder().encode("power-local-dev-secret-change-me-0123456789");
  }
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const key = Buffer.from(keyB64, "base64");
  const test = await scryptAsync(pw, Buffer.from(saltB64, "base64"), key.length);
  return timingSafeEqual(key, test);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Resolves the session against the database on every call so role changes take effect immediately. */
export async function getUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    // Before a database is connected, the admin access code still opens the studio.
    if (payload.sub === ADMIN_CODE_USER_ID && !databaseAvailable()) return ADMIN_CODE_USER;
    return await one<SessionUser>(`select id, email, name, role from users where id = $1`, [payload.sub]);
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  constructor(public status: 401 | 403, message: string) {
    super(message);
  }
}

export async function requireUser(roles?: Role[]) {
  const user = await getUser();
  if (!user) throw new AuthError(401, "Sign in required");
  if (roles && !roles.includes(user.role)) throw new AuthError(403, "You do not have access to this resource");
  return user;
}

export const isStaff = (u: SessionUser) => STAFF_ROLES.includes(u.role);
