import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SdsInput from '@/components/Input/Input.vue'
import SdsTextarea from '@/components/Textarea/Textarea.vue'
import SdsDatepicker from '@/components/Datepicker/Datepicker.vue'
import SdsToggleSwitch from '@/components/ToggleSwitch/ToggleSwitch.vue'
import SdsMultiselect from '@/components/Multiselect/Multiselect.vue'

const controlAttrs = { 'aria-describedby': 'f-help f-errors', 'aria-invalid': 'true', 'aria-required': 'true', autocomplete: 'off' }
const rootAttrs = { class: 'consumer-class', style: 'margin: 1px;', 'data-testid': 'field' }

describe.each([
  ['SdsInput', SdsInput, 'input', {}],
  ['SdsTextarea', SdsTextarea, 'textarea', {}],
  ['SdsDatepicker', SdsDatepicker, 'input.form-control', { modelValue: null }],
  ['SdsToggleSwitch', SdsToggleSwitch, 'button[role="switch"]', {}],
  ['SdsMultiselect', SdsMultiselect, 'input[type="text"]', {}]
] as const)('%s attribute forwarding', (_, Component, controlSelector, props) => {
  const wrapper = mount(Component, { props, attrs: { ...controlAttrs, ...rootAttrs } })
  const control = wrapper.find(controlSelector)

  it('puts aria and native attributes on the control', () => {
    for (const [key, value] of Object.entries(controlAttrs)) {
      expect(control.attributes(key)).toBe(value)
      expect(wrapper.attributes(key)).toBeUndefined()
    }
  })

  it('keeps class, style and data attributes on the wrapper', () => {
    expect(wrapper.classes()).toContain('consumer-class')
    expect(wrapper.attributes('style')).toContain('margin: 1px')
    expect(wrapper.attributes('data-testid')).toBe('field')
    expect(control.attributes('data-testid')).toBeUndefined()
  })
})

describe('useControlAttrs listeners', () => {
  it('keeps event listeners on the wrapper', async () => {
    let clicks = 0
    const wrapper = mount(SdsInput, { attrs: { onClick: () => { clicks += 1 } } })
    await wrapper.trigger('click')
    expect(clicks).toBe(1)
  })

  it('lets a consumer aria-label override the datepicker fallback', () => {
    const wrapper = mount(SdsDatepicker, { props: { modelValue: null }, attrs: { 'aria-label': 'Due' } })
    expect(wrapper.find('input.form-control').attributes('aria-label')).toBe('Due')
  })
})

describe('SdsDatepicker popover props', () => {
  it('still passes SdsFloatingUi props through to the popover', async () => {
    const { default: SdsFloatingUi } = await import('@/components/FloatingUi/FloatingUi.vue')
    const wrapper = mount(SdsDatepicker, { props: { modelValue: null }, attrs: { strategy: 'fixed', offset: 20, 'match-width': true } })
    const popover = wrapper.findComponent(SdsFloatingUi)
    expect(popover.props('strategy')).toBe('fixed')
    expect(popover.props('offset')).toBe(20)
    expect(popover.props('matchWidth')).toBe(true)
    expect(wrapper.find('input.form-control').attributes('strategy')).toBeUndefined()
  })
})
