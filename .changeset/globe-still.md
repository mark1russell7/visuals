---
"@mark1russell7/visuals": patch
---

The entry `./globe-still` draws a still of a globe with `drawGlobeStill`. The still is an SVG picture of the ball, its grid, its areas and the shade at its rim. The still uses the camera of a stage, so it agrees with the first picture of the globe of a stage with the same view. The entry imports no three.js, so a build in Node.js writes the still to a file. The plain types of a globe (`GlobeStyle`, `GlobeTheme`, `GlobeArea`, `GlobePoint` and `GlobeOptions`) are in a module with no three.js. The entries `./globe` and `./globe-still` give `globeExtent`, the extent of a globe for a view.
