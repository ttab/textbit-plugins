// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { Softcrop } from '../../lib/components/CropDialog/Softcrop'
import { NoopResizeObserver } from '../utils/resizeObserver'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', NoopResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(600)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Softcrop starts from the stored crop once per opening', () => {
  it('does not start over when its parent re-renders mid-crop with a new onReady', () => {
    const first = vi.fn()
    const { container, rerender } = render(<Softcrop src='image.jpg' onReady={first} />)

    const img = container.querySelector('img')
    if (!img) {
      throw new Error('Softcrop rendered no img')
    }

    fireEvent.load(img)
    act(() => {
      vi.runAllTimers()
    })
    expect(first).toHaveBeenCalledTimes(1)

    const second = vi.fn()
    rerender(<Softcrop src='image.jpg' onReady={second} />)
    act(() => {
      vi.runAllTimers()
    })

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it('calls the onReady it holds when the image loads, not the one it first rendered with', () => {
    const first = vi.fn()
    const { container, rerender } = render(<Softcrop src='image.jpg' onReady={first} />)

    const second = vi.fn()
    rerender(<Softcrop src='image.jpg' onReady={second} />)

    const img = container.querySelector('img')
    if (!img) {
      throw new Error('Softcrop rendered no img')
    }

    fireEvent.load(img)
    act(() => {
      vi.runAllTimers()
    })

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('loads without an onReady', () => {
    const { container } = render(<Softcrop src='image.jpg' />)

    const img = container.querySelector('img')
    if (!img) {
      throw new Error('Softcrop rendered no img')
    }

    fireEvent.load(img)
    expect(() => act(() => {
      vi.runAllTimers()
    })).not.toThrow()
  })
})
