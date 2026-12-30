/** The button that changes the theme of a page. The present theme and the watch of its changes come from the entry `/dom` of splay. */
import { h, isDarkPage } from "@mark1russell7/splay/dom";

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
