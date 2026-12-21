---
"@mark1russell7/visuals": patch
---

The lens bar and the rollout get component records for the catalog of splay: `LENSES_RECORD` and `ROLLOUT_RECORD` in the entry `./charts/catalog`. Each reads the shape `options`. Their live components are `mountLensBar` in `./charts/lenses` and `mountRollout` in `./charts/rollout`. `SCRUBBER_STYLE` now comes from the file `styles/scrubber.css` at build time, with the same text. PATCH: new backward compatible features before 1.0.0.
