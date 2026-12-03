import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "sj-aurum",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-03",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/images/*", "!/brand/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      APP_ENV: bindings.text("showcase"),
      APP_URL: bindings.text("https://sj-aurum.arangoescobarjohansammir.workers.dev"),
      DEMO_CHECKOUT_ENABLED: bindings.text("true"),
      DATABASE_URL: bindings.secret(),
      CF_ACCESS_ISSUER: bindings.secret(),
      CF_ACCESS_AUDIENCE: bindings.secret(),
      CF_ACCESS_SESSION_SECRET: bindings.secret(),
      SHOWCASE_ADMIN_EMAIL: bindings.secret(),
    },
  }),
});
