import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    // Keep light-dark() and other modern CSS intact through minification.
    cssTarget: ["chrome123", "firefox120", "safari17.5"],
    // Never inline assets as data: URIs; the CSP's font-src and img-src are 'self' (PRD).
    assetsInlineLimit: 0,
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "jsdom",
  },
});
