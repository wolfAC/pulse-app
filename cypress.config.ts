import { defineConfig } from "cypress";
import * as fs from "fs";
import * as path from "path";

// Parse a .env file into a key/value map (no shell variable expansion).
function parseEnvFile(filePath: string): Record<string, string> {
  try {
    return fs
      .readFileSync(filePath, "utf8")
      .split("\n")
      .reduce<Record<string, string>>((acc, line) => {
        const match = line.match(/^([^#=\s][^=]*)=(.*)$/);
        if (match) acc[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, "");
        return acc;
      }, {});
  } catch {
    return {};
  }
}

const localEnv = parseEnvFile(path.resolve(process.cwd(), ".env.local"));

export default defineConfig({
  allowCypressEnv: false,

  e2e: {
    baseUrl: "http://localhost:3000",
    setupNodeEvents(on, config) {
      // Surface select variables from .env.local (and the process env for CI)
      // to specs via `Cypress.env()`. `allowCypressEnv: false` disables the
      // CYPRESS_* OS-var channel, so we inject into `config.env` explicitly.
      const get = (key: string) => process.env[key] ?? localEnv[key];

      if (get("VERCEL_BYPASS")) config.env.vercelBypass = get("VERCEL_BYPASS");
      if (get("NEXT_PUBLIC_FIREBASE_API_KEY")) config.env.firebaseApiKey = get("NEXT_PUBLIC_FIREBASE_API_KEY");
      if (get("NEXT_PUBLIC_FIREBASE_PROJECT_ID")) config.env.firebaseProjectId = get("NEXT_PUBLIC_FIREBASE_PROJECT_ID");

      // Task: read Firebase config from .env.local at test runtime (Node.js side).
      on("task", {
        getFirebaseConfig() {
          return {
            apiKey: get("NEXT_PUBLIC_FIREBASE_API_KEY") ?? "",
            projectId: get("NEXT_PUBLIC_FIREBASE_PROJECT_ID") ?? "",
          };
        },
      });

      return config;
    },
  },
});
