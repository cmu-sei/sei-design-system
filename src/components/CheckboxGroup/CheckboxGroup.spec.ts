import type { CheckboxGroupOption, CheckboxGroupOptionValue } from './CheckboxGroup.vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, VueWrapper } from '@vue/test-utils'
import Component from './CheckboxGroup.vue'

describe('CheckboxGroup', () => {
  let wrapper: VueWrapper<InstanceType<typeof Component>>

  const props: {
    modelValue: CheckboxGroupOptionValue[],
    options: CheckboxGroupOption<CheckboxGroupOptionValue>[]
  } = {
    modelValue: [],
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

  it('emits when `modelValue` changes', async () => {
    const checkbox = wrapper.findAll('input[type="checkbox"]')[0]
    await checkbox.setValue(true)
    expect(wrapper.emitted()).toHaveProperty('input')
  })

  it('emits on click event', async () => {
    const checkbox = wrapper.findAll('input[type="checkbox"]')[0]
    await checkbox.trigger('click')
    expect(wrapper.emitted()).toHaveProperty('click')
  })
})
describe('CheckboxGroup form submission', () => {
  const options = [{ text: 'A', value: 'a' }, { text: 'B', value: 'b' }, { text: 'C', value: 'c' }]

  it('builds option ids from the group id', () => {
    const wrapper = mount(Component, { props: { id: 'tags', options } })
    expect(wrapper.attributes('id')).toBe('tags')
    expect(wrapper.findAll('input').map(i => i.attributes('id'))).toEqual(['tags__option_0', 'tags__option_1', 'tags__option_2'])
  })

  it('never renders "undefined" in ids without an id prop', () => {
    const wrapper = mount(Component, { props: { options } })
    expect(wrapper.html()).not.toContain('undefined')
  })

  it('submits every checked option under the group name', () => {
    const form = document.createElement('form')
    document.body.append(form)
    const wrapper = mount(Component, { attachTo: form, props: { name: 'tags', options, modelValue: ['a', 'c'] } })
    expect(new FormData(form).getAll('tags')).toEqual(['a', 'c'])
    wrapper.unmount()
    form.remove()
  })
})
