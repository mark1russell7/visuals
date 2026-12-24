import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The Pages workflow sets SITE_BASE to "/visuals". A local build uses the root.
const site = process.env["SITE_BASE"];

export default defineConfig({
  base: site ? `${site.replace(/\/$/, "")}/` : "/",
  // The home page and the page of the catalog.
  build: { target: "es2022", rolldownOptions: { input: { home: fileURLToPath(new URL("index.html", import.meta.url)), catalog: fileURLToPath(new URL("catalog/index.html", import.meta.url)) } } },
});
