// The entry `./dom`: the builder of the elements of a page, the HTML text of a tree, the theme of a page, and the start of its parts. Its import uses no API of a browser.
export { append, attrText, COMPONENT_ATTRIBUTE, el, h, mounted, s, setAttrs, SVG_NS, SVG_TAGS, treeNode, type Attrs, type DomTree, type Kid } from "./dom/build.ts";
export { treeMarkup } from "./dom/markup.ts";
export { PRESS_MEASURE, pressReady, whenNear } from "./dom/press.ts";
export { isDarkPage, THEME_KEY, themeButton, watchTheme, type PageTheme, type ThemeButtonOptions } from "./dom/theme.ts";
