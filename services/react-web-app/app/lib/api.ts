const API_BASE = "http://python-fast-api:3030";

export async function apiFetch<T = unknown>(
  path: string,
  init?: RequestInit & { userId?: string }
): Promise<T> {
  const { userId, ...fetchInit } = init ?? {};
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(fetchInit?.headers as Record<string, string>),
  };
  if (userId) {
    headers["X-User-Id"] = userId;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...fetchInit,
    headers,
  });
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}
