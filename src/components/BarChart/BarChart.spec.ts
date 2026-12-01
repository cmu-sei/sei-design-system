import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatPercent } from '@/helpers/charts'
import Component from './BarChart.vue'

const BaseChartStub = {
  name: 'BaseChart',
  props: ['xAxis', 'yAxis', 'xAxisLabel', 'yAxisLabel', 'tooltipVisible', 'margin'],
  template: `
    <div>
      <svg>
        <slot :inner-width="400" :inner-height="300" :container-width="480" />
      </svg>
      <slot v-if="tooltipVisible" name="tooltip" />
    </div>
  `,
}

const ChartAxisStub = {
  name: 'SdsChartAxis',
  props: ['orientation', 'axis'],
  template: '<g class="sds-chart-axis"><path class="domain"/><g class="tick"><line/><text>{{ orientation }}</text></g></g>',
}

describe('BarChart', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each([
    { orientation: 'vertical' as const, gridId: 'sds-grid-line-y' },
    { orientation: 'horizontal' as const, gridId: 'sds-grid-line-x' },
  ])('hides axis lines and tick marks while retaining labels and $orientation grid lines', async ({ orientation, gridId }) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(480)
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
        orientation,
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsChartAxis: ChartAxisStub } },
    })
    await nextTick()

    const svg = wrapper.get('svg')
    expect(svg.classes()).toContain('[&_.sds-chart-axis_.domain]:hidden')
    expect(svg.classes()).toContain('[&_.sds-chart-axis_.tick_line]:hidden')
    expect(svg.findAll('.sds-chart-axis .domain')).toHaveLength(2)
    expect(svg.findAll('.sds-chart-axis .tick line')).toHaveLength(2)
    expect(svg.findAll('.sds-chart-axis .tick text').map((label) => label.text())).toEqual(['x', 'y'])
    expect(svg.findAll(`[data-id="${gridId}"]`).length).toBeGreaterThan(1)
    const axes = wrapper.findAllComponents(ChartAxisStub)
    expect(axes).toHaveLength(2)
    for (const axis of axes) {
      expect(axis.props('axis').tickSizeInner()).toBe(0)
    }

    await wrapper.setProps({ showGrid: false, data: [{ label: 'Updated', value: 50 }] })
    expect(svg.findAll(`[data-id="${gridId}"]`)).toHaveLength(0)
    expect(svg.findAll('.sds-chart-axis .tick line')).toHaveLength(2)
    for (const axis of axes) {
      expect(axis.props('axis').tickSizeInner()).toBe(0)
    }
    wrapper.unmount()
  })

  it.each([
    { orientation: 'vertical' as const, axis: 'yAxis', line: 'y1', edge: 0 },
    { orientation: 'horizontal' as const, axis: 'xAxis', line: 'x1', edge: 400 },
  ])('uses a 0–100 percentage axis for $orientation bars and stacked totals', async ({
    orientation, axis, line, edge,
  }) => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 65.8 }],
        orientation,
        percentageAxis: true,
        xTickFormatter: formatPercent,
        yTickFormatter: formatPercent,
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    const chart = wrapper.findComponent(BaseChartStub)
    const checkAxis = () => {
      const valueAxis = chart.props(axis)
      const scale = valueAxis.scale()
      expect(scale.domain()).toEqual([0, 100])
      expect(scale.ticks(...valueAxis.tickArguments())).toContain(100)
      expect(valueAxis.tickFormat()(100)).toBe('100%')
      expect(wrapper.findAll('line').map((grid) => Number(grid.attributes(line)))).toContain(edge)
    }

    checkAxis()
    await wrapper.setProps({
      mode: 'stacked',
      data: [66.9, 18.2, 3.4, 3.7, 7.8].map((value, index) => ({
        label: `Series ${index}`, data: [{ label: 'First', value }],
      })),
    })
    checkAxis()
  })

  it('expands a percentage axis for values above 100 and preserves automatic scaling when disabled', async () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 65 }],
        percentageAxis: true,
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    const valueScale = () => wrapper.findComponent(BaseChartStub).props('yAxis').scale()
    expect(valueScale().domain()).toEqual([0, 100])

    await wrapper.setProps({ data: [{ label: 'First', value: 120 }] })
    expect(valueScale().domain()[1]).toBeGreaterThanOrEqual(120)
    expect(Number(wrapper.get('rect[role="img"]').attributes('y'))).toBeGreaterThanOrEqual(0)

    await wrapper.setProps({
      mode: 'stacked',
      data: [
        { label: 'A', data: [{ label: 'First', value: 80 }] },
        { label: 'B', data: [{ label: 'First', value: 30 }] },
      ],
    })
    expect(valueScale().domain()[1]).toBeGreaterThanOrEqual(110)
    expect(wrapper.findAll('rect[role="img"]').every((bar) => Number(bar.attributes('y')) >= 0)).toBe(true)

    await wrapper.setProps({ data: [{ label: 'First', value: 65 }], mode: 'grouped', percentageAxis: false })
    expect(valueScale().domain()[1]).toBeLessThan(100)
  })

  it.each(['vertical', 'horizontal'] as const)(
    'renders %s bars and axes without grid lines when showGrid is false',
    async (orientation) => {
      const wrapper = mount(Component, {
        props: {
          data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
          orientation,
          showGrid: false,
          margin: { top: 20, right: 20, bottom: 40, left: 60 },
        },
        global: { stubs: { SdsBaseChart: BaseChartStub } },
      })
      await nextTick()

      const baseChart = wrapper.findComponent(BaseChartStub)
      expect(baseChart.props('xAxis')).toBeDefined()
      expect(baseChart.props('yAxis')).toBeDefined()
      expect(wrapper.findAll('rect[role="img"]')).toHaveLength(2)
      expect(wrapper.findAll('line')).toHaveLength(0)
      wrapper.unmount()
    },
  )

  it.each([
    { orientation: 'vertical' as const, categoryAxis: 'x', plotSize: 400, otherSize: 300 },
    { orientation: 'horizontal' as const, categoryAxis: 'y', plotSize: 300, otherSize: 400 },
  ])('highlights the hovered $orientation category across the plot', async ({
    orientation,
    categoryAxis,
    plotSize,
    otherSize,
  }) => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
        orientation,
        showTooltip: false,
        showGrid: false,
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    await nextTick()

    expect(wrapper.find('[data-id="sds-bar-chart-hover-background"]').exists()).toBe(false)

    const bars = wrapper.findAll('rect[role="img"]')
    await bars[0]!.trigger('mouseenter')

    const firstBackground = wrapper.find('[data-id="sds-bar-chart-hover-background"]')
    const firstStart = Number(firstBackground.attributes(categoryAxis))
    const firstSize = Number(firstBackground.attributes(categoryAxis === 'x' ? 'width' : 'height'))
    const firstEndInset = plotSize - firstStart - firstSize
    expect(firstStart).toBeGreaterThan(0)
    expect(Number(firstBackground.attributes(categoryAxis === 'x' ? 'height' : 'width'))).toBe(otherSize)
    expect(firstBackground.classes()).toEqual(
      expect.arrayContaining(['fill-gray-100/50', 'dark:fill-gray-900/50']),
    )

    const targets = wrapper.findAll('[data-id="sds-bar-chart-hover-target"]')
    expect(targets).toHaveLength(2)
    await targets[1]?.trigger('mouseenter')
    const lastBackground = wrapper.find('[data-id="sds-bar-chart-hover-background"]')
    const lastStart = Number(lastBackground.attributes(categoryAxis))
    const lastSize = Number(lastBackground.attributes(categoryAxis === 'x' ? 'width' : 'height'))
    const lastEndInset = plotSize - lastStart - lastSize
    expect(lastStart).toBeCloseTo(firstEndInset)
    expect(lastEndInset).toBeCloseTo(firstStart)
    expect(lastSize).toBeCloseTo(firstSize)

    await targets[0]?.trigger('mousemove')
    expect(Number(wrapper.get('[data-id="sds-bar-chart-hover-background"]').attributes(categoryAxis))).toBeCloseTo(firstStart)

    await wrapper.get('g').trigger('mouseleave')
    expect(wrapper.find('[data-id="sds-bar-chart-hover-background"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each([
    { orientation: 'vertical' as const, axis: 'x', size: 'width', plotSize: 400 },
    { orientation: 'horizontal' as const, axis: 'y', size: 'height', plotSize: 300 },
  ])('keeps $orientation category highlights symmetric for single, grouped, and stacked bars', async ({
    orientation, axis, size, plotSize,
  }) => {
    const data = [
      { label: 'First', value: 20 },
      { label: 'Middle', value: 40 },
      { label: 'Last', value: 60 },
    ]
    const wrapper = mount(Component, {
      props: {
        data,
        orientation,
        showTooltip: false,
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })

    for (const mode of ['single', 'grouped', 'stacked'] as const) {
      await wrapper.setProps(mode === 'single'
        ? { data, mode: 'grouped' }
        : { data: [{ label: 'A', data }, { label: 'B', data }], mode })

      const targets = wrapper.findAll('[data-id="sds-bar-chart-hover-target"]')
      expect(Number(targets[0]?.attributes(axis))).toBe(0)
      expect(Number(targets[2]?.attributes(axis)) + Number(targets[2]?.attributes(size))).toBeCloseTo(plotSize)

      const widths: number[] = []
      for (const [index, item] of data.entries()) {
        await targets[index]?.trigger('mouseenter')
        const background = wrapper.get('[data-id="sds-bar-chart-hover-background"]')
        const start = Number(background.attributes(axis))
        const width = Number(background.attributes(size))
        widths.push(width)
        const bars = wrapper.findAll('rect[role="img"]').filter((bar) => bar.attributes('aria-label')?.startsWith(`${item.label}:`) || bar.attributes('aria-label')?.startsWith(`${item.label} –`))
        expect(bars.length).toBeGreaterThan(0)
        const barStart = Math.min(...bars.map((bar) => Number(bar.attributes(axis))))
        const barEnd = Math.max(...bars.map((bar) => Number(bar.attributes(axis)) + Number(bar.attributes(size))))
        expect(barStart - start).toBeCloseTo(start + width - barEnd)
      }
      expect(widths[0]).toBeCloseTo(widths[1] ?? 0)
      expect(widths[2]).toBeCloseTo(widths[1] ?? 0)
    }
  })

  it('keeps bar tooltips unchanged when moving into empty plot space', async () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      slots: { tooltip: '<template #tooltip="{ data }"><output>{{ data.label }}: {{ data.value }}</output></template>' },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })

    const targets = wrapper.findAll('[data-id="sds-bar-chart-hover-target"]')
    await targets[0]?.trigger('mouseenter')
    expect(wrapper.find('output').exists()).toBe(false)

    await wrapper.get('rect[role="img"]').trigger('mouseenter')
    expect(wrapper.get('output').text()).toBe('First: 20')
    await targets[1]?.trigger('mouseenter')
    expect(wrapper.get('output').text()).toBe('First: 20')
  })

  it('renders horizontal grid lines at value ticks behind vertical bars', async () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
        orientation: 'vertical',
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    await nextTick()

    const lines = wrapper.findAll('line[data-id="sds-grid-line-y"]')
    expect(lines.length).toBeGreaterThan(1)
    expect(wrapper.find('line[data-id="sds-grid-line-x"]').exists()).toBe(false)
    lines.forEach((line) => {
      expect(line.attributes()).toMatchObject({ x1: '0', x2: '400', role: 'none' })
      expect(line.attributes('y1')).toBe(line.attributes('y2'))
    })
    expect(lines.map((line) => Number(line.attributes('y1')))).toContain(300)
    expect(lines[0]!.classes()).toEqual(expect.arrayContaining(['text-gray-100', 'dark:text-gray-900']))

    const group = wrapper.find('g')
    expect(group.element.querySelector('line')?.compareDocumentPosition(group.get('rect[role="img"]').element))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    wrapper.unmount()
  })

  it('renders vertical grid lines at value ticks behind horizontal bars', async () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 80 }],
        orientation: 'horizontal',
        margin: { top: 20, right: 20, bottom: 40, left: 60 },
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    await nextTick()

    const lines = wrapper.findAll('line[data-id="sds-grid-line-x"]')
    expect(lines.length).toBeGreaterThan(1)
    expect(wrapper.find('line[data-id="sds-grid-line-y"]').exists()).toBe(false)
    lines.forEach((line) => {
      expect(line.attributes()).toMatchObject({ y1: '0', y2: '300' })
      expect(line.attributes('x1')).toBe(line.attributes('x2'))
    })
    expect(lines.map((line) => Number(line.attributes('x1')))).toContain(0)
    wrapper.unmount()
  })

  it('forwards optional axis labels to BaseChart', () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }],
        xAxisLabel: 'Year',
        yAxisLabel: 'Percentage',
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })

    expect(wrapper.findComponent(BaseChartStub).props()).toMatchObject({
      xAxisLabel: 'Year',
      yAxisLabel: 'Percentage',
    })
  })

  it('retains the default left margin for horizontal charts without category labels', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(Component, {
      props: { orientation: 'horizontal', data: [{ label: 'A', value: 1 }] },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })

    expect(wrapper.findComponent(BaseChartStub).props('margin').left).toBe(72)
  })

  it('formats tooltip values with the tooltip formatter and hides tooltips when disabled', async () => {
    const wrapper = mount(Component, {
      props: {
        data: [{ label: 'First', value: 20 }, { label: 'Second', value: 40 }],
        tooltipValueFormat: (value: number) => `$${value.toFixed(2)}`,
      },
      slots: {
        tooltip: '<template #tooltip="{ data, formatValue }"><output>{{ data.label }}: {{ formatValue(data.value) }}</output></template>',
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })
    const bar = wrapper.get('rect[role="img"]')

    await bar.trigger('mouseenter')
    expect(wrapper.get('output').text()).toBe('First: $20.00')

    await wrapper.findAll('rect[role="img"]')[1]?.trigger('mousemove')
    expect(wrapper.get('output').text()).toBe('Second: $40.00')

    await wrapper.setProps({ showTooltip: false })
    await bar.trigger('mousemove')
    expect(wrapper.find('output').exists()).toBe(false)
  })

  it('hides the tooltip and category highlight after leaving the chart', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Component, {
      props: { data: [{ label: 'First', value: 20 }] },
      slots: {
        tooltip: '<template #tooltip="{ data }"><output>{{ data.label }}</output></template>',
      },
      global: { stubs: { SdsBaseChart: BaseChartStub } },
    })

    await wrapper.get('rect[role="img"]').trigger('mouseenter')
    expect(wrapper.get('output').text()).toBe('First')
    expect(wrapper.find('[data-id="sds-bar-chart-hover-background"]').exists()).toBe(true)

    await wrapper.get('.sds-bar-chart').trigger('mouseleave')
    vi.advanceTimersByTime(120)
    await nextTick()

    expect(wrapper.find('output').exists()).toBe(false)
    expect(wrapper.find('[data-id="sds-bar-chart-hover-background"]').exists()).toBe(false)
  })
})
