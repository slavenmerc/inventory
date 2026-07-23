import { createHash, randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { query } from "./db";

export const SESSION_COOKIE = "inventory_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export type AuthUser = {
  id: number;
  fullName: string;
  username: string;
  role: "admin" | "employee";
};

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieValue(request: Request, name: string) {
  const cookie = request.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  if (new URL(origin).host !== new URL(request.url).host) {
    throw new Error("INVALID_ORIGIN");
  }
}

export async function authenticate(username: string, password: string) {
  const result = await query<{
    id: number;
    full_name: string;
    username: string;
    password_hash: string;
    role: "admin" | "employee";
  }>(
    "SELECT id, full_name, username, password_hash, role FROM users WHERE username = $1 AND active = TRUE",
    [username.trim().toLowerCase()],
  );

  const row = result.rows[0];
  if (!row || !(await compare(password, row.password_hash))) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    role: row.role,
  } satisfies AuthUser;
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
    [tokenHash(token), userId],
  );
  return token;
}

export function sessionCookie(token: string) {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
}

export function expiredSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function currentUser(request: Request): Promise<AuthUser | null> {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;

  const result = await query<{
    id: number;
    full_name: string;
    username: string;
    role: "admin" | "employee";
  }>(
    `SELECT u.id, u.full_name, u.username, u.role
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.active = TRUE`,
    [tokenHash(token)],
  );

  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    role: row.role,
  };
}

export async function deleteCurrentSession(request: Request) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash(token)]);
}

export async function verifyCurrentPassword(userId: number, password: string) {
  const result = await query<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = $1",
    [userId],
  );
  return Boolean(result.rows[0] && (await compare(password, result.rows[0].password_hash)));
}

export async function passwordHash(password: string) {
  return hash(password, 12);
}
