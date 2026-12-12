import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "09f74d058741265fb9765e2da6423ae5",
  worker: {
    name: "doc-lms-yemen",
    compatibilityDate: "2026-01-01",
    workersDev: true,
    observability: {
      enabled: true,
    },
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
