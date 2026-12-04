---
"@mark1russell7/visuals": patch
---

A content of a stage can ask for its camera: its polar limits and the pan (`StageContent.camera`). The globe asks for `GLOBE_POLAR` and no pan. When the options `polar` and `pan` of the stage have no value, the stage uses the camera of each content. A stage that shows a globe and a flat map then gives each one its own limits. The options of the stage come first, so a stage that sets them does not change.
