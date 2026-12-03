import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // The Node development .env contains local integration keys. Workers receive
  // their own explicit bindings; never load those keys into this build.
  envDir: false,
  resolve: {
    alias: [{
      find: /^.*generated\/prisma\/client$/,
      replacement: fileURLToPath(new URL("./src/generated/prisma-worker/client.ts", import.meta.url)),
    }],
  },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
