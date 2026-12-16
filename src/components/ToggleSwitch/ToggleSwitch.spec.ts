import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { mount, VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import Component from './ToggleSwitch.vue'

describe('ToggleSwitch.vue', () => {
  let wrapper: VueWrapper<InstanceType<typeof Component>>

  afterAll(() => {
    wrapper.unmount()
  })

  beforeEach(() => {
    wrapper = mount(Component)
  })

  it('is a Vue instance', () => {
    expect(wrapper.vm).toBeTruthy()
  })

  it('matches default snapshot', () => {
    expect(wrapper.element).toMatchSnapshot()
  })

  it('matches snapshot with no assigned props', async () => {
    await wrapper.setProps({})
    expect(wrapper.html()).toMatchSnapshot()
  })

  it('matches snapshot with assigned props', async () => {
    const props = {
      disabled: false,
      variant: 'primary',
      value: false
    }

    await wrapper.setProps({ ...props })
    expect(wrapper.html()).toMatchSnapshot()
  })

  it('matches snapshot with assigned `modelValue` prop', async () => {
    await wrapper.setProps({ modelValue: true })
    await nextTick()

    const button = wrapper.find('button[role="switch"]')

    expect(button.attributes('aria-checked')).toBe('true')
    expect(wrapper.html()).toMatchSnapshot()
  })
});

describe('ToggleSwitch form submission', () => {
  it('sets id on the switch', () => {
    const wrapper = mount(Component, { props: { id: 'notify' } })
    expect(wrapper.find('button').attributes('id')).toBe('notify')
  })

  it('submits true or false under its name', async () => {
    const form = document.createElement('form')
    document.body.append(form)
    const wrapper = mount(Component, { attachTo: form, props: { name: 'notify', modelValue: false, 'onUpdate:modelValue': (v: boolean) => wrapper.setProps({ modelValue: v }) } })
    expect(new FormData(form).get('notify')).toBe('false')
    await wrapper.find('button').trigger('click')
    expect(new FormData(form).get('notify')).toBe('true')
    wrapper.unmount()
    form.remove()
  })

  it('renders no hidden input without a name', () => {
    const wrapper = mount(Component)
    expect(wrapper.find('input').exists()).toBe(false)
  })
})

describe('ToggleSwitch disabled submission', () => {
  it('does not submit while disabled', () => {
    const form = document.createElement('form')
    document.body.append(form)
    const wrapper = mount(Component, { attachTo: form, props: { name: 'notify', disabled: true } })
    expect(new FormData(form).has('notify')).toBe(false)
    wrapper.unmount()
    form.remove()
  })
})
