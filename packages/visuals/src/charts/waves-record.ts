/**
 * The component record of the waves, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `time-series`. Each series is one signal with a card, and the prop `signals` gives its unit and its limit.
 *
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const WAVES_RECORD = {
  id: "chart.waves",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Live signals",
  hint: "One small card for each signal: its last value, its state against a limit, and its values over time on one shared time.",
  icon: ["M3 15c3-8 6-8 9 0s6 8 9 0", "M3 20h18", "M3 6h18"],
  layer: "chart",
  order: 14,
  accepts: [{ shape: "time-series", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      unit: { type: "string", minLength: 1, description: "The unit of the values of each signal with no unit, for example %." },
      worstFirst: { type: "boolean", description: "With true, the cards have the worst signal first." },
      signals: {
        type: "array",
        description: "The signals with a unit or a limit, in the order of the cards. A signal with no row has no reading.",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, description: "The name of the series of the signal." },
            unit: { type: "string", minLength: 1, description: "The unit of the values." },
            near: { type: "number", description: "The value from which the signal is near its limit." },
            over: { type: "number", description: "The value from which the signal is over its limit. With no value, the signal has no limit." },
            zero: { type: "boolean", description: "With true, the wave starts at the value 0." },
            top: { type: "number", description: "The least value of the top of the wave, for example 100 for a percent." },
          },
        },
      },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["time"], properties: { time: { type: ["number", "null"] } } },
      says: "A person chose a time, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/waves.js", export: "mountWaves" },
  fits: [
    { words: ["live", "signal", "signals", "sensor", "sensors", "telemetry", "gauge", "gauges"], weight: 3 },
    { words: ["limit", "threshold", "temperature", "load", "machine", "machines", "health"], weight: 2 },
  ],
  preview: {
    props: {
      label: "The state of the machine",
      signals: [
        { name: "Processor", unit: "%", near: 70, over: 90, zero: true, top: 100 },
        { name: "Temperature", unit: "°C", near: 75, over: 85 },
      ],
    },
    rows: {
      points: [
        { time: "2026-12-05T09:00:00Z", value: 22, series: "Processor" },
        { time: "2026-12-05T09:01:00Z", value: 41, series: "Processor" },
        { time: "2026-12-05T09:02:00Z", value: 93, series: "Processor" },
        { time: "2026-12-05T09:03:00Z", value: 74, series: "Processor" },
        { time: "2026-12-05T09:00:00Z", value: 48, series: "Temperature" },
        { time: "2026-12-05T09:01:00Z", value: 51, series: "Temperature" },
        { time: "2026-12-05T09:02:00Z", value: 63, series: "Temperature" },
        { time: "2026-12-05T09:03:00Z", value: 66, series: "Temperature" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { points: [{ time: "2026-12-05", value: 1 }] } },
      { props: { unit: "W", worstFirst: true, signals: [{ name: "Rack", over: 900 }] }, rows: { points: [{ time: 0, value: 410, series: "Rack" }, { time: 60_000, value: 430, series: "Rack" }] } },
    ],
    misfit: [
      { props: {}, rows: { points: [{ time: 0, value: "hot" }] }, field: "/rows/points/0/value" },
      { props: { signals: [{ over: 3 }] }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/signals/0/name" },
      { props: { signals: [{ name: "A", over: "3" }] }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/signals/0/over" },
      { props: { colour: "red" }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;
