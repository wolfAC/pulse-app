import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

// Serwist injects the full build asset manifest here at build time, so the
// whole app shell (HTML, JS/CSS chunks, fonts) is precached for offline use.
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: WorkerGlobalScope;

// On-device model weights (hundreds of MB to GB) are stored by WebLLM in its own
// Cache Storage entries. The default cross-origin rule would copy every response
// into a second cache, so model hosts bypass the service worker entirely.
const MODEL_HOSTS = ["huggingface.co", "hf.co", "raw.githubusercontent.com"];
const isModelHost = (hostname: string) =>
  MODEL_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) => isModelHost(url.hostname),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
