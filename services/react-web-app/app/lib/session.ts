const COOKIE_NAME = "user_id";

/**
 * Read the current user ID from the request cookies.
 */
export function getUserId(request: Request): string | null {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Return a Set-Cookie header value that stores the user ID.
 */
export function setUserIdCookie(userId: string): string {
  return `${COOKIE_NAME}=${encodeURIComponent(userId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
}

/**
 * Return a Set-Cookie header value that clears the user ID cookie.
 */
export function clearUserIdCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/**
 * Get user ID from request. Returns empty string if not logged in.
 * The layout will show the login screen when no user is set,
 * so child loaders can safely return fallback data.
 */
export function requireUserId(request: Request): string {
  return getUserId(request) ?? "";
}
