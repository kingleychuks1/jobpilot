export const SESSION_COOKIE = "jp_session";

/** Derives the session cookie value from APP_PASSWORD, so changing the password logs everyone out. */
export async function sessionToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`jobpilot:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function authEnabled(): boolean {
  return !!process.env.APP_PASSWORD;
}
