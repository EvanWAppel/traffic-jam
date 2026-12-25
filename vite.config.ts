import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    // ES2022 keeps `**` native; downleveling it to Math.pow could change the sim's floats.
    target: "es2022",
    // Keep light-dark() and other modern CSS intact through minification.
    cssTarget: ["chrome123", "firefox120", "safari17.5"],
    // Ship the sheet as written: the minifier rewrites max-width media queries into range
    // syntax, which Safari before 16.4 ignores, losing the phone layout (PR #5 review).
    cssMinify: false,
    // Never inline assets as data: URIs; the CSP's font-src and img-src are 'self' (PRD).
    assetsInlineLimit: 0,
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "jsdom",
    // Lockstep goldens run legacy and TS side by side; under a full parallel run they need room.
    testTimeout: 60_000,
  },
});
