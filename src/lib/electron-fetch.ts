/**
 * In the Electron desktop app (pulse://local), browser fetch() calls to the
 * Vercel backend get redirected to Vercel's SSO page, which CORS blocks.
 * Routing through the Electron main process via net.fetch() is a Node.js-level
 * request that bypasses both CORS and Vercel deployment protection entirely.
 */
export async function electronFetch(
  url: string,
  options?: RequestInit,
): Promise<Response> {
  if (typeof window !== "undefined" && typeof window.desktop?.fetch === "function") {
    const result = await window.desktop.fetch(url, {
      method: options?.method,
      headers: options?.headers as Record<string, string> | undefined,
      body: options?.body as string | undefined,
    });
    const body = result.body;
    return {
      ok: result.ok,
      status: result.status,
      statusText: result.statusText,
      json: async () => JSON.parse(body),
      text: async () => body,
    } as unknown as Response;
  }
  return fetch(url, options);
}
