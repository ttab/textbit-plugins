// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Textbit, type TBElement } from '@ttab/textbit'
import { Transforms, type Descendant, type Editor } from 'slate'
import { useSlateStatic } from 'slate-react'
import { TTVisual } from '../../lib'
import { NoopResizeObserver } from '../utils/resizeObserver'

vi.stubGlobal('ResizeObserver', NoopResizeObserver)

const VISUAL = '9c8b7a60-5d4e-4f3a-8b2c-1d0e9f8a7b6c'
const OTHER = '2f1e0d9c-8b7a-4c6b-9d5e-3a2b1c0d9e8f'

const visual = (crop: string, id = VISUAL): TBElement => ({
  id,
  class: 'block',
  type: 'tt/visual',
  properties: { href: 'https://example.com/media/image/visual.jpg', crop },
  children: [
    { id: '', type: 'tt/visual/image', class: 'void', children: [{ text: '' }] },
    { type: 'tt/visual/text', class: 'text', children: [{ text: 'Bild' }] },
    { type: 'tt/visual/byline', class: 'text', children: [{ text: 'TT' }] }
  ]
})

function renderVisuals(blocks: TBElement[]): { editor: Editor, container: HTMLElement } {
  let editor: Editor | undefined

  const Grab = () => {
    editor = useSlateStatic()
    return null
  }

  const { container } = render(
    <Textbit.Root
      value={blocks as Descendant[]}
      onChange={() => {}}
      plugins={[TTVisual({ enableCrop: true })]}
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

function overlayOf(container: HTMLElement, id = VISUAL): string {
  const overlay = container.querySelector<HTMLElement>(`[data-id="${id}"] [style*="clip-path"]`)
  if (!overlay) {
    throw new Error('the visual rendered no crop overlay')
  }

  return overlay.style.clipPath.replace(/\s+/g, ' ')
}

async function setRootProperties(
  editor: Editor,
  properties: Record<string, string>,
  at = 0
) {
  const root = editor.children[at] as TBElement
  await act(async () => {
    Transforms.setNodes(editor, { properties: { ...root.properties, ...properties } }, { at: [at] })
  })
}

describe('a tt/visual draws the crop its block holds now, not the one it first rendered with', () => {
  it('moves the overlay when only the block changes, as a saved crop does', async () => {
    const { editor, container } = renderVisuals([visual('0.1 0.1 0.5 0.5')])
    expect(overlayOf(container)).toContain('10% 10%')

    await setRootProperties(editor, { crop: '0.2 0.3 0.5 0.5' })

    expect(overlayOf(container)).toContain('20% 30%')
  })

  it('keeps a property the block gained after rendering when a crop is saved', async () => {
    const { editor, container } = renderVisuals([visual('0.1 0.1 0.5 0.5')])
    await setRootProperties(editor, { credit: 'Fotograf' })

    const toggle = container.querySelector(`[data-id="${VISUAL}"] a[tabindex="0"]`)
    if (!toggle) {
      throw new Error('the visual rendered no crop toggle')
    }

    fireEvent.mouseDown(toggle)
    fireEvent.keyDown(document, { key: 'Enter' })

    const root = editor.children[0] as TBElement
    expect(root.properties?.credit).toBe('Fotograf')
  })

  it('moves only the overlay of the block that changed when the document has two', async () => {
    const { editor, container } = renderVisuals([
      visual('0.1 0.1 0.5 0.5'),
      visual('0.1 0.1 0.5 0.5', OTHER)
    ])

    await setRootProperties(editor, { crop: '0.2 0.3 0.5 0.5' }, 1)

    expect(overlayOf(container, OTHER)).toContain('20% 30%')
    expect(overlayOf(container, VISUAL)).toContain('10% 10%')
  })
})
