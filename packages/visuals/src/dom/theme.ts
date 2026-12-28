/** The theme of a page: its present value, a watch of its changes and the button that changes it. */
import { h } from "./build.ts";

/** The two themes of a page. */
export type PageTheme = "light" | "dark";

/** The key of the storage that holds the chosen theme, when a page gives no key. A page can read it before its first paint. */
export const THEME_KEY = "theme";

/** The words of the theme button for the theme that a click gives. */
const THEME_WORDS: Readonly<Record<PageTheme, string>> = { light: "Light mode", dark: "Dark mode" };

/** The options of the theme button. */
export interface ThemeButtonOptions {
  /** The classes of the button. */
  readonly class?: string | undefined;
  /** The key of the storage. The default is `THEME_KEY`. */
  readonly key?: string | undefined;
  /** The words of the button for the theme that a click gives. The default is "Light mode" and "Dark mode". */
  readonly words?: Readonly<Record<PageTheme, string>> | undefined;
  /** This function runs after each change of the theme, for a page that draws again. */
  readonly onChange?: ((theme: PageTheme) => void) | undefined;
}

/**
 * This function tells if a page is dark. The choice of the reader on the root of the document wins, then the setting of the system.
 * With no `page`, it reads the document of the code. Give the document of a frame to read the theme of the frame.
 */
export function isDarkPage(page: Document = document): boolean {
  const { theme } = page.documentElement.dataset;
  return theme === "dark" || (!theme && (page.defaultView ?? globalThis).matchMedia("(prefers-color-scheme: dark)").matches);
}

/**
 * This function calls `run` each time that the colors of a page change: with the setting of the system, or with `data-theme` of the root.
 * The answer ends the watch. The query of the system only tells about a change, and `isDarkPage` gives the theme.
 */
export function watchTheme(page: Document, run: () => void): () => void {
  const media = page.defaultView?.matchMedia("(prefers-color-scheme: light)");
  const watch = new MutationObserver(run);
  watch.observe(page.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media?.addEventListener("change", run);
  return () => {
    watch.disconnect();
    media?.removeEventListener("change", run);
  };
}

/**
 * This function gives the button that changes the theme of the page. Its words name the other theme.
 * A theme that this browser holds goes on the root of the document at once. With no choice, the page follows the system.
 * A browser can refuse the storage, for example in a sandboxed frame. Then the theme changes, but it does not stay.
 */
export function themeButton(options: ThemeButtonOptions = {}): HTMLElement {
  const { key = THEME_KEY, words = THEME_WORDS } = options;
  const root = document.documentElement;
  let saved: string | null = null;
  try { saved = localStorage.getItem(key); } catch { /* No storage: the theme of the system. */ }
  if (saved === "dark" || saved === "light") root.dataset["theme"] = saved;
  const button = h("button", { type: "button", class: options.class });
  const show = (): void => {
    button.textContent = words[isDarkPage() ? "light" : "dark"];
    button.setAttribute("aria-pressed", String(isDarkPage()));
  };
  show();
  button.addEventListener("click", () => {
    const theme = isDarkPage() ? "light" : "dark";
    root.dataset["theme"] = theme;
    try { localStorage.setItem(key, theme); } catch { /* The theme does not stay in this browser. */ }
    show();
    options.onChange?.(theme);
  });
  return button;
}
