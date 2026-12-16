import type { RadioGroupOptionValue, RadioGroupOption } from './RadioGroup.vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, VueWrapper } from '@vue/test-utils'
import Component from './RadioGroup.vue'

describe('RadioGroup', () => {
  let wrapper: VueWrapper<InstanceType<typeof Component>>

  const props: {
    modelValue: RadioGroupOptionValue,
    options: RadioGroupOption<RadioGroupOptionValue>[]
  } = {
    modelValue: 'Option 1',
    options: [
      { id: 1, text: 'Option 1', value: 'Option 1' },
      { id: 2, text: 'Option 2', value: 'Option 2' },
      { id: 3, text: 'Option 3', value: 'Option 3' }
    ]
  }

  afterEach(() => {
    wrapper.unmount()
  })

  beforeEach(() => {
    wrapper = mount(Component, {
      attachTo: document.body,
      props
    })
  })

  it('should match its default snapshot', () => {
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `name` prop', async () => {
    await wrapper.setProps({ name: 'options-group' })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `disabled` prop', async () => {
    await wrapper.setProps({ disabled: true })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `required` prop', async () => {
    await wrapper.setProps({ required: true })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `stacked` prop', async () => {
    await wrapper.setProps({ stacked: true })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `valid` prop', async () => {
    await wrapper.setProps({ valid: true })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should match its snapshot with assigned `invalid` prop', async () => {
    await wrapper.setProps({ invalid: true })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('should support "null" types for unchecked items', async () => {
    await wrapper.setProps({ modelValue: null })
    expect(wrapper.props('modelValue')).toBeNull()
    expect(wrapper.find('input[type="radio"]:checked').exists()).toBe(false)
    expect(wrapper.element).toMatchSnapshot()
  })

  it('emits on click event', async () => {
    const radio = wrapper.findAll('input[type="radio"]')[0]
    await radio.trigger('click')
    expect(wrapper.emitted()).toHaveProperty('click')
  })
})
describe('RadioGroup form submission', () => {
  const options = [{ text: 'A', value: 'a' }, { text: 'B', value: 'b' }]

  it('builds option ids from the group id', () => {
    const wrapper = mount(Component, { props: { id: 'color', options } })
    expect(wrapper.attributes('id')).toBe('color')
    expect(wrapper.findAll('input').map(i => i.attributes('id'))).toEqual(['color__option_0', 'color__option_1'])
    expect(wrapper.find('label').attributes('for')).toBe('color__option_0')
  })

  it('never renders "undefined" in ids without an id prop', () => {
    const wrapper = mount(Component, { props: { options } })
    expect(wrapper.html()).not.toContain('undefined')
  })

  it('submits the selected option under the group name', () => {
    const form = document.createElement('form')
    document.body.append(form)
    const wrapper = mount(Component, { attachTo: form, props: { name: 'color', options, modelValue: 'b' } })
    expect(new FormData(form).getAll('color')).toEqual(['b'])
    wrapper.unmount()
    form.remove()
  })
})
