import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "zero-regrets-preview",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-13",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DATABASE_URL: bindings.secret(),
      HYPERDRIVE: bindings.hyperdrive({
        id: "15722f1f2c6e460f82be7c83830c1e62",
        dev: { remote: true },
      }),
      ADMIN_BOOTSTRAP_TOKEN: bindings.secret(),
      SITE_URL: bindings.secret(),
    },
  }),
});
