import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => ({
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
        // Keep query caching disabled in Cloudflare: stock and admin session
        // reads must reflect database writes immediately.
        // Use the deployed pool only during local development. Keeping this
        // out of the production Worker config avoids drift during deploys.
        ...(mode === "development" ? { dev: { remote: true } } : {}),
      }),
      ADMIN_BOOTSTRAP_TOKEN: bindings.secret(),
      SITE_URL: bindings.secret(),
      EMAIL_FROM: bindings.text("0 Regrets <orders@0-regrets.com>"),
      EMAIL_API_KEY: bindings.secret(),
      EMAIL_WORKER_SECRET: bindings.secret(),
      // Keep private inbox addresses in Cloudflare Secrets, not this public repo.
      ORDER_NOTIFICATION_EMAILS: bindings.secret(),
    },
  }),
}));
