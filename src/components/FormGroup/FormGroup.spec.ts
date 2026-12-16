import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import axe from 'axe-core'
import Component from './FormGroup.vue'

describe('Form Group', () => {
  it('should match its default snapshot', () => {
    const wrapper = mount(Component, {
      directives: {
        uid: {
          created(el: Element) {
            el.setAttribute('id', 'unique-id')
          }
        }
      }
    })
    expect(wrapper.element).toMatchSnapshot()
  })

  it('has no accessibility violations', async () => {
    const div = document.createElement('div')
    document.body.appendChild(div)
    const wrapper = mount(Component, {
      attachTo: div,
      directives: {
        uid: {
          created(el: Element) {
            el.setAttribute('id', 'unique-id')
          }
        }
      }
    })
    const results = await axe.run(div)
    expect(results.violations).toHaveLength(0)
    wrapper.unmount()
    document.body.removeChild(div)
  })
})

describe('FormGroup label association', () => {
  it('only puts the id on the slotted field, so the label targets it', () => {
    const wrapper = mount(Component, {
      attachTo: document.body,
      props: { label: 'Name', labelFor: 'name' },
      slots: { default: '<template #default="{ id }"><input :id="id"></template>' }
    })
    expect(wrapper.attributes('id')).toBeUndefined()
    expect(document.querySelectorAll('#name')).toHaveLength(1)
    expect(wrapper.find('label').element.control).toBe(wrapper.find('input').element)
    wrapper.unmount()
  })
})
