import { camelize, computed, useAttrs } from 'vue'
import type { ComputedRef } from 'vue'

type Attrs = Record<string, unknown>

/**
 * Splits fallthrough attributes between a form component's wrapper and its native control.
 *
 * `class`, `style`, `data-*` and event listeners stay on the wrapper so existing styling,
 * selectors and handlers keep working. Everything else (`aria-*`, `autocomplete`, `inputmode`,
 * etc.) lands on the control, where assistive tech and form submission expect it.
 *
 * Components using this must set `inheritAttrs: false`.
 * @param rootProps - Extra prop names (camelCase) that belong to the wrapper, such as the props of a wrapping component.
 * @returns The attributes for the wrapper and for the control.
 */
export function useControlAttrs(rootProps: readonly string[] = []): { rootAttrs: ComputedRef<Attrs>, controlAttrs: ComputedRef<Attrs> } {
  const attrs = useAttrs()
  const extraRootKeys = new Set(rootProps)
  const isRootAttr = (key: string) =>
    key === 'class' || key === 'style' || key.startsWith('data-') || /^on[A-Z]/.test(key) || extraRootKeys.has(camelize(key))

  const pick = (keep: (key: string) => boolean) => computed(() =>
    Object.fromEntries(Object.entries(attrs).filter(([key]) => keep(key)))
  )

  return {
    rootAttrs: pick(isRootAttr),
    controlAttrs: pick(key => !isRootAttr(key))
  }
}
