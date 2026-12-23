# The focus ring of the flat charts

A press of a pointer in a flat chart shows no focus ring. The first key after the press and the key Tab show the ring. This page has the measured values of this rule in Chrome, Edge and Firefox.

## Why the charts have a rule of their own

A press in a chart gives the focus to a hidden slider, so that the arrow keys then operate on the chart. A browser matches `:focus-visible` for a slider also after a press, because a slider takes keys. Without a rule of the chart, each press shows the ring.

The view gives the slider the attribute `data-pressed` until the first key or the loss of the focus. The style sheet shows no ring with this attribute.

## The measure

The program [`focus-ring.ts`](../packages/site/bench/focus-ring.ts) opens the home page in each browser. For each chart, it does these steps:

1. It presses the plot with the mouse or with a touch.
2. It presses the key Shift, which changes no item of the chart.
3. It moves the focus away from the slider, then back with the key Tab.

After each step, it reads the outline that the browser draws. A read is one chart in one browser, at one width, with one kind of press. The [rule](../packages/site/bench/focus-ring-record.ts) has four conditions:

- The slider has the focus after the press.
- The press shows no ring.
- The first key shows the ring.
- The key Tab shows the ring.

## The values of 2026-12-23

The [run](https://github.com/mark1russell7/visuals/actions/runs/51334149682) used the commit `f091d96`. It read 8 charts at 1280 and 390 pixels: fan, lanes, line, bars, flow, queue, ranges and timeline. Each row has 16 reads.

| Browser | Press | Slider matches `:focus-visible` after the press | Ring after the press | Ring after the first key | Ring after Tab |
| --- | --- | --- | --- | --- | --- |
| Chrome 159.0.8154.58 | mouse | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |
| Chrome 159.0.8154.58 | touch | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |
| Edge 159.0.4402.55 | mouse | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |
| Edge 159.0.4402.55 | touch | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |
| Firefox 157.0 | mouse | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |
| Firefox 157.0 | touch | 16 of 16 | 0 of 16 | 16 of 16 | 16 of 16 |

- The 96 reads obey the rule, and no browser differs from the others.
- The slider matches `:focus-visible` after each of the 96 presses. Thus the attribute `data-pressed` is necessary in the three browsers.

## What the measure does not show

- It has no read of Safari, and no read of a real touch screen. The touch comes from the browser driver.
- It reads that an outline is there. It does not read the color or the contrast of the outline.

## A new run

The workflow [`focus-ring.yml`](../.github/workflows/focus-ring.yml) starts on each pull request. It measures only when the pull request changes the ring or the measure. This command starts it on a branch:

```sh
gh workflow run focus-ring.yml --ref <branch>
```

The run keeps the reads and a screenshot of each chart for 90 days. A read that breaks the rule makes the run red.
