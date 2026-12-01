import SdsBarChart from './BarChart.vue'
import { formatPercent } from '@/helpers/charts'

export default {
  title: 'Components/Data Visualization/Bar Chart',
  parameters: {
    docs: {
      description: {
        component: 'A flexible bar chart component that renders single-series or multi-series data in vertical or horizontal orientation, with support for grouped or stacked modes and optional x- and y-axis labels.',
      },
    },
  },
  component: SdsBarChart,
  argTypes: {
    orientation: {
      options: ['vertical', 'horizontal'],
      control: { type: 'select' },
      description: 'Bar orientation: "vertical" (bars grow upward) or "horizontal" (bars grow rightward).',
    },
    mode: {
      options: ['grouped', 'stacked'],
      control: { type: 'select' },
      description: 'Display mode for multi-series data: "grouped" (side-by-side) or "stacked" (layered).',
    },
    legendOrientation: {
      options: ['horizontal', 'vertical'],
      control: { type: 'select' },
      description: 'Legend layout direction.',
    },
    legendPosition: {
      options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      control: { type: 'select' },
      description: 'Legend position in the chart container.',
    },
    height: {
      control: { type: 'number' },
      description: 'Chart height in pixels. Ignored if aspectRatio is set.',
    },
    showTooltip: {
      control: { type: 'boolean' },
      description: 'Show tooltip on bar hover.',
    },
    showLegend: {
      control: { type: 'boolean' },
      description: 'Display the legend.',
    },
    showGrid: {
      control: { type: 'boolean' },
      description: 'Show gridlines behind the bars, aligned to value-axis ticks.',
    },
    animate: {
      control: { type: 'boolean' },
      description: 'Animate bars on mount and data changes.',
    },
    title: {
      control: { type: 'text' },
      description: 'Optional chart title.',
    },
    xAxisLabel: {
      control: { type: 'text' },
      description: 'Optional horizontal label below the x-axis.',
    },
    yAxisLabel: {
      control: { type: 'text' },
      description: 'Optional vertical label beside the y-axis.',
    },
    xTickFormatter: {
      control: { type: 'text' },
      description: 'D3 format specifier for x-axis numeric ticks.',
    },
    yTickFormatter: {
      control: { type: 'text' },
      description: 'D3 format specifier for y-axis numeric ticks.',
    },
  },
}

// ── Single-series: 2025 market share ─────────────────────────────────────────
// Source: StatCounter Global Stats – Desktop, worldwide, 2025
const browserShare2025 = [
  { label: 'Chrome', value: 65.8 },
  { label: 'Safari', value: 18.2 },
  { label: 'Edge', value: 5.0 },
  { label: 'Firefox', value: 2.7 },
  { label: 'Others', value: 8.3 },
]

// ── Multi-series: per-browser share across 2020 – 2025 ────────────────────────
// Source: StatCounter Global Stats – Desktop, worldwide
// Series = browsers; x-axis = years
const browserShareBySeries = [
  {
    label: 'Chrome',
    data: [
      { label: '2020', value: 68.3 },
      { label: '2021', value: 66.9 },
      { label: '2022', value: 65.1 },
      { label: '2023', value: 63.5 },
      { label: '2024', value: 65.2 },
      { label: '2025', value: 65.8 },
    ],
  },
  {
    label: 'Safari',
    data: [
      { label: '2020', value: 16.9 },
      { label: '2021', value: 18.2 },
      { label: '2022', value: 18.8 },
      { label: '2023', value: 19.9 },
      { label: '2024', value: 18.5 },
      { label: '2025', value: 18.2 },
    ],
  },
  {
    label: 'Edge',
    data: [
      { label: '2020', value: 3.1 },
      { label: '2021', value: 3.4 },
      { label: '2022', value: 3.9 },
      { label: '2023', value: 4.6 },
      { label: '2024', value: 5.1 },
      { label: '2025', value: 5.0 },
    ],
  },
  {
    label: 'Firefox',
    data: [
      { label: '2020', value: 4.1 },
      { label: '2021', value: 3.7 },
      { label: '2022', value: 3.2 },
      { label: '2023', value: 2.9 },
      { label: '2024', value: 2.8 },
      { label: '2025', value: 2.7 },
    ],
  },
  {
    label: 'Others',
    data: [
      { label: '2020', value: 7.6 },
      { label: '2021', value: 7.8 },
      { label: '2022', value: 9.0 },
      { label: '2023', value: 9.1 },
      { label: '2024', value: 8.4 },
      { label: '2025', value: 8.3 },
    ],
  },
]

// ── Restructure: years as series, browsers as categories ─────────────────────
// X-axis: browsers, Grouped bars: years (2020-2025 for each browser)
const browserShareByYearSeries = (() => {
  const browsers = ['Chrome', 'Safari', 'Others', 'Edge', 'Firefox']
  const years = ['2020', '2021', '2022', '2023', '2024', '2025']

  return years.map((year) => ({
    label: year,
    data: browsers.map((browserName) => {
      const browserSeries = browserShareBySeries.find((s) => s.label === browserName)
      const dataPoint = browserSeries?.data.find((d) => d.label === year)
      return {
        label: browserName,
        value: dataPoint?.value ?? 0,
      }
    }),
  }))
})()

const Template = (args) => ({
  components: { SdsBarChart },
  setup() {
    return { args }
  },
  template: `
    <sds-bar-chart v-bind="args" />
  `,
})

export const Default = Template.bind({})
Default.storyName = 'Default'
Default.args = {
  data: browserShare2025,
  percentageAxis: true,
  title: 'Browser Market Share - Desktop, 2025 (Vertical)',
  xAxisLabel: 'Browser',
  yAxisLabel: 'Percentage',
  yTickFormatter: formatPercent,
}
Default.parameters = {
  docs: {
    description: {
      story: 'Axis titles are optional. This example labels both axes; omit either prop to hide that label.',
    },
  },
}

export const VerticalStacked = Template.bind({})
VerticalStacked.storyName = 'Stacked Column Chart'
VerticalStacked.args = {
  data: browserShareBySeries,
  percentageAxis: true,
  orientation: 'vertical',
  mode: 'stacked',
  showLegend: true,
  legendPosition: 'top-right',
  showTooltip: true,
  title: 'Browser Market Share by Year - Vertical Multi-Series Stacked',
  xAxisLabel: 'Year',
  yAxisLabel: 'Percentage',
  yTickFormatter: formatPercent,
}

export const VerticalGrouped = Template.bind({})
VerticalGrouped.storyName = 'Grouped Column Chart'
VerticalGrouped.args = {
  data: browserShareByYearSeries,
  percentageAxis: true,
  orientation: 'vertical',
  mode: 'grouped',
  showLegend: true,
  legendPosition: 'top-right',
  showTooltip: true,
  title: 'Browser Market Share by Year - Vertical Multi-Series Grouped (Years as Series)',
  xAxisLabel: 'Browser',
  yAxisLabel: 'Percentage',
  yTickFormatter: formatPercent,
}