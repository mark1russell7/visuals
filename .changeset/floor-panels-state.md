---
"@mark1russell7/visuals": patch
---

The panels of the entry `/floor` have four new parts. A panel that is too far to read shows its title and one value in place of its content: `farHeight` sets the limit, with a default of 120 pixels, and `far` of `open` gives the value. The layer keeps `maxPinned` pinned panels, with a default of 4: one more pin closes the panel with the oldest pin, and `onPinLimit` tells which one. `state` gives the open panels as plain JSON, and `restore` opens them again with the content from the option `details`. The body of a panel can be a sheet: rows of data with a label, a value, a unit and a tone. `onPin` tells about a new or a removed pin. `placeFloorPanel` also gives the side of the place, and with no free place it stays on a side of `sides`.
