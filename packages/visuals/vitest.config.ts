import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}", "test/**/*.test.ts", "tools/**/*.test.ts", "bench/**/*.test.ts"],
    // Vitest gives an empty text for a style sheet that this list does not name. `SCRUBBER_STYLE` and the scenes import these files as text.
    css: { include: [/styles\/(scrubber|labels|floor|scenes)\.css/] },
  },
});
