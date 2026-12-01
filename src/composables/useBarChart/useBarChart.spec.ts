import { enableAutoUnmount, mount } from '@vue/test-utils'
import { ref, type Ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { CHART_CONFIG_KEY, type ChartConfig } from '@/composables/useChartConfig'
import {
  isBarSeries,
  useBarChart,
  type BarData,
  type BarMode,
  type BarOrientation,
} from './index'

enableAutoUnmount(afterEach)

interface BarChartOptions {
  orientation?: Ref<BarOrientation>
  mode?: Ref<BarMode>
  width?: Ref<number>
  height?: Ref<number>
  xTickFormatter?: Ref<string | ((value: number) => string)>
  yTickFormatter?: Ref<string | ((value: number) => string)>
  percentageAxis?: Ref<boolean>
  config?: ChartConfig
}

function createBarChart(data: Ref<BarData | undefined>, options: BarChartOptions = {}) {
  let chart: ReturnType<typeof useBarChart> | undefined
  mount({
    setup() {
      chart = useBarChart(
        data,
        options.orientation ?? ref('vertical'),
        options.mode ?? ref('grouped'),
        options.width ?? ref(240),
        options.height ?? ref(120),
        options.xTickFormatter,
        options.yTickFormatter,
        options.percentageAxis,
      )
      return {}
    },
    template: '<div />',
  }, {
    global: {
      provide: {
        [CHART_CONFIG_KEY]: options.config ?? { isDarkMode: ref(false) },
      },
    },
  })

  if (!chart) throw new Error('Failed to create bar-chart composable scope')
  return chart
}

describe('isBarSeries', () => {
  it('distinguishes single-series, multi-series, and empty data', () => {
    expect(isBarSeries([{ label: 'A', value: 1 }])).toBe(false)
    expect(isBarSeries([{ label: 'A', data: [] }])).toBe(true)
    expect(isBarSeries([])).toBe(false)
  })
})

describe('useBarChart', () => {
  it.each([
    'vertical',
    'horizontal',
  ] as const)('positions single-series %s bars and applies custom value formatting', (orientation) => {
    const chart = createBarChart(ref([
      { label: 'A', value: 10, color: '#123456' },
      { label: 'B', value: 20 },
    ]), {
      orientation: ref(orientation),
      xTickFormatter: ref((value) => `x${value}`),
      yTickFormatter: ref((value) => `y${value}`),
    })

    expect(chart.bars.value).toHaveLength(2)
    expect(chart.bars.value[0]).toMatchObject({ color: '#123456', label: 'A', value: 10 })
    expect(chart.bars.value[0]?.width).toBeGreaterThan(0)
    expect(chart.bars.value[0]?.height).toBeGreaterThan(0)
    if (orientation === 'vertical') {
      expect(chart.bars.value[0]?.x).toBeGreaterThan(0)
      expect(chart.bars.value[0]?.y).toBeGreaterThan(0)
    } else {
      expect(chart.bars.value[0]?.x).toBe(0)
      expect(chart.bars.value[0]?.y).toBeGreaterThan(0)
    }
    expect(chart.bars.value[1]?.color).toBe('var(--color-blue-600)')
    expect(chart.legendItems.value).toEqual([])

    const valueAxis = orientation === 'vertical' ? chart.yAxis.value : chart.xAxis.value
    const formatter = valueAxis.tickFormat()
    expect(formatter?.(10)).toBe(orientation === 'vertical' ? 'y10' : 'x10')
  })

  it('aligns grouped series to the union of categories and fills absent values with zero', () => {
    const chart = createBarChart(ref([
      { id: 'alpha', label: 'Alpha', data: [{ label: 'A', value: 5 }] },
      { id: 'beta', label: 'Beta', data: [{ label: 'B', value: 7 }] },
    ]))

    expect(chart.categoryScale.value.domain()).toEqual(['A', 'B'])
    expect(chart.bars.value.map(({ label, seriesName, value }) => ({ label, seriesName, value }))).toEqual([
      { label: 'A', seriesName: 'Alpha', value: 5 },
      { label: 'A', seriesName: 'Beta', value: 0 },
      { label: 'B', seriesName: 'Alpha', value: 0 },
      { label: 'B', seriesName: 'Beta', value: 7 },
    ])
    expect(chart.legendItems.value.map(({ label }) => label)).toEqual(['Alpha', 'Beta'])
  })

  it.each(['vertical', 'horizontal'] as const)(
    'stacks %s series and expands percentage scaling past 100 when needed',
    (orientation) => {
      const chart = createBarChart(ref([
        { label: 'A', data: [{ label: 'Category', value: 70 }] },
        { label: 'B', data: [{ label: 'Category', value: 50 }] },
      ]), {
        orientation: ref(orientation),
        mode: ref('stacked'),
        percentageAxis: ref(true),
      })
      const scale = orientation === 'vertical' ? chart.yAxis.value.scale() : chart.xAxis.value.scale()

      expect(chart.bars.value).toHaveLength(2)
      expect(scale.domain()[1]).toBeGreaterThanOrEqual(120)
      expect(chart.bars.value[0]?.seriesName).toBe('A')
      expect(chart.bars.value[1]?.seriesName).toBe('B')
      expect(chart.bars.value[0]?.height ?? chart.bars.value[0]?.width).toBeGreaterThan(0)
      expect(chart.bars.value[1]?.height ?? chart.bars.value[1]?.width).toBeGreaterThan(0)
    },
  )

  it('reacts to data, dimensions, and theme changes while honoring explicit series colors', () => {
    const data = ref<BarData | undefined>([
      { label: 'A', data: [{ label: 'Category', value: 10 }] },
    ])
    const isDarkMode = ref(false)
    const width = ref(240)
    const chart = createBarChart(data, {
      width,
      config: {
        isDarkMode,
        colors: { light: ['#111111'], dark: ['#eeeeee'] },
      },
    })

    expect(chart.bars.value[0]?.color).toBe('#111111')
    expect(chart.xAxis.value.scale().range()).toEqual([0, 240])
    isDarkMode.value = true
    expect(chart.bars.value[0]?.color).toBe('#eeeeee')
    width.value = 360
    expect(chart.xAxis.value.scale().range()).toEqual([0, 360])

    data.value = [{ label: 'A', color: { light: '#abcdef', dark: '#fedcba' }, data: [{ label: 'Category', value: 20 }] }]
    expect(chart.bars.value[0]?.color).toBe('#fedcba')
    data.value = undefined
    expect(chart.bars.value).toEqual([])
    expect(chart.legendItems.value).toEqual([])
  })

  it('uses the percentage domain at or below 100 and returns no bars for empty data', () => {
    const data = ref<BarData | undefined>([])
    const chart = createBarChart(data, { percentageAxis: ref(true) })

    expect(chart.bars.value).toEqual([])
    expect(chart.categoryScale.value.domain()).toEqual([])

    data.value = [{ label: 'A', value: 65 }]
    expect(chart.yAxis.value.scale().domain()).toEqual([0, 100])
  })
})
