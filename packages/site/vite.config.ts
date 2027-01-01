import { siteShell } from "@mark1russell7/site-pages/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  // The shell of site-pages sets the base from SITE_BASE, and the target. It adds the theme script and the icon to each page.
  // The key of the theme is the key that the entry of each page gives to `setupTheme`. No page shows the version, so the shell reads no package file.
  plugins: [siteShell({ themeKey: "theme", packageFile: false })],
  // The home page, the page of the catalog and the page of the options of the charts.
  build: { rolldownOptions: { input: { home: fileURLToPath(new URL("index.html", import.meta.url)), catalog: fileURLToPath(new URL("catalog/index.html", import.meta.url)), charts: fileURLToPath(new URL("charts/index.html", import.meta.url)) } } },
});
