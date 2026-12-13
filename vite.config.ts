import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

// .env.local is intentionally for local previews; force production canonicals
// before vinext loads dotenv so it cannot bake localhost into robots/sitemaps.
if (process.argv.some((arg) => arg === "build")) {
  process.env.NEXT_PUBLIC_SITE_URL = "https://0-regrets.com";
}

export default defineConfig({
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
