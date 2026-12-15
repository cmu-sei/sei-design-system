import type { ComputedRef, Ref } from 'vue'
import type { ChartLegendItem } from '@/components'
import type { AxisDomain } from '@/lib/d3'
import { useChartAxis } from '@/composables/useChartAxis'
import { useDarkMode } from '@/composables/useDarkMode'
import { useChartConfig } from '@/composables/useChartConfig'
import { BAND_PADDING } from '@/helpers/charts/constants'
import { heatmapColors, heatmapColorsDark } from '@/helpers/charts/colors'
import { scaleBand, scaleQuantize, max } from '@/lib/d3'

/** A value at the intersection of two categorical axes. Negative values are not supported. */
export interface HeatmapCell {
  x: string
  y: string
  value: number
}

/** Ordered palettes for each theme; the first color is reserved for zero. */
export interface HeatmapColors {
  light: string[]
  dark: string[]
}

/** Positioned cell with its resolved color, legend bin, and original data. */
export interface HeatmapRect {
  x: number
  y: number
  width: number
  height: number
  color: string
  binIndex: number
  data: HeatmapCell
}

/** Cell data augmented with the color and legend bin used for display. */
export interface HeatmapTooltipData extends HeatmapCell {
  color: string
  binIndex: number
}

/** Legend entry with its stable bin index and numeric range; zero has range [0, 0]. */
export interface HeatmapLegendItem extends ChartLegendItem {
  binIndex: number
  range: [number, number]
}

/** Reactive tick filters and formatters; these do not filter cells or change category order. */
export interface HeatmapAxisOptions {
  xTickFormatter?: Ref<((value: AxisDomain) => string) | undefined> | ComputedRef<((value: AxisDomain) => string) | undefined>
  xTickValues?: Ref<string[] | undefined> | ComputedRef<string[] | undefined>
  yTickFormatter?: Ref<((value: AxisDomain) => string) | undefined> | ComputedRef<((value: AxisDomain) => string) | undefined>
  yTickValues?: Ref<string[] | undefined> | ComputedRef<string[] | undefined>
}

/** Optional fixed cell size and gap; without a fixed size, bands fill the available plot. */
export interface HeatmapLayoutOptions {
  fixedCellSize?: number
  cellGap?: number
}

interface HeatmapColorScale {
  (value: number): string
  domain: () => [number, number]
  range: () => string[]
  invertExtent: (color: string) => [number, number]
}

/**
 * Calculates the span of equally sized cells with gaps only between cells.
 * @param count - Number of cells.
 * @param cellSize - Size of each cell.
 * @param gap - Space between adjacent cells.
 * @returns Grid span, or zero when there are no cells.
 */
export function heatmapGridSize(count: number, cellSize: number, gap: number): number {
  return count > 0 ? count * cellSize + (count - 1) * gap : 0
}

function toDomain(values: string[]): string[] {
  return [...new Set(values)]
}

function formatRangeValue(value: number): string {
  if (Number.isInteger(value)) return String(value)
  const abs = Math.abs(value)
  const fractionDigits = abs >= 10 ? 1 : 2
  return value
    .toFixed(fractionDigits)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*[1-9])0+$/, '$1')
}

/**
 * Derives reactive cell geometry, axes, colors, and legend entries for a categorical heatmap.
 *
 * Categories retain their first-seen order and sparse data remains sparse. Zero uses the first
 * palette color exclusively; positive values are quantized across the remaining colors from zero
 * to the data maximum. Negative values are not supported. The zero legend entry is included even
 * when no cell has a zero value.
 *
 * Palette precedence is the local override, chart configuration, then theme defaults. An empty
 * selected palette falls back to theme defaults; if no distinct positive color remains, a default
 * positive color is used. With fixed-size cells, the grid is anchored to the bottom of the plot.
 *
 * @param data - Reactive nonnegative heatmap values and their x/y categories.
 * @param innerWidth - Reactive available plot width.
 * @param innerHeight - Reactive available plot height.
 * @param colors - Optional reactive light and dark palette override.
 * @param axisOptions - Optional reactive tick values and formatters for each axis.
 * @param layoutOptions - Optional fixed cell size and gap.
 * @returns Computed cells, x/y axis generators, legend items, and a color scale with domain,
 * range, and inverse-extent accessors.
 */
export function useHeatmapChart(
  data: Ref<HeatmapCell[]> | ComputedRef<HeatmapCell[]>,
  innerWidth: Ref<number> | ComputedRef<number>,
  innerHeight: Ref<number> | ComputedRef<number>,
  colors?: Ref<HeatmapColors | undefined> | ComputedRef<HeatmapColors | undefined>,
  axisOptions?: HeatmapAxisOptions,
  layoutOptions?: HeatmapLayoutOptions,
) {
  const _bodyDark = useDarkMode()
  const config = useChartConfig()
  const isDark = computed(() => config.isDarkMode?.value ?? _bodyDark.value)

  const palette = computed(() => {
    const override = colors?.value
    const configured = config.colors
    const active = isDark.value
      ? (override?.dark ?? configured?.dark ?? heatmapColorsDark)
      : (override?.light ?? configured?.light ?? heatmapColors)

    return active.length > 0 ? active : isDark.value ? heatmapColorsDark : heatmapColors
  })

  const xDomain = computed(() => toDomain(data.value.map((d) => d.x)))
  const yDomain = computed(() => toDomain(data.value.map((d) => d.y)))

  const xScale = computed(() =>
    layoutOptions?.fixedCellSize
      ? scaleBand<string>()
        .domain(xDomain.value)
        .range([0, heatmapGridSize(xDomain.value.length, layoutOptions.fixedCellSize, layoutOptions.cellGap ?? 0)])
        .paddingInner(xDomain.value.length > 1
          ? (layoutOptions.cellGap ?? 0) / (layoutOptions.fixedCellSize + (layoutOptions.cellGap ?? 0))
          : 0)
      : scaleBand<string>().domain(xDomain.value).range([0, innerWidth.value]).padding(BAND_PADDING),
  )

  const yScale = computed(() => {
    if (!layoutOptions?.fixedCellSize) {
      return scaleBand<string>().domain(yDomain.value).range([0, innerHeight.value]).padding(BAND_PADDING)
    }
    const gap = layoutOptions.cellGap ?? 0
    const gridHeight = heatmapGridSize(yDomain.value.length, layoutOptions.fixedCellSize, gap)
    return scaleBand<string>()
      .domain(yDomain.value)
      .range([innerHeight.value - gridHeight, innerHeight.value])
      .paddingInner(yDomain.value.length > 1 ? gap / (layoutOptions.fixedCellSize + gap) : 0)
  })

  const valueExtent = computed<[number, number]>(() => {
    if (!data.value.length) return [0, 1]
    const maxValue = max(data.value, (d) => d.value) ?? 0
    // Keep zero on the first palette color; revisit with a diverging scale if negative values are supported.
    return [0, maxValue > 0 ? maxValue : 1]
  })

  const positiveColorScale = computed(() => {
    const zeroColor = palette.value[0]
    const positivePalette = palette.value.slice(1).filter((color) => color !== zeroColor)
    const fallbackPalette = isDark.value ? heatmapColorsDark : heatmapColors
    const fallbackPositiveColor = fallbackPalette.slice(1).find((color) => color !== zeroColor)
    const range = positivePalette.length > 0
      ? positivePalette
      : fallbackPositiveColor
        ? [fallbackPositiveColor]
        : []
    return scaleQuantize<string>()
      .domain(valueExtent.value)
      .range(range)
  })

  const colorScale = computed<HeatmapColorScale>(() => {
    const zeroColor = palette.value[0]
    const positiveScale = positiveColorScale.value
    const scale: HeatmapColorScale = (value) => value === 0 ? zeroColor : positiveScale(value)
    scale.domain = () => positiveScale.domain()
    scale.range = () => [zeroColor, ...positiveScale.range()]
    scale.invertExtent = (color) =>
      color === zeroColor ? [0, 0] : positiveScale.invertExtent(color)
    return scale
  })

  const rangeColors = computed(() => colorScale.value.range())
  const rangeIndex = computed(() => new Map(rangeColors.value.map((color, i) => [color, i])))

  const cells = computed<HeatmapRect[]>(() =>
    data.value.map((cell) => {
      const bandWidth = xScale.value.bandwidth()
      const bandHeight = yScale.value.bandwidth()
      const color = colorScale.value(cell.value)
      const binIndex = cell.value === 0 ? 0 : rangeIndex.value.get(color) ?? 0
      return {
        x: xScale.value(cell.x) ?? 0,
        y: yScale.value(cell.y) ?? 0,
        width: bandWidth,
        height: bandHeight,
        color,
        binIndex,
        data: cell
      }
    })
  )

  const xAxis = useChartAxis(
    computed(() => xScale.value),
    computed(() => 'top' as const),
    undefined,
    undefined,
    computed(() => axisOptions?.xTickFormatter?.value),
    computed(() => axisOptions?.xTickValues?.value)
  )

  const yAxis = useChartAxis(
    computed(() => yScale.value),
    computed(() => 'left' as const),
    undefined,
    undefined,
    computed(() => axisOptions?.yTickFormatter?.value),
    computed(() => axisOptions?.yTickValues?.value)
  )

  // The zero swatch is always included for now; filter it here if the legend should only show observed values.
  const legendItems = computed<HeatmapLegendItem[]>(() =>
    rangeColors.value.map((color, i) => {
      const [start, end] = colorScale.value.invertExtent(color)
      const range: [number, number] = [start ?? valueExtent.value[0], end ?? valueExtent.value[1]]
      return {
        label: i === 0 ? '0' : `${i === 1 ? '>0' : formatRangeValue(range[0])} - ${formatRangeValue(range[1])}`,
        color,
        range,
        binIndex: i
      }
    })
  )

  return {
    cells,
    xAxis,
    yAxis,
    legendItems,
    colorScale
  }
}