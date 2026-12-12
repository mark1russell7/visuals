---
"@mark1russell7/visuals": patch
---

The published files change, and the API does not change. The built `.js` files have no doc comments, so a page with no bundler loads less code. The `.d.ts` files keep each doc comment for the editor. The legal comments and the annotations, for example `@__PURE__`, stay in the `.js` files. The size budget of each view of `./charts` is lower, and the build stops when a `.js` file has a doc comment.
