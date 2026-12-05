/**
 * In the native desktop shells (Tauri, legacy Electron), browser fetch() calls
 * to the hosted backend are cross-origin. Routing through `window.desktop.fetch`
 * (Tauri: plugin-http, Electron: net.fetch) makes a native request that is not
 * subject to CORS. The API host must not sit behind Vercel Deployment
 * Protection: no bypass secret ships in the app.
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
