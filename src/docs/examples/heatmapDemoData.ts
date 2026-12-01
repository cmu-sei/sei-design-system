/**
 * Repeatable sample data shared by the heatmap documentation and Storybook story.
 * This docs-only module is not part of the component library entry point.
 */
import type { HeatmapCell } from '@/composables/useHeatmapChart'

/** Years shown by the monthly commits heatmap example. */
export const commitYears = Array.from({ length: 6 }, (_, index) => String(2021 + index))

/** Month categories shown on the heatmap's x-axis. */
export const commitMonths = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** A few zero-value cells ensure the example demonstrates the chart's zero color. */
const zeroCellCount = 7

/** The fixed seed keeps both the selected zero cells and positive counts stable. */
const random = createSeededRandom(2026)
const cellCount = commitYears.length * commitMonths.length
const zeroCellIndices = new Set<number>()

// Choose unique flat cell indices so exactly zeroCellCount months have no commits.
while (zeroCellIndices.size < zeroCellCount) {
  zeroCellIndices.add(Math.floor(random() * cellCount))
}

/** Monthly commit counts arranged by year and month for docs and Storybook. */
export const monthlyCommitsHeatmap: HeatmapCell[] = commitYears.flatMap((year, yearIndex) =>
  commitMonths.map((month, monthIndex) => {
    const index = yearIndex * commitMonths.length + monthIndex
    return {
      x: month,
      y: year,
      value: zeroCellIndices.has(index) ? 0 : Math.floor(random() * 250) + 1,
    }
  }),
)

/**
 * Creates a repeatable pseudo-random number generator using a linear congruential sequence.
 * @param seed - Initial state for the sequence.
 * @returns A function that produces values in the range [0, 1).
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}
