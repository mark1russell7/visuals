---
"@mark1russell7/visuals": patch
---

The new entry `/charts/heat` has a heat map of the shape `matrix`: one value for each pair of a row and a column. `heatModel` gives the cells, the color scale with its steps, the legend and the names, with no browser. Each pair has one cell, and a larger value does not have a lighter step. The style sheet has seven colors of different lightness from `--chart-heat-low` to `--chart-heat-high`, so a person who does not see each color reads the scale. `createHeat` draws the cells as a grid with a stop of the keyboard on each cell. `mountHeat` and `HEAT_RECORD` of `/charts/catalog` put it in a page document.
