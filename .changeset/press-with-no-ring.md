---
"@mark1russell7/visuals": patch
---

A press of a pointer in a flat chart shows no focus ring. A browser shows the ring of a slider after each focus, and a press gives the focus to the slider of the chart. The view now gives the slider the attribute `data-pressed` until the first key or the loss of the focus, and the style sheet shows no ring with it. The key Tab and the first key after a press show the ring as before. A page with its own copy of the ring rules can add `:not([data-pressed])` to them. PATCH: a correction before 1.0.0.
