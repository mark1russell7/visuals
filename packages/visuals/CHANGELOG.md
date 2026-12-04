# @mark1russell7/visuals

## 0.5.5

### Patch Changes

- f8f1b29: The new entry `/slabs` has a board of slabs as data. Each box of a nested layout is a slab one level above its parent, with a stack of cubes on it. The entry has the probe `stackOverlaps`, the views of a wide and a tall screen, and the still picture as SVG with no browser. The entry `/three` has `slabContent`, the content of a board on a stage, with a pick radius for a thin stack.

## 0.5.4

### Patch Changes

- cdd8486: The new function `aimLive` makes an aim again at each use. The thread view uses it for a frame and for a selected box. A new picture with other places then keeps the boxes in view, not empty space.

## 0.5.3

### Patch Changes

- 6ca88b6: The camera has the function `coverArea`, and `aimRects` has the option `cover`. A frame of a group at the end of a column then shows the cards next to it, not empty screen.
