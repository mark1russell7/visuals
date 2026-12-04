---
"@mark1russell7/visuals": patch
---

The default step of the lines of `drawGlobeStill` comes from the size of the ball in the picture. It is the largest step that keeps each line within 1/2000 of the height of the picture from its curve. The still of the globe of canon goes from 59 kB to 15 kB with gzip. An explicit `step` keeps its value.
