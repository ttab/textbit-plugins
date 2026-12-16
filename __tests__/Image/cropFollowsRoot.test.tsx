// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Textbit, type TBElement } from '@ttab/textbit'
import { Transforms, type Descendant, type Editor } from 'slate'
import { useSlateStatic } from 'slate-react'
import { Image } from '../../lib'
import { NoopResizeObserver } from '../utils/resizeObserver'

vi.stubGlobal('ResizeObserver', NoopResizeObserver)

const IMAGE = '4d3c2b1a-0f9e-4d8c-a7b6-5e4d3c2b1a0f'

const image = (crop: string): TBElement => ({
  id: IMAGE,
  class: 'block',
  type: 'core/image',
  properties: { src: 'https://example.com/media/image/figure.jpg', crop },
  children: [
    { id: '', type: 'core/image/image', class: 'void', children: [{ text: '' }] },
    { type: 'core/image/text', class: 'text', children: [{ text: 'Bild' }] },
    { type: 'core/image/byline', class: 'text', children: [{ text: 'TT' }] }
  ]
})

function renderImage(crop: string): { editor: Editor, container: HTMLElement } {
  let editor: Editor | undefined

  const Grab = () => {
    editor = useSlateStatic()
    return null
  }

  const { container } = render(
    <Textbit.Root
      value={[image(crop)] as Descendant[]}
      onChange={() => {}}
      plugins={[Image()]}
    >
      <Textbit.Editable />
      <Grab />
    </Textbit.Root>
  )

  if (!editor) {
    throw new Error('the editor was not rendered')
  }

  return { editor, container }
}

function overlayOf(container: HTMLElement): string {
  const overlay = container.querySelector<HTMLElement>('[style*="clip-path"]')
  if (!overlay) {
    throw new Error('the image rendered no crop overlay')
  }

  return overlay.style.clipPath.replace(/\s+/g, ' ')
}

async function setRootProperties(editor: Editor, properties: Record<string, string>) {
  const root = editor.children[0] as TBElement
  await act(async () => {
    Transforms.setNodes(editor, { properties: { ...root.properties, ...properties } }, { at: [0] })
  })
}

describe('a core/image draws the crop its block holds now, not the one it first rendered with', () => {
  it('moves the overlay when only the block changes, as a saved crop does', async () => {
    const { editor, container } = renderImage('0.1 0.1 0.5 0.5')
    expect(overlayOf(container)).toContain('10% 10%')

    await setRootProperties(editor, { crop: '0.2 0.3 0.5 0.5' })

    expect(overlayOf(container)).toContain('20% 30%')
  })

  it('keeps a property the block gained after rendering when a crop is saved', async () => {
    const { editor, container } = renderImage('0.1 0.1 0.5 0.5')
    await setRootProperties(editor, { credit: 'Fotograf' })

    const toggle = container.querySelector(`[data-id="${IMAGE}"] a[tabindex="0"]`)
    if (!toggle) {
      throw new Error('the image rendered no crop toggle')
    }

    fireEvent.mouseDown(toggle)
    fireEvent.keyDown(document, { key: 'Enter' })

    const root = editor.children[0] as TBElement
    expect(root.properties?.credit).toBe('Fotograf')
  })
})
