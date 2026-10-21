// All API route calls MUST use this base so that the Electron static build
// (served from app://local) routes them to the deployed Vercel backend.
// In web builds NEXT_PUBLIC_APP_URL is empty, so relative paths are unchanged.
export const API_BASE = process.env.NEXT_PUBLIC_APP_URL ?? "";
