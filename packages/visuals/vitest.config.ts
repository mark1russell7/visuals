import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}", "tools/**/*.test.ts", "bench/**/*.test.ts"],
    // Vitest gives an empty text for a style sheet that this list does not name. `SCRUBBER_STYLE` imports the file as text.
    css: { include: [/styles\/scrubber\.css/] },
  },
});
