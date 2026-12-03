import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { AxisDomain } from '../../lib/d3'
import { axisBottom, axisLeft, scaleBand } from '../../lib/d3'
import BaseChart from './BaseChart.vue'

const ChartAxisStub = {
  name: 'SdsChartAxis',
  props: ['axis', 'orientation', 'innerWidth', 'innerHeight', 'minFontSize', 'maxFontSize', 'maxLabelWidth'],
  template: '<g data-id="axis" class="sds-chart-axis" :data-orientation="orientation"><g class="tick"><text>Tick</text></g></g>',
}

const ChartTooltipStub = {
  name: 'SdsChartTooltip',
  props: ['visible', 'x', 'y'],
  template: '<div v-if="visible" data-id="tooltip"><slot /></div>',
}

const global = {
  stubs: { SdsChartAxis: ChartAxisStub, SdsChartTooltip: ChartTooltipStub },
}

const margin = { top: 10, right: 20, bottom: 30, left: 40 }
let resize: (width: number) => void
const disconnect = vi.fn()

describe('BaseChart', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(480)
    disconnect.mockClear()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) {
        resize = (width: number) => callback(
          [{
            contentRect: new DOMRect(0, 0, width, 0),
            contentBoxSize: [],
            borderBoxSize: [],
            devicePixelContentBoxSize: [],
            target: document.createElement('div'),
          }],
          this,
        )
      }

      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = disconnect
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders an accessible SVG and exposes measured dimensions to the default slot', async () => {
    const wrapper = mount(BaseChart, {
      props: { title: 'Quarterly revenue', width: '75%', height: 240, margin },
      slots: {
        default: '<text data-id="dimensions">{{ containerWidth }},{{ innerWidth }},{{ innerHeight }},{{ containerRef?.tagName }}</text>',
      },
      attrs: { 'data-chart': 'revenue' },
      global,
    })
    await nextTick()

    expect(wrapper.find('svg').element.parentElement?.getAttribute('style')).toContain('width: 75%')
    expect(wrapper.find('svg').attributes()).toMatchObject({
      'aria-label': 'Quarterly revenue',
      'data-chart': 'revenue',
      height: '240',
      role: 'img',
    })
    expect(wrapper.find('svg title').text()).toBe('Quarterly revenue')
    expect(wrapper.find('[data-id="dimensions"]').text()).toBe('480,420,200,DIV')

    resize(280)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-id="dimensions"]').text()).toBe('280,220,200,DIV')

    wrapper.unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  it('can fit the chart and legend layout to the fixed plot width', async () => {
    const wrapper = mount(BaseChart, {
      props: { margin, minPlotWidth: 356, width: '100%' },
      slots: { legend: '<span data-id="plot-left">{{ plotLeft }}</span>' },
      global,
    })

    expect(wrapper.find('svg').element.parentElement?.getAttribute('style')).toContain('min-width: 416px')
    expect(wrapper.attributes('style') ?? '').not.toContain('width: 416px')

    await wrapper.setProps({ fitPlotWidth: true, showLegend: true })
    expect(wrapper.attributes('style')).toContain('width: 416px')
    expect(wrapper.find('svg').element.parentElement?.getAttribute('style')).toContain('width: 416px')
    expect(wrapper.find('[data-id="plot-left"]').text()).toBe('40')
    wrapper.unmount()
  })

  it('renders optional HTML axis labels with spacing before the chart and legend', async () => {
    const wrapper = mount(BaseChart, {
      props: {
        margin,
        xAxisLabel: 'Year',
        yAxisLabel: 'Percentage',
        showLegend: true,
      },
      global,
    })

    const yLabel = wrapper.find('.sds-base-chart .absolute.flex.items-center')
    const yLabelText = wrapper.find('.sds-base-chart .rotate-180')
    const axisLabels = wrapper.findAll('.sds-base-chart .absolute')
    const xLabel = axisLabels[1]
    expect(yLabel.element.tagName).toBe('DIV')
    expect(yLabel.text()).toBe('Percentage')
    expect(yLabelText.classes()).toEqual(expect.arrayContaining([
      'sds-axis-label',
      'text-gray-900',
      'dark:text-gray-300',
    ]))
    expect(yLabel.classes()).toContain('absolute')
    expect(xLabel?.classes()).toContain('absolute')
    expect(xLabel?.text()).toBe('Year')
    expect(xLabel?.classes()).toEqual(expect.arrayContaining([
      'sds-axis-label',
      'text-gray-900',
      'dark:text-gray-300',
    ]))
    expect(wrapper.find('.sds-base-chart').classes()).toContain('gap-y-4')

    wrapper.unmount()
  })

  it('accounts for the HTML line box when positioning the bottom x-axis title', async () => {
    const htmlRect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('relative')) return new DOMRect(0, 0, 480, 240)
      if (this.classList.contains('rotate-180')) return new DOMRect(0, 0, 24, 100)
      if (this.classList.contains('absolute')) return new DOMRect(0, 0, 32, 24)
      return new DOMRect(0, 0, 0, 0)
    })
    const svgRect = vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: SVGElement) {
      if (this.tagName.toLowerCase() === 'svg') return new DOMRect(0, 0, 480, 240)
      if (this.closest('[data-orientation="x"]')) return new DOMRect(100, 100, 40, 16)
      if (this.closest('[data-orientation="y"]')) return new DOMRect(32, 20, 30, 16)
      return new DOMRect(0, 0, 0, 0)
    })
    const wrapper = mount(BaseChart, {
      props: {
        height: 240,
        margin,
        xAxis: axisBottom(scaleBand<AxisDomain>()),
        yAxis: axisLeft(scaleBand<AxisDomain>()),
        xAxisLabel: 'Year',
        yAxisLabel: 'Percentage',
      },
      global,
    })
    await nextTick()
    await nextTick()

    expect(wrapper.find('.sds-chart-axis[data-orientation="x"] .tick text').element.getBoundingClientRect().bottom)
      .toBe(116)
    expect(wrapper.find('.sds-axis-label.absolute:not(.flex)').attributes('style')).toContain('top: 120px')
    expect(wrapper.find('.sds-chart-axis[data-orientation="y"] .tick text').element.getBoundingClientRect().left)
      .toBe(32)
    const yLabelContainer = wrapper.find('.absolute.flex.items-center')
    expect(yLabelContainer.attributes('style')).toContain('left: 0px')
    expect(yLabelContainer.attributes('style')).toContain('top: 10px')
    expect(yLabelContainer.attributes('style')).toContain('height: 200px')

    wrapper.unmount()
    htmlRect.mockRestore()
    svgRect.mockRestore()
  })

  it('fits vertical padding to rendered axis labels rather than fixed margins', async () => {
    let xTickHeight = 15
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('relative')) return new DOMRect(0, 0, 480, 32)
      if (this.classList.contains('sds-axis-label')) return new DOMRect(0, 0, 50, 18)
      return new DOMRect()
    })
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: SVGElement) {
      const svg = this.tagName.toLowerCase() === 'svg' ? this : this.ownerSVGElement
      const padding = Number.parseFloat(svg?.parentElement?.style.paddingTop || '0')
      if (this.tagName.toLowerCase() === 'svg') return new DOMRect(0, padding, 480, 32)
      if (this.closest('[data-orientation="x"]')) return new DOMRect(20, padding + 42, 40, xTickHeight)
      if (this.closest('[data-orientation="y"]')) return new DOMRect(20, padding - 6, 40, 16)
      return new DOMRect()
    })
    const wrapper = mount(BaseChart, {
      props: {
        height: 32,
        margin: { top: 0, right: 20, bottom: 0, left: 40 },
        xAxis: axisBottom(scaleBand<AxisDomain>()),
        yAxis: axisLeft(scaleBand<AxisDomain>()),
        fitAxisLabels: true,
      },
      global,
    })
    await nextTick()
    await nextTick()

    const container = wrapper.find('svg').element.parentElement
    expect(container?.style.paddingTop).toBe('6px')
    expect(container?.style.paddingBottom).toBe('25px')
    expect(wrapper.find('svg').classes()).toContain('overflow-visible')

    xTickHeight = 34
    resize(480)
    await nextTick()
    await nextTick()
    expect(container?.style.paddingBottom).toBe('44px')

    await wrapper.setProps({ xAxisLabel: 'Hour', yAxisLabel: 'Day' })
    await nextTick()
    await nextTick()
    expect(container?.style.paddingBottom).toBe('66px')
    expect(wrapper.find('.sds-axis-label.absolute:not(.flex)').attributes('style')).toContain('top: 86px')
    expect(wrapper.find('.absolute.flex.items-center').attributes('style')).toContain('top: 6px')
    wrapper.unmount()
  })

  it('places a top x-axis title eight pixels above the tick labels', async () => {
    let labelHeight = 18
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('relative')) return new DOMRect(0, 0, 480, 32)
      if (this.classList.contains('sds-axis-label')) return new DOMRect(0, 0, 50, labelHeight)
      return new DOMRect()
    })
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: SVGElement) {
      const svg = this.tagName.toLowerCase() === 'svg' ? this : this.ownerSVGElement
      const padding = Number.parseFloat(svg?.parentElement?.style.paddingTop || '0')
      if (this.tagName.toLowerCase() === 'svg') return new DOMRect(0, padding, 480, 32)
      if (this.closest('[data-orientation="x"]')) return new DOMRect(20, padding - 23, 40, 15)
      if (this.closest('[data-orientation="y"]')) return new DOMRect(20, padding - 6, 40, 16)
      return new DOMRect()
    })
    const wrapper = mount(BaseChart, {
      props: {
        height: 32,
        margin: { top: 0, right: 20, bottom: 0, left: 40 },
        xAxis: axisBottom(scaleBand<AxisDomain>()),
        yAxis: axisLeft(scaleBand<AxisDomain>()),
        fitAxisLabels: true,
        xAxisLabel: 'Hour',
        xAxisPosition: 'top',
        xAxisLabelPosition: 'top',
        xAxisLabelPlotWidth: 32,
      },
      global,
    })
    await flushPromises()
    const container = wrapper.find('svg').element.parentElement
    const label = wrapper.find('.sds-axis-label')
    expect(container?.style.paddingTop).toBe('49px')
    expect(container?.style.paddingBottom).toBe('0px')
    expect(label.attributes('style')).toContain('left: 56px')
    expect(label.attributes('style')).toContain('top: 0px')
    expect(wrapper.find('svg > g').attributes('transform')).toBe('translate(40, 0)')

    labelHeight = 28
    resize(480)
    await flushPromises()
    expect(container?.style.paddingTop).toBe('59px')
    expect(label.attributes('style')).toContain('top: 0px')

    await wrapper.setProps({ xAxisLabel: undefined })
    await flushPromises()
    expect(container?.style.paddingTop).toBe('23px')
    await wrapper.setProps({ fitAxisLabels: false })
    await flushPromises()
    expect(container?.style.paddingTop).toBe('23px')
    expect(wrapper.find('svg').classes()).toContain('overflow-visible')
    wrapper.unmount()
  })

  it('reserves left padding when the y-axis title would overflow the container', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('relative')) return new DOMRect(0, 0, 480, 240)
      if (this.classList.contains('rotate-180')) return new DOMRect(0, 0, 24, 100)
      return new DOMRect(0, 0, 0, 0)
    })
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: SVGElement) {
      if (this.tagName.toLowerCase() === 'svg') return new DOMRect(0, 0, 480, 240)
      if (this.closest('[data-orientation="y"]')) return new DOMRect(6, 20, 30, 16)
      return new DOMRect(0, 0, 0, 0)
    })
    const wrapper = mount(BaseChart, {
      props: {
        height: 240, margin, yAxis: axisLeft(scaleBand<AxisDomain>()), yAxisLabel: 'Browser',
        minPlotWidth: 100, fitPlotWidth: true, showLegend: true,
      },
      slots: { legend: '<span data-id="plot-left">{{ plotLeft }}</span>' },
      global,
    })
    await nextTick()
    await nextTick()

    expect(wrapper.find('.absolute.flex.items-center').attributes('style')).toContain('left: -26px')
    expect(wrapper.find('.sds-base-chart > .min-w-0').attributes('style')).toContain('padding-left: 26px')
    expect(wrapper.attributes('style')).toContain('width: 186px')
    expect(wrapper.find('[data-id="plot-left"]').text()).toBe('66')

    await wrapper.setProps({ yAxisLabel: undefined })
    await nextTick()
    await nextTick()
    expect(wrapper.find('.sds-base-chart > .min-w-0').attributes('style')).toContain('padding-left: 0px')

    wrapper.unmount()
  })

  it('does not render axis labels when they are omitted', () => {
    const wrapper = mount(BaseChart, { global })

    expect(wrapper.find('.rotate-180').exists()).toBe(false)
    expect(wrapper.find('.absolute').exists()).toBe(false)
    wrapper.unmount()
  })

  it('derives the SVG height from aspect ratio and recomputes dimensions when props change', async () => {
    const wrapper = mount(BaseChart, {
      props: { height: 360, aspectRatio: 2, margin },
      slots: {
        default: '<text data-id="inner-height">{{ innerHeight }}</text>',
      },
      global,
    })
    await nextTick()

    expect(wrapper.find('svg').attributes('height')).toBe('240')
    expect(wrapper.find('[data-id="inner-height"]').text()).toBe('200')

    await wrapper.setProps({ aspectRatio: 4 })
    expect(wrapper.find('svg').attributes('height')).toBe('120')
    expect(wrapper.find('[data-id="inner-height"]').text()).toBe('80')

    await wrapper.setProps({ aspectRatio: undefined })
    expect(wrapper.find('svg').attributes('height')).toBe('360')
    wrapper.unmount()
  })

  it('places fallback axes at the plot edges and forwards axis sizing', async () => {
    const xAxis = axisBottom(scaleBand<AxisDomain>())
    const yAxis = axisLeft(scaleBand<AxisDomain>())
    const wrapper = mount(BaseChart, {
      props: { margin, height: 240, xAxis, yAxis, axisMinFontSize: 8, axisMaxFontSize: 16 },
      global,
    })
    await nextTick()

    const axes = wrapper.findAllComponents(ChartAxisStub)
    expect(axes).toHaveLength(2)
    expect(axes[0].props()).toMatchObject({
      axis: xAxis,
      orientation: 'x',
      innerWidth: 420,
      innerHeight: 200,
      minFontSize: 8,
      maxFontSize: 16,
    })
    expect(axes[1].props()).toMatchObject({
      axis: yAxis,
      orientation: 'y',
      innerWidth: 420,
      innerHeight: 200,
      maxLabelWidth: 30,
    })
    const groups = wrapper.findAll('svg > g')
    expect(groups.map((group) => group.attributes('transform'))).toEqual([
      'translate(40, 210)',
      'translate(40, 10)',
    ])
    wrapper.unmount()
  })

  it('prefers custom axis slots to fallback axes and supplies plot dimensions', async () => {
    const wrapper = mount(BaseChart, {
      props: { margin, height: 240, xAxis: axisBottom(scaleBand<AxisDomain>()), yAxis: axisLeft(scaleBand<AxisDomain>()) },
      slots: {
        'x-axis': '<text data-id="custom-x">{{ innerWidth }},{{ innerHeight }}</text>',
        'y-axis': '<text data-id="custom-y">{{ innerWidth }},{{ innerHeight }}</text>',
      },
      global,
    })
    await nextTick()

    expect(wrapper.findAllComponents(ChartAxisStub)).toHaveLength(0)
    expect(wrapper.find('[data-id="custom-x"]').text()).toBe('420,200')
    expect(wrapper.find('[data-id="custom-y"]').text()).toBe('420,200')
    wrapper.unmount()
  })

  it('only mounts the tooltip when visibility is specified and forwards content and coordinates', async () => {
    const wrapper = mount(BaseChart, {
      slots: { tooltip: '<span>Value: 42</span>' },
      global,
    })

    expect(wrapper.findComponent(ChartTooltipStub).exists()).toBe(false)

    await wrapper.setProps({ tooltipVisible: false, tooltipX: 120, tooltipY: 90 })
    const tooltip = wrapper.findComponent(ChartTooltipStub)
    expect(tooltip.props()).toMatchObject({ visible: false, x: 120, y: 90 })
    expect(wrapper.find('[data-id="tooltip"]').exists()).toBe(false)

    await wrapper.setProps({ tooltipVisible: true })
    expect(wrapper.find('[data-id="tooltip"]').text()).toBe('Value: 42')

    await wrapper.setProps({ tooltipVisible: undefined })
    expect(wrapper.findComponent(ChartTooltipStub).exists()).toBe(false)
    wrapper.unmount()
  })

  it('renders the built-in legend only when enabled and emits hover changes', async () => {
    const wrapper = mount(BaseChart, {
      props: { legend: { items: [{ label: 'Revenue', color: '#123456' }] } },
      global,
    })

    expect(wrapper.find('.sds-legend').exists()).toBe(false)
    await wrapper.setProps({ showLegend: true })
    const item = wrapper.find('.sds-legend li')
    expect(item.text()).toBe('Revenue')
    await item.trigger('mouseenter')
    await item.trigger('mouseleave')
    expect(wrapper.emitted('update:hoveredIndex')).toEqual([[0], [null]])
    wrapper.unmount()
  })

  it('passes legend items and hover controls to a custom legend slot', async () => {
    const wrapper = mount(BaseChart, {
      props: { showLegend: true, hoveredIndex: 1, legend: { items: [{ label: 'Revenue' }] } },
      slots: {
        legend: `
          <button data-id="custom-legend" @click="updateHoveredIndex(0)">
            {{ items[0].label }}: {{ hoveredIndex }}
          </button>
        `,
      },
      global,
    })

    expect(wrapper.find('.sds-legend').exists()).toBe(false)
    const legend = wrapper.find('[data-id="custom-legend"]')
    expect(legend.text()).toBe('Revenue: 1')
    await legend.trigger('click')
    expect(wrapper.emitted('update:hoveredIndex')).toEqual([[0]])
    wrapper.unmount()
  })
})