---
"@mark1russell7/visuals": patch
---

Add the entry `/charts/table`: the data of each shape of `@mark1russell7/splay/shapes` as columns and rows. `tableOf` gives the tables of a shape as plain JSON, with one row for each mark, and `createShapeTable` shows them in a page. It is the table view of a chart, the fallback of a chart that cannot draw, and the view for a screen reader. `shapeTableGaps` names each shape of a registry that has no table.
