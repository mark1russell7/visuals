---
"@mark1russell7/visuals": patch
---

The line chart and the table of a shape record each render when the page gives the option `telemetry`. Each render gets the span `visuals.chart.render` with the kind, the cause, the state and the count of the marks. It also gets a point of the count `visuals.chart.renders` and of the time `visuals.chart.render.duration`. The new entry `/charts/otel` has `chartTelemetry`, which gives the tracer and the meter from the providers that otel-ts registers. `mountLine` takes the same input `telemetry`. With no telemetry, a render records nothing. `@opentelemetry/api` is now a dependency, for the entry `/charts/otel` only.
