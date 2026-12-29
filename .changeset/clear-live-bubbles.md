---
"@mark1russell7/visuals": patch
---

A bubble on a stage holds a live scene of its own:

- The new entry `/bubble-stage` has `createBubbleStage`: balls of clear glass with a flat floor. A tap or the key Enter flies into a bubble, and Escape flies back.
- The new entry `/bubble` has the content of a bubble as a reference, and the way into the bubbles as data (`openBubble`, `backBubble`, `trailText`, `readTrail`). It needs no `three`.
- `createCubes` of `/markers` draws each node as a cube and each edge as a row of cubes. `cubeForms` of `/marks` gives the same cubes as data.
- `createStage` gives a `FlyingStage`: a `Stage` with the new function `flyTo`, which moves the camera on a way of its own.
