<template>
  <div
    class="sds-bar-chart w-full"
    @mouseleave="onChartLeave"
  >
    <BaseChart
      v-model:hovered-index="hoveredIndex"
      class="[&_.sds-chart-axis_.domain]:hidden [&_.sds-chart-axis_.tick_line]:hidden"
      :height="props.height"
      :aspect-ratio="props.aspectRatio"
      :margin="resolvedMargin"
      :legend="{
        items: legendItems,
        orientation: props.legendOrientation,
        position: props.legendPosition,
      }"
      :show-legend="props.showLegend"
      :title="props.title"
      :x-axis-label="props.xAxisLabel"
      :y-axis-label="props.yAxisLabel"
      :tooltip-visible="props.showTooltip ? tooltip.visible.value : undefined"
      :tooltip-x="tooltip.x.value"
      :tooltip-y="tooltip.y.value"
      :x-axis="xAxisWithoutTicks"
      :y-axis="yAxisWithoutTicks"
    >
      <template #default="{ innerWidth, innerHeight, containerWidth }">
        <g
          v-if="innerWidth > 0"
          ref="barsGroupRef"
          :transform="`translate(${resolvedMargin.left}, ${resolvedMargin.top})`"
          @mouseleave="hoveredCategoryLabel = null"
        >
          <rect
            v-if="hoveredCategoryBackground"
            data-id="sds-bar-chart-hover-background"
            :x="hoveredCategoryBackground.x"
            :y="hoveredCategoryBackground.y"
            :width="hoveredCategoryBackground.width"
            :height="hoveredCategoryBackground.height"
            class="pointer-events-none fill-gray-100/50 dark:fill-gray-900/50"
            role="none"
          />
          <template v-if="props.showGrid">
            <line
              v-for="(position, gridIndex) in computeGridLines(innerWidth, innerHeight, containerWidth)"
              :key="`bar-grid-${gridIndex}`"
              :data-id="props.orientation === 'horizontal' ? 'sds-grid-line-x' : 'sds-grid-line-y'"
              :x1="props.orientation === 'horizontal' ? position : 0"
              :y1="props.orientation === 'horizontal' ? 0 : position"
              :x2="props.orientation === 'horizontal' ? position : innerWidth"
              :y2="props.orientation === 'horizontal' ? innerHeight : position"
              class="stroke-current text-gray-100 dark:text-gray-900 pointer-events-none"
              role="none"
              stroke-width="1"
            />
          </template>
          <rect
            v-for="category in categoryHoverTargets"
            :key="category.label"
            data-id="sds-bar-chart-hover-target"
            :x="category.x"
            :y="category.y"
            :width="category.width"
            :height="category.height"
            fill="transparent"
            role="none"
            @mouseenter="hoveredCategoryLabel = category.label"
            @mousemove="hoveredCategoryLabel = category.label"
          />
          <!-- Bars (rendered first so axes paint on top of bar edges) -->
          <rect
            v-for="(bar, i) in computeBars(innerWidth, innerHeight, containerWidth)"
            :key="i"
            :x="bar.x"
            :y="bar.y"
            :width="bar.width"
            :height="bar.height"
            :fill="bar.color"
            class="transition-[opacity,filter] duration-100"
            :class="
              hoveredIndex !== null && getBarSeriesIndex(bar) !== hoveredIndex
                ? 'opacity-40'
                : 'opacity-100'
            "
            role="img"
            :aria-label="`${bar.label}${bar.seriesName ? ` – ${bar.seriesName}` : ''}: ${bar.value}`"
            @mouseenter="(e) => onBarEnter(e, bar)"
            @mousemove="(e) => onBarMove(e, bar)"
          />
        </g>
      </template>

      <template 
        v-if="props.showTooltip" 
        #tooltip
      >
        <!-- @slot Custom bar tooltip content. @binding data, formatValue -->
        <slot 
          name="tooltip" 
          :data="tooltip.data.value" 
          :format-value="resolvedFormatter"
        >
          <ChartTooltipContent
            v-if="tooltip.data.value"
            :title="tooltip.data.value.label"
            :label="tooltip.data.value.seriesName"
            :datapoint="resolvedFormatter(tooltip.data.value.value)"
            :color="hasDistinctColors ? tooltip.data.value.color : undefined"
          />
        </slot>
      </template>

      <template
        v-if="$slots.legend" 
        #legend="slotProps"
      >
        <!-- @slot Custom legend content. @binding items, hoveredIndex, plotLeft, updateHoveredIndex -->
        <slot 
          name="legend" 
          v-bind="slotProps" 
        />
      </template>
    </BaseChart>
  </div>
</template>

<script setup lang="ts">
import type {
  BarData,
  BarRect,
  BarTooltipData,
  BarOrientation,
  BarMode,
} from '@/composables/useBarChart'
import type { ChartMargin } from '@/helpers/charts'
import type { ChartLegendPosition, ChartLegendOrientation } from '../index.ts'
import { DEFAULT_BAR_CHART_MARGIN } from '@/helpers/charts/constants'
import { hasMultipleColors } from '@/helpers/charts/hasMultipleColors'
import { format, select, easeCubicOut } from '@/lib/d3'
import { useBarChart, isBarSeries } from '@/composables/useBarChart'
import { useHoveredIndex } from '@/composables/useHoveredIndex'
import { useTooltip } from '@/composables/useTooltip'
import BaseChart from '../BaseChart'
import ChartTooltipContent from '../ChartTooltip/ChartTooltipContent.vue'

interface BarChartProps {
  /** Single-series items or named multi-series data; the data shape determines the chart type. */
  data?: BarData
  /** Vertical bars extend upward from the bottom axis; horizontal bars extend rightward from the left axis. @default 'vertical' */
  orientation?: BarOrientation
  /** Places multi-series bars side-by-side or stacks them within each category. @default 'grouped' */
  mode?: BarMode
  /** Chart height in pixels when aspectRatio is not provided. @default 360 */
  height?: number
  /** Inner chart margins in pixels. When omitted, horizontal charts measure category labels to determine the left margin. */
  margin?: ChartMargin
  /** Accessible chart title rendered inside the SVG. */
  title?: string
  /** Optional horizontal label displayed below the x-axis. */
  xAxisLabel?: string
  /** Optional vertical label displayed beside the y-axis. */
  yAxisLabel?: string
  /** Enables bar tooltips; category highlighting remains active when disabled. @default true */
  showTooltip?: boolean
  /** Toggles gridlines behind the bars, aligned to value-axis ticks. @default true */
  showGrid?: boolean
  /** When provided, height is derived as containerWidth / aspectRatio. */
  aspectRatio?: number
  /** D3 format string or function for value-axis ticks in horizontal charts. @default '~s' */
  xTickFormatter?: string | ((value: number) => string)
  /** D3 format string or function for value-axis ticks in vertical charts. @default '~s' */
  yTickFormatter?: string | ((value: number) => string)
  /** D3 format string or function for tooltip values; defaults to the active value-axis tick formatter. */
  tooltipValueFormat?: string | ((value: number) => string)
  /** Uses a 0–100 value axis for percentage-point data, expanding when values or stacked totals exceed 100. Does not format labels. @default false */
  percentageAxis?: boolean
  /** Animates bar dimensions when the plot first receives a width and when the data reference changes. @default false */
  animate?: boolean
  /** Whether to display the legend. @default false */
  showLegend?: boolean
  /** Legend items layout direction. @default 'horizontal' */
  legendOrientation?: ChartLegendOrientation
  /** Legend position in the chart container. @default 'top-right' */
  legendPosition?: ChartLegendPosition
}

defineOptions({ 
  name: 'SdsBarChart' 
})

const props = withDefaults(defineProps<BarChartProps>(), {
  data: undefined,
  orientation: 'vertical',
  mode: 'grouped',
  height: 360,
  margin: undefined,
  title: undefined,
  xAxisLabel: undefined,
  yAxisLabel: undefined,
  showTooltip: true,
  showGrid: true,
  aspectRatio: undefined,
  xTickFormatter: '~s',
  yTickFormatter: '~s',
  tooltipValueFormat: undefined,
  percentageAxis: false,
  animate: false,
  showLegend: false,
  legendOrientation: 'horizontal',
  legendPosition: 'top-right',
})

const containerWidthRef = ref(0)
/**
 * Uses explicit margins when provided. Otherwise, horizontal charts measure the
 * first series' category labels (or the single-series labels) to size the left margin.
 */
const resolvedMargin = computed<ChartMargin>(() => {
  if (props.margin) return props.margin
  if (props.orientation !== 'horizontal') return DEFAULT_BAR_CHART_MARGIN

  const labels = props.data
    ? isBarSeries(props.data)
      ? (props.data[0]?.data.map((d) => d.label) ?? [])
      : props.data.map((d) => d.label)
    : []

  let measuredPx = 0
  if (labels.length) {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.font = '14px sans-serif'
      measuredPx = Math.max(...labels.map((l) => ctx.measureText(l).width))
    }
  }

  const ideal = Math.ceil(measuredPx) + 20
  // Limit measured label space to 40% of the container, while retaining the default minimum.
  const cap = containerWidthRef.value > 0 ? Math.floor(containerWidthRef.value * 0.4) : ideal
  const left = Math.max(DEFAULT_BAR_CHART_MARGIN.left, Math.min(ideal, cap))
  return { ...DEFAULT_BAR_CHART_MARGIN, left }
})

const dataRef = computed(() => props.data)
const orientationRef = computed(() => props.orientation)
const modeRef = computed(() => props.mode)
const xTickFormatterRef = computed(() => props.xTickFormatter)
const yTickFormatterRef = computed(() => props.yTickFormatter)
const resolvedFormatter = computed(() => {
  const axisFormatter = props.orientation === 'horizontal' ? props.xTickFormatter : props.yTickFormatter
  const vf = props.tooltipValueFormat ?? axisFormatter
  return typeof vf === 'function' ? vf : format(vf)
})

/** Inner dimensions supplied by BaseChart and synchronized when the plot is rendered. */
const innerWidthRef = ref(0)
const innerHeightRef = ref(0)

const { bars, xAxis, yAxis, legendItems, categoryScale, gridLines } = useBarChart(
  dataRef,
  orientationRef,
  modeRef,
  innerWidthRef,
  innerHeightRef,
  xTickFormatterRef,
  yTickFormatterRef,
  computed(() => props.percentageAxis),
)
const xAxisWithoutTicks = computed(() => xAxis.value.tickSizeInner(0))
const yAxisWithoutTicks = computed(() => yAxis.value.tickSizeInner(0))
const hasDistinctColors = computed(() => hasMultipleColors(bars.value))
const hoveredCategoryLabel = ref<string | null>(null)
/** Equal-width category highlights centered on the category bands. */
const categoryBackgrounds = computed(() => {
  const scale = categoryScale.value
  return scale.domain().map((label) => {
    const center = (scale(label) ?? 0) + scale.bandwidth() / 2
    const start = center - scale.step() / 2
    return props.orientation === 'horizontal'
      ? { label, x: 0, y: start, width: innerWidthRef.value, height: scale.step() }
      : { label, x: start, y: 0, width: scale.step(), height: innerHeightRef.value }
  })
})
/** Extend only the invisible edge hit areas so the entire plot remains hoverable. */
const categoryHoverTargets = computed(() =>
  categoryBackgrounds.value.map((category, index, categories) => {
    const first = index === 0
    const last = index === categories.length - 1
    if (props.orientation === 'horizontal') {
      const start = first ? 0 : category.y
      const end = last ? innerHeightRef.value : category.y + category.height
      return { ...category, y: start, height: end - start }
    }
    const start = first ? 0 : category.x
    const end = last ? innerWidthRef.value : category.x + category.width
    return { ...category, x: start, width: end - start }
  }),
)
const hoveredCategoryBackground = computed(() =>
  categoryBackgrounds.value.find((category) => category.label === hoveredCategoryLabel.value),
)

const barsGroupRef = ref<SVGGElement | null>(null)

/**
 * Animates rendered bar dimensions for 400ms after Vue updates the SVG.
 * The animation is disabled unless the animate prop is true.
 */
async function animateBars() {
  if (!props.animate) return
  await nextTick()
  if (!barsGroupRef.value) return
  const isVertical = props.orientation !== 'horizontal'
  const currentBars = bars.value
  const rects = select(barsGroupRef.value).selectAll<SVGRectElement, unknown>('rect[role="img"]')
  if (isVertical) {
    rects
      .attr('height', 0)
      .attr('y', innerHeightRef.value)
      .transition()
      .duration(400)
      .ease(easeCubicOut)
      .attr('y', (_, i) => currentBars[i]?.y ?? 0)
      .attr('height', (_, i) => currentBars[i]?.height ?? 0)
  } else {
    rects
      .attr('width', 0)
      .transition()
      .duration(400)
      .ease(easeCubicOut)
      .attr('width', (_, i) => currentBars[i]?.width ?? 0)
  }
}

// Wait for the first nonzero plot width before animating the initial render.
watch(innerWidthRef, (newVal, oldVal) => {
  if (oldVal === 0 && newVal > 0) animateBars()
})

// Replacing the data reference triggers another entry animation.
watch(
  () => props.data,
  () => animateBars(),
)

const { hoveredIndex } = useHoveredIndex()
const tooltip = useTooltip<BarTooltipData>()

/**
 * Synchronizes BaseChart dimensions before resolving the bar rectangles.
 * @param innerWidth - Plot width in pixels.
 * @param innerHeight - Plot height in pixels.
 * @param containerWidth - Full chart container width in pixels.
 * @returns Bars positioned for the current dimensions.
 */
function computeBars(innerWidth: number, innerHeight: number, containerWidth: number) {
  innerWidthRef.value = innerWidth
  innerHeightRef.value = innerHeight
  containerWidthRef.value = containerWidth
  return bars.value
}

/**
 * Synchronizes BaseChart dimensions before resolving value-axis grid lines.
 * @param innerWidth - Plot width in pixels.
 * @param innerHeight - Plot height in pixels.
 * @param containerWidth - Full chart container width in pixels.
 * @returns Grid-line positions along the value axis.
 */
function computeGridLines(innerWidth: number, innerHeight: number, containerWidth: number) {
  innerWidthRef.value = innerWidth
  innerHeightRef.value = innerHeight
  containerWidthRef.value = containerWidth
  return gridLines.value
}

/**
 * Finds the legend index used to dim bars outside the hovered series.
 * @param bar - Rendered bar and its series metadata.
 * @returns The matching legend index, or null for a bar without a matching series.
 */
function getBarSeriesIndex(bar: BarRect): number | null {
  if (!bar.seriesName) return null
  const idx = legendItems.value.findIndex((item) => item.label === bar.seriesName)
  return idx >= 0 ? idx : null
}

/**
 * Anchors a tooltip to the center of the event target, falling back to the pointer.
 * @param e - Mouse event from a bar.
 * @returns Viewport coordinates for the tooltip anchor.
 */
function getTooltipAnchor(e: MouseEvent): { x: number; y: number } {
  const target = e.currentTarget
  if (!(target instanceof Element)) return { x: e.clientX, y: e.clientY }
  const rect = target.getBoundingClientRect()
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

/**
 * Highlights the category and, when enabled, shows the hovered bar's tooltip.
 * @param e - Mouse entry event from the bar.
 * @param bar - Hovered bar and its tooltip data.
 */
function onBarEnter(e: MouseEvent, bar: BarRect) {
  hoveredCategoryLabel.value = bar.label
  if (!props.showTooltip) return
  const anchor = getTooltipAnchor(e)
  tooltip.show(anchor.x, anchor.y, {
    label: bar.label,
    seriesName: bar.seriesName,
    value: bar.value,
    color: bar.color,
  })
}

/**
 * Updates the category highlight and tooltip as the pointer moves over a bar.
 * @param e - Mouse movement event from the bar.
 * @param bar - Hovered bar and its tooltip data.
 */
function onBarMove(e: MouseEvent, bar: BarRect) {
  hoveredCategoryLabel.value = bar.label
  if (!props.showTooltip) return
  const anchor = getTooltipAnchor(e)
  tooltip.show(anchor.x, anchor.y, {
    label: bar.label,
    seriesName: bar.seriesName,
    value: bar.value,
    color: bar.color,
  })
}

/** Clears category and legend hover state and schedules the tooltip to hide. */
function onChartLeave() {
  hoveredCategoryLabel.value = null
  hoveredIndex.value = null
  tooltip.hide()
}
</script>
