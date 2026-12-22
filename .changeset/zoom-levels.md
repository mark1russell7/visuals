---
"@mark1russell7/visuals": patch
---

Boxes in boxes that open at a zoom. The entry `./zoom` has `createZoomLevels`, `openBoxes`, `zoomParts` and `zoomPath`: a box shows its parts when it is large on the screen, and hides them when it is small. It also has `createZoomPicture`, the content of a flat stage. The entry `./zoom-stage` has `createZoomNest`, which opens the same boxes when the camera comes near. PATCH: new backward compatible features before 1.0.0.
