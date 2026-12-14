import '@testing-library/jest-dom/vitest'
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'

// jest-dom 7 augments vitest 4's Assertion<T>; vitest 5 reads matchers from Matchers<R, T>.
declare module 'vitest' {
  /* eslint-disable-next-line @typescript-eslint/no-empty-object-type,
    @typescript-eslint/no-unused-vars -- a merge repeats vitest's parameters, adds a base */
  interface Matchers<R, T> extends TestingLibraryMatchers<unknown, R> {}
}
