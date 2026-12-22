// The entry `./charts/core`: the parts that each chart uses. The entry of each chart loads this code one time.
export { axisPart, axisText, fixedAxis, logAxis, niceAxis, tickStep, tightAxis, valueText, type AxisRule, type AxisScale, type ChartAxis, type LogAxisRule } from "./axis.ts";
export { plotOf, type ChartInset, type ChartSize, type ChartTick } from "./frame.ts";
export { CHART_WORDS, type ChartWords } from "./words.ts";
export { type ChartMount, type ChartMountInput, type ChartTheme } from "./mount-parts.ts";
export { CHART_LOGGER, CHART_LOG_ATTRIBUTES, CHART_OMISSION_MESSAGE, logOmissions, type ChartLogger } from "./log.ts";
export { drawnReferences, referenceOmissions, usedLimits, type AxisLimits, type ChartOmission, type ChartReference, type UsedLimits } from "./parts.ts";
export { SELECTION_WORDS, createSelection, type ChartSelection, type Selection, type SelectionWords } from "./selection.ts";
export { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE, renderTelemetry, type ChartAttributes, type ChartCounter, type ChartHistogram, type ChartMeter, type ChartMetricOptions, type ChartRenderCause, type ChartSpan, type ChartTelemetry, type ChartTracer, type ChartRender, type ChartRenderFacts } from "./telemetry.ts";
