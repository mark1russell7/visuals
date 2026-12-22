---
"@mark1russell7/visuals": patch
---

The lanes show live data.

- A chart has nine groups in place of three: three colors, each full, with stripes or with dots.
- A bar with an `id` keeps its element, its place in the lane and the choice of a person after `setLanes`. `setBar` also takes an `id`, and `onBar` also gives it.
- `used` shows the part of a bar that the work uses.
- `markers` are lines with a name.
- `capacitySteps` changes the capacity of a lane at a time.
- `setLanes` changes only the parts of the picture that are different.

New functions: `laneCapacity` and `lanesBases`. This is a patch release, because the version is below 1.0.0 and each change is a new feature with the old behavior as its default.
