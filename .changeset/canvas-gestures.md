---
"@mark1russell7/visuals": patch
---

The entry `/graph` has the gestures of a canvas of HTML elements. `navigateCanvas` moves and zooms a canvas that fills a page: the wheel, two fingers, the second button of the mouse and the reset key. `createDrags` and `dragElement` drag an element, and it stays below the pointer after a zoom or a pan during the drag. `viewTransform` gives a view as a CSS transform. `panView` and `pinchView` take the largest pan as an optional parameter. A distance that is not a finite number does not move the picture, and a zoom at a limit gives the same view. The entry `/graph/canvas` has only the camera and the gestures, with no painter: a page that draws its own elements loads approximately 25 kB before compression. PATCH: a new entry, new functions and optional parameters before 1.0.0.
