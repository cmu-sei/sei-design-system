<template>
  <div
    :id="groupId"
    data-id="sds-checkbox-group"
    class="flex"
    :class="{
      'flex-col gap-2': stacked,
      'gap-4': !stacked
    }"
  >
    <div
      v-for="(option, index) in options"
      :key="`${groupId}_${JSON.stringify(option)}`"
      class="flex gap-2 items-start"
    >
      <input
        :id="`${groupId}__option_${index}`"
        v-model="model"
        type="checkbox"
        class="relative top-1"
        :class="validationClasses"
        :value="option[valueKey!]"
        :name="name ? name : `${groupId}__option`"
        :required="(required && model.length < 1) || undefined"
        :disabled="disabled || undefined"
        :readonly="readonly || undefined"
        @click="onChange(option[valueKey!])"
      >
      <!-- @slot Label content (used to replace label element). @binding optionId, option -->
      <slot
        name="label"
        :option-id="`${groupId}__option_${index}`"
        :option="option"
      >
        <label
          :for="`${groupId}__option_${index}`"
          :class="{
            'opacity-50 pointer-events-none select-none': disabled || readonly
          }"
        ><span>{{ option[labelKey!] }}</span></label>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useFormField } from '@/composables'

export type CheckboxGroupOptionValue = string | number | boolean

export interface CheckboxGroupOption<T> {
  [key: string]: T
}

defineOptions({
  name: "SdsCheckboxGroup"
})

interface CheckboxGroupProps {
  /**
   * The id of the group. Option input ids are derived from it.
   */
  id?: string
  /**
   * The name of the checkbox form field.
   */
  name?: string | null
  /**
   * An array of options for the checkbox group.
   */
  options?: CheckboxGroupOption<CheckboxGroupOptionValue>[]
  /**
   * Determines whether the options are stacked vertically or horizontally.
   */
  stacked?: boolean
  /**
   * Determines the label key used for options
   */
  labelKey?: string
  /**
   * Determines the value key used for options
   */
  valueKey?: string
  /**
   * Disabled state for the form field.
   */
  disabled?: boolean
  /**
   * Readonly state for the form field.
   */
  readonly?: boolean
  /**
   * Required state for the form field.
   */
  required?: boolean
  /**
   * Valid state for the form field.
   */
  valid?: boolean
  /**
   * Invalid state for the form field.
   */
  invalid?: boolean
}

const props = withDefaults(defineProps<CheckboxGroupProps>(), {
  id: undefined,
  name: null,
  options: () => [],
  stacked: false,
  labelKey: 'text',
  valueKey: 'value',
  disabled: false,
  readonly: false,
  required: false,
  valid: false,
  invalid: false
})

/**
 * The v-model of the checkbox group.
 */
const model = defineModel<CheckboxGroupOptionValue[]>({ type: Array as PropType<CheckboxGroupOptionValue[]>, default: () => [] })

const emit = defineEmits(['change'])

const { validationClasses } = useFormField(props)

const generatedId = useId()
const groupId = computed(() => props.id || generatedId)

const onChange = (value: CheckboxGroupOptionValue) => {
  /**
   * Emitted when an option's value has changed.
   */
  emit('change', value)
}
</script>
