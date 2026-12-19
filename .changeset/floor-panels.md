---
"@mark1russell7/visuals": patch
---

The new entry `/floor` has panels that lie on the floor of a stage, each next to its mark. `createFloorPanels` makes the layer, and `open` shows a panel with a title, HTML content and a leader line to its mark. A panel never covers its mark or another open panel, and the camera moves to the two. Several panels can stay pinned, and the key Escape closes a panel. In a narrow picture, the camera looks down to the panel, and the panel has the width of the picture. `placeFloorPanel`, `floorMatrix` and `floorView` are the pure functions of the place, the CSS matrix and the view. The style sheet is `/floor.css`.
