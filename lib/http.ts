import type { AuthUser } from "./auth";
import { currentUser } from "./auth";

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(data, { status, headers });
}

export async function readJson(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) throw new Error("INVALID_CONTENT_TYPE");
  return request.json() as Promise<Record<string, unknown>>;
}

export async function requireUser(request: Request): Promise<AuthUser> {
  const user = await currentUser(request);
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireAdmin(request: Request) {
  const user = await requireUser(request);
  if (user.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}

export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : "UNKNOWN";
  if (message === "UNAUTHORIZED") return json({ error: "Требуется вход" }, 401);
  if (message === "FORBIDDEN") return json({ error: "Недостаточно прав" }, 403);
  if (message === "INVALID_ORIGIN") return json({ error: "Недопустимый источник запроса" }, 403);
  if (message === "INVALID_CONTENT_TYPE") return json({ error: "Ожидается JSON" }, 415);
  if ((error as { code?: string })?.code === "23505") {
    return json({ error: "Такая запись уже существует" }, 409);
  }
  console.error(error);
  return json({ error: "Внутренняя ошибка сервера" }, 500);
}
