import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Component from "./Multiselect.vue";

describe("Multiselect.vue", () => {
  it("is a Vue instance", () => {
    const wrapper = mount(Component);
    expect(wrapper.vm).toBeTruthy();
  });

  it("applies disabled and readonly states to the root and input", () => {
    const wrapper = mount(Component, {
      props: {
        disabled: true,
        readonly: true,
      },
    });

    expect(wrapper.classes()).toContain("disabled");
    expect(wrapper.classes()).toContain("readonly");
    expect(wrapper.find('input[type="text"]').attributes("readonly")).toBe("");
    expect(wrapper.find('input[type="text"]').attributes("disabled")).toBe("");
  });

  it("matches snapshot with no props assigned", () => {
    const props = {};
    const wrapper = mount(Component, { props });
    expect(wrapper.html()).toMatchSnapshot();
  });

  it("matches invalid prop", () => {
    const props = { invalid: true };
    const wrapper = mount(Component, { props });
    expect(wrapper.html()).toMatchSnapshot();
  });

  it("matches valid prop", () => {
    const props = { valid: true };
    const wrapper = mount(Component, { props });
    expect(wrapper.html()).toMatchSnapshot();
  });
  
});

describe('Multiselect form submission', () => {
  const selected = [{ key: 'a', value: 'A' }, { key: 'b', value: 'B' }]

  it('sets id on the text input', () => {
    const wrapper = mount(Component, { props: { id: 'people' } })
    expect(wrapper.find('input[type="text"]').attributes('id')).toBe('people')
  })

  it('submits every selected value under its name', () => {
    const form = document.createElement('form')
    document.body.append(form)
    const wrapper = mount(Component, { attachTo: form, props: { name: 'people', multiple: true, selected, options: selected } })
    expect(new FormData(form).getAll('people')).toEqual(['a', 'b'])
    wrapper.unmount()
    form.remove()
  })
})

describe('Multiselect disabled submission', () => {
  it('does not submit while disabled', () => {
    const form = document.createElement('form')
    document.body.append(form)
    const selected = [{ key: 'a', value: 'A' }]
    const wrapper = mount(Component, { attachTo: form, props: { name: 'people', disabled: true, selected, options: selected } })
    expect(new FormData(form).has('people')).toBe(false)
    wrapper.unmount()
    form.remove()
  })
})
